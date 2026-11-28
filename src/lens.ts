// One glass element: its filters, its maps, its light, and how it responds to the pointer.
//
// The bending is `backdrop-filter: url(#svg-filter)`: an feDisplacementMap there moves the pixels the compositor has
// already drawn behind the element, on the GPU. feDisplacementMap samples the nearest pixel, so where the rim squeezes
// the backdrop, the pixels turn to grain; the backdrop is smoothed first (a 3×3 kernel, or the frost blur when there
// is one). Smoothing before bending, not after, keeps the rim as crisp as liquidglass's.
//
// Chromium runs every node of every glass's filter again on every frame anything on the page changes, and a node read
// twice is computed twice (the filter graph is sent to the GPU process as a tree). Colour fringing bends each channel
// separately, three passes that all read the smoothed backdrop and the map; so with fringing there are two filters,
// chained: the first smooths the backdrop, and the second bends its output, which costs nothing to read again. The map
// is drawn in the second, once for each pass: since Chromium 158, a displacement whose map is read from the backdrop,
// or from the output of the filter before it, bends nothing (fe_displacement_map.cc).
//
// The map is one small image of the whole element: per axis, a value laid out linearly in distance from the edge,
// which stretching reproduces exactly, and a lookup table (feComponentTransfer) that turns it into the bevel's steep
// shift (see tableMap). It's drawn again when the element's size settles; while it's changing, the old one stretches.
// Light doesn't bend: Fresnel, specular and edge light are a border-image, painted once and kept.
import { gridField, roundedRect, signedDistance, squircle, type Field } from './field.ts';
import { fieldLight, keyLightImage, keyLightTable, lightImage, tableMap, type MapGrid, type Pixels, type RGBA } from './maps.ts';
import { blurSigma, boxShadow, clampRadii, colorMatrix, fringeShares, gaussianTaps, MAC_LENS_REACH, macFrost, macLensSize, macMaxLuma, oddBlurs, outlineShadow, tintGains, type Radii } from './optics.ts';
import { blurOnly, encodeTables, engine, filterDefs, zeroResidual, greyDataURL, mapNodes, predecode, setAttrs, svgEl, toDataURL } from './dom.ts';
import { chromiumShifts, exactMap, stretchMap, tableBytes, type ChromiumPass, type Greys, type Tile } from './reads.ts';
import { GlGlass, glSupported, isBackdropSource, sourceIdentity, watchSources, type BackdropSource, type GlFrame, type GlMap } from './webgl.ts';
import { Mirror } from './mirror.ts';
import { webkitOutsets } from './outsets.ts';
import { fromCss, fromData, MACOS_COLOUR, MACOS_COLOUR_ACTIVE, MACOS_SMALL_ACTIVE, MACOS_SMALL_DARK, resolve, type Environment, type GlassOptions } from './options.ts';

// Map pixels per CSS px: about this many pixels in a map (per-frame cost follows its bytes), between 0.08 and 0.5 per
// px. Small glass gets a finer map, which is cheap, and its corners are most of it. The switch lens (bevelMode 3) has
// no tables to keep a coarse map exact, and folds within 3 px of its edge: it gets a pixel per device pixel (at least
// 2 per px), from a larger budget (it's only ever small).
const MAP_PIXELS = 4096, FINE_MAP_PIXELS = 65536;
const mapScale = (w: number, h: number, moving: boolean, fine = false) =>
  Math.min(Math.max(Math.sqrt((fine ? FINE_MAP_PIXELS : MAP_PIXELS) / (w * h)), 0.08), fine ? Math.max(devicePixelRatio, 2) : 0.5) / (moving ? 2 : 1);
// macOS's blur fill: its radius (8) as a Gaussian here, px, and its opacity (see filled)
const MAC_FILL_SIGMA = 15.6, MAC_FILL_OPACITY = 0.675;
const fillAlpha = (s: number) => `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${+(MAC_FILL_OPACITY * s).toFixed(4)} 0`;
// How long a size has to hold before the map and light are drawn for it, ms.
const SETTLE = 120;
// What of an element's background its glass's layer paints instead, with glass inside it (see setNested)
const BACKGROUND = ['background-color', 'background-image', 'background-position', 'background-size', 'background-repeat', 'background-origin', 'background-clip'];
// Keeps the green channel only, and so on: the fringe's three passes are added up.
const KEEP = ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'];
/**
 * A map's down grey (0.5 ± ¼, see mapNodes) scaled by `k` about ½, which stands for no shift. It stays a grey: Chromium
 * turns a map whose channels differ into the display's colour space, mixing them.
 */
const downScale = (k: number) => {
  const q = +k.toFixed(5), o = +(0.5 * (1 - q)).toFixed(5);
  return `${q} 0 0 0 ${o}  0 ${q} 0 0 ${o}  0 0 ${q} 0 ${o}  0 0 0 1 0`;
};

/** Whether the backdrop is smoothed as macOS samples it at 2× (a device pixel is half a point or less). */
const pointSmoothing = () => (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) >= 1.75;

/** The smoothing's feConvolveMatrix: macOS's at 2× (see the filter), or the 3×3 binomial. */
function smoothKernel(point: boolean): Record<string, string | number> {
  if (!point) return { order: 3, kernelMatrix: '1 2 1 2 4 2 1 2 1', divisor: 16 };
  const k = [1, 3, 3, 1];
  // a pixel's taps from two up and left of it to one down and right: what each pixel of the backdrop spreads to is the
  // other way, centred half a pixel right and down of it
  return { order: 4, targetX: 2, targetY: 2, kernelMatrix: k.flatMap((a) => k.map((b) => a * b)).join(' '), divisor: 64 };
}

let nextId = 0;

/**
 * Whether glass is drawn by a shader, given a source: only when asked for (globalThis.LIQUID_GLASS_WEBGL = true).
 * Elsewhere the compositor bends it (Chromium), or the glass's filter bends a copy of the page (mirror.ts).
 */
const shaderHere = () => !!(globalThis as { LIQUID_GLASS_WEBGL?: boolean }).LIQUID_GLASS_WEBGL;

// what a page got wrong with a backdropSource, said once per source
const warned = new WeakSet<Element>(), warnedNames = new Set<string>();
function warnOnce(about: Element | string, ...message: unknown[]) {
  if (typeof about === 'string' ? warnedNames.has(about) : warned.has(about)) return;
  if (typeof about === 'string') warnedNames.add(about);
  else warned.add(about);
  console.warn('liquid-glass-electron:', ...message);
}
interface MapEntry { urls: string[]; rimPx: number; margin: number; rect: { x: number; y: number; w: number; h: number }; grid: MapGrid; tables: { down: string; across: string; cover: string }; gl?: GlMap; pixels?: Pixels }
const mapCache = new Map<string, MapEntry>();
// bending a copy of the page, the passes' own maps (reads.ts), by what they're drawn for: a few, they're big
const exactCache = new Map<string, { url: string; scale: number; tiles: Tile[] }[]>();
/**
 * A bending pass: its displacement, its source's move (Chromium) or its own map (a copy of the page), and which
 * channel it bends; reading its map in tiles, each tile's moved source and displacement, merged.
 */
interface Pass {
  node: SVGFEDisplacementMapElement;
  source: SVGFEOffsetElement | null;
  image: SVGFEImageElement | null;
  channel: number;
  map: number;
  tiles: { offset: SVGFEOffsetElement; node: SVGFEDisplacementMapElement; dx: number; dy: number }[];
  merge: SVGFEMergeElement | null;
}
// the key light's images (keyLightImage), by size, shape and scale: its pixels (for the shader) and a PNG of them
const keyCache = new Map<string, { pixels: Pixels; url: string }>();
const lightCache = new Map<string, { url: string; empty: string; slice: number; edge: number } | null>();
const remember = <K, V>(m: Map<K, V>, k: K, v: V) => {
  if (m.size > 200) m.delete(m.keys().next().value as K);
  m.set(k, v);
  return v;
};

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
  bounds(): { x: number; y: number; w: number; h: number };
  /** how many elements' worth of map pixels the shape gets (a container is one filter for all its members) */
  detail(): number;
}

export class Lens {
  readonly el: HTMLElement;
  readonly id = `lg${++nextId}`;
  options!: GlassOptions;
  private js: Partial<GlassOptions>;
  private host: LensHost;
  // the filters and the nodes that change
  private pre: SVGFilterElement | null = null;
  private main: SVGFilterElement | null = null;
  // the map (drawn for refraction 1: the shift is linear in it, so a scale stands for it); bending a copy of the page,
  // its pixels and its tables' bytes, which the passes' own maps are worked out from (see bendExactly)
  private maps: { images: SVGFEImageElement[]; tables: [SVGFEComponentTransferElement, SVGFEComponentTransferElement] | null; cover: SVGFEComponentTransferElement | null; rimPx: number; zero: { x: number; y: number }; source: { pixels: Pixels; across: Uint8Array; down: Uint8Array; cover: Uint8Array | null } | null }[] = [];
  private colour: SVGFEColorMatrixElement | null = null;
  // macOS's cap on dark glass's brightness: a table from the luma (in the colour's alpha) to how much it's dimmed;
  // bending a copy of the page, the luma as a grey of its own (see build)
  private capNode: SVGFEComponentTransferElement | null = null;
  private luma: SVGFEColorMatrixElement | null = null;
  // macOS's blur fill: the wider blur, and its opacity
  private fillBlur: SVGFEGaussianBlurElement | null = null;
  private fillAlpha: SVGFEColorMatrixElement | null = null;
  // the frost: a blur, or in WebKit two, or two convolutions (see frostTo)
  private blurNodes: (SVGFEGaussianBlurElement | SVGFEConvolveMatrixElement)[] = [];
  private mixNode: SVGFECompositeElement | null = null;
  // the surface (GlassOptions.surface): its image, and the composites that apply its gain and offset
  private surface: { images: [SVGFEImageElement, SVGFEImageElement]; gain: SVGFECompositeElement; offset: SVGFECompositeElement } | null = null;
  // macOS's key light (GlassOptions.keyLight): its image, the table of how strong it is by the glass's level, and the
  // image's pixels for the shader
  private key: { image: SVGFEImageElement; table: SVGFEComponentTransferElement } | null = null;
  private keyPixels: Pixels | null = null;
  private keyKey = '';
  // what backdrop-filter is while there's glass, and the filter's structure (rebuilt only when it changes)
  private filterCss = 'none';
  private structure = '';
  private following = 0;
  private lightUrl: { url: string; empty: string; shadow?: string; mask?: string; box?: { x: number; y: number; w: number; h: number }; slice?: number; edge?: number; field?: boolean; free?: number } | null = null;
  // the bending passes: one, or with fringing red's, green's and blue's (`channel` 0, 1, 2); each with its source's move,
  // or, bending a copy of the page, its own map, read in tiles where it has them (see tile)
  private passes: Pass[] = [];
  // with fringing, red's and blue's maps (see applyStrength)
  private fringeMaps: SVGFEColorMatrixElement[] = [];
  private bends = false;
  // Where backdrop-filter can't bend (Safari, Firefox) and the page names what's behind the glass
  // (GlassOptions.backdropSource): a shader draws the glass on a canvas behind the glass's layer (webgl.ts). The
  // filter's nodes are still made, as what holds the glass's state, but never put in the document.
  private gl: GlGlass | null = null;
  private glMap: GlMap | null = null;
  // the source now (looked up with every refresh: a selector's match may be another element, or one at last)
  private glNow: BackdropSource | null = null;
  // Where backdrop-filter can't bend and no shader is asked for: the filter, as a CSS filter, over a copy of the page
  // behind the glass, on a layer under the glass's own (mirror.ts)
  private mirror: Mirror | null = null;
  // a source that couldn't be read, and what it showed then: not tried again until it shows something else
  private glFailed: { el: BackdropSource; as: string } | null = null;
  private unwatch: (() => void) | null = null;
  // geometry and the current map
  private w = 0;
  private h = 0;
  private radii: Radii = [0, 0, 0, 0];
  private margin = 0;
  // where the map is, in the element's px (relative to the shape's part of the box), and the grid a group drew it on
  private mapRect: { x: number; y: number; w: number; h: number } | null = null;
  private mapGrid: MapGrid | null = null;
  private grid: MapGrid | null = null;
  // how far past the edge the rim samples the backdrop, px: the filters reach that far
  private reach = 0;
  // bending a copy of the page, how far past the element the filter reaches: what each pass's own map reads past it,
  // added up (see place()); and in WebKit, its own outsets for the filter, the most yet (see grewOutsets)
  private outsets = 0;
  private wkOutsets = 0;
  // bending a copy of the page: the map's greys at each device pixel; the passes' own maps' key, and what those shown
  // were drawn for (see bendExactly)
  private greys: { key: string; greys: Greys } | null = null;
  private exactKey = '';
  private exactShown: { sized: string; passes: ChromiumPass[]; scales: number[] } | null = null;
  private exactTimer = 0;
  private region = { x: 0, y: 0, w: 0, h: 0 };
  private mapKey = '';
  private lightKey = '';
  private settleTimer = 0;
  // the pointer
  private bulge = 1;
  private tween = 0;
  private hover = false;
  private pressed = false;
  private flat = false;
  private saved: Record<string, string> = {};
  private off: (() => void)[] = [];

