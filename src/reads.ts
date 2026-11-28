// The pixels Chromium's glass reads, for the engines whose glass filters a copy of the page (mirror.ts).
//
// Chromium's backdrop filter is the reference. Where the glass's filter bends a copy of the page instead (Safari,
// Firefox), the map Chromium reads doesn't read the same pixels: WebKit and Firefox stretch the map's images otherwise
// (a grey a byte off is up to a pixel of shift at the rim), un-premultiply its down channel to a byte (Chromium
// divides in floating point), Firefox premultiplies it by truncating, and both round a shift to a whole pixel their own
// way (Chromium to the nearest, WebKit toward zero after adding ½, Firefox toward zero). So there the CPU works out, for
// each device pixel, the pixel Chromium's displacement reads, as Chromium does, and draws it as a map the engine reads
// exactly: a byte per axis, at a scale where each pixel of shift has a byte of its own whatever the rounding.
import type { Pixels } from './maps.ts';

export interface Rect { x: number; y: number; w: number; h: number }

/**
 * A displacement pass as Chromium runs it: its scale and how far its source is moved (CSS px, the attributes' values),
 * and the scale its down grey gets about ½ (red's and blue's, for the fringe; 1 for green's).
 */
export interface ChromiumPass { scale: number; dx: number; dy: number; down: number }

/** Per device pixel of the element, the bytes of the map's greys (across, down, and a free shape's coverage), row by row. */
export interface Greys { width: number; height: number; across: Uint8Array; down: Uint8Array; cover: Uint8Array | null }

/** Per device pixel, the shift a pass reads, device px; and the largest of them. */
export interface Shifts { x: Int16Array; y: Int16Array; most: number }

/** Mitchell and Netravali's cubic (B = C = ⅓) at x map px from a pixel's centre: Skia's high quality resampling. */
function mitchell(x: number) {
  x = Math.abs(x);
  return (x < 1 ? 7 * x ** 3 - 12 * x ** 2 + 16 / 3 : x < 2 ? (-7 / 3) * x ** 3 + 12 * x ** 2 - 20 * x + 32 / 3 : 0) / 6;
}

/**
 * The map's greys (`pixels`' channels 0, 1 and, with `cover`, 2, placed at `rect` in the element's px) at the centre of
 * each device pixel of a w × h px element, as Chromium stretches an image: magnified, by Mitchell's cubic (an feImage
 * is drawn at high quality), otherwise bilinear; the edge's pixels carried on, rounded.
 */
export function stretchMap(pixels: Pixels, rect: Rect, w: number, h: number, dpr: number, cover = false): Greys {
  const width = Math.max(1, Math.ceil(w * dpr - 1e-6)), height = Math.max(1, Math.ceil(h * dpr - 1e-6));
  const planes = Array.from({ length: cover ? 3 : 2 }, () => new Uint8Array(width * height));
  const { width: W, height: H, data } = pixels;
  const cubic = W < rect.w * dpr && H < rect.h * dpr;
  // per column and row, the four map pixels around the centre and their weights
  const axis = (n: number, from: number, size: number, count: number) => {
    const at = new Int32Array(4 * n), weight = new Float64Array(4 * n);
    for (let i = 0; i < n; i++) {
      const u = (((i + 0.5) / dpr - from) / size) * count - 0.5, f = Math.floor(u), t = u - f;
      for (let k = 0; k < 4; k++) {
        at[4 * i + k] = Math.min(Math.max(f - 1 + k, 0), count - 1);
        weight[4 * i + k] = cubic ? mitchell(k - 1 - t) : k === 1 ? 1 - t : k === 2 ? t : 0;
      }
    }
    return { at, weight };
  };
  const cols = axis(width, rect.x, rect.w, W), rows = axis(height, rect.y, rect.h, H);
  // each row of the map's columns, stretched down first
  const column = new Float64Array(W), { at: ca, weight: cw } = cols;
  for (let ch = 0; ch < planes.length; ch++) {
    const plane = planes[ch];
    for (let j = 0, q = 0; j < height; j++, q += 4) {
      const r0 = rows.at[q] * W * 4 + ch, r1 = rows.at[q + 1] * W * 4 + ch, r2 = rows.at[q + 2] * W * 4 + ch, r3 = rows.at[q + 3] * W * 4 + ch;
      const w0 = rows.weight[q], w1 = rows.weight[q + 1], w2 = rows.weight[q + 2], w3 = rows.weight[q + 3];
      for (let c = 0, o = 0; c < W; c++, o += 4) column[c] = w0 * data[r0 + o] + w1 * data[r1 + o] + w2 * data[r2 + o] + w3 * data[r3 + o];
      for (let i = 0, k = 0, p = j * width; i < width; i++, k += 4, p++) {
        const v = cw[k] * column[ca[k]] + cw[k + 1] * column[ca[k + 1]] + cw[k + 2] * column[ca[k + 2]] + cw[k + 3] * column[ca[k + 3]];
        plane[p] = Math.round(v < 0 ? 0 : v > 255 ? 255 : v);
      }
    }
  }
  return { width, height, across: planes[0], down: planes[1], cover: planes[2] ?? null };
}

