# Glass in Safari and Firefox, over the live page (the mirror)

## Sub-features

- Bending, frost, colour, fringe (one bend in Safari), surface, free shapes, containers: the filter Chromium runs as a
  backdrop filter, run as a `filter` over a copy of the page (`src/mirror.ts`).
- The copy: the body cloned into a shadow root under the glass's layer (`[data-lg-layer="mirror"]`), styled by the
  page's stylesheets, every glass hollow, frames empty, videos as canvases.
- Kept live: DOM changes (a MutationObserver), typed values, scroll positions, canvas and video pixels, animations.
- Placed by the glass's box and the page's scroll: fixed overlays, scrolled pages, moving and scaled glass.
- The glass's own content still takes the pointer and the keyboard (the copy is inert, `pointer-events: none`).

## How to get to it (user POV)

Any page with `glass(el)` opened in Safari or Firefox. In Chromium, `globalThis.LIQUID_GLASS_MIRROR = true` set
before the first `glass()` draws the same way (that is how it's held to the compositor on one engine).

## Driving it

The gate is `test/parity` (Chromium's compositor against the mirror in Chromium, WebKit and Firefox, over a DOM
dashboard). By hand: open a page with glass in Safari and check `document.querySelector('[data-lg-layer=mirror] >
div').shadowRoot` holds the page, and that typing into the glass's form works.

## Gotchas

- Safari composites a scrollable box on its own layer, which an ancestor's SVG filter doesn't reach: the copy's
  scroll containers are `overflow: hidden` (still scrolled from script).
- WebKit draws a filter primitive's second input from the wrong place when it comes from a displacement:
  `engine().bentSecond` is false there, and the graph never does that.
- `contain: paint` on the copy's clip moves it to whole pixels in Chromium (10 levels off at a half-pixel glass): the
  clip has `contain: size layout` only.
- Safari's WebDriver screenshots are Display P3: convert to sRGB (`sips --matchTo '.../sRGB Profile.icc'`) before
  comparing. Firefox's BiDi captures come at its own device pixels per CSS px (`layout.css.devPixelsPerPx`), not the
  viewport's scale.