  private shape: ShapeSource | null;

  constructor(el: HTMLElement, js: Partial<GlassOptions>, host: LensHost, shape: ShapeSource | null = null) {
    this.el = el;
    this.js = js;
    this.host = host;
    this.shape = shape;
    el.dataset.liquidGlass = this.id;
    for (const p of ['backdrop-filter', 'border-image', 'border-style', 'border-width', 'border-radius', 'scale', 'translate', 'transition']) this.saved[p] = el.style.getPropertyValue(p);
    // a CSS transition or animation of a --glass-* property: followed a frame at a time
    const start = (e: Event) => {
      if (e.target !== el) return;
      if (e instanceof TransitionEvent && !e.propertyName.startsWith('--glass')) return;
      this.follow();
    };
    el.addEventListener('transitionrun', start);
    el.addEventListener('animationstart', start);
    this.unlisten = () => {
      el.removeEventListener('transitionrun', start);
      el.removeEventListener('animationstart', start);
    };
    this.refresh();
  }

  private unlisten: () => void;

  /**
   * Read the options again (CSS custom properties, data attributes, `js` on top). Only a change to the filter's
   * structure rebuilds it; strength, refraction, fringe, frost, colour, light and shadow are attributes and styles, cheap
   * enough to change every frame.
   */
  refresh(js?: Partial<GlassOptions>) {
    if (js) this.js = { ...this.js, ...js };
    const prev = this.options;
    this.options = resolve([fromCss(getComputedStyle(this.el)), fromData(this.el), this.js], this.host.env());
    this.glNow = this.glSource();
    // while a source is named where a shader would draw it: told when the document may have another for the name
    const watch = !!this.options.backdropSource && !this.shape && shaderHere();
    if (watch && !this.unwatch) {
      this.unwatch = watchSources(() => {
        if (this.glSource() !== this.glNow) this.refresh();
      });
    } else if (!watch) {
      this.unwatch?.();
      this.unwatch = null;
    }
    const structure = this.structureKey();
    if (!prev || structure !== this.structure) {
      this.structure = structure;
      this.build();
      // a shader's glass paints on a canvas behind the glass's layer, as glass with glass inside it paints on one
      this.setLayered(this.nested || !!this.gl || !!this.mirror);
      if (this.gl && this.gl.canvas.parentElement !== this.el) this.el.prepend(this.gl.canvas);
      if (this.mirror && this.mirror.clip.parentElement !== this.el) this.el.prepend(this.mirror.clip);
      this.measure();
      this.bindPointer();
      this.changed();
      return;
    }
    this.live();
    const pointer = (o: GlassOptions) => [o.floating, o.button, o.interactive, o.press].join();
    if (pointer(prev) !== pointer(this.options)) this.bindPointer();
    this.changed();
  }

  // ---------------------------------------------------------------- groups (glassGroup)

  /** Set by a group: called whenever what the filter draws may have changed. */
  onChange: (() => void) | null = null;
  /** Counts the changes, so a group can tell whether anything changed since it last looked. */
  version = 0;
  // while a group draws this element's glass, the element's own backdrop-filter is off
  private batched = false;
  private wanted = 'none';

  private changed() {
    this.version++;
    this.gl?.invalidate();
    this.onChange?.();
  }

  private setBackdrop(v: string) {
    this.wanted = v;
    let css = this.batched ? 'none' : v;
    // where the compositor can't bend, the filter goes on the copy of the page behind the glass instead
    if (this.mirror) {
      this.mirror.setFilter(css);
      css = 'none';
    }
    if (this.paint.style.getPropertyValue('backdrop-filter') !== css) this.paint.style.setProperty('backdrop-filter', css);
  }

  // ---------------------------------------------------------------- glass inside glass

  // With glass inside it, this glass paints on a layer behind its content (see setNested); otherwise on the element.
  private layer: HTMLDivElement | null = null;
  private layerSaved: Record<string, string> = {};
  private get paint(): HTMLElement {
    return this.layer ?? this.el;
  }

  /**
   * Glass with glass inside it, or none any more. An element with a backdrop filter is its descendants' backdrop root:
   * glass inside it would see only what the element paints, not what's behind it. So with glass inside, this glass's
   * own painting (the bending, its light and shadow, and the element's background over them) goes on a layer behind
   * its content: a child at z-index -1, in the element made a stacking context (positioned, z-index 0, which paints
   * where its backdrop filter had it paint). The element is then no backdrop root, and the glass inside sees through
   * this one as it would through Apple's: what's behind, bent and frosted, this glass's light, and what's on it.
   */
  setNested(on: boolean) {
    this.nested = on;
    this.setLayered(on || !!this.gl || !!this.mirror);
  }

  private nested = false;

