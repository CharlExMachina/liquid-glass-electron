import type { Pixels } from './maps.js';
export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}
/**
 * A displacement pass as Chromium runs it: its scale and how far its source is moved (CSS px, the attributes' values),
 * and the scale its down grey gets about ½ (red's and blue's, for the fringe; 1 for green's).
 */
export interface ChromiumPass {
    scale: number;
    dx: number;
    dy: number;
    down: number;
}
/** Per device pixel of the element, the bytes of the map's greys (across, down, and a free shape's coverage), row by row. */
export interface Greys {
    width: number;
    height: number;
    across: Uint8Array;
    down: Uint8Array;
    cover: Uint8Array | null;
}
/** Per device pixel, the shift a pass reads, device px; and the largest of them. */
export interface Shifts {
    x: Int16Array;
    y: Int16Array;
    most: number;
}
/**
 * The map's greys (`pixels`' channels 0, 1 and, with `cover`, 2, placed at `rect` in the element's px) at the centre of
 * each device pixel of a w × h px element, as Chromium stretches an image: magnified, by Mitchell's cubic (an feImage
 * is drawn at high quality), otherwise bilinear; the edge's pixels carried on, rounded.
 */
export declare function stretchMap(pixels: Pixels, rect: Rect, w: number, h: number, dpr: number, cover?: boolean): Greys;
/**
 * A table of 256 values as the bytes they bake to: the maps' (dom.ts encodeTables: each a byte and a quarter, over
 * 255) whichever way they're rounded; others, rounded.
 */
export declare const tableBytes: (values: string, map?: boolean) => Uint8Array<ArrayBuffer>;
/**
 * Per device pixel, the shift Chromium's pass reads: across is the across table's byte as alpha, down the down table's
 * (scaled about ½ for red and blue, unrounded) premultiplied by it to a byte and divided by it again unrounded; each
 * times the scale about ½, rounded to the nearest pixel, less the source's move, which Chromium rounds to a whole
 * device pixel.
 */
export declare function chromiumShifts(g: Greys, across: Uint8Array, down: Uint8Array, pass: ChromiumPass, dpr: number): Shifts;
/**
 * A part of the map (device px) and the shift its bytes are about: the pass reads it with its source moved by −dx, −dy.
 */
export interface Tile {
    x: number;
    y: number;
    w: number;
    h: number;
    dx: number;
    dy: number;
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
export declare function exactMap(s: Shifts, width: number, height: number, read: (v: number) => number, cover?: Uint8Array | null, cut?: boolean): {
    pixels: Pixels;
    scale: number;
    tiles: Tile[];
};
