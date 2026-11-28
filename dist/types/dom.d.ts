import type { Pixels } from './maps.js';
export declare const SVG_NS = "http://www.w3.org/2000/svg";
/** The <defs> every filter goes in, created on first use. */
export declare function filterDefs(): SVGDefsElement;
export declare function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs?: Record<string, string | number>, ...children: Element[]): SVGElementTagNameMap[K];
export declare function setAttrs(node: Element, attrs: Record<string, string | number>): void;
/** Pixels as a PNG data URL. */
export declare function toDataURL(p: Pixels): string;
/** One channel of pixels (0 red, 1 green, 2 blue) as a grey PNG data URL. */
export declare function greyDataURL(p: Pixels, channel: number): string;
/**
 * A map's filter nodes. Chromium composites in the display's colour space (Display P3 on a wide-gamut Mac) and turns
 * a map that isn't grey into it before bending: red is mixed into green and what's dark is lifted, so up and left fall
 * short by as much as a fifth. A grey is the same in both spaces (the same white, the same curve), and alpha is never
 * converted: the shift down travels as a grey, the shift across as alpha. Each comes as a grey image (`raw`_0 across,
 * `raw`_1 down) and goes through its own lookup table at full precision (see encodeTables): across comes out at
 * 0.75 ± ¼ and is put into alpha (at least 0.5, so the grey premultiplied by it keeps its precision), down at 0.5 ± ¼
 * as a grey; together they're `out`, read by a displacement with xChannelSelector A, yChannelSelector R, a scale of 4 ×
 * the largest shift, and its source moved right by a quarter of the scale. A free shape's coverage (`raw`_2, a grey
 * too) goes through its own table into `out`_cover.
 */
export declare function mapNodes(raw: string, out: string, channels: 2 | 3): {
    images: SVGFEImageElement[];
    nodes: (Element | SVGFEComponentTransferElement | SVGFEImageElement)[];
    tables: [SVGFEComponentTransferElement, SVGFEComponentTransferElement];
    cover: SVGFEComponentTransferElement | null;
};
/**
 * A map's tables (maps.ts: 0..1 for −largest..+largest shift, `bias` added against Chromium's truncation) for the
 * channels mapNodes puts them in: across at 0.75 ± ¼, down at 0.5 ± ¼. 256 entries each, one per byte of the map's
 * grey, as Chromium bakes them.
 *
 * Each entry is the byte it should bake to and a quarter more: Chromium truncates when it bakes a table on screen and
 * rounds off screen, and between a byte and a half more both give that byte (at half a byte more, as these were, no
 * shift baked to 191 across on screen and 192 off it). No shift bakes to 192 across and 128 down; what a displacement
 * reads there is zeroResidual's.
 */
export declare function encodeTables(tableX: number[], tableY: number[], bias: number): {
    across: string;
    down: string;
};
/**
 * What a displacement reads where a map says "no shift" (its grey's byte 128), less what that should be: across 0.75
 * and down 0.5. Across, the byte the table bakes no shift to (192 with encodeTables'), over 255. Down is premultiplied
 * by that byte (128 × 192 / 255 = 96.4) and divided by it again when the displacement reads it: off screen Chromium keeps
 * it as a byte, 96, and it reads ½ exactly; on screen (its GPU raster, measured on a Mac) it reads a quarter of a byte
 * past ½, as the place a grid's lines are bent to shows (no other amount keeps them all where they are, from small
 * glass to liquidglass's big lens). Times a scale of a few hundred device px, either is up to a pixel. The
 * displacement's source is moved by as much the other way.
 */
export declare function zeroResidual(across: string): {
    x: number;
    y: number;
};
/**
 * Decode an image before an feImage or border-image points at it. Swapping an feImage to an image that isn't decoded
 * yet leaves the map empty for a frame, which reads as a big shift and flashes.
 */
export declare function predecode(url: string): Promise<void>;
/**
 * The library's own rules, at zero specificity (:where), so any rule of the page wins: the glass's shadow comes from a
 * custom property set on each element, and the page can still give it a shadow of its own.
 */