  /**
   * The glass's own painting on a layer behind its content (see setNested), or on the element again. A container's
   * glass (an element of its own already) only moves its light onto a layer, over the copy of the page (mirror.ts).
   */
  private setLayered(on: boolean) {
    if (on === !!this.layer) return;
    const el = this.el;
    if (this.shape) {
      if (on) {
        this.layer = document.createElement('div');
        this.layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;margin:0;padding:0;';
        el.append(this.layer);
        el.style.removeProperty('background-image');
      } else {
        this.layer!.remove();
        this.layer = null;
      }
      this.applyLight();
      return;
    }
    const own = ['position', 'z-index', 'border-image', ...BACKGROUND];
    if (on) {
      const cs = getComputedStyle(el);
      for (const p of own) this.layerSaved[p] = el.style.getPropertyValue(p);
      const layer = document.createElement('div');
      layer.setAttribute('aria-hidden', 'true');
      layer.dataset.lgLayer = 'glass';
      layer.style.cssText = 'position:absolute;z-index:-1;pointer-events:none;margin:0;padding:0;box-sizing:border-box;border-radius:inherit;box-shadow:var(--lg-shadow, none);';
      // over the element's border box (the layer is placed in its padding box)
      layer.style.inset = ['Top', 'Right', 'Bottom', 'Left'].map((s) => `${-(parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`)) || 0)}px`).join(' ');
      // the element's own background, as it is now, over the glass as before (painted by the element, it would be
      // under the layer, and bent)
      if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || (cs.backgroundImage !== 'none' && !el.hasAttribute('data-lg-interactive'))) {
        for (const p of BACKGROUND) layer.style.setProperty(p, cs.getPropertyValue(p));
        el.style.setProperty('background-color', 'transparent');
        el.style.setProperty('background-image', 'none');
      }
      if (cs.position === 'static') el.style.position = 'relative';
      if (cs.zIndex === 'auto') el.style.zIndex = '0';
      el.prepend(layer);
      this.layer = layer;
      el.toggleAttribute('data-lg-layered', true);
      // the element's own filter and border are as the page has them; a border it has isn't drawn, as on glass
      el.style.setProperty('backdrop-filter', this.saved['backdrop-filter'] || '');
      for (const p of ['border-style', 'border-width']) el.style.setProperty(p, this.saved[p] || '');
      if (cs.borderTopStyle !== 'none') el.style.setProperty('border-image', 'linear-gradient(transparent, transparent) 1');
      else el.style.setProperty('border-image', this.saved['border-image'] || '');
    } else {
      this.layer!.remove();
      this.layer = null;
      el.removeAttribute('data-lg-layered');
      for (const p of own) {
        if (this.layerSaved[p]) el.style.setProperty(p, this.layerSaved[p]);
        else el.style.removeProperty(p);
      }
    }
    this.setBackdrop(this.wanted);
    this.applyLight();
    this.changed();
  }

  /** A group draws (true) or stops drawing (false) this element's glass: its own filter goes off or back on, at once. */
  setBatched(on: boolean) {
    if (on === this.batched) return;
    this.batched = on;
    this.setBackdrop(this.wanted);
  }

  /**
   * What a group needs to draw this element's glass in a filter of its own, or null if it can't: glass that doesn't
   * bend, a free shape, a dome's per-channel maps, noise (it's in the filter's coordinates), CSS filters in front, a
   * surface (images in the element's box), glass with glass inside (it paints on a layer of its own), or no map yet.
   * `key`: the key light's image and its pixels, which the group draws over its own layer for each member.
   * `filters` are the element's own filter elements (the group copies them), `images` its map's (a grey per channel),
   * `margin` how far the filters reach past it (and `right`, past its right side, which can be further).
   */
  batchSource(): { filters: SVGFilterElement[]; images: SVGFEImageElement[]; tables: [SVGFEComponentTransferElement, SVGFEComponentTransferElement]; margin: number; right: number; grid: MapGrid; mapMargin: number; key: { image: SVGFEImageElement; pixels: Pixels } | null } | null {
    const o = this.options;
    if (!this.bends || this.gl || this.mirror || this.isFree() || this.shape || this.layer || o.surface || o.backdrop || o.distortion > 0 || this.amount() <= 0 || !this.main) return null;
    if (this.keyed() && (!this.key || !this.keyPixels)) return null;
    const map = this.maps[0];
    if (!map.tables || !map.images[0].getAttribute('href') || !map.rimPx || !this.mapGrid) return null;
    const first = this.pre ?? this.main;
    return {
      filters: this.pre ? [this.pre, this.main] : [this.main],
      images: map.images, tables: map.tables,
      key: this.key && this.keyPixels ? { image: this.key.image, pixels: this.keyPixels } : null,
      margin: -Number(first.getAttribute('x')),
      right: Number(first.getAttribute('width')) - this.w + Number(first.getAttribute('x')),
      grid: this.mapGrid, mapMargin: this.margin,
    };
  }

  /** Whether the glass bends. */
  private bendsNow() {
    const o = this.options;
    return !blurOnly() && o.refraction > 0 && o.variant !== 'identity';
  }

  /** What, in the options, decides which filter nodes there are. */
  private structureKey() {
    const o = this.options;
    const gl = !!this.glNow;
    return [this.bendsNow(), gl, o.backdrop, !!o.surface, o.chromAberration > 0, o.chromAberration > 0 && this.mixesColour(), o.bevelMode, o.blurAmount > 0, o.smooth && (pointSmoothing() ? 'point' : 'pixel'), o.distortion > 0, o.opacity < 1, o.variant === 'identity', o.magnify, this.isFree(), this.capped(), this.filled() ? (this.host.env().dark ? 'darken' : 'lighten') : '', this.keyed()].join();
  }

  /**
   * The element a shader bends as this glass's backdrop, or null: the compositor bends what's behind (Chromium), no
   * source is named, nothing matches its selector (yet), it isn't an image, a video or a canvas, or it can't be read.
   * globalThis.LIQUID_GLASS_WEBGL = true draws with the shader in Chromium too (to see or test it there).
   */
  private glSource(): BackdropSource | null {
    const named = this.options.backdropSource;
    if (!named || this.shape || !shaderHere()) return null;
    let el: Element | null = null;
    if (typeof named === 'string') {
      try {
        el = document.querySelector(named);
      } catch {
        warnOnce(named, `backdropSource: "${named}" is not a selector; the glass is a plain blur`);
      }
    } else el = named;
    if (!isBackdropSource(el)) {
      if (el) warnOnce(el, 'backdropSource must be an <img>, <video> or <canvas>; the glass is a plain blur over', el);
      return null;
    }
    if (this.glFailed?.el === el && this.glFailed.as === sourceIdentity(el)) return null;
    return glSupported() ? el : null;
  }

  /** What the shader draws now (see GlFrame), or null: no glass, or its map isn't drawn yet. */
  private glFrame(): GlFrame | null {
    const o = this.options, s = this.amount(), { w, h } = this;
    if (!this.bends || s <= 0 || !w || !h || !this.passes.length || !this.glMap) return null;
    // the shift's share, as applyStrength gives the filter's passes
    const full = Math.max(this.bulge, 1) * o.refraction, k = full * s * Math.min(this.bulge, 1), shares = this.shares(full);
    // where the map is: as place() puts the filter's
    const r = this.region.w ? this.region : { x: 0, y: 0, w, h }, m = this.margin;
    const rect = this.mapRect ?? { x: -m, y: -m, w: r.w + 2 * m, h: r.h + 2 * m };
    const frosted = o.blurAmount > 0;
    return {
      w, h,
      map: this.glMap,
      mapRect: { x: r.x + rect.x, y: r.y + rect.y, w: rect.w, h: rect.h },
      kx: [0, 1, 2].map((c) => k * shares[c].x) as [number, number, number],
      ky: [0, 1, 2].map((c) => k * shares[c].y) as [number, number, number],
      reach: this.reach,
      sigma: frosted ? this.frost() * s : 0,
      fill: this.filled() ? { sigma: MAC_FILL_SIGMA * s, alpha: MAC_FILL_OPACITY * s, darken: this.host.env().dark } : null,
      smooth: !frosted && o.smooth,
      matrix: this.matrix(),
      cap: this.capped() ? 1 + (this.maxLuma() - 1) * s : null,
      opacity: o.opacity,
      surface: o.surface ? { urls: o.surface, strength: s } : null,
      key: this.keyed() && this.keyPixels ? { pixels: this.keyPixels, table: this.keyTable() } : null,
      cover: this.isFree(),
      wideGamut: this.host.env().wideGamut !== false,
    };
  }

  /** A shape the element's own (rounded) box can't clip: the filter masks itself, and light and shadow are an image. */
  private isFree() {
    const o = this.options;
    return !this.shape && (o.shape === 'squircle' || (o.shape === 'path' && !!o.path));
  }

  /** A free shape's field, for the element's size. */
  private freeField(w: number, h: number): Field {
    const o = this.options;
    if (o.shape === 'squircle') return squircle(w, h, o.cornerRadius ?? (parseFloat(getComputedStyle(this.el).borderTopLeftRadius) || Math.min(w, h) / 4));
    return pathField(o.path!, o.pathBox, w, h);
  }

  /** Apply what changed without rebuilding: matrix, blur, fringe, strength, backdrop, light, shadow, size. */
  private live() {
    const o = this.options, s = this.amount();
    if (!this.bends) {
      this.setBackdrop(o.variant === 'identity' || s <= 0 ? 'none' : this.cssBackdrop());
    } else {
      this.recolour();
      this.frostTo(this.frost() * s);
      this.fillBlur?.setAttribute('stdDeviation', (MAC_FILL_SIGMA * s).toFixed(2));
      this.fillAlpha?.setAttribute('values', fillAlpha(s));
      this.mixNode?.setAttribute('k2', String(o.opacity));
      this.mixNode?.setAttribute('k3', String(1 - o.opacity));
      this.applySurface();
      this.key?.table.childNodes.forEach((f) => (f as Element).setAttribute('tableValues', this.keyTable().join(' ')));
      this.applyStrength();
      this.setBackdrop(s > 0 ? this.filterCss : 'none');
      if (this.gl && this.glNow) this.gl.setSource(this.glNow);
    }
    this.layout(true);
  }

  /** The surface's images and, at strength s, its gain and offset: a gain of 1 − s·(1 − g), an offset of s·(o − ½). */
  private applySurface() {
    const n = this.surface;
    if (!n) return;
    const s = this.amount();
    n.images.forEach((image, i) => {
      const url = this.options.surface?.[i] ?? '';
      if (image.getAttribute('href') !== url) image.setAttribute('href', url);
    });
    // (k4 nudged where a browser truncates: dom.ts, engine)
    const nudge = engine().nudge;
    setAttrs(n.gain, { k1: +s.toFixed(4), k2: +(1 - s).toFixed(4), ...(nudge ? { k4: +nudge.toFixed(6) } : {}) });
    setAttrs(n.offset, { k2: 1, k3: +s.toFixed(4), k4: nudge ? +(-s / 2 + nudge).toFixed(6) : +(-s / 2).toFixed(4) });
  }

  /** Whether there's macOS's key light. */
  private keyed() {
    return (this.options.keyLight ?? 0) > 0;
  }

  /** The key light's table at the current strength: clear glass's by its level, any other's the same throughout. */
  private keyTable() {
    return keyLightTable(this.options.variant === 'clear', (this.options.keyLight ?? 0) * this.amount());
  }

  /** The strength, 0..1. */
  private amount() {
    return Math.min(Math.max(this.options.strength, 0), 1);
  }

  /** Follow running transitions and animations of --glass-* properties on the element, a frame at a time. */
  private follow() {
    if (this.following) return;
    const tick = () => {
      this.refresh();
      const running = this.el.getAnimations().some((a) => a.playState === 'running');
      this.following = running ? requestAnimationFrame(tick) : 0;
    };
    this.following = requestAnimationFrame(tick);
  }

  /** The frost and colour as CSS functions, scaled by the strength (glass that doesn't bend, and other browsers). */
  private cssBackdrop() {
    const o = this.options, s = this.amount(), sigma = this.frost() * s;
    const fns = [o.backdrop ?? '', sigma > 0.01 ? `blur(${sigma.toFixed(2)}px)` : '', `saturate(${1 + o.saturation * s})`, `brightness(${(1 + ((1 + o.baseBrightness) * (1 + o.brightness) - 1) * s).toFixed(3)})`];
    const m = Array.isArray(o.colorMatrix) ? o.colorMatrix : null;
    if (m) {
      // the colour matrix as near as CSS's functions get: its gain and offset for greys (contrast, then brightness:
      // b·(c·(x − ½) + ½)) and its saturation (a CSS saturate matrix's trace is 1 + 2s, times the gain)
      const g = (m[0] + m[1] + m[2] + m[4] + m[5] + m[6] + m[8] + m[9] + m[10]) / 3, off = (m[3] + m[7] + m[11]) / 3;
      const b = g + 2 * off, c = g / b, sat = ((m[0] + m[5] + m[10]) / g - 1) / 2;
      const mix = (v: number) => +(1 + (v - 1) * s).toFixed(3);
      fns.push(`saturate(${mix(sat)})`, `contrast(${mix(c)})`, `brightness(${mix(b)})`);
    }
    return fns.filter(Boolean).join(' ');
  }

  /** The border-box size, as the ResizeObserver reported it. */
  resize(w: number, h: number) {
    if (!w || !h || (Math.abs(w - this.w) < 0.01 && Math.abs(h - this.h) < 0.01)) return;
    this.w = w;
    this.h = h;
    // a group's grid was for the old size
    this.grid = null;
    this.layout(false);
  }

  /**
   * Draw the map on a group's grid (or its own again, with null): glass of the same size on one grid, whole map pixels
   * apart, shares one image in the group. The element draws that same map itself, so it looks the same in the group or
   * out of it. Resolves once it's on screen.
   */
  setGrid(grid: MapGrid | null): Promise<void> {
    const same = (a: MapGrid | null, b: MapGrid | null) => a === b || (!!a && !!b && (Object.keys(a) as (keyof MapGrid)[]).every((k) => Math.abs(a[k] - b[k]) < 1e-6));
    if (!same(grid, this.grid) && !same(grid, this.mapGrid) && !this.shape && !this.isFree()) {
      this.grid = grid;
      this.draw();
    }
    return this.whenDrawn();
  }

  private measure() {
    // the layout size, not the transformed one
    const r = this.el.getBoundingClientRect();
    this.w = this.el.offsetWidth || r.width;
    this.h = this.el.offsetHeight || r.height;
    this.layout(true);
  }

  // ---------------------------------------------------------------- the filters

  private build() {
    const o = this.options;
    this.pre?.remove();
    this.main?.remove();
    this.blurNodes = [];
    this.pre = this.main = this.colour = this.luma = this.mixNode = this.capNode = this.fillBlur = this.fillAlpha = this.surface = this.key = null;
    this.keyKey = '';
    this.maps = [];
    this.passes = [];
    this.fringeMaps = [];
    this.reach = this.outsets = this.wkOutsets = 0;
    this.exactKey = '';
    this.exactShown = null;
    clearTimeout(this.exactTimer);
    this.mapKey = '';
    const source = this.glNow;
    this.bends = this.bendsNow();
    if (!source || !this.bends) {
      this.gl?.destroy();
      this.gl = null;
      this.glMap = null;
    }
    // where the compositor can't bend (dom.ts: engine), the filter bends a copy of the page (mirror.ts)
    const mirrored = this.bends && !source && !engine().backdrop;
    if (!mirrored && this.mirror) {
      this.mirror.destroy();
      this.mirror = null;
    }
    if (mirrored) this.mirror ??= new Mirror(this.el);
    const sigma = this.frost();
    // (where a browser truncates what a convolution or an arithmetic composite works out, it's nudged to round as
    // Chromium does: dom.ts, engine)
    const rounded = (k: 'k4' | 'bias') => (engine().nudge ? { [k]: +engine().nudge.toFixed(6) } : {});

    if (!this.bends) {
      // No bending: the frost and colour as CSS functions.
      this.filterCss = o.variant === 'identity' ? 'none' : this.cssBackdrop();
      this.setBackdrop(this.amount() > 0 ? this.filterCss : 'none');
      return;
    }

    const region = { filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB', x: 0, y: 0, width: 1, height: 1 };
    const fringe = o.chromAberration > 0;
    // with fringing, the backdrop is smoothed in a filter of its own for the passes to read, where that pays (dom.ts:
    // engine)
    const chain = fringe && engine().backdrop;
    const first = svgEl('filter', { ...region, id: chain ? `${this.id}a` : this.id });
    const second = chain ? svgEl('filter', { ...region, id: this.id }) : first;

    // The backdrop: smoothing or frost, liquidglass's micro-noise, and colour. The colour comes last: Skia folds a
    // colour matrix into the next node that samples once per pixel (the bend, the merge), but in front of a kernel that
    // samples nine times it draws it on its own first. (Smoothing and colour are both linear: in this order they give
    // the same, but for rounding, and for the brightest pixels, which the matrix clips.)
    let src = 'SourceGraphic';
    // Frost of any amount is a Gaussian, so that a transition of it (to frost glass as it goes, say) never changes the
    // filter's structure, which costs a frame or more; none at all is the 3×3 smoothing.
    if (o.blurAmount > 0) {
      // (WebKit's boxes are odd: a second node there makes up for it, see frostTo. Past the copy of the page, which
      // ends where Chromium's backdrop does, Chromium's blur takes nothing, and WebKit's would carry the copy's edge on:
      // there, no edge mode)
      const edgeMode = mirrored ? 'none' : 'duplicate';
      this.blurNodes = (engine().oddBlur ? ['smooth1', 'smooth'] : ['smooth']).map((result, i) => svgEl('feGaussianBlur', { in: i ? 'smooth1' : src, edgeMode, result }));
      first.append(...this.blurNodes);
      this.frostTo(sigma * this.amount());
      if (this.filled()) {
        // macOS's blur fill (regular glass): a wider blur of the backdrop, laid over the frost at 0.675 by darken in
        // the dark, lighten in the light (its glassBackground's inputBlurFill*). With the wider blur's alpha at that
        // opacity, one blend is the mix: (1 − a) × frost + a × min(frost, wide) (or max).
        this.fillBlur = svgEl('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: (MAC_FILL_SIGMA * this.amount()).toFixed(2), edgeMode, result: 'wide0' });
        this.fillAlpha = svgEl('feColorMatrix', { in: 'wide0', type: 'matrix', values: fillAlpha(this.amount()), result: 'wide' });
        first.append(this.fillBlur, this.fillAlpha, svgEl('feBlend', { in: 'wide', in2: 'smooth', mode: this.host.env().dark ? 'darken' : 'lighten', result: 'filled' }));
        src = 'filled';
      } else {
        src = 'smooth';
      }
    } else if (o.smooth) {
      // The bend reads the backdrop at the nearest pixel, so it's smoothed first. macOS's glass bends a copy of its
      // backdrop at one sample per point (the mean of the device pixels in it), read between samples: at 2× that's a
      // pixel spread 1 3 3 1 each way, half a pixel right and down, which a 4×4 kernel is (at 1×, the backdrop as it is,
      // which bent at the nearest pixel would be grain: the 3×3 binomial, σ ≈ 0.7 px). One pass either way (a Gaussian
      // takes two). Its edge is left transparent: duplicating it makes Skia draw the backdrop once more first, to clamp
      // it, every frame. The bend reads that far out only for a few corner pixels of glass without fringing, which
      // change by 16/255 at most. (Firefox spaces a kernel's taps a CSS px apart, Chromium and WebKit a device pixel:
      // bending a copy of the page, they're set a device pixel apart, which WebKit ignores.)
      const unit: Record<string, number> = mirrored ? { kernelUnitLength: +(1 / (devicePixelRatio || 1)).toFixed(4) } : {};
      first.append(svgEl('feConvolveMatrix', { in: src, ...smoothKernel(pointSmoothing()), ...unit, ...rounded('bias'), edgeMode: 'none', preserveAlpha: 'true', result: 'smooth' }));
      src = 'smooth';
    }
    if (o.distortion > 0) {
      // each sample moved by up to ±2 × distortion px at random, as liquidglass's hash does: noise fine enough to
      // differ from pixel to pixel, and strong enough that its spread matches
      first.append(
        svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: 1.6, numOctaves: 1, seed: 7, result: 'noise0' }),
        svgEl('feColorMatrix', { in: 'noise0', type: 'matrix', values: '1 0 0 0 0  0 1 0 0 0  0 0 0 0 0.5  0 0 0 0 1', result: 'noise' }),
        svgEl('feDisplacementMap', { in: src, in2: 'noise', scale: (o.distortion * 14).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: 'grain' }),
      );
      src = 'grain';
    }
    const colourInto = (filter: SVGFilterElement, input: string) => {
      this.colour = svgEl('feColorMatrix', { in: input, type: 'matrix', result: 'coloured' });
      filter.append(this.colour);
      if (this.capped()) {
        // macOS keeps dark glass from getting bright, by the luma, keeping the hue: the colour matrix puts 0.5 + luma / 2
        // in alpha (never so small that the colour, premultiplied by it, loses its precision), a table turns that into
        // how much to dim, min(1, cap / luma), and laid over black the colour is multiplied by it. Skia folds the matrix
        // and the table into one colour filter, drawn with the composite. Bending a copy of the page, the luma is a grey
        // of its own, the table makes it the share kept, and the colour is multiplied by that, all opaque: Firefox holds
        // a colour matrix's factors to 1/128 and the colour premultiplied by alpha to a byte, which on dark glass came
        // out 1.7 levels bright.
        if (mirrored) {
          this.luma = svgEl('feColorMatrix', { in: input, type: 'matrix', result: 'luma' });
          this.capNode = svgEl('feComponentTransfer', { in: 'luma', result: 'dimmed' }, ...(['feFuncR', 'feFuncG', 'feFuncB'] as const).map((f) => svgEl(f, { type: 'table' })));
          filter.append(this.luma, this.capNode, svgEl('feBlend', { in: 'coloured', in2: 'dimmed', mode: 'multiply', result: 'capped0' }));
        } else {
          this.capNode = svgEl('feComponentTransfer', { in: 'coloured', result: 'dimmed' }, svgEl('feFuncA', { type: 'table' }));
          filter.append(this.capNode, svgEl('feFlood', { 'flood-color': '#000', 'flood-opacity': 1, result: 'black' }),
            svgEl('feComposite', { in: 'dimmed', in2: 'black', operator: 'over', result: 'capped0' }));
        }
        // where the backdrop is transparent (a transparent or vibrant window's), the glass stays so
        filter.append(svgEl('feComposite', { in: 'capped0', in2: 'SourceGraphic', operator: 'in', result: 'capped' }));
      }
      this.applyColour();
      return this.capped() ? 'capped' : 'coloured';
    };
    // macOS colours its glass after the fringe has moved the channels apart, so a colour that mixes them (saturation,
    // macOS's own matrix) widens the fringe: then the colour comes after the bend. Otherwise it's the same either way,
    // and here is cheaper.
    const late = fringe && this.mixesColour();
    if (!late) src = colourInto(first, src);
    // chained, filter 2 bends filter 1's output
    if (chain) src = 'SourceGraphic';

    // The map: the image and its lookup tables, in the filter that bends. Where the glass bends a copy of the page,
    // each pass reads a map of its own instead, drawn for it, with a free shape's coverage in blue (see bendExactly).
    if (mirrored) {
      this.maps.push({ images: [], tables: null, cover: null, rimPx: 0, zero: { x: 0, y: 0 }, source: null });
    } else {
      const { images, nodes, tables, cover } = mapNodes('map0raw', 'map0', this.isFree() ? 3 : 2);
      second.append(...nodes);
      this.maps.push({ images, tables, cover, rimPx: 0, zero: { x: 0, y: 0 }, source: null });
    }

    // a displacement, and its source moved by the quarter of its scale that the map's across channel starts from (see
    // mapNodes), and by what its "no shift" reads as (zeroResidual); or, bending a copy of the page, its own map (R
    // down, G across)
    const pass = (result: string, channel: number, map: string) => {
      if (mirrored) {
        const image = svgEl('feImage', { preserveAspectRatio: 'none', x: 0, y: 0, width: 1, height: 1, result: `${result}map` });
        const node = svgEl('feDisplacementMap', { in: src, in2: `${result}map`, xChannelSelector: 'G', yChannelSelector: 'R', result });
        this.passes.push({ node, source: null, image, channel, map: 0, tiles: [], merge: null });
        return [image, node];
      }
      const source = svgEl('feOffset', { in: src, dx: 0, dy: 0, result: `${result}in` });
      const node = svgEl('feDisplacementMap', { in: `${result}in`, in2: map, xChannelSelector: 'A', yChannelSelector: 'R', result });
      this.passes.push({ node, source, image: null, channel, map: 0, tiles: [], merge: null });
      return [source, node];
    };
    if (fringe) {
      // macOS's fringe (see FRINGE): each channel is bent by its own amount along the lens's shift, blue the furthest
      // across and red the furthest down, then they're added up (an additive blend, the cheapest way Chromium has to add
      // two images). What macOS adds and takes off falls off from the rim as the lens's shift does, so red's and blue's
      // maps are the lens's, their down greys scaled (see applyStrength) from its down table's while it's opaque (scaled
      // once it's joined, under alpha, a byte of it would be up to two of the shift), and joined with its across.
      if (!mirrored) this.fringeMaps = ['mapr', 'mapb'].map((m) => svgEl('feColorMatrix', { in: 'map0raw_y', type: 'matrix', values: downScale(1), result: `${m}_d` }));
      this.fringeMaps.forEach((n, i) => second.append(n, svgEl('feComposite', { in: n.getAttribute('result')!, in2: 'map0_a', operator: 'in', result: ['mapr', 'mapb'][i] })));
      ['r', 'g', 'b'].forEach((ch, k) => second.append(...pass(`${ch}0`, k, ['mapr', 'map0', 'mapb'][k]),
        svgEl('feColorMatrix', { in: `${ch}0`, type: 'matrix', values: KEEP[k], result: ch })));
      // (WebKit and Firefox have no lighter: there, the same sum as arithmetic)
      const add: Record<string, string | number> = engine().backdrop ? { operator: 'lighter' } : { operator: 'arithmetic', k2: 1, k3: 1 };
      second.append(svgEl('feComposite', { in: 'r', in2: 'g', ...add, result: 'rg' }),
        svgEl('feComposite', { in: 'rg', in2: 'b', ...add, result: 'bent' }));
    } else {
      second.append(...pass('bent', 1, 'map0'));
    }
    if (mirrored && this.isFree()) second.append(svgEl('feColorMatrix', { in: this.passes[0].image!.getAttribute('result')!, type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'map0_cover' }));
    if (o.opacity < 1) {
      // less glass: a mix with the (smoothed, coloured) backdrop
      this.mixNode = svgEl('feComposite', { in: 'bent', in2: src, operator: 'arithmetic', k2: o.opacity, k3: 1 - o.opacity, ...rounded('k4'), result: 'mixed' });
      second.append(this.mixNode);
    }
    let out = this.mixNode ? 'mixed' : 'bent';
    if (late) out = colourInto(second, out);
    if (o.surface) {
      // The surface: the glass times one image, plus the other less ½ (see GlassOptions.surface), clipped as
      // compositing clips. They're greys, as the maps are: colour management (sRGB to the display's gamut) would mix a
      // colour's channels. Where the backdrop is transparent (a transparent window's), it stays so.
      const images = (['gain', 'offset'] as const).map((result, i) => svgEl('feImage', { href: o.surface![i], preserveAspectRatio: 'none', result })) as [SVGFEImageElement, SVGFEImageElement];
      const gain = svgEl('feComposite', { in: out, in2: 'gain', operator: 'arithmetic', result: 'gained' });
      const offset = svgEl('feComposite', { in: 'gained', in2: 'offset', operator: 'arithmetic', result: 'surfaced0' });
      second.append(images[0], gain, images[1], offset, svgEl('feComposite', { in: 'surfaced0', in2: out, operator: 'in', result: 'surfaced' }));
      this.surface = { images, gain, offset };
      this.applySurface();
      out = 'surfaced';
    }
    if (this.keyed()) {
      // macOS's key light: its image (how much of it, by place) times how strong it is at the glass's level (a table of
      // the glass's colour), added to it. Where the backdrop is transparent the table's colour is too, and nothing's
      // added. The image is a grey, as the maps are (colour management would mix a colour's channels).
      const image = svgEl('feImage', { preserveAspectRatio: 'none', x: 0, y: 0, width: 1, height: 1, result: 'keylight' });
      const table = svgEl('feComponentTransfer', { in: out, result: 'keyd' },
        ...(['feFuncR', 'feFuncG', 'feFuncB'] as const).map((f) => svgEl(f, { type: 'table', tableValues: this.keyTable().join(' ') })));
      second.append(image, table, svgEl('feComposite', { in: 'keyd', in2: 'keylight', operator: 'arithmetic', k1: 1, ...rounded('k4'), result: 'keym' }),
        svgEl('feComposite', { in: out, in2: 'keym', operator: 'arithmetic', k2: 1, k3: 1, result: 'keyed' }));
      this.key = { image, table };
      out = 'keyed';
    }
    if (this.isFree()) {
      // the shape: the map's blue channel is the distance to its edge, its table turned it into coverage; as alpha, it
      // cuts the glass to the shape (the backdrop shows through outside it, as if there were no element)
      second.append(svgEl('feComposite', { in: out, in2: 'map0_cover', operator: 'in' }));
    }

    if (source) {
      // the shader's glass: the nodes above stay out of the document
      this.pre = chain ? first : null;
      this.main = second;
      this.filterCss = 'none';
      this.gl ??= new GlGlass({
        el: this.el,
        frame: () => this.glFrame(),
        // the source can't be read: the plain blur instead, until the source shows something else
        failed: () => {
          const el = this.glNow;
          if (el) {
            this.glFailed = { el, as: sourceIdentity(el) };
            warnOnce(el, 'backdropSource can\'t be read (another origin: it needs CORS headers and crossorigin="anonymous"); the glass is a plain blur over', el);
          }
          this.refresh();
        },
        fallback: () => (this.options.variant === 'identity' || this.amount() <= 0 ? 'none' : this.cssBackdrop()),
      }, source);
      this.gl.setSource(source);
      this.setBackdrop('none');
      return;
    }
    const defs = filterDefs();
    if (chain) {
      defs.append(first, second);
      this.pre = first;
      this.main = second;
      this.filterCss = `url(#${first.id}) url(#${second.id})`;
    } else {
      defs.append(first);
      this.main = first;
      this.filterCss = `url(#${first.id})`;
    }
    if (o.backdrop) this.filterCss = `${o.backdrop} ${this.filterCss}`;
    // at strength 0 there's no filter at all, so glass that's off costs nothing
    this.setBackdrop(this.amount() > 0 ? this.filterCss : 'none');
  }

  /**
   * The colour matrix: saturation, brightness (baseBrightness, 6% as liquidglass's glass is, plus a button's hover) and
   * tint, after `colorMatrix` if there is one; with macOS's cap on brightness, the luma in alpha too (see build).
   */
  private matrix() {
    const o = this.options;
    const gains = tintGains(o.tintStrength, o.tint ? tintRgb(o.tint) : undefined);
    const hover = this.hover && o.button && !this.pressed ? 0.2 : 0;
    let m = colorMatrix(o.saturation, (1 + o.brightness + hover) * (1 + o.baseBrightness) - 1, gains);
    let base = Array.isArray(o.colorMatrix) ? o.colorMatrix : null;
    const env = this.host.env(), gamut = env.wideGamut === false ? 'srgb' : 'p3';
    const active = MACOS_COLOUR_ACTIVE.regular[gamut], sizeOf = (lo: number, hi: number) => Math.min(Math.max((Math.min(this.w, this.h) - lo) / (hi - lo), 0), 1);
    if (base && o.bevelMode === 4 && this.w) {
      // macOS's own regular colours, by size: small glass's below 104 px in the dark (from 64 px down, all of it), and
      // in a focused window below 160 px in the light
      const small = base === MACOS_COLOUR.regular[gamut][1] ? MACOS_SMALL_DARK[gamut] : base === active[0] ? MACOS_SMALL_ACTIVE[gamut][0] : base === active[1] ? MACOS_SMALL_ACTIVE[gamut][1] : null;
      const t = base === active[0] ? sizeOf(64, 160) : sizeOf(64, 104), large = base;
      if (small) base = small.map((v, i) => v + (large[i] - v) * t);
    }
    if (base) {
      // m after base: each of m's rows of the base's rows, and its offset of their offsets
      const row = (r: number) => [0, 1, 2, 3].map((j) => m[r * 5] * base[j] + m[r * 5 + 1] * base[4 + j] + m[r * 5 + 2] * base[8 + j] + (j === 3 ? m[r * 5 + 4] : 0));
      m = [0, 1, 2].flatMap((r) => { const [a, b2, c, d] = row(r); return [a, b2, c, 0, d]; }).concat([0, 0, 0, 1, 0]);
    }
    const s = this.amount();
    const id = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    const out = m.map((v, i) => id[i] + (v - id[i]) * s);
    if (this.capped()) {
      const L = [0.2126, 0.7152, 0.0722];
      for (const j of [0, 1, 2, 4]) out[15 + j] = 0.5 * (L[0] * out[j] + L[1] * out[5 + j] + L[2] * out[10 + j]) + (j === 4 ? 0.5 : 0);
      out[18] = 0;
    }
    return out.map((v) => +v.toFixed(4));
  }

  /** Whether the colour mixes the channels (so that it widens a fringe it comes after), rather than scaling each. */
  private mixesColour() {
    const o = this.options;
    return o.saturation !== 0 || o.colorMatrix !== null || this.capped();
  }

  /** Whether macOS's blur fill applies (regular glass, bevelMode 4). */
  private filled() {
    const o = this.options;
    return o.bevelMode === 4 && o.variant === 'regular' && o.blurAmount > 0;
  }

  /**
   * macOS's shadow under regular glass in a focused window (its glass filter's inputShadow*): the glass's shape blurred
   * by σ, 8 px down, at an opacity, both growing with the shorter side from 64 to 160 px (σ 3.3 to 20, 0.011 to 0.114,
   * half as much again in the dark), as measured over white. None while the glass has a shadow of its own.
   */
  private macShadow() {
    const o = this.options;
    if (o.bevelMode !== 4 || o.variant !== 'regular' || this.host.env().active === false || o.shadowOpacity > 0 || !this.w) return 'none';
    const t = Math.min(Math.max((Math.min(this.w, this.h) - 64) / 96, 0), 1);
    const sigma = 3.3 + 16.7 * t, alpha = (0.0114 + 0.1026 * t) * (this.host.env().dark ? 1.5 : 1) * o.opacity * this.amount();
    return alpha > 0.001 ? `0 8px ${+(2 * sigma).toFixed(2)}px 0 rgb(0 0 0 / ${+alpha.toFixed(4)})` : 'none';
  }

  /** macOS's cap on dark regular glass's luma: a little higher in a focused window. */
  private maxLuma() {
    // (0.03 higher at 104 px and larger, 0.04 at 64 px and smaller)
    const t = Math.min(Math.max((Math.min(this.w, this.h) - 64) / 40, 0), 1);
    return macMaxLuma(Math.min(this.w, this.h)) + (this.host.env().active !== false ? 0.04 - 0.01 * t : 0);
  }

  /** Whether macOS's cap on dark regular glass's brightness applies. */
  private capped() {
    const o = this.options;
    return o.bevelMode === 4 && o.variant === 'regular' && this.host.env().dark;
  }

  /**
   * The cap's table: from 0.5 + luma / 2 (in alpha), or from the luma (`luma`), to the share of the colour kept, at the
   * current strength.
   */
  private capTable(luma = false) {
    const cap = 1 + (this.maxLuma() - 1) * this.amount();
    return Array.from({ length: 33 }, (_, k) => {
      const l = luma ? k / 32 : 2 * (k / 32) - 1;
      return +(l <= cap ? 1 : cap / l).toFixed(4);
    }).join(' ');
  }

  /** The frost, σ px: blurAmount's, and for macOS's glass (bevelMode 4) sized by the element as macOS sizes it. */
  private frost() {
    const o = this.options, sigma = blurSigma(o.blurAmount);
    if (o.bevelMode !== 4 || !this.w) return sigma;
    const s = Math.min(this.w, this.h), env = this.host.env();
    // regular glass in a focused window mixes less of its blur in (from 64 to 160 px, a quarter to three quarters of
    // what it is in a window that isn't), which measures as a narrower one
    const focused = o.variant === 'regular' && env.active !== false ? 0.25 + 0.5 * Math.min(Math.max((s - 64) / 96, 0), 1) : 1;
    return sigma * macFrost(s, o.variant === 'clear', env.dark) * focused;
  }

  /**
   * The frost's blur set to σ px, as Chromium blurs. In WebKit two nodes: two blurs (optics.ts, oddBlurs), or where its
   * blur can't be as narrow as Chromium's, Chromium's Gaussian as a convolution across and one down (gaussianTaps); a
   * node is swapped for the other kind where σ crosses over. True if it changed.
   */
  private frostTo(sigma: number) {
    const dpr = devicePixelRatio || 1, webkit = this.blurNodes.length > 1;
    const taps = webkit ? gaussianTaps(sigma * dpr) : null, sigmas = webkit ? oddBlurs(sigma, dpr) : [sigma];
    let changed = false;
    this.blurNodes = this.blurNodes.map((node, i) => {
      const tag = taps ? 'feConvolveMatrix' : 'feGaussianBlur';
      if (node.localName !== tag) {
        // (WebKit truncates what a convolution works out: dom.ts, engine)
        const next = svgEl(tag, { in: node.getAttribute('in')!, edgeMode: node.getAttribute('edgeMode')!, ...(taps ? { bias: +engine().nudge.toFixed(6) } : {}), result: node.getAttribute('result')! });
        node.replaceWith(next);
        node = next;
        changed = true;
      }
      const attrs = taps ? { order: i ? `1 ${taps.length}` : `${taps.length} 1`, kernelMatrix: taps.join(' ') } : { stdDeviation: sigmas[i].toFixed(2) };
      for (const [k, v] of Object.entries(attrs)) {
        if (node.getAttribute(k) !== v) {
          node.setAttribute(k, v);
          changed = true;
        }
      }
      return node;
    });
    return changed;
  }

  // ---------------------------------------------------------------- size, map and light

  /** The shape changed (a container's members moved): draw it again now. */
  reshape() {
    this.measure();
  }

  private layout(now: boolean) {
    const { w, h } = this;
    if (!w || !h) return;
    const o = this.options;
    if (this.isFree()) {
      // the filter cuts the shape; the box's own corners mustn't cut into it
      this.el.style.borderRadius = '0';
      this.el.style.setProperty('--lg-shadow', 'none');
    } else if (!this.shape) {
      const [radii, own] = this.cornerRadii();
      this.radii = radii;
      // The corners are set on the element unless they're its own CSS ones already, so the page can still change those.
      const radiusCss = own ? this.saved['border-radius'] : radii.map((r) => `${+r.toFixed(2)}px`).join(' ');
      if (this.el.style.borderRadius !== radiusCss) this.el.style.borderRadius = radiusCss;
      const deeper = this.pressed && o.press === 'flatten' ? 1.2 : 1;
      const shadow = boxShadow(o.shadowOpacity * o.opacity * this.amount(), o.shadowSpread * deeper, o.shadowOffsetY), line = outlineShadow(o, this.amount());
      this.el.style.setProperty('--lg-shadow', [shadow, this.macShadow(), line].filter((v) => v !== 'none').join(', ') || 'none');
    }
    this.place();
    // macOS's frost and cap follow the size (and a group's copy of the filter has to follow them)
    if (o.bevelMode === 4) {
      if (!this.bends) this.setBackdrop(o.variant === 'identity' || this.amount() <= 0 ? 'none' : this.cssBackdrop());
      const set = (node: Element | null | undefined, k: string, v: string) => (node && node.getAttribute(k) !== v ? (node.setAttribute(k, v), 1) : 0);
      if (+this.frostTo(this.frost() * this.amount()) + +this.applyColour()) this.changed();
      if (this.grewOutsets()) this.place();
    }
    // The map and light are drawn for the settled size; meanwhile the old ones stretch.
    clearTimeout(this.settleTimer);
    if (now || !this.mapKey) this.draw();
    else this.settleTimer = window.setTimeout(() => this.draw(), SETTLE);
  }

  /** Size the filters, and put the maps where they go: past the element by their margin. */
  private place() {
    const { w, h } = this, m = this.margin, filters = [this.pre, this.main].filter((f): f is SVGFilterElement => !!f);
    for (const f of filters) setAttrs(f, { x: 0, y: 0, width: w, height: h });
    if (this.surface) for (const image of this.surface.images) setAttrs(image, { x: 0, y: 0, width: w, height: h });
    if (this.key) setAttrs(this.key.image, { x: 0, y: 0, width: w, height: h });
    if (!this.maps.length) return;
    // the map's rectangle: `m` past the shape's part of the box on each side, or a little more on a group's grid
    const r = this.region.w ? this.region : { x: 0, y: 0, w, h };
    const rect = this.mapRect ?? { x: -m, y: -m, w: r.w + 2 * m, h: r.h + 2 * m };
    // (in whole px: a region with a fractional edge costs Skia another pass)
    const left = Math.ceil(Math.max(m, -(r.x + rect.x)) - 1e-6), right = Math.ceil(Math.max(m, r.x + rect.x + rect.w - w) - 1e-6);
    for (const map of this.maps) for (const image of map.images) setAttrs(image, { x: r.x + rect.x, y: r.y + rect.y, width: rect.w, height: rect.h });
    // An image's rectangle is also its region, which Chromium clips to the filter's before fitting the image in it:
    // the filter that draws the maps reaches past the element by the margin too.
    if (!engine().backdrop) {
      // Each pass's own map covers the element, a pixel per device pixel (bendExactly).
      const dpr = devicePixelRatio || 1;
      for (const p of this.passes) if (p.image) setAttrs(p.image, { x: 0, y: 0, width: Math.ceil(w * dpr - 1e-6) / dpr, height: Math.ceil(h * dpr - 1e-6) / dpr });
      // Outside Chromium a filter reads nothing past its region (WebKit clips its input there; Chromium reads on): it
      // reaches past the element on every side as far as anything in it reads. A pass's map is read at twice its
      // largest shift (reads.ts), so they're what the passes read past the element, added up; past that, the source is
      // smoothed or frosted (3σ, at full strength). The map's image is fitted to its rectangle only within the region.
      // In WebKit it reaches up and to the left as far as WebKit's own outsets for the filter too (dom.ts, engine:
      // `outsets`): Safari 26 draws what the filter reads from that far wherever the region starts.
      this.grewOutsets();
      const sigma = Math.max(this.blurNodes.length ? this.frost() : 1, this.filled() ? MAC_FILL_SIGMA : 0);
      const g = Math.ceil(Math.max(left, right, -(r.y + rect.y), r.y + rect.y + rect.h - h, this.outsets + 3 * sigma) - 1e-6), from = Math.max(g, this.wkOutsets);
      setAttrs(this.main!, { x: -from, y: -from, width: w + from + g, height: h + from + g });
      this.mirror?.setSize(w, h, from, g);
      return;
    }
    if (this.options.bevelMode === 4) {
      // macOS's lens only samples inward: past the left, top and bottom the filters reach only as far as the map and
      // the frosts' tails do (2σ, at full strength, so a tween of it doesn't move the region); only to the right as far
      // as the displacement reads its moved source. A reach on every side would treble the region.
      const tail = Math.ceil(2 * Math.max(this.frost(), this.filled() ? MAC_FILL_SIGMA : 0));
      const s = Math.ceil(Math.max(left, -(r.y + rect.y), r.y + rect.y + rect.h - h, tail) - 1e-6);
      for (const f of filters) setAttrs(f, { x: -s, y: -s, width: w + s + Math.ceil(Math.max(right, this.reach, tail) - 1e-6), height: h + 2 * s });
      return;
    }
    // The rim samples the backdrop up to `reach` px past the edge, and the displacement reads its moved source as far to
    // the right (see mapNodes): the filter that smooths it reaches that far.
    const e = Math.ceil(Math.max(left, right, -(r.y + rect.y), r.y + rect.y + rect.h - h, this.reach) - 1e-6);
    setAttrs(filters[0], { x: -e, y: -e, width: w + Math.max(right, this.reach) + e, height: h + 2 * e });
    if (!this.pre) return;
    // Filter 2 reads all of filter 1's output whatever its own region, which only has to hold the maps, and reach to the
    // right as far as the displacement reads its moved source.
    const top = Math.ceil(Math.max(m, -(r.y + rect.y)) - 1e-6), bottom = Math.ceil(Math.max(m, r.y + rect.y + rect.h - h) - 1e-6);
    setAttrs(this.main!, { x: -left, y: -top, width: w + left + Math.max(right, this.reach), height: h + top + bottom });
  }

  /**
   * In WebKit, its own outsets for the filter as it is now (outsets.ts), kept if they're the most yet: the region then
   * isn't moved again as the strength is tweened back. True if they grew (the region has to reach further).
   */
  private grewOutsets() {
    if (!engine().outsets || !this.mirror || !this.main) return false;
    const o = webkitOutsets(this.main.children);
    if (o <= this.wkOutsets) return false;
    this.wkOutsets = o;
    return true;
  }

  /** The corner radii, and whether they're the element's own CSS ones (circular, in px). */
  private cornerRadii(): [Radii, boolean] {
    const o = this.options;
    const { w, h } = this;
    if (o.shape === 'capsule' || o.shape === 'circle') return [clampRadii([1e9, 1e9, 1e9, 1e9], w, h), false];
    if (o.shape === 'concentric') return [clampRadii(concentric(this.el), w, h), false];
    if (o.cornerRadius !== null) return [clampRadii([o.cornerRadius, o.cornerRadius, o.cornerRadius, o.cornerRadius], w, h), false];
    // The element's own border-radius; an elliptical or percentage corner is taken as circular, at its smaller radius.
    if (this.el.style.borderRadius !== this.saved['border-radius']) this.el.style.borderRadius = this.saved['border-radius'];
    const cs = getComputedStyle(this.el);
    let own = true;
    const corner = (v: string) => {
      const parts = v.split(' ');
      if (parts.length > 1 || v.endsWith('%')) own = false;
      return Math.min(...parts.map((p) => (p.endsWith('%') ? (parseFloat(p) / 100) * Math.min(w, h) : parseFloat(p) || 0)));
    };
    return [clampRadii([cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(corner), w, h), own];
  }

  /** Resolves once the map and light asked for so far are on screen. */
  whenDrawn(): Promise<void> {
    return Promise.all(this.drawing).then(() => undefined);
  }

  private drawing: Promise<unknown>[] = [];

  private draw() {
    // the map, light (and a container's mask) go on screen together, once all are decoded, so they always match
    const applies: Promise<(() => void) | void>[] = [];
    const o = this.options;
    const { w, h, radii } = this;
    const free = this.isFree();
    const field = this.shape ? this.shape.field(w, h) : free ? this.freeField(w, h) : roundedRect(w, h, radii);
    const moving = !!this.shape?.moving();
    // macOS's lens is sized by the element; it reaches a few × its height in
    const mac = o.bevelMode === 4 ? macLensSize(2 * field.shortHalf, o.variant === 'clear', o.zRadius * (this.flat ? 0.8 : 1)) : undefined;
    const zR = Math.min(mac ? mac.height * MAC_LENS_REACH : o.zRadius * (this.flat ? 0.8 : 1), field.shortHalf);
    // the map covers the shape's part of the box (all of it, for a rounded rectangle)
    const region = this.shape?.bounds() ?? { x: 0, y: 0, w, h };
    const sub = region.x || region.y || region.w !== w || region.h !== h ? within(field, region) : field;
    if (this.bends && this.maps.length) {
      const scale = mapScale(region.w / Math.sqrt(this.shape?.detail() ?? 1), region.h, moving, o.bevelMode === 3);
      const grid = this.shape || free ? null : this.grid;
      const key = [w, h, ...radii, zR, o.bevelMode, +o.magnify, scale, mac?.amount ?? 0, mac?.height ?? 0].map((v) => Math.round(v * 400) / 400).join(':')
        + (this.shape ? `|${this.shape.key()}` : '') + (free ? `|${o.shape}|${o.path}|${o.pathBox}|${o.cornerRadius}` : '') + (grid ? `|${Object.values(grid).join(',')}` : '');
      if (key !== this.mapKey) {
        this.mapKey = key;
        const exact = !!this.mirror;
        const entries = this.maps.map(() => {
          const k = `${key}${this.gl ? '|gl' : exact ? '|exact' : ''}`;
          return mapCache.get(k) ?? remember(mapCache, k, (() => {
            // a path's edges are anywhere: its tables come from a plain box's straight edges
            const profile = free && o.shape === 'path' ? roundedRect(w, h, [0, 0, 0, 0]) : sub;
            const m = tableMap(sub, { refraction: 1, bevel: zR, dome: o.bevelMode === 1, rim: o.bevelMode === 2, minify: o.bevelMode === 3, mac, magnify: o.magnify }, scale, moving ? 64 : 256, profile, grid);
            // the shader reads the map's pixels and tables as they are; the filter, an image per channel
            const gl = this.gl ? { pixels: { width: m.width, height: m.height, data: m.data }, tableX: m.tableX, tableY: m.tableY, bias: m.bias, rimPx: m.rimPx } : undefined;
            // (bending a copy of the page, the passes' own maps are worked out from its pixels)
            const urls = gl || exact ? [] : [0, 1, 2].slice(0, free ? 3 : 2).map((c) => greyDataURL(m, c));
            return { gl, urls, pixels: exact ? m : undefined, rimPx: m.rimPx, margin: m.margin, rect: m.rect, grid: m.grid, tables: { ...encodeTables(m.tableX, m.tableY, m.bias), cover: m.tableB.join(' ') } };
          })());
        });
        const maps = this.maps;
        applies.push(Promise.all(entries.flatMap((e) => e.urls.map(predecode))).then(() => () => {
          if (this.mapKey !== key || this.maps !== maps) return;
          this.glMap = entries[0].gl ?? null;
          entries.forEach((e, i) => {
            if (e.urls.length) maps[i].images.forEach((image, c) => image.setAttribute('href', e.urls[c]));
            const tables = maps[i].tables;
            if (tables) {
              tables[0].children[0].setAttribute('tableValues', e.tables.across);
              for (const f of tables[1].children) f.setAttribute('tableValues', e.tables.down);
            }
            maps[i].cover?.children[0].setAttribute('tableValues', e.tables.cover);
            maps[i].rimPx = e.rimPx;
            maps[i].zero = zeroResidual(e.tables.across);
            maps[i].source = e.pixels ? { pixels: e.pixels, across: tableBytes(e.tables.across), down: tableBytes(e.tables.down), cover: free ? tableBytes(e.tables.cover, false) : null } : null;
          });
          this.margin = entries[0].margin;
          this.mapRect = entries[0].rect;
          this.mapGrid = entries[0].grid;
          this.region = region;
          this.place();
          this.applyStrength();
        }));
      }
    }
    applies.push(this.shape ? this.drawFieldLight(field, zR, moving, region) : free ? this.drawFreeLight(field, zR) : this.drawLight(zR));
    if (this.keyed() && (this.key || this.gl)) applies.push(this.drawKeyLight(field));
    this.drawing = [Promise.all(applies).then((fns) => fns.forEach((f) => f?.()))];
  }

  /**
   * A free shape's light and shadow, as one image stretched over the element and past it (border-image-outset), so
   * the shadow can fall outside the box. Painted once, like a rounded rectangle's.
   */
  private drawFreeLight(field: Field, zR: number): Promise<(() => void) | void> {
    const o = this.options;
    const scale = Math.min(2, Math.ceil(devicePixelRatio || 1));
    const fill = o.fill ? parseColour(o.fill, o.opacity) : null;
    const pad = o.shadowOpacity > 0 ? Math.ceil(Math.max(o.shadowSpread, 1) * 3 + Math.abs(o.shadowOffsetY)) + 2 : 2;
    const key = `free|${this.mapKey}|${field.w}x${field.h}|${zR}|${o.fresnel}|${o.edgeHighlight}|${o.specular}|${o.shadowOpacity}|${o.shadowSpread}|${o.shadowOffsetY}|${o.opacity}|${scale}|${fill}|${o.shape}|${o.path}|${o.cornerRadius}`;
    if (key === this.lightKey) return Promise.resolve(() => this.applyLight());
    this.lightKey = key;
    const img = fieldLight(field, zR, { fresnel: o.fresnel, edge: o.edgeHighlight, specular: o.specular },
      { opacity: o.shadowOpacity * o.opacity, spread: o.shadowSpread, offsetY: o.shadowOffsetY }, scale, pad, fill);
    // light over shadow, into one image
    const out = img.shadow.data;
    for (let i = 0; i < out.length; i += 4) {
      const la = img.light.data[i + 3] / 255 * (o.opacity < 1 ? o.opacity : 1), sa = out[i + 3] / 255;
      const a = la + sa * (1 - la);
      if (a <= 0) continue;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round((img.light.data[i + c] * la) / a);
      out[i + 3] = Math.round(a * 255);
    }
    const url = toDataURL(img.shadow);
    const empty = emptyImage(img.shadow.width, img.shadow.height);
    return predecode(url).then(() => () => {
      if (this.lightKey !== key) return;
      this.lightUrl = { url, empty, free: pad };
      this.applyLight();
    });
  }

  /**
   * A shape's light, shadow and coverage, as images on the element (and its shadow layer), over the part of the box
   * the shape is in and its shadow's reach (positioned there; the rest has no glass). While the shape moves, at half
   * the resolution.
   */
  private drawFieldLight(field: Field, zR: number, moving: boolean, region: { x: number; y: number; w: number; h: number }): Promise<(() => void) | void> {
    const o = this.options, shape = this.shape!;
    const scale = moving ? 0.35 : Math.min(2, Math.ceil(devicePixelRatio || 1));
    const fill = o.fill ? parseColour(o.fill, o.opacity) : null;
    const key = `${shape.key()}|${zR}|${o.fresnel}|${o.edgeHighlight}|${o.specular}|${o.shadowOpacity}|${o.shadowSpread}|${o.shadowOffsetY}|${o.opacity}|${scale}|${fill}`;
    if (key === this.lightKey) return Promise.resolve(() => this.applyLight());
    this.lightKey = key;
    const reach = o.shadowOpacity > 0 ? Math.ceil(Math.max(o.shadowSpread, 1) * 3 + Math.abs(o.shadowOffsetY)) + 2 : 2;
    const x0 = Math.max(Math.floor(region.x - reach), 0), y0 = Math.max(Math.floor(region.y - reach), 0);
    const x1 = Math.min(Math.ceil(region.x + region.w + reach), field.w), y1 = Math.min(Math.ceil(region.y + region.h + reach), field.h);
    const box = { x: x0, y: y0, w: Math.max(x1 - x0, 1), h: Math.max(y1 - y0, 1) };
    const img = fieldLight(within(field, box), zR, { fresnel: o.fresnel, edge: o.edgeHighlight, specular: o.specular },
      { opacity: o.shadowOpacity * o.opacity, spread: o.shadowSpread, offsetY: o.shadowOffsetY }, scale, 0, fill);
    if (o.opacity < 1) for (let i = 3; i < img.light.data.length; i += 4) img.light.data[i] *= o.opacity;
    const urls = [img.light, img.shadow, img.mask].map(toDataURL);
    const empty = emptyImage(img.light.width, img.light.height);
    return Promise.all(urls.map(predecode)).then(() => () => {
      if (this.lightKey !== key) return;
      this.lightUrl = { url: urls[0], shadow: urls[1], mask: urls[2], empty, field: true, box };
      this.applyLight();
    });
  }

  private drawLight(zR: number): Promise<(() => void) | void> {
    const o = this.options;
    const { w, h, radii } = this;
    const shortHalf = Math.min(w, h) / 2;
    const scale = Math.min(2, Math.ceil(devicePixelRatio || 1));
    const lighting = { fresnel: o.fresnel, edge: o.edgeHighlight, specular: o.specular };
    const fill = o.fill ? parseColour(o.fill, o.opacity) : null;
    const key = [...radii, zR, shortHalf, lighting.fresnel, lighting.edge, lighting.specular, scale, o.opacity, o.variant === 'identity' ? 1 : 0]
      .map((v) => Math.round(v * 4) / 4).join(':') + `|${fill}`;
    if (key === this.lightKey) return Promise.resolve(() => this.applyLight());
    this.lightKey = key;
    let hit = lightCache.get(key);
    if (hit === undefined) {
      const img = o.variant === 'identity' ? null : lightImage(radii, zR, shortHalf, lighting, scale, fill);
      if (img && o.opacity < 1) for (let i = 3; i < img.data.length; i += 4) img.data[i] *= o.opacity;
      hit = remember(lightCache, key, img ? { url: toDataURL(img), empty: emptyImage(img.width, img.height), slice: img.slice, edge: img.edge } : null);
    }
    const light = hit;
    const apply = () => {
      if (this.lightKey !== key) return;
      this.lightUrl = light;
      this.applyLight();
    };
    return light ? predecode(light.url).then(() => apply) : Promise.resolve(apply);
  }

  /**
   * The light at the current strength: the image cross-faded with a transparent one of the same size (so a 9-slice
   * still lines up), which is only a change of style, every frame if need be.
   */
  private applyLight() {
    const light = this.lightUrl, s = this.amount();
    const image = (url: string, empty: string) => (s >= 1 ? `url(${url})` : `-webkit-cross-fade(url(${empty}), url(${url}), ${+(s * 100).toFixed(2)}%)`);
    if (light?.field) {
      const b = light.box!, at = `${b.x}px ${b.y}px`, size = `${b.w}px ${b.h}px`;
      for (const [el, url] of [[this.paint, light.url], [this.shape!.shadowEl, light.shadow!]] as const) {
        Object.assign(el.style, { backgroundImage: image(url, light.empty), backgroundPosition: at, backgroundSize: size, backgroundRepeat: 'no-repeat' });
      }
      Object.assign(this.el.style, { maskImage: `url(${light.mask})`, maskPosition: at, maskSize: size, maskRepeat: 'no-repeat' });
      return;
    }
    if (!light) {
      this.paint.style.setProperty('border-image', this.layer ? '' : this.saved['border-image'] || '');
      return;
    }
    // border-image needs a border style to be drawn at all (any width, even 0); without a border of its own, the
    // element gets a solid one 0 px wide, so its layout doesn't move (the layer never has one)
    if (this.layer || getComputedStyle(this.el).borderTopStyle === 'none') {
      this.paint.style.setProperty('border-style', 'solid');
      this.paint.style.setProperty('border-width', '0');
    }
    this.paint.style.setProperty('border-image', light.free !== undefined
      ? `${image(light.url, light.empty)} 0 fill / 0 / ${light.free}px stretch`
      : `${image(light.url, light.empty)} ${light.slice} fill / ${light.edge}px`);
  }

  // ---------------------------------------------------------------- strength, hover, press, drag

  private applyStrength() {
    this.changed();
    const full = Math.max(this.bulge, 1) * this.options.refraction, k = full * this.amount() * Math.min(this.bulge, 1);
    const shares = this.shares(full), fringe = this.passes.length > 1;
    let most = 0, outsets = 0;
    const chromium: ChromiumPass[] = [];
    // A pass has one scale, but red and blue are bent by different shares across and down (1 − δ and 1 + δ, and the
    // other way round): each is bent by its share across and reads down from a map of its own, where it's scaled to its
    // share down. Red's down is scaled up, to twice at most (its range is ±¼ about ½): past that, a fringe of over a
    // third of the lens's shift, red is bent by half its share down and its across overstated.
    for (const { node, source, channel, map } of this.passes) {
      const { x, y } = shares[channel], share = channel === 0 ? Math.max(x, y / 2) : x;
      const down = channel !== 1 && fringe ? (share ? y / share : 1) : 1;
      if (channel !== 1 && this.fringeMaps.length) this.fringeMaps[channel / 2].setAttribute('values', downScale(down));
      // the map's channels span half their range (see mapNodes): the scale is twice what it would be
      const rim = 4 * (this.maps[map]?.rimPx ?? 0) * share, scale = +(rim * k).toFixed(3);
      // (and by what the map's "no shift" reads as, past ½: see zeroResidual)
      const zero = this.maps[map]?.zero ?? { x: 0, y: 0 };
      const dx = +(scale * (0.25 + zero.x)).toFixed(3), dy = +(scale * zero.y).toFixed(3);
      chromium.push({ scale, dx, dy, down });
      if (source) {
        node.setAttribute('scale', String(scale));
        // (Chromium moves an image by a whole device pixel, the nearest; WebKit resamples it between two, which over
        // text is 0.6 levels: outside Chromium, the move is to the nearest device pixel)
        const at = engine().backdrop ? (v: number) => v : (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;
        source.setAttribute('dx', String(at(dx)));
        source.setAttribute('dy', String(at(dy)));
      }
      // its source is read from up to half the scale to the right: the filters reach that far, for the glass at full
      // strength (so they aren't reset while the strength is tweened, which costs a frame each time); bending a copy of
      // the page, a pass's own map reads a quarter of it either way (red's down, up to twice that)
      most = Math.max(most, Math.abs(rim * full) / 2);
      outsets += (Math.abs(rim * full) / 4) * Math.max(1, down) + 2;
    }
    if (this.mirror) this.bendExactly(chromium);
    const reach = Math.ceil((most + 1) / 4) * 4;
    outsets = Math.ceil(outsets / 4) * 4;
    if (reach > this.reach || outsets > this.outsets || this.grewOutsets()) {
      this.reach = Math.max(reach, this.reach);
      this.outsets = Math.max(outsets, this.outsets);
      this.place();
    }
  }

  /**
   * Bending a copy of the page, each pass reads a map of its own, which says where each of the element's device pixels
   * reads: where Chromium's pass reads (reads.ts). A map is worked out for the scales it's drawn for, so while they
   * change (a tween of the strength) the last maps are read at scales changed as theirs have (now and then a pixel off),
   * and new ones are drawn once the scales have held for SETTLE ms.
   */
  private bendExactly(chromium: ChromiumPass[]) {
    if (!this.maps[0]?.source || !this.passes.length) return;
    const sized = `${this.mapKey}|${this.w}|${this.h}|${devicePixelRatio || 1}`;
    const key = `${sized}|${chromium.map((p) => [p.scale, p.dx, p.dy, p.down].join(',')).join(';')}`;
    if (key === this.exactKey) return;
    this.exactKey = key;
    clearTimeout(this.exactTimer);
    const shown = this.exactShown, dpr = devicePixelRatio || 1;
    if (!shown || shown.sized !== sized || shown.passes.some((p) => !p.scale)) return this.drawExactly(key, chromium);
    this.passes.forEach((p, i) => {
      const k = chromium[i].scale / (shown.passes[i].scale || 1), scale = String(+((shown.scales[i] * k) / dpr).toFixed(4));
      p.node.setAttribute('scale', scale);
      // (a tile's source moves as its middle shift does, by whole device px)
      for (const t of p.tiles) {
        setAttrs(t.offset, { dx: -Math.round(t.dx * k) / dpr, dy: -Math.round(t.dy * k) / dpr });
        t.node.setAttribute('scale', scale);
      }
    });
    this.exactTimer = window.setTimeout(() => this.drawExactly(key, chromium), SETTLE);
  }

  /**
   * A pass's map read in its tiles (reads.ts, exactMap): each tile a displacement of its own, cut to its part of the
   * element, of the source moved by the tile's middle shift (cut to as far as the tile reads), and the tiles merged in
   * the pass's place. One tile about no shift is the pass's own displacement.
   */
  private tile(p: Pass, tiles: Tile[], scale: number, dpr: number) {
    const s = String(+(scale / dpr).toFixed(4)), result = p.node.getAttribute('result')!;
    const old = p.tiles;
    if (tiles.length === 1 && !tiles[0].dx && !tiles[0].dy) {
      if (p.merge) p.merge.replaceWith(p.node);
      p.merge = null;
    } else {
      const reach = scale / 2 / dpr;
      p.tiles = tiles.map((t, k) => {
        const rect = { x: t.x / dpr, y: t.y / dpr, width: t.w / dpr, height: t.h / dpr };
        const offset = svgEl('feOffset', { in: p.node.getAttribute('in')!, dx: -t.dx / dpr, dy: -t.dy / dpr, x: rect.x - reach, y: rect.y - reach, width: rect.width + 2 * reach, height: rect.height + 2 * reach, result: `${result}t${k}in` });
        const node = svgEl('feDisplacementMap', { in: `${result}t${k}in`, in2: p.node.getAttribute('in2')!, xChannelSelector: 'G', yChannelSelector: 'R', scale: s, ...rect, result: `${result}t${k}` });
        return { offset, node, dx: t.dx, dy: t.dy };
      });
      const merge = svgEl('feMerge', { result }, ...p.tiles.map((_, k) => svgEl('feMergeNode', { in: `${result}t${k}` })));
      (p.merge ?? p.node).replaceWith(...p.tiles.flatMap((t) => [t.offset, t.node]), merge);
      p.merge = merge;
    }
    if (!p.merge) p.tiles = [];
    for (const t of old) {
      t.offset.remove();
      t.node.remove();
    }
    p.node.setAttribute('scale', s);
  }

  private drawExactly(key: string, chromium: ChromiumPass[]) {
    const source = this.maps[0]?.source;
    if (!source) return;
    const { w, h } = this, dpr = devicePixelRatio || 1, sized = `${this.mapKey}|${w}|${h}|${dpr}`;
    if (this.greys?.key !== sized) {
      // the map's greys at each device pixel, where place() puts its image
      const r = this.region.w ? this.region : { x: 0, y: 0, w, h }, m = this.margin;
      const rect = this.mapRect ?? { x: -m, y: -m, w: r.w + 2 * m, h: r.h + 2 * m };
      const greys = stretchMap(source.pixels, { x: r.x + rect.x, y: r.y + rect.y, w: rect.w, h: rect.h }, w, h, dpr, !!source.cover);
      // (a free shape's coverage as its table has it)
      if (greys.cover && source.cover) for (let p = 0; p < greys.cover.length; p++) greys.cover[p] = source.cover[greys.cover[p]];
      this.greys = { key: sized, greys };
    }
    const g = this.greys.greys, read = engine().read;
    let drawn = exactCache.get(key);
    if (!drawn) {
      drawn = chromium.map((p) => {
        const made = exactMap(chromiumShifts(g, source.across, source.down, p, dpr), g.width, g.height, read, g.cover, engine().cuts);
        return { url: toDataURL(made.pixels), scale: made.scale, tiles: made.tiles };
      });
      if (exactCache.size >= 16) exactCache.delete(exactCache.keys().next().value!);
      exactCache.set(key, drawn);
    }
    const passes = this.passes, maps = drawn;
    void Promise.all(maps.map((d) => predecode(d.url))).then(() => {
      if (this.exactKey !== key || this.passes !== passes) return;
      passes.forEach((p, i) => {
        p.image?.setAttribute('href', maps[i].url);
        this.tile(p, maps[i].tiles, maps[i].scale, dpr);
      });
      this.exactShown = { sized, passes: chromium, scales: maps.map((d) => d.scale) };
      if (this.grewOutsets()) this.place();
    });
  }

  /** The key light's image for the shape, at a pixel per device pixel (it's measured in them), and where it goes. */
  private drawKeyLight(field: Field): Promise<() => void> {
    const scale = Math.max(1, devicePixelRatio || 1), o = this.options;
    const key = [field.w, field.h, scale, this.shape?.key() ?? '', o.shape, o.path, o.cornerRadius, ...(this.radii ?? [])].join('|');
    if (key === this.keyKey) return Promise.resolve(() => {});
    const entry = keyCache.get(key) ?? remember(keyCache, key, (() => {
      const pixels = keyLightImage(field, scale);
      return { pixels, url: this.gl ? '' : toDataURL(pixels) };
    })());
    const ready = entry.url ? predecode(entry.url) : Promise.resolve();
    return ready.then(() => () => {
      this.keyKey = key;
      this.keyPixels = entry.pixels;
      this.key?.image.setAttribute('href', entry.url || toDataURL(entry.pixels));
      this.changed();
    });
  }

  /**
   * Red's, green's and blue's shares of the lens's shift, across and down: 1, and with fringing macOS's (fringeShares):
   * Δ px further or short at the rim, falling off inward as the shift does.
   */
  private shares(full: number) {
    return fringeShares(this.passes.length === 3 ? this.options.chromAberration : 0, this.maps[0]?.rimPx ?? 0, full);
  }

  private tweenBulge(to: number) {
    cancelAnimationFrame(this.tween);
    if (this.host.env().reduceMotion) {
      this.bulge = to;
      this.applyStrength();
      return;
    }
    const from = this.bulge, t0 = performance.now(), ms = 180;
    const step = (now: number) => {
      const p = Math.min((now - t0) / ms, 1);
      this.bulge = from + (to - from) * (1 - (1 - p) ** 3);
      this.applyStrength();
      if (p < 1) this.tween = requestAnimationFrame(step);
    };
    this.tween = requestAnimationFrame(step);
  }

  private setPressed(down: boolean) {
    if (this.pressed === down) return;
    this.pressed = down;
    const o = this.options;
    // liquidglass's button: pressed, the bevel is 20% narrower and the shadow 20% wider; ours can bulge instead
    if (o.press === 'bulge') this.tweenBulge(down ? 1 + o.pressBulge : 1);
    if (o.press === 'flatten') {
      this.flat = down;
      this.layout(true);
    }
    if (o.interactive) {
      this.el.style.setProperty('scale', down && !this.host.env().reduceMotion ? '1.04' : this.saved.scale || '');
      this.el.style.setProperty('--lg-glow', down ? '0.35' : this.hover ? '0.12' : '0');
    }
    this.recolour();
  }

  private recolour() {
    this.applyColour();
    this.changed();
  }

  /**
   * The colour matrix, and the cap's table: from the luma in alpha, or bending a copy of the page from the luma's grey
   * (its own matrix: the alpha row's, twice over, less 1). True if any changed.
   */
  private applyColour() {
    let changed = false;
    const set = (node: Element | null | undefined, k: string, v: string) => {
      if (node && node.getAttribute(k) !== v) {
        node.setAttribute(k, v);
        changed = true;
      }
    };
    const m = this.matrix();
    if (this.luma) {
      const row = [2 * m[15], 2 * m[16], 2 * m[17], 0, 2 * m[19] - 1].map((v) => +v.toFixed(4));
      set(this.colour, 'values', [...m.slice(0, 15), 0, 0, 0, 1, 0].join(' '));
      set(this.luma, 'values', [...row, ...row, ...row, 0, 0, 0, 1, 0].join(' '));
      const table = this.capTable(true);
      this.capNode?.childNodes.forEach((f) => set(f as Element, 'tableValues', table));
    } else {
      set(this.colour, 'values', m.join(' '));
      set(this.capNode?.firstElementChild, 'tableValues', this.capTable());
    }
    return changed;
  }

  private bindPointer() {
    for (const f of this.off) f();
    this.off = [];
    const el = this.el, o = this.options;
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      t.addEventListener(type, fn as EventListener);
      this.off.push(() => t.removeEventListener(type, fn as EventListener));
    };
    el.toggleAttribute('data-lg-pressable', o.button || o.interactive);
    el.toggleAttribute('data-lg-interactive', o.interactive);
    el.toggleAttribute('data-lg-floating', o.floating);
    if (o.button || o.interactive || (o.press !== null && o.press !== 'none')) {
      // A knob or lens doesn't take the pointer itself; the control around it does.
      const target = o.button || o.interactive ? el : (el.closest('button, label, [role="button"], [role="slider"], [role="switch"]') as HTMLElement | null) ?? el;
      on(target, 'pointerenter', () => {
        this.hover = true;
        if (o.interactive) el.style.setProperty('--lg-glow', '0.12');
        this.recolour();
      });
      on(target, 'pointerleave', () => {
        this.hover = false;
        el.style.removeProperty('--lg-glow');
        this.setPressed(false);
        this.recolour();
      });
      on(target, 'pointerdown', (e) => {
        if (e.button === 0) this.setPressed(true);
      });
      on(window, 'pointerup', () => this.setPressed(false));
      on(window, 'pointercancel', () => this.setPressed(false));
      on(target, 'keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') this.setPressed(true);
      });
      on(target, 'keyup', () => this.setPressed(false));
    }
    if (o.interactive) {
      // a light where the pointer is
      on(el, 'pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--lg-x', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        el.style.setProperty('--lg-y', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      });
    }
    if (o.floating) {
      let start: { x: number; y: number; tx: number; ty: number; id: number } | null = null;
      // Elastic, like liquid: dragged, the glass stretches along the way it moves, by how fast, and springs back.
      let last = { x: 0, y: 0, t: 0 }, vx = 0, vy = 0;
      const stretch = (sx: number, sy: number) => {
        if (o.elasticity <= 0 || this.host.env().reduceMotion) return;
        el.style.setProperty('scale', `${sx.toFixed(3)} ${sy.toFixed(3)}`);
      };
      on(el, 'pointerdown', (e) => {
        if (e.button !== 0) return;
        const [tx = 0, ty = 0] = (el.style.translate || '0px 0px').split(' ').map((v) => parseFloat(v) || 0);
        start = { x: e.clientX, y: e.clientY, tx, ty, id: e.pointerId };
        last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        vx = vy = 0;
        el.setPointerCapture(e.pointerId);
        el.toggleAttribute('data-lg-dragging', true);
        el.style.setProperty('transition', 'none');
      });
      on(el, 'pointermove', (e) => {
        if (!start || e.pointerId !== start.id) return;
        el.style.translate = `${start.tx + e.clientX - start.x}px ${start.ty + e.clientY - start.y}px`;
        const dt = Math.max(e.timeStamp - last.t, 1);
        // px per ms, smoothed
        vx = vx * 0.7 + ((e.clientX - last.x) / dt) * 0.3;
        vy = vy * 0.7 + ((e.clientY - last.y) / dt) * 0.3;
        last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        const k = o.elasticity * 0.25, ax = Math.min(Math.abs(vx) * k, 0.35), ay = Math.min(Math.abs(vy) * k, 0.35);
        // longer the way it moves, a little narrower across, so it keeps its volume
        stretch((1 + ax) / (1 + ay * 0.5), (1 + ay) / (1 + ax * 0.5));
      });
      const end = (e: PointerEvent) => {
        if (!start || e.pointerId !== start.id) return;
        start = null;
        el.toggleAttribute('data-lg-dragging', false);
        if (o.elasticity > 0) {
          el.style.setProperty('transition', 'scale 0.45s cubic-bezier(0.3, 1.8, 0.5, 1)');
          el.style.setProperty('scale', this.saved.scale || '1');
          // the element's own transitions back once it has sprung back
          setTimeout(() => {
            if (!start) el.style.setProperty('transition', this.saved.transition || '');
          }, 480);
        } else el.style.setProperty('transition', this.saved.transition || '');
        el.dispatchEvent(new CustomEvent('glassmove', { bubbles: true }));
      };
      on(el, 'pointerup', end);
      on(el, 'pointercancel', end);
    }
  }

  destroy() {
    this.unwatch?.();
    this.unwatch = null;
    this.gl?.destroy();
    this.gl = null;
    this.mirror?.destroy();
    this.mirror = null;
    this.setNested(false);
    clearTimeout(this.settleTimer);
    cancelAnimationFrame(this.tween);
    cancelAnimationFrame(this.following);
    this.unlisten();
    for (const f of this.off) f();
    this.pre?.remove();
    this.main?.remove();
    for (const [p, v] of Object.entries(this.saved)) {
      if (v) this.el.style.setProperty(p, v);
      else this.el.style.removeProperty(p);
    }
    for (const p of ['--lg-shadow', '--lg-x', '--lg-y', '--lg-glow']) this.el.style.removeProperty(p);
    delete this.el.dataset.liquidGlass;
    for (const a of ['data-lg-pressable', 'data-lg-interactive', 'data-lg-floating', 'data-lg-dragging']) this.el.removeAttribute(a);
  }
}

