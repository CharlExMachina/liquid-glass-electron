import { type Field } from './field.js';
import { type MapGrid, type Pixels } from './maps.js';
import { type Environment, type GlassOptions } from './options.js';
export interface LensHost {
    env(): Environment;
}
/**
 * A shape other than the element's own rounded rectangle (a container's merged glass): the field for the element's
 * size, a key that changes when the shape does, and where its shadow goes. Its light and coverage are images.
 */
export interface ShapeSource {
    field(w: number, h: number): Field;
    key(): string;
    shadowEl: HTMLElement;
    /** how far the element reaches past the shape's box on each side, px (room for the shadow) */
    pad: number;
    /** while the shape moves: cheaper maps and light, drawn every frame */
    moving(): boolean;
    /** the part of the box the shape is in (the map covers only that), px */
    bounds(): {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    /** how many elements' worth of map pixels the shape gets (a container is one filter for all its members) */
    detail(): number;
}
export declare class Lens {
    readonly el: HTMLElement;
    readonly id: string;
    options: GlassOptions;
    private js;
    private host;
    private pre;
    private main;
    private maps;
    private colour;
    private capNode;
    private luma;
    private fillBlur;
    private fillAlpha;
    private blurNodes;
    private mixNode;
    private surface;
    private key;
    private keyPixels;
    private keyKey;
    private filterCss;
    private structure;
    private following;
    private lightUrl;
    private passes;
    private fringeMaps;
    private bends;
    private gl;
    private glMap;
    private glNow;
    private mirror;
    private glFailed;
    private unwatch;
    private w;
    private h;
    private radii;
    private margin;
    private mapRect;
    private mapGrid;
    private grid;
    private reach;
    private outsets;
    private wkOutsets;
    private greys;
    private exactKey;
    private exactShown;
    private exactTimer;
    private region;
    private mapKey;
    private lightKey;
    private settleTimer;
    private bulge;
    private tween;
    private hover;
    private pressed;
    private flat;
    private saved;
    private off;
    private shape;
    constructor(el: HTMLElement, js: Partial<GlassOptions>, host: LensHost, shape?: ShapeSource | null);
    private unlisten;
    /**
     * Read the options again (CSS custom properties, data attributes, `js` on top). Only a change to the filter's
     * structure rebuilds it; strength, refraction, fringe, frost, colour, light and shadow are attributes and styles, cheap
     * enough to change every frame.
     */
    refresh(js?: Partial<GlassOptions>): void;
    /** Set by a group: called whenever what the filter draws may have changed. */
    onChange: (() => void) | null;
    /** Counts the changes, so a group can tell whether anything changed since it last looked. */
    version: number;
    private batched;
    private wanted;
    private changed;
    private setBackdrop;
    private layer;
    private layerSaved;
    private get paint();
    /**
     * Glass with glass inside it, or none any more. An element with a backdrop filter is its descendants' backdrop root:
     * glass inside it would see only what the element paints, not what's behind it. So with glass inside, this glass's
     * own painting (the bending, its light and shadow, and the element's background over them) goes on a layer behind
     * its content: a child at z-index -1, in the element made a stacking context (positioned, z-index 0, which paints
     * where its backdrop filter had it paint). The element is then no backdrop root, and the glass inside sees through
     * this one as it would through Apple's: what's behind, bent and frosted, this glass's light, and what's on it.
     */
    setNested(on: boolean): void;
    private nested;
    /**
     * The glass's own painting on a layer behind its content (see setNested), or on the element again. A container's
     * glass (an element of its own already) only moves its light onto a layer, over the copy of the page (mirror.ts).
     */
    private setLayered;
    /** A group draws (true) or stops drawing (false) this element's glass: its own filter goes off or back on, at once. */
    setBatched(on: boolean): void;
    /**
     * What a group needs to draw this element's glass in a filter of its own, or null if it can't: glass that doesn't
     * bend, a free shape, a dome's per-channel maps, noise (it's in the filter's coordinates), CSS filters in front, a
     * surface (images in the element's box), glass with glass inside (it paints on a layer of its own), or no map yet.
     * `key`: the key light's image and its pixels, which the group draws over its own layer for each member.
     * `filters` are the element's own filter elements (the group copies them), `images` its map's (a grey per channel),
     * `margin` how far the filters reach past it (and `right`, past its right side, which can be further).
     */
    batchSource(): {
        filters: SVGFilterElement[];
        images: SVGFEImageElement[];
        tables: [SVGFEComponentTransferElement, SVGFEComponentTransferElement];
        margin: number;
        right: number;
        grid: MapGrid;
        mapMargin: number;
        key: {
            image: SVGFEImageElement;
            pixels: Pixels;
        } | null;
    } | null;
    /** Whether the glass bends. */
    private bendsNow;
    /** What, in the options, decides which filter nodes there are. */
    private structureKey;
    /**
     * The element a shader bends as this glass's backdrop, or null: the compositor bends what's behind (Chromium), no
     * source is named, nothing matches its selector (yet), it isn't an image, a video or a canvas, or it can't be read.
     * globalThis.LIQUID_GLASS_WEBGL = true draws with the shader in Chromium too (to see or test it there).
     */
    private glSource;
    /** What the shader draws now (see GlFrame), or null: no glass, or its map isn't drawn yet. */
    private glFrame;
    /** A shape the element's own (rounded) box can't clip: the filter masks itself, and light and shadow are an image. */
    private isFree;
    /** A free shape's field, for the element's size. */
    private freeField;
    /** Apply what changed without rebuilding: matrix, blur, fringe, strength, backdrop, light, shadow, size. */
    private live;
    /** The surface's images and, at strength s, its gain and offset: a gain of 1 − s·(1 − g), an offset of s·(o − ½). */
    private applySurface;
    /** Whether there's macOS's key light. */
    private keyed;
    /** The key light's table at the current strength: clear glass's by its level, any other's the same throughout. */
    private keyTable;
    /** The strength, 0..1. */
    private amount;
    /** Follow running transitions and animations of --glass-* properties on the element, a frame at a time. */
    private follow;
    /** The frost and colour as CSS functions, scaled by the strength (glass that doesn't bend, and other browsers). */
    private cssBackdrop;
    /** The border-box size, as the ResizeObserver reported it. */
    resize(w: number, h: number): void;
    /**
     * Draw the map on a group's grid (or its own again, with null): glass of the same size on one grid, whole map pixels
     * apart, shares one image in the group. The element draws that same map itself, so it looks the same in the group or
     * out of it. Resolves once it's on screen.
     */
    setGrid(grid: MapGrid | null): Promise<void>;
    private measure;
    private build;
    /**
     * The colour matrix: saturation, brightness (baseBrightness, 6% as liquidglass's glass is, plus a button's hover) and
     * tint, after `colorMatrix` if there is one; with macOS's cap on brightness, the luma in alpha too (see build).
     */
    private matrix;
    /** Whether the colour mixes the channels (so that it widens a fringe it comes after), rather than scaling each. */
    private mixesColour;
    /** Whether macOS's blur fill applies (regular glass, bevelMode 4). */
    private filled;
    /**
     * macOS's shadow under regular glass in a focused window (its glass filter's inputShadow*): the glass's shape blurred
     * by σ, 8 px down, at an opacity, both growing with the shorter side from 64 to 160 px (σ 3.3 to 20, 0.011 to 0.114,
     * half as much again in the dark), as measured over white. None while the glass has a shadow of its own.
     */
    private macShadow;
    /** macOS's cap on dark regular glass's luma: a little higher in a focused window. */
    private maxLuma;
    /** Whether macOS's cap on dark regular glass's brightness applies. */
    private capped;
    /**
     * The cap's table: from 0.5 + luma / 2 (in alpha), or from the luma (`luma`), to the share of the colour kept, at the
     * current strength.
     */
    private capTable;
    /** The frost, σ px: blurAmount's, and for macOS's glass (bevelMode 4) sized by the element as macOS sizes it. */
    private frost;
    /**
     * The frost's blur set to σ px, as Chromium blurs. In WebKit two nodes: two blurs (optics.ts, oddBlurs), or where its
     * blur can't be as narrow as Chromium's, Chromium's Gaussian as a convolution across and one down (gaussianTaps); a
     * node is swapped for the other kind where σ crosses over. True if it changed.
     */
    private frostTo;
    /** The shape changed (a container's members moved): draw it again now. */
    reshape(): void;
    private layout;
    /** Size the filters, and put the maps where they go: past the element by their margin. */
    private place;
    /**
     * In WebKit, its own outsets for the filter as it is now (outsets.ts), kept if they're the most yet: the region then
     * isn't moved again as the strength is tweened back. True if they grew (the region has to reach further).
     */
    private grewOutsets;
    /** The corner radii, and whether they're the element's own CSS ones (circular, in px). */
    private cornerRadii;
    /** Resolves once the map and light asked for so far are on screen. */
    whenDrawn(): Promise<void>;
    private drawing;
    private draw;
    /**
     * A free shape's light and shadow, as one image stretched over the element and past it (border-image-outset), so
     * the shadow can fall outside the box. Painted once, like a rounded rectangle's.
     */
    private drawFreeLight;
    /**
     * A shape's light, shadow and coverage, as images on the element (and its shadow layer), over the part of the box
     * the shape is in and its shadow's reach (positioned there; the rest has no glass). While the shape moves, at half
     * the resolution.
     */
    private drawFieldLight;
    private drawLight;
    /**
     * The light at the current strength: the image cross-faded with a transparent one of the same size (so a 9-slice
     * still lines up), which is only a change of style, every frame if need be.
     */
    private applyLight;
    private applyStrength;
    /**
     * Bending a copy of the page, each pass reads a map of its own, which says where each of the element's device pixels
     * reads: where Chromium's pass reads (reads.ts). A map is worked out for the scales it's drawn for, so while they
     * change (a tween of the strength) the last maps are read at scales changed as theirs have (now and then a pixel off),
     * and new ones are drawn once the scales have held for SETTLE ms.
     */
    private bendExactly;
    /**
     * A pass's map read in its tiles (reads.ts, exactMap): each tile a displacement of its own, cut to its part of the
     * element, of the source moved by the tile's middle shift (cut to as far as the tile reads), and the tiles merged in
     * the pass's place. One tile about no shift is the pass's own displacement.
     */
    private tile;
    private drawExactly;
    /** The key light's image for the shape, at a pixel per device pixel (it's measured in them), and where it goes. */
    private drawKeyLight;
    /**
     * Red's, green's and blue's shares of the lens's shift, across and down: 1, and with fringing macOS's (fringeShares):
     * Δ px further or short at the rim, falling off inward as the shift does.
     */
    private shares;
    private tweenBulge;
    private setPressed;
    private recolour;
    /**
     * The colour matrix, and the cap's table: from the luma in alpha, or bending a copy of the page from the luma's grey
     * (its own matrix: the alpha row's, twice over, less 1). True if any changed.
     */
    private applyColour;
    private bindPointer;
    destroy(): void;
}
