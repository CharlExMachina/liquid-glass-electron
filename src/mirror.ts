// Glass where backdrop-filter can't bend (Safari, Firefox): the glass's own SVG filter, as a CSS filter, over a copy
// of the page behind it.
//
// Only Chromium bends what's behind an element with `backdrop-filter: url(#svg)`. Every browser runs the same SVG
// filter as a `filter` over an element's own content; so each glass holds a copy of the page, laid out as the page is
// and placed where it lines up with it, and filters that. What the filter reads is then what Chromium's backdrop
// filter reads, and it draws the same glass.
//
// The copy is a deep clone of the document's body in a shadow root (so its ids, forms and radio groups are its own,
// and the page's selectors and scripts never see it), styled by the page's stylesheets, with every glass in it left
// hollow: its box kept, so the page lays out as it does, but nothing in it drawn (what's behind glass is the page).
// It's kept live: each change to the document is made to the copy as it happens, and what changes without telling
// the document (what's typed, scroll positions, a canvas's or a video's pixels, script animations, a rule a script
// inserted) is looked at every frame while anything is going on (watch.ts) and copied when it's changed.
import { wake, watch } from './watch.ts';

const mirrors = new Set<Mirror>();
let observer: MutationObserver | null = null;
let unwatch: (() => void) | null = null;
// elements the page has scrolled since the copies were made
let scrolled = new Set<Element>();

/** What's copied hollow: glass, a container of glass (its members are its glass), and the library's own filters. */
const isGlass = (el: Element) => el.hasAttribute('data-liquid-glass') || el.hasAttribute('data-glass-container') || el.hasAttribute('data-liquid-glass-defs');
// frames, whose documents would load again, are copied empty; media, without what plays
const FRAMES = new Set(['iframe', 'frame', 'object', 'embed', 'portal', 'fencedframe']);
const BLOCKED: Record<string, string[]> = {
  iframe: ['src', 'srcdoc', 'name'], frame: ['src', 'name'], object: ['data', 'name'], embed: ['src'], portal: ['src'], fencedframe: ['src', 'config'],
  audio: ['src', 'autoplay'], video: ['src', 'autoplay', 'poster'], source: ['src', 'srcset'], img: ['loading'],
};
const BACKGROUND = ['background-color', 'background-image', 'background-position', 'background-size', 'background-repeat', 'background-origin', 'background-clip', 'background-attachment'];

/** Whether the copy of `el` keeps attribute `name` as the page's has it. */
function kept(el: Element, name: string): boolean {
  if (name.startsWith('on') || name === 'autofocus' || name === 'data-liquid-glass' || name.startsWith('data-lg-')) return false;
  return !BLOCKED[el.localName]?.includes(name);
}

/**
 * A scroll container's copy clips what overflows it but can't be scrolled by the user: Safari draws a scrollable box
 * on a layer of its own, which a filter on what's around it doesn't reach (the copy of a list would be drawn sharp, over
 * the glass). Its scroll position is still set from the page's; and where scrollbars take room, the room is kept.
 */
function unscroll(el: HTMLElement, copy: HTMLElement) {
  const cs = getComputedStyle(el), scrolls = (v: string) => v === 'auto' || v === 'scroll';
  if (!scrolls(cs.overflowX) && !scrolls(cs.overflowY)) return;
  if (scrolls(cs.overflowX)) copy.style.setProperty('overflow-x', 'hidden', 'important');
  if (scrolls(cs.overflowY)) copy.style.setProperty('overflow-y', 'hidden', 'important');
  const bars = el.offsetWidth - el.clientWidth - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0);
  if (bars > 0) copy.style.setProperty('scrollbar-gutter', 'stable', 'important');
}