const paths = new Map<string, Field>();
/**
 * An SVG path as a field: filled on a canvas (at most about 400 × 400), its signed distances worked out exactly, and
 * read back with bilinear interpolation. In the element's px, or stretched from `box` ("x y w h").
 */
function pathField(d: string, box: string | null, w: number, h: number): Field {
  const k = `${d}|${box}|${Math.round(w)}x${Math.round(h)}`;
  const hit = paths.get(k);
  if (hit) return hit;
  const scale = Math.min(2, Math.sqrt(160000 / (w * h)));
  const gw = Math.max(2, Math.ceil(w * scale)), gh = Math.max(2, Math.ceil(h * scale));
  const cv = document.createElement('canvas');
  cv.width = gw;
  cv.height = gh;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  const [bx, by, bw, bh] = box ? box.trim().split(/[\s,]+/).map(Number) : [0, 0, w, h];
  ctx.scale((scale * w) / bw, (scale * h) / bh);
  ctx.translate(-bx, -by);
  ctx.fill(new Path2D(d));
  const alpha = ctx.getImageData(0, 0, gw, gh).data;
  const mask = new Uint8Array(gw * gh);
  for (let i = 0; i < mask.length; i++) mask[i] = alpha[i * 4 + 3] > 127 ? 1 : 0;
  return remember(paths, k, gridField(w, h, signedDistance(mask, gw, gh), gw, gh, scale));
}