/**
 * A table of 256 values as the bytes they bake to: the maps' (dom.ts encodeTables: each a byte and a quarter, over
 * 255) whichever way they're rounded; others, rounded.
 */
export const tableBytes = (values: string, map = true) => Uint8Array.from(values.split(' '), (v) => Math.min(255, Math.round(Number(v) * 255 - (map ? 0.25 : 0))));

/**
 * Per device pixel, the shift Chromium's pass reads: across is the across table's byte as alpha, down the down table's
 * (scaled about ½ for red and blue, unrounded) premultiplied by it to a byte and divided by it again unrounded; each
 * times the scale about ½, rounded to the nearest pixel, less the source's move, which Chromium rounds to a whole
 * device pixel.
 */
export function chromiumShifts(g: Greys, across: Uint8Array, down: Uint8Array, pass: ChromiumPass, dpr: number): Shifts {
  const n = g.width * g.height, x = new Int16Array(n), y = new Int16Array(n);
  const S = pass.scale * dpr, ox = Math.round(pass.dx * dpr), oy = Math.round(pass.dy * dpr);
  // (dom.ts downScale's matrix, as its attribute has it)
  const q = +pass.down.toFixed(5), o = +(0.5 * (1 - q)).toFixed(5) * 255;
  // across and down by byte: what each reads
  const xs = new Int16Array(256);
  for (let a = 0; a < 256; a++) xs[a] = Math.floor(S * (a / 255 - 0.5) + 0.5) - ox;
  let most = 0;
  for (let p = 0; p < n; p++) {
    const A = across[g.across[p]], D = down[g.down[p]];
    const Dc = pass.down === 1 ? D : Math.min(Math.max(q * D + o, 0), 255);
    const u = A ? Math.round((Dc * A) / 255) / A : 0.5;
    x[p] = xs[A];
    y[p] = Math.floor(S * (u - 0.5) + 0.5) - oy;
    most = Math.max(most, Math.abs(x[p]), Math.abs(y[p]));
  }
  return { x, y, most };
}

/**
 * A part of the map (device px) and the shift its bytes are about: the pass reads it with its source moved by −dx, −dy.
 */
export interface Tile { x: number; y: number; w: number; h: number; dx: number; dy: number }

// the largest shift a byte can say exactly: at twice it (and a pixel more), a byte is less than a pixel; and the most
// tiles a map is cut into
const MOST = 126, TILES = 16;

/**
 * The map cut into tiles whose shifts each span at most 2 × MOST, about their middle (where `cover` is given, only
 * the shifts of pixels it covers count): halved across where the shifts across span more, otherwise down, until they
 * fit. One tile, about 0, where every shift is within MOST; null where it would take more than TILES.
 */
