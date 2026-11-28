// PNGs in and out with Node's zlib: what the browsers' screenshots come as (8-bit RGB or RGBA, not interlaced), and
// the diff images the gate writes. An image is { width, height, data }: RGBA, 4 bytes a pixel, rows top down.
// Decoded, it also has `space`: 'srgb', 'display-p3' (Safari's screenshots and the window server's, on a P3 display),
// or a description of one this can't convert.
import { crc32, deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  let width = 0, height = 0, type = 0, cicp = null, icc = false;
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
    else if (kind === 'iCCP') icc = true;
    else if (kind === 'IEND') break;
    o += 12 + len;
  }
  // (cICP: colour primaries / transfer, as in ITU-T H.273: 1 is sRGB's primaries, 12 P3's, 13 sRGB's curve)
  const space = cicp === '1/13' || (!cicp && !icc) ? 'srgb' : cicp === '12/13' ? 'display-p3' : `cICP ${cicp ?? 'none'}${icc ? ', an ICC profile' : ''}`;
  return { ...unfilter(width, height, type, Buffer.concat(idat)), space };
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

// Display P3 to sRGB: both with sRGB's curve; linear P3 to linear sRGB (D65), then clipped to sRGB's gamut
const P3_TO_SRGB = [
  [1.2249401762805598, -0.22494017628055996, 0],
  [-0.04205695470968816, 1.0420569547096881, 0],
  [-0.019637554590334432, -0.0786360455506341, 1.0982736001409784],
];
const LINEAR = Float64Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
const STEPS = 1 << 16;
const ENCODE = Uint8Array.from({ length: STEPS + 1 }, (_, i) => {
  const l = i / STEPS;
  return Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055));
});

/** The image in sRGB, as Chrome's screenshots are; one in a colour space this can't convert is refused. */
export function toSrgb(img) {
  if (img.space === 'srgb') return img;
  if (img.space !== 'display-p3') throw new Error(`a screenshot in a colour space this can't convert to sRGB (${img.space})`);
  const data = new Uint8Array(img.data.length);
  for (let p = 0; p < data.length; p += 4) {
    const r = LINEAR[img.data[p]], g = LINEAR[img.data[p + 1]], b = LINEAR[img.data[p + 2]];
    for (let c = 0; c < 3; c++) {
      const [kr, kg, kb] = P3_TO_SRGB[c];
      data[p + c] = ENCODE[Math.round(Math.min(Math.max(kr * r + kg * g + kb * b, 0), 1) * STEPS)];
    }
    data[p + 3] = img.data[p + 3];
  }
  return { width: img.width, height: img.height, data, space: 'srgb' };
}

/** The part of an image at x, y (px of the image), w × h. */
export function crop(img, x, y, w, h) {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) data.set(img.data.subarray(((y + j) * img.width + x) * 4, ((y + j) * img.width + x + w) * 4), j * w * 4);
  return { width: w, height: h, data };
}