const empties = new Map<string, string>();
/** A transparent image of a size, to cross-fade with. */
function emptyImage(w: number, h: number): string {
  const k = `${w}x${h}`;
  return empties.get(k) ?? remember(empties, k, toDataURL({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }));
}

/** The part of a field in `r`, as a field of its own (for a map that covers only that). */
function within(f: Field, r: { x: number; y: number; w: number; h: number }): Field {
  return {
    w: r.w, h: r.h, shortHalf: f.shortHalf,
    sdf: (x, y) => f.sdf(x + r.x, y + r.y),
    pull: (x, y) => f.pull(x + r.x, y + r.y),
    toward: (x, y) => f.toward(x + r.x, y + r.y),
    probe: (axis, d) => {
      const [x, y] = f.probe(axis, d);
      return [x - r.x, y - r.y];
    },
  };
}

/**
 * A CSS colour as [r, g, b] 0..255 and alpha 0..1 (times `opacity`): the fill is painted into the light's image, so
 * a page's CSS reset (button { background: none }) can't take it away.
 */
function parseColour(colour: string, opacity = 1): RGBA {
  // Remembered: the light is drawn again every frame while the glass's strength is tweened, and reading a canvas back
  // waits for the GPU to finish what it's doing (a press could hold up the page for 130 ms).
  const key = `${colour}|${opacity}`;
  const hit = colours.get(key);
  if (hit) return hit;
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return remember(colours, key, [r, g, b, (a / 255) * opacity] as RGBA);
}
const colours = new Map<string, RGBA>();

