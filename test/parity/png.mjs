// PNGs in and out with Node's zlib: what the browsers' screenshots come as (8-bit RGB or RGBA, not interlaced), and
// the diff images the gate writes. An image is { width, height, data }: RGBA, 4 bytes a pixel, rows top down.
// Decoded, it also has the colour space it was tagged with: `icc`, an ICC profile, and `cicp`, "primaries/transfer"
// (ITU-T H.273: 1/13 is sRGB); untagged is sRGB.
import { crc32, deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  let width = 0, height = 0, type = 0, cicp = null, icc = null;
  const idat = [];
  for (let o = 8; o < buf.length;) {
    const len = buf.readUInt32BE(o), kind = buf.toString('latin1', o + 4, o + 8), body = buf.subarray(o + 8, o + 8 + len);
    if (kind === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      type = body[9];
      if (body[8] !== 8 || (type !== 2 && type !== 6) || body[12] !== 0) throw new Error(`unsupported PNG: bit depth ${body[8]}, colour type ${type}, interlace ${body[12]}`);
    } else if (kind === 'IDAT') idat.push(body);
    else if (kind === 'cICP') cicp = `${body[0]}/${body[1]}`;
    // (its name, a NUL, the compression method, the profile deflated)
    else if (kind === 'iCCP') icc = inflateSync(body.subarray(body.indexOf(0) + 2));
    else if (kind === 'IEND') break;
    o += 12 + len;
  }
  return { ...unfilter(width, height, type, Buffer.concat(idat)), icc, cicp };
}

function unfilter(width, height, type, idat) {
  const bpp = type === 6 ? 4 : 3, stride = width * bpp, raw = inflateSync(idat);
  const rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? rows[dst + x - bpp] : 0, b = y ? rows[dst + x - stride] : 0, c = x >= bpp && y ? rows[dst + x - stride - bpp] : 0;
      let v = raw[src + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      rows[dst + x] = v;
    }
  }
  if (bpp === 4) return { width, height, data: new Uint8Array(rows.buffer, rows.byteOffset, rows.length) };
  const data = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < rows.length; i += 3, j += 4) {
    data[j] = rows[i];
    data[j + 1] = rows[i + 1];
    data[j + 2] = rows[i + 2];
    data[j + 3] = 255;
  }
  return { width, height, data };
}

export function encodePng({ width, height, data }) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  const chunk = (kind, body) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length, 0);
    head.write(kind, 4, 'latin1');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
    return Buffer.concat([head, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- colour
//
// Safari's screenshots and the window server's are in the display's colour space, named by an ICC profile (a display
// profile: three colorants and three tone curves). They're converted to sRGB, which Chrome's are in, through the
// profile connection space (XYZ, D50).

// sRGB's colorants in D50 (Bradford), as its ICC profile has them: the columns are red, green, blue
const SRGB_D50 = [[0.4360747, 0.3850649, 0.1430804], [0.2225045, 0.7168786, 0.0606169], [0.0139322, 0.0971045, 0.7141733]];
const STEPS = 1 << 16;
// linear sRGB, STEPS of it, to 8 bits
const ENCODE = Uint8Array.from({ length: STEPS + 1 }, (_, i) => {
  const l = i / STEPS;
  return Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055));
});

const multiply = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
function invert([[a, b, c], [d, e, f], [g, h, i]]) {
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [[A, c * h - b * i, b * f - c * e], [B, a * i - c * g, c * d - a * f], [C, b * g - a * h, a * e - b * d]].map((r) => r.map((v) => v / det));
}

/** A tone curve tag ('curv' or 'para'), as a table: an 8-bit value to its linear light. */
function toneCurve(tag) {
  const kind = tag.toString('latin1', 0, 4), lut = new Float64Array(256);
  if (kind === 'curv') {
    const n = tag.readUInt32BE(8);
    for (let v = 0; v < 256; v++) {
      const x = v / 255, p = x * (n - 1), i = Math.min(Math.floor(p), n - 2);
      lut[v] = n === 0 ? x : n === 1 ? x ** (tag.readUInt16BE(12) / 256) : (tag.readUInt16BE(12 + 2 * i) * (1 - p + i) + tag.readUInt16BE(14 + 2 * i) * (p - i)) / 65535;
    }
    return lut;
  }
  if (kind !== 'para') return null;
  const type = tag.readUInt16BE(8);
  const [g, a = 1, b = 0, c = 0, d = 0, e = 0, f = 0] = Array.from({ length: [1, 3, 4, 5, 7][type] }, (_, i) => tag.readInt32BE(12 + 4 * i) / 65536);
  for (let v = 0; v < 256; v++) {
    const x = v / 255;
    if (type === 0) lut[v] = x ** g;
    else if (type <= 2) lut[v] = (x >= -b / a ? (a * x + b) ** g : 0) + (type === 2 ? c : 0);
    else lut[v] = x >= d ? (a * x + b) ** g + (type === 4 ? e : 0) : c * x + (type === 4 ? f : 0);
  }
  return lut;
}

/** An ICC display profile's way to sRGB: its tone curves, and a matrix from its linear light to sRGB's. */
function profile(icc) {
  const tags = {};
  for (let i = 0, n = icc.readUInt32BE(128); i < n; i++) {
    const o = 132 + i * 12, at = icc.readUInt32BE(o + 4);
    tags[icc.toString('latin1', o, o + 4)] = icc.subarray(at, at + icc.readUInt32BE(o + 8));
  }
  const xyz = (t) => tags[t] && [8, 12, 16].map((o) => tags[t].readInt32BE(o) / 65536);
  const colorants = ['rXYZ', 'gXYZ', 'bXYZ'].map(xyz), curves = ['rTRC', 'gTRC', 'bTRC'].map((t) => tags[t] && toneCurve(tags[t]));
  if (colorants.some((c) => !c) || curves.some((c) => !c)) return null;
  return { curves, matrix: multiply(invert(SRGB_D50), [0, 1, 2].map((row) => colorants.map((c) => c[row]))) };
}

/** The image in sRGB, as Chrome's screenshots are; one in a colour space this can't convert is refused. */
export function toSrgb(img) {
  if (!img.icc) {
    if (img.cicp && img.cicp !== '1/13') throw new Error(`a screenshot in a colour space this can't convert to sRGB (cICP ${img.cicp}, no ICC profile)`);
    return img;
  }
  const p = profile(img.icc);
  if (!p) throw new Error("a screenshot whose ICC profile isn't a display profile (colorants and tone curves) this can convert to sRGB");
  const { curves: [R, G, B], matrix } = p, data = new Uint8Array(img.data.length);
  for (let o = 0; o < data.length; o += 4) {
    const r = R[img.data[o]], g = G[img.data[o + 1]], b = B[img.data[o + 2]];
    for (let c = 0; c < 3; c++) data[o + c] = ENCODE[Math.round(Math.min(Math.max(matrix[c][0] * r + matrix[c][1] * g + matrix[c][2] * b, 0), 1) * STEPS)];
    data[o + 3] = img.data[o + 3];
  }
  return { width: img.width, height: img.height, data };
}

/** The part of an image at x, y (px of the image), w × h. */
export function crop(img, x, y, w, h) {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) data.set(img.data.subarray(((y + j) * img.width + x) * 4, ((y + j) * img.width + x + w) * 4), j * w * 4);
  return { width: w, height: h, data };
}