export declare function installStyles(): void;
/**
 * What the browser does with the glass's SVG filter, detected once.
 *
 * `backdrop`: `backdrop-filter: url(#svg-filter)` bends what's behind the element. Chromium (and so Electron) does;
 * Safari and Firefox accept the syntax but draw nothing, so there the glass runs the same filter as a CSS `filter` over
 * a copy of what's behind it (mirror.ts). Where it bends, the filter is drawn as Chromium's compositor draws it: a
 * filter goes to the GPU as a tree, a node drawn once per read, so the fringe's three passes read a backdrop smoothed
 * once in a filter of its own, chained before theirs; a filter reads past its region; and an image is moved by a whole
 * device pixel.
 *
 * `read`: the whole device pixel the browser's feDisplacementMap reads for a shift of v px (measured with maps of a
 * byte per device pixel at many scales, the reads a picture of its own coordinates shows): Chromium the nearest,
 * WebKit toward zero after adding ½, Firefox toward zero. Outside Chromium the glass's maps are drawn for it (reads.ts).
 *
 * `nudge`: what an arithmetic feComposite's k4 and an feConvolveMatrix's bias get added for the browser to round
 * their results to the nearest level, as Chromium does (measured over ramps of every level). WebKit truncates both: a
 * hair over half a level (its sums carry float error). Firefox truncates its arithmetic too, but holds k4 to 1/128 of
 * the range, which no nudge gets through; its convolutions round.
 *
 * `oddBlur`: feGaussianBlur's three boxes are all of an odd size, 3 device px at least. Firefox blurs by boxes of d, d
 * and d + 1 device px, d = ⌊σ·3√(2π)/4 + ½⌋; WebKit by three of d + 1 where d is even (a step blurred at σ of 1 to 10
 * device px: to the level as these boxes have it), and by three of 3 for any σ under 1.33 device px. Chrome 158 blurs
 * by a Gaussian (a step blurred at σ 0.3 to 6 device px: within half a level of one).
 *
 * `outsets`: the browser draws a filter's input from as far up and to the left of the filtered element as its own
 * outsets for the filter reach (outsets.ts), and puts it where the filter's region starts. Safari 26 does (WebKit before
 * 309937@main): where the region reaches less far, what the filter draws is moved right and down by the difference,
 * unless the page's top or left edge cuts both short alike (Safari 26.6 at 1×: the gate's regular glass 70 px right,
 * its outsets 174 px against a region of 103). Safari 27 gives the filter its input at the region, which then only
 * needs the copy of the page held to it (mirror.ts, setSize); a region that reaches as far as the outsets is right in
 * both.
 *
 * `kernelFirst`: the browser draws a filter's input where the region says only while a kernel (feConvolveMatrix,
 * feGaussianBlur) reads the source first. Safari 26 does: of the gate's cases only `unsmoothed` has neither (no frost,
 * `smooth: false`), and there Safari 26.6 at 1× drew the copy of the page 4 px down the page — its glass is Chrome's
 * glass over that page moved down 4 px to 0.01 of a level, while every other case is where Chrome has it. The copy,
 * the region and WebKit's outsets for the filter (198 px against a region of 211) are all as they are in the cases
 * that are right. So where nothing else does, the glass puts a kernel of one tap in front of the bend (lens.ts).
 *
 * `cuts`: a displacement cut to a part of the element (its primitive subregion), merged with the rest, is drawn right.
 * WebKit leaves the lower rows of such a pass transparent once a node after it reads them (the gate's fringe at 2×, cut
 * into a top and a bottom tile: the bottom third without red), so there a pass is never cut (reads.ts, exactMap).
 *
 * globalThis.LIQUID_GLASS_MIRROR = true, set before the first glass, draws Chromium's glass as other browsers do (to
 * test them against it).
 */
export interface Engine {
    backdrop: boolean;
    read: (v: number) => number;
    nudge: number;
    oddBlur: boolean;
    outsets: boolean;
    kernelFirst: boolean;
    cuts: boolean;
}
export declare function engine(): Engine;