function tiles(s: Shifts, width: number, height: number, cover: Uint8Array | null): Tile[] | null {
  if (s.most <= MOST) return [{ x: 0, y: 0, w: width, h: height, dx: 0, dy: 0 }];
  const out: Tile[] = [];
  const cut = (x: number, y: number, w: number, h: number): boolean => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let j = y; j < y + h; j++) for (let i = x, p = j * width + x; i < x + w; i++, p++) {
      if (cover && !cover[p]) continue;
      x0 = Math.min(x0, s.x[p]); x1 = Math.max(x1, s.x[p]); y0 = Math.min(y0, s.y[p]); y1 = Math.max(y1, s.y[p]);
    }
    const across = x1 - x0 > 2 * MOST, down = y1 - y0 > 2 * MOST;
    if (!across && !down) {
      out.push({ x, y, w, h, dx: x0 > x1 ? 0 : Math.round((x0 + x1) / 2), dy: x0 > x1 ? 0 : Math.round((y0 + y1) / 2) });
      return out.length <= TILES;
    }
    if (out.length >= TILES) return false;
    if ((across && w > 1) || h === 1) return cut(x, y, w >> 1, h) && cut(x + (w >> 1), y, w - (w >> 1), h);
    return cut(x, y, w, h >> 1) && cut(x, y + (h >> 1), w, h - (h >> 1));
  };
  return cut(0, 0, width, height) ? out : null;
}

/**
 * A map `read` reads exactly (`read`: the whole pixel an engine's feDisplacementMap reads for a shift of v px): R the
 * shift down, G across, a byte each, B a free shape's coverage (`cover`), opaque; the scale it's read at (device px);
 * and its tiles. At twice the largest shift (and a pixel more), a byte is less than a pixel of shift, so each shift
 * has bytes of its own: the one in the middle of them is used, as far from where the rounding changes as can be. Past
 * MOST px a byte would be more than a pixel, so the map is cut into tiles (see tiles), each one's bytes about its own
 * middle shift, at the scale for MOST. Where it isn't (`cut` false: an engine that can't draw a pass in tiles, or a
 * map that would take too many), it's one tile at the scale for its largest shift, and a shift without a byte of its
 * own reads the nearest that has one.
 */
export function exactMap(s: Shifts, width: number, height: number, read: (v: number) => number, cover: Uint8Array | null = null, cut = true): { pixels: Pixels; scale: number; tiles: Tile[] } {
  const parts = (cut && tiles(s, width, height, cover)) || [{ x: 0, y: 0, w: width, h: height, dx: 0, dy: 0 }];
  const H = Math.min(parts.length > 1 ? MOST : s.most, 32767), scale = 2 * (H + 1);
  const lut = new Uint8Array(2 * H + 1), best = new Float64Array(2 * H + 1).fill(-1);
  const at = (c: number) => scale * (c / 255 - 0.5);
  for (let c = 0; c < 256; c++) {
    const r = read(at(c));
    if (r < -H || r > H) continue;
    // how far the rounding is from changing either side (to a hundredth of a byte)
    let room = 0;
    while (room < 0.5 && read(at(c - room - 0.01)) === r && read(at(c + room + 0.01)) === r) room += 0.01;
    if (room > best[r + H]) {
      best[r + H] = room;
      lut[r + H] = c;
    }
  }
  // shifts no byte reads (a byte is more than a pixel): the nearest that one does
  for (let t = 0; t <= 2 * H; t++) {
    if (best[t] >= 0) continue;
    for (let d = 1; d <= 2 * H; d++) {
      if (t - d >= 0 && best[t - d] >= 0) { lut[t] = lut[t - d]; break; }
      if (t + d <= 2 * H && best[t + d] >= 0) { lut[t] = lut[t + d]; break; }
    }
  }
  // (a pixel the shape doesn't cover may be past its tile's shifts: it's drawn as nothing)
  const byte = (v: number) => lut[Math.min(Math.max(v, -H), H) + H];
  const data = new Uint8ClampedArray(width * height * 4);
  for (const t of parts) {
    for (let j = t.y; j < t.y + t.h; j++) for (let i = t.x, p = j * width + i; i < t.x + t.w; i++, p++) {
      const k = 4 * p;
      data[k] = byte(s.y[p] - t.dy);
      data[k + 1] = byte(s.x[p] - t.dx);
      if (cover) data[k + 2] = cover[p];
      data[k + 3] = 255;
    }
  }
  return { pixels: { width, height, data }, scale, tiles: parts };
}