/** A CSS colour as RGB gains, scaled so its luma is 1 (a tint shouldn't darken or brighten the glass). */
function tintRgb(colour: string): [number, number, number] {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillStyle = colour;
  const parsed = String(ctx.fillStyle);
  let rgb: number[];
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(parsed);
  if (hex) rgb = [hex[1], hex[2], hex[3]].map((x) => parseInt(x, 16) / 255);
  else {
    const fn = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(parsed);
    rgb = fn ? [+fn[1] / 255, +fn[2] / 255, +fn[3] / 255] : [1, 1, 1];
  }
  const luma = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] || 1;
  return rgb.map((c) => c / luma) as [number, number, number];
}

/**
 * Apple's concentric corners: the radius of the glass (or rounded box) this one sits in, less how far in it sits,
 * corner by corner; never below 4 px.
 */
function concentric(el: HTMLElement): number[] {
  let p = el.parentElement;
  while (p && p !== document.body) {
    if (p.dataset.liquidGlass || parseFloat(getComputedStyle(p).borderTopLeftRadius) > 0) break;
    p = p.parentElement;
  }
  if (!p || p === document.body) return [8, 8, 8, 8];
  const a = el.getBoundingClientRect(), b = p.getBoundingClientRect();
  const cs = getComputedStyle(p);
  const R = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => parseFloat(v) || 0);
  const l = a.left - b.left, t = a.top - b.top, r = b.right - a.right, btm = b.bottom - a.bottom;
  return [R[0] - Math.max(l, t), R[1] - Math.max(r, t), R[2] - Math.max(r, btm), R[3] - Math.max(l, btm)].map((v) => Math.max(v, 4));
}