/** The custom properties the page's stylesheets declare (those it may have set on the root), by sheet. */
const declared = new WeakMap<CSSStyleSheet, { rules: number; names: Set<string> }>();
function customNames(): Set<string> {
  const all = new Set<string>();
  const walk = (rules: CSSRuleList, into: Set<string>) => {
    for (const r of rules) {
      const style = (r as CSSStyleRule).style;
      if (style) for (let i = 0; i < style.length; i++) if (style[i].startsWith('--')) into.add(style[i]);
      if ((r as CSSGroupingRule).cssRules) walk((r as CSSGroupingRule).cssRules, into);
    }
  };
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    try {
      const hit = declared.get(sheet);
      let names = hit?.names;
      if (!hit || hit.rules !== sheet.cssRules.length) {
        names = new Set();
        walk(sheet.cssRules, names);
        declared.set(sheet, { rules: sheet.cssRules.length, names });
      }
      for (const n of names!) all.add(n);
    } catch {
      // another origin's: its rules can't be read
    }
  }
  return all;
}

/**
 * A stylesheet's rules as text (its own and those it imports), with its relative URLs made absolute (the text is
 * read from the document, not from where the sheet was), or null if they can't be read (another origin's).
 */
function sheetText(sheet: CSSStyleSheet): string | null {
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    return null;
  }
  const base = sheet.href;
  return Array.from(rules, (r) => {
    const imported = r as CSSImportRule;
    if (!imported.styleSheet) return rooted(base ? absolute(r.cssText, base) : r.cssText);
    const inner = sheetText(imported.styleSheet) ?? '';
    const media = imported.media?.mediaText;
    return media ? `@media ${media} {\n${inner}\n}` : inner;
  }).join('\n');
}

/** The page's root is the copy's <html>, which isn't a document's root: rules for :root are for it too. */
const rooted = (css: string) => css.replace(/:root\b/g, ':is(html,:root)');

