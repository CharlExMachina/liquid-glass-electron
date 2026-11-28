# Glass in Safari and Firefox, over the live page (the mirror)

## Sub-features

- Bending, frost, colour, fringe, surface, free shapes, containers: the filter Chromium runs as a backdrop filter, run
  as a `filter` over a copy of the page (`src/mirror.ts`), each bending pass reading a map of its own that says where
  Chromium's reads (`src/reads.ts`).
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
- Each engine stretches a map, un-premultiplies it and rounds a shift its own way (`engine().read`): a map shared
  with Chromium reads a pixel off in most of the glass. The passes' own maps are worked out on the CPU as Chromium
  reads its map, a byte per pixel of shift. Check it with a picture of its own coordinates under the glass.
- Chromium magnifies an feImage with Mitchell's cubic (B = C = ⅓), not bilinearly, and draws one of a pixel per device
  pixel as it is (`stretchMap`). Bilinear greys read Chromium's pixel in 92% of a star's glass, Mitchell's in 99.5%.
- WebKit sizes what it filters by adding up every displacement's half scale: a filter region that reaches less far
  past the element draws the bent glass that much up and to the left (`outsets` in `place()`).
- Chromium's backdrop filter works from the glass's top left rounded to a whole CSS px; the filtered copy is put
  there (`Mirror.place()`). Firefox spaces a convolution's taps a CSS px apart (`kernelUnitLength` sets device px).
- `contain: paint` on the copy's clip moves it to whole pixels in Chromium (10 levels off at a half-pixel glass): the
  clip has `contain: size layout` only.
- Safari's WebDriver screenshots are Display P3: convert to sRGB (`sips --matchTo '.../sRGB Profile.icc'`) before
  comparing. Firefox's BiDi captures come at its own device pixels per CSS px (`layout.css.devPixelsPerPx`), not the
  viewport's scale.