const absolute = (css: string, base: string) =>
  css.replace(/url\((["']?)([^"')]+)\1\)/g, (all, q: string, url: string) => {
    try {
      return /^(data|blob|https?):|^#/.test(url) ? all : `url(${q}${new URL(url, base).href}${q})`;
    } catch {
      return all;
    }
  });

/** Whether a change to the document touches a stylesheet outside the body (its element, its text, its link). */
function touchesSheets(r: MutationRecord): boolean {
  const sheet = (n: Node) => n.nodeName === 'STYLE' || (n.nodeName === 'LINK' && /stylesheet/i.test((n as Element).getAttribute('rel') ?? ''));
  if (r.type === 'childList') return [...r.addedNodes, ...r.removedNodes].some(sheet);
  return sheet(r.type === 'characterData' ? r.target.parentNode ?? r.target : r.target);
}

/** A copy of the page behind one glass, filtered by the glass's filter. */
export class Mirror {
  /** In the glass, under its layer (Lens.setLayered): the glass's rounded box, which clips what the filter draws. */
  readonly clip: HTMLDivElement;
  private readonly glass: HTMLElement;
  // the filtered element: the copy's shadow host, over the glass's border box
  private readonly host: HTMLDivElement;
  private readonly root: ShadowRoot;
  // the page's stylesheets (those outside its body), and each's copy
  private readonly sheets: HTMLDivElement;
  private sheetCopies: { from: CSSStyleSheet | null; owner: Element; copy: Element; rules: number }[] = [];
  // what the copy holds of the page: the filter's region (see setSize); in it the viewport, placed (and scaled, as the
  // glass is) so that it lines up with the page; and in that, where the document's top left is (the initial
  // containing block), scrolled as the page is
  private readonly held: HTMLDivElement;
  private from = 0;
  private readonly viewport: HTMLDivElement;
  private readonly icb: HTMLDivElement;
  // the copies of the root and the body, and of every node in the body that's copied
  private html: HTMLElement | null = null;
  private body: HTMLElement | null = null;
  private copies = new WeakMap<Node, Node>();
  // copies that follow the page's element without telling: hollow glass (its size), form controls (what's typed),
  // canvases and videos (their pixels)
  private hollows = new Map<HTMLElement, { copy: HTMLElement; size: string }>();
  private controls = new Map<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>();
  private media = new Map<HTMLCanvasElement | HTMLVideoElement, { copy: HTMLCanvasElement; frame: number }>();
  // the page's animations counted when last looked at, and each one's twin on the copy
  private animations = -1;
  private twins = new WeakMap<Animation, Animation>();
  private placed = '';
  private rootKey = '';
  private filter = 'none';
  private stale = true;

  constructor(glass: HTMLElement) {
    this.glass = glass;
    this.clip = document.createElement('div');
    this.clip.setAttribute('aria-hidden', 'true');
    this.clip.inert = true;
    this.clip.dataset.lgLayer = 'mirror';
    // contained, the copy's layout never touches the page's (paint containment isn't: in Chromium it moves what's in
    // it to whole pixels, which at a glass half a pixel off is 10 levels off)
    this.clip.style.cssText = 'position:absolute;z-index:-2;pointer-events:none;margin:0;padding:0;border:0;box-sizing:border-box;border-radius:inherit;overflow:clip;contain:size layout;display:none;';
    // WebKit's filter regions (userSpaceOnUse) are from the nearest transformed element: the filtered one is
    this.host = document.createElement('div');
    this.host.style.cssText = 'position:absolute;left:0;top:0;margin:0;padding:0;border:0;transform:translate(0);';
    this.clip.append(this.host);
    this.root = this.host.attachShadow({ mode: 'open' });
    this.sheets = document.createElement('div');
    this.sheets.hidden = true;
    // (each as nothing but what it's here for: nothing inherited from the glass reaches the copy, and no rule of the
    // page's for divs applies)
    this.viewport = document.createElement('div');
    this.viewport.style.cssText = 'all:initial;display:block;position:absolute;transform-origin:0 0;';
    this.icb = document.createElement('div');
    this.icb.style.cssText = 'all:initial;display:block;position:absolute;';
    this.viewport.append(this.icb);
    this.held = document.createElement('div');
    this.held.style.cssText = 'all:initial;display:block;position:absolute;overflow:clip;';
    this.held.append(this.viewport);
    this.root.append(this.sheets, this.held);
    mirrors.add(this);
    start();
  }

  /** The glass's filter (CSS), or 'none': then nothing is drawn, and nothing done every frame. */
  setFilter(css: string) {
    if (css === this.filter) return;
    this.filter = css;
    this.host.style.setProperty('filter', css);
    this.clip.style.display = css === 'none' ? 'none' : '';
    if (css !== 'none') wake();
  }

  /**
   * The glass's border box: its size, and its borders (the clip is placed in its padding box); and how far past it the
   * filter's region reaches up and to the left (`from`) and right and down (`reach`), which is as far as the copy goes.
   * WebKit draws the filter's input from as far up and to the left as its outsets for the filter reach (outsets.ts),
   * and fits that in the region as if it started where the region does: past a region that reaches less far, the copy
   * would be drawn moved right and down by the difference (Safari 26 draws it so whatever the copy: there the region
   * reaches as far as the outsets, Lens.place). Nor does it go past the glass's right and bottom edges where Chromium's
   * backdrop filter has nothing of the page there: at any device pixel ratio but 1 (measured at 1.5, 2 and 3 with the
   * frost of macOS's glass, which reads furthest: it blurs there as a copy cut at those edges does, to a hundredth of a
   * level).
   */
  setSize(w: number, h: number, from: number, reach: number) {
    const cs = getComputedStyle(this.glass), past = devicePixelRatio === 1 ? reach : 0;
    Object.assign(this.clip.style, { left: `${-(parseFloat(cs.borderLeftWidth) || 0)}px`, top: `${-(parseFloat(cs.borderTopWidth) || 0)}px`, width: `${w}px`, height: `${h}px` });
    Object.assign(this.host.style, { width: `${w}px`, height: `${h}px` });
    Object.assign(this.held.style, { left: `${-from}px`, top: `${-from}px`, width: `${w + from + past}px`, height: `${h + from + past}px` });
    if (from !== this.from) {
      this.from = from;
      this.placed = '';
      this.place();
    }
  }

  destroy() {
    mirrors.delete(this);
    this.clip.remove();
    if (!mirrors.size) stop();
  }

  // ---------------------------------------------------------------- the copy

  /** The copy made anew: the body cloned, the page's stylesheets, the root's style, scroll positions, animations. */
  private build() {
    this.stale = false;
    this.copies = new WeakMap();
    this.hollows.clear();
    this.controls.clear();
    this.media.clear();
    const html = document.documentElement.cloneNode(false) as HTMLElement;
    for (const a of [...html.attributes]) if (!kept(html, a.name)) html.removeAttribute(a.name);
    const body = this.clone(document.body) as HTMLElement;
    html.append(body);
    this.html = html;
    this.body = body;
    this.copies.set(document.documentElement, html);
    this.restyleSheets();
    this.icb.replaceChildren(html);
    this.rootKey = '';
    this.restyleRoot();
    for (const el of document.body.querySelectorAll('*')) if (el.scrollTop || el.scrollLeft) scrolled.add(el);
    this.animations = -1;
  }

  /** A deep copy of `node`, every node in it remembered as the copy of the page's. */
  private clone(node: Node): Node {
    this.adopt(node, node.cloneNode(true));
    // (a video's copy is a canvas in its place)
    return this.copies.get(node)!;
  }

  /** Walk a node and its fresh copy together: each remembered, and made as the copy should have it. */
  private adopt(from: Node, copy: Node) {
    this.copies.set(from, copy);
    if (from.nodeType !== 1) return;
    const el = from as Element, to = copy as Element;
    for (const a of [...to.attributes]) if (!kept(el, a.name)) to.removeAttribute(a.name);
    if (isGlass(el)) {
      this.hollow(el as HTMLElement, to as HTMLElement);
      return;
    }
    const tag = el.localName;
    if (FRAMES.has(tag) || tag === 'video' || tag === 'audio') {
      to.replaceChildren();
      if (tag === 'video') this.replaceVideo(el as HTMLVideoElement, to as HTMLElement);
      return;
    }
    if (tag === 'style') to.textContent = rooted(el.textContent ?? '');
    if (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) unscroll(el as HTMLElement, to as HTMLElement);
    if (tag === 'canvas') this.media.set(el as HTMLCanvasElement, { copy: to as HTMLCanvasElement, frame: -1 });
    if (tag === 'input' || tag === 'textarea' || tag === 'select') this.controls.set(el as HTMLInputElement, to as HTMLInputElement);
    let f = from.firstChild, c = copy.firstChild;
    while (f && c) {
      const nf = f.nextSibling, nc = c.nextSibling;
      this.adopt(f, c);
      f = nf;
      c = nc;
    }
    // a shadow root of the page's own (a custom element's copy makes its own when it's defined)
    const shadow = (el as HTMLElement).shadowRoot;
    if (shadow && !(to as HTMLElement).shadowRoot) {
      try {
        const into = (to as HTMLElement).attachShadow({ mode: 'open' });
        into.adoptedStyleSheets = shadow.adoptedStyleSheets;
        for (const n of shadow.childNodes) into.append(this.clone(n));
      } catch {
        // an element that can't have one
      }
    }
  }

  /** Glass in the copy: its box as the page lays it out, nothing in it drawn. */
  private hollow(el: HTMLElement, copy: HTMLElement) {
    copy.replaceChildren();
    const size = `${el.offsetWidth}x${el.offsetHeight}`;
    this.hollows.set(el, { copy, size });
    copy.style.cssText = `${el.style.cssText};visibility:hidden!important;box-sizing:border-box!important;width:${el.offsetWidth}px!important;height:${el.offsetHeight}px!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;flex:none!important;backdrop-filter:none!important;`;
  }

  /** A video's copy: a canvas of its size, which its frames are drawn into (a copy of a video would play on its own). */
  private replaceVideo(el: HTMLVideoElement, copy: HTMLElement) {
    const canvas = document.createElement('canvas');
    for (const a of copy.attributes) canvas.setAttribute(a.name, a.value);
    const cs = getComputedStyle(el);
    canvas.style.width = cs.width;
    canvas.style.height = cs.height;
    canvas.style.objectFit = cs.objectFit;
    canvas.style.objectPosition = cs.objectPosition;
    copy.replaceWith(canvas);
    this.copies.set(el, canvas);
    this.media.set(el, { copy: canvas, frame: -1 });
  }

  /** The page's stylesheets outside its body (those in it are in the copy), each as a copy: its rules, or its link. */
  private restyleSheets() {
    const owners = [...document.querySelectorAll('style, link[rel~="stylesheet"]')].filter((n) => !document.body.contains(n));
    this.sheetCopies = owners.map((owner) => {
      const from = (owner as HTMLStyleElement | HTMLLinkElement).sheet ?? null;
      const text = from ? sheetText(from) : null;
      let copy: Element;
      if (text !== null) {
        copy = document.createElement('style');
        copy.textContent = text;
        const media = owner.getAttribute('media');
        if (media) copy.setAttribute('media', media);
      } else {
        copy = owner.cloneNode(true) as Element;
        for (const a of [...copy.attributes]) if (a.name.startsWith('on')) copy.removeAttribute(a.name);
      }
      return { from, owner, copy, rules: from && text !== null ? from.cssRules.length : -1 };
    });
    this.sheets.replaceChildren(...this.sheetCopies.map((s) => s.copy));
    this.root.adoptedStyleSheets = [...document.adoptedStyleSheets];
  }

  /**
   * What the root and the body are in the page that their copies aren't by the page's rules alone: the custom
   * properties set on the root (a rule of another origin's sheet can't be copied, and the copy would inherit the
   * glass's), the canvas (the viewport's background: the root's, or the body's when the root has none, which the
   * body then doesn't paint), and what overflows them (the viewport's).
   */
  private restyleRoot() {
    const html = this.html!, body = this.body!;
    const rcs = getComputedStyle(document.documentElement), bcs = getComputedStyle(document.body);
    const fromBody = rcs.backgroundColor === 'rgba(0, 0, 0, 0)' && rcs.backgroundImage === 'none';
    const canvas = fromBody ? bcs : rcs;
    let root = 'overflow:visible;';
    for (const n of customNames()) {
      const v = rcs.getPropertyValue(n);
      if (v) root += `${n}:${v};`;
    }
    for (const p of BACKGROUND) root += `${p}:${canvas.getPropertyValue(p)};`;
    root = `${document.documentElement.style.cssText};${root}`;
    const own = `${document.body.style.cssText};${fromBody ? 'background:none;' : ''}${rcs.overflow === 'visible' ? 'overflow:visible;' : ''}`;
    const key = `${root}|${own}|${rcs.colorScheme}`;
    if (key === this.rootKey) return;
    this.rootKey = key;
    html.style.cssText = root;
    body.style.cssText = own;
    // under the root, the canvas's colour (the browser's own where the page has none) on the whole viewport
    this.viewport.style.backgroundColor = canvas.backgroundColor === 'rgba(0, 0, 0, 0)' ? 'Canvas' : canvas.backgroundColor;
    this.viewport.style.colorScheme = rcs.colorScheme;
  }

  /** Changes to the document, made to the copy. */
  patch(records: MutationRecord[]) {
    if (this.stale || !this.html) return;
    const parents = new Set<Node>(), added = new Set<Node>();
    let restyle = false, sheets = false;
    for (const r of records) {
      const t = r.target;
      const copy = t === document.documentElement && r.type === 'childList' ? null : this.copies.get(t);
      if (!copy) {
        // a stylesheet outside the body, or its text; or a body put in another's place
        if (!document.body.contains(t)) sheets ||= touchesSheets(r);
        if (r.type === 'childList' && t === document.documentElement && [...r.addedNodes].includes(document.body)) this.stale = true;
        continue;
      }
      if (r.type === 'childList') {
        r.addedNodes.forEach((n) => added.add(n));
        if (!this.hollows.has(t as HTMLElement)) parents.add(t);
        continue;
      }
      if (r.type === 'characterData') {
        (copy as CharacterData).data = (t as CharacterData).data;
        continue;
      }
      const el = t as HTMLElement, name = r.attributeName!;
      if (name === 'data-liquid-glass') {
        // glass made or taken off: its copy is made again
        if (el.parentNode) {
          parents.add(el.parentNode);
          added.add(el);
        }
        continue;
      }
      if (this.hollows.has(el)) {
        if (name !== 'style') this.copyAttribute(el, copy as Element, name);
        continue;
      }
      this.copyAttribute(el, copy as Element, name);
      if (t === document.documentElement || t === document.body) restyle = true;
    }
    if (this.stale) return;
    for (const p of parents) this.children(p, added);
    if (sheets) this.restyleSheets();
    if (restyle || sheets) this.restyleRoot();
  }

  private copyAttribute(el: Element, copy: Element, name: string) {
    if (!kept(el, name)) return;
    const v = el.getAttribute(name);
    if (v === null) copy.removeAttribute(name);
    else if (copy.getAttribute(name) !== v) copy.setAttribute(name, v);
    if (name === 'style' && (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth)) unscroll(el as HTMLElement, copy as HTMLElement);
  }

  /**
   * A node's children in the copy as the page has them now: the copies of those added made afresh (what happened to
   * them while they were out of the document wasn't seen), the rest kept where they are.
   */
  private children(parent: Node, added: Set<Node>) {
    const into = this.copies.get(parent);
    if (!into || !(into as Node).isConnected) return;
    const want = [...parent.childNodes].map((n) => {
      const had = this.copies.get(n);
      return !had || added.has(n) || had.parentNode !== into ? this.clone(n) : had;
    });
    const keep = new Set(want);
    for (const c of [...into.childNodes]) if (!keep.has(c)) c.remove();
    let at = into.firstChild;
    for (const n of want) {
      if (n === at) at = at.nextSibling;
      else into.insertBefore(n, at);
    }
  }

  // ---------------------------------------------------------------- every frame

  /** Where the copy goes, as the page has the glass now. True if it moved. */
  place(): boolean {
    if (this.filter === 'none') return false;
    if (this.stale) this.build();
    const r = this.glass.getBoundingClientRect(), doc = document.documentElement;
    // the glass's scale (a transform of it or around it; turns aren't followed)
    const kx = this.glass.offsetWidth ? r.width / this.glass.offsetWidth : 1, ky = this.glass.offsetHeight ? r.height / this.glass.offsetHeight : 1;
    const key = [r.left, r.top, kx, ky, scrollX, scrollY, doc.clientWidth, doc.clientHeight].join();
    if (key === this.placed) return false;
    const resized = this.placed.split(',').slice(6).join() !== key.split(',').slice(6).join();
    this.placed = key;
    // Chromium's backdrop filter works from the glass's top left moved to the nearest whole px (its maps are sampled
    // there, the reads a coordinate picture shows): the filtered copy is put there, and the copy of the page moved
    // back as far, so it still lines up with the page. (The viewport is placed in what the copy holds, `from` up and
    // to the left of the glass.)
    const sx = (Math.round(r.left) - r.left) / kx, sy = (Math.round(r.top) - r.top) / ky;
    Object.assign(this.host.style, { left: `${sx}px`, top: `${sy}px` });
    Object.assign(this.viewport.style, {
      left: `${-r.left / kx - sx + this.from}px`, top: `${-r.top / ky - sy + this.from}px`, width: `${doc.clientWidth}px`, height: `${doc.clientHeight}px`,
      transform: kx === 1 && ky === 1 ? '' : `scale(${1 / kx}, ${1 / ky})`,
    });
    Object.assign(this.icb.style, { left: `${-scrollX}px`, top: `${-scrollY}px`, width: `${doc.clientWidth}px`, height: `${doc.clientHeight}px` });
    if (resized) this.restyleRoot();
    return true;
  }

  /**
   * What changes in the page without telling the document, copied if it has: hollow glass's size, what's typed, scroll
   * positions, canvases' and videos' pixels, script animations, rules a script inserted. True if a video is playing.
   */
  follow(): boolean {
    if (this.filter === 'none' || !this.html) return false;
    let playing = false;
    for (const [el, h] of this.hollows) {
      const size = `${el.offsetWidth}x${el.offsetHeight}`;
      if (size !== h.size) this.hollow(el, h.copy);
    }
    for (const [el, copy] of this.controls) {
      if (el instanceof HTMLSelectElement) {
        if ((copy as HTMLSelectElement).selectedIndex !== el.selectedIndex) (copy as HTMLSelectElement).selectedIndex = el.selectedIndex;
      } else {
        if (copy.value !== el.value) copy.value = el.value;
        if (el instanceof HTMLInputElement && (copy as HTMLInputElement).checked !== el.checked) (copy as HTMLInputElement).checked = el.checked;
      }
    }
    for (const el of scrolled) {
      const copy = this.copies.get(el) as Element | undefined;
      if (!copy) continue;
      if (copy.scrollTop !== el.scrollTop) copy.scrollTop = el.scrollTop;
      if (copy.scrollLeft !== el.scrollLeft) copy.scrollLeft = el.scrollLeft;
    }
    for (const [el, m] of this.media) {
      if (el instanceof HTMLVideoElement) {
        if (el.readyState < 2) continue;
        playing ||= !el.paused;
        const frame = el.currentTime;
        if (frame === m.frame) continue;
        m.frame = frame;
        if (m.copy.width !== el.videoWidth) m.copy.width = el.videoWidth;
        if (m.copy.height !== el.videoHeight) m.copy.height = el.videoHeight;
      } else if (m.copy.width !== el.width || m.copy.height !== el.height) {
        m.copy.width = el.width;
        m.copy.height = el.height;
      }
      const ctx = m.copy.getContext('2d');
      if (!ctx || !m.copy.width || !m.copy.height) continue;
      ctx.clearRect(0, 0, m.copy.width, m.copy.height);
      try {
        ctx.drawImage(el, 0, 0, m.copy.width, m.copy.height);
      } catch {
        // nothing to draw yet
      }
    }
    for (const s of this.sheetCopies) {
      if (s.from && s.rules >= 0 && s.from.cssRules.length !== s.rules) {
        s.rules = s.from.cssRules.length;
        s.copy.textContent = sheetText(s.from);
      }
    }
    if (this.root.adoptedStyleSheets.length !== document.adoptedStyleSheets.length) this.root.adoptedStyleSheets = [...document.adoptedStyleSheets];
    this.syncAnimations();
    return playing;
  }

  /**
   * The copy's animations at the page's: its CSS animations at the same time, and the page's script animations (which
   * aren't in the document to copy) made again on it. Only when the page's animations change.
   */
  private syncAnimations() {
    const all = document.getAnimations();
    if (all.length === this.animations) return;
    this.animations = all.length;
    for (const a of all) {
      const effect = a.effect as KeyframeEffect | null, target = effect?.target;
      const copy = target && (this.copies.get(target) as Element | undefined);
      if (!copy || !effect || a.playState === 'finished' || (this.twins.get(a)?.effect as KeyframeEffect | undefined)?.target === copy) continue;
      let twin: Animation | undefined;
      if ('animationName' in a) twin = copy.getAnimations().find((b) => 'animationName' in b && b.animationName === a.animationName);
      else if (!('transitionProperty' in a)) {
        twin = copy.animate(effect.getKeyframes(), { ...effect.getTiming(), pseudoElement: effect.pseudoElement ?? undefined } as KeyframeAnimationOptions);
        twin.playbackRate = a.playbackRate;
      }
      if (!twin) continue;
      twin.currentTime = a.currentTime;
      if (a.playState === 'paused') twin.pause();
      this.twins.set(a, twin);
    }
  }
}

// ---------------------------------------------------------------- all of them

function start() {
  if (observer) return;
  observer = new MutationObserver((records) => {
    for (const m of mirrors) m.patch(records);
    wake();
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  unwatch = watch(look);
}

function stop() {
  observer?.disconnect();
  observer = null;
  document.removeEventListener('scroll', onScroll, { capture: true });
  unwatch?.();
  unwatch = null;
  scrolled = new Set();
}

function onScroll(e: Event) {
  if (e.target instanceof Element) scrolled.add(e.target);
}

/** Once a frame while anything's going on, once a second otherwise (watch.ts): every copy placed and kept up. */
function look(): boolean {
  if (document.hidden) return false;
  let saw = false;
  for (const m of mirrors) saw = m.place() || saw;
  for (const m of mirrors) saw = m.follow() || saw;
  return saw;
}
