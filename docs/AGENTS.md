# liquid-glass-electron, for AI agents

You can build whatever you want with this library. It's a primitive, not a set of widgets: any element can be glass;
the glass can have any shape, come and go within an animation, flow into other glass, and every visual parameter can
change every frame. The demos are working reference code for all of it; read them before inventing your own approach.
They're in the repository, not the npm package: https://github.com/CharlExMachina/liquid-glass-electron/tree/main/demo/demos
(clone it and `pnpm demo` to see them; `pnpm playground` for every option).

## The whole API

```js
import {
  glass, unglass, glassOf, autoGlass,            // glass on an element
  container, uncontainer, union,                  // several shapes as one piece of glass
  glassGroup,                                     // many glass elements, one backdrop filter (sibling glass gets one by itself)
  morph, materialize,                             // glass flowing from one element to another, appearing, leaving
  glassButton, scrollEdge,                        // Apple's button styles, scroll edges
  setEnvironment, getEnvironment, refreshAll,     // theme, Clear/Tinted, accessibility
  DEFAULTS, VARIANTS,
} from 'liquid-glass-electron';

const g = glass(el, { /* options */ });   // returns a handle
g.set({ strength: 0.4 });                 // any options; cheap enough for every frame (see "What's cheap")
await g.animate({ strength: 1, refraction: 1.2 }, { duration: 250, easing: 'cubic-bezier(.3,1.4,.5,1)' });
g.options;                                // what's in effect
g.destroy();                              // the element's own styles come back
```

Types: `dist/liquid-glass.d.ts`. Every option, with its default and meaning: the README's Options tables, or
`src/options.ts`.

Options can also come from data attributes (`data-glass-refraction="0.4"`, `data-glass='{"shape":"capsule"}'`,
`data-glass="regular"`) and CSS custom properties (`--glass-refraction: 0.4`), with `autoGlass()` applying glass to
`[data-glass]` elements as they appear. Precedence: defaults < variant < CSS < data attributes < `glass()` options.

## Recipes, and where each is shown working

| You want | Do this | See |
|---|---|---|
| A control that turns to glass only while touched (iOS 26 slider and switch knobs) | The element's own CSS background is the solid look; animate `strength` 0 → 1 (or transition `--glass-strength`) while fading that background out, and `scale` it up. For Apple's look use `bevelMode: 2` on a slider's knob (the rim magnifies toward the middle, so a track flares where it enters) and `bevelMode: 3` on a switch's (it shrinks what's behind, as iOS's does), `baseBrightness: 0` on light pages, and draw the rim's line and shading in CSS (`.ios-knob::after`; the switch's is an image, `surface()`). macOS's knobs (`controls.js`) are measured: their surface adds light at the rim and takes it away at the edge, which no blend can, so it's the glass's own `surface` (a gain and an offset), and the knobs sit in a glass panel. Keep a trace of frost (`blurAmount` above 0) on glass whose frost is transitioned: 0 → above 0 changes the filter's structure, which costs a frame | `demo/demos/ios.js`, `demo/demos/controls.js` |
| Glass that comes and goes within any animation | `g.set({ strength })` each frame, `g.animate({ strength })`, or a CSS transition/keyframes on `--glass-strength` | `demo/demos/ios.js` |
| A lens that slides between positions (segmented control) | One glass element moved with `translate`; `strength` up while it moves, down when it lands | `demo/demos/ios.js` |
| A menu or sheet that grows out of its button | `await morph(button, menu)` (menu laid out, `visibility: hidden`); back: `morph(menu, button)` | `demo/demos/morph.js` |
| A pop-up menu that swells out of a small blob | The menu is glass; animate its own `scale` from small with a spring while `g.animate({ strength: 1 })` runs, items fading in after (the glass is in the element's space, so it follows the transform) | `demo/demos/ios.js` |
| Any option driven by CSS transitions | Every number option's `--glass-*` property is registered as a number already, so it interpolates: transition it. Don't register one yourself with an initial value (a page's `@property` would give every element that value, glass that should have its variant's instead; the library's registration wins anyway). Don't also pass that option to `glass()`: options passed there win over CSS | `demo/demos/ios.css` |
| Notifications, popovers appearing | `materialize(el, 'in')`, `materialize(el, 'out')` | `demo/demos/toasts.js` |
| Many glass elements on screen at once (a grid of tiles, a long toolbar, a dock) | Nothing: sibling glass that doesn't overlap shares one backdrop filter by itself (each element stays glass of its own and looks the same). To change them together and keep them one filter, `const g = glassGroup(parentOrElements, options)`: `g.set()`/`g.animate()` change every member at once; a member changed on its own gets its own filter while it differs. `group: false` keeps an element out. See the rules for groups below | `demo/demos/many.js` |
| Grouped buttons on one piece of glass | Make the group element glass (`shape: 'capsule'`), buttons plain inside | `demo/demos/toolbar.js` |
| Shapes that flow together like liquid, and split | `container(parent, { spacing })`; members are children with `data-glass-member`; move them with CSS (transitions are followed) | `demo/demos/container.js` |
| Any shape | `shape: 'path', path: 'M…Z', pathBox: '0 0 100 100'`; or `shape: 'squircle'`, `'capsule'`, `'circle'`, `'concentric'` | `demo/demos/playground.js` (shape menu) |
| A magnifier | `bevelMode: 1, refraction: 2–3, shape: 'circle'`, move it with `translate` | `demo/demos/magnifier.js` |
| Draggable glass that stretches as it moves | `floating: true, elasticity: 0.15` | `demo/demos/drag.js` |
| Bars over scrolling content | glass on a fixed/sticky bar; `scrollEdge(scroller, { style: 'soft' })` | `demo/demos/scroll.js` |
| Apple's button styles | `glassButton(el, 'glass' \| 'prominent')`; accent from `--glass-accent` | `demo/demos/buttons.js` |
| Glass over video, canvas, CSS animation | Nothing special: it bends whatever is drawn behind it, live | `demo/demos/video.js`, `demo/demos/drag.js` |
| A website whose glass also bends in Safari and Firefox | Nothing special: there the glass bends a live copy of the page behind it. Read [Websites](#websites-safari-and-firefox) | `demo/web/minimal.html` |
| Apple's glass as macOS 27 draws it | `variant: 'regular'` or `'clear'` (both frosted, `clear` more so with less colour, a lens along the rim; in a focused window as macOS draws them there, `clear` unfrosted; measured against SwiftUI's own, `pnpm test:native`); no variant for liquidglass's sharp bending; `blurAmount` for your own frost | `demo/demos/appearance.js`, `native/Glass.swift` |
| Dark mode, Tinted, accessibility | `setEnvironment({ dark, appearance: 'tinted', reduceTransparency, increaseContrast, reduceMotion })` | `demo/demos/appearance.js` |
| Glass that looks as macOS's does in the window in use (clear glass unfrosted, both lit along their edges) | automatic: the variants follow `document.hasFocus()`; `setEnvironment({ active: true })` (or `false`) fixes it, e.g. for screenshots | `demo/demos/appearance.js` |
| Every knob at once | the playground: it prints the `glass()` call for what you set | `demo/demos/playground.js` |

## What's cheap, what isn't

- **Cheap, every frame:** `strength`, `refraction`, `chromAberration` (while it stays above 0), `blurAmount` (while it
  stays at or above ~0.07), `saturation`, `brightness`, `tint`, `tintStrength`, `opacity` (while below 1), shadow
  options; moving or scaling the element with CSS transforms; resizing it (the map stretches, then is redrawn when the
  size settles).
- **A new map (a few ms on the CPU; fine now and then, not every frame):** `zRadius`, `cornerRadius`, switching
  between `rect`, `capsule`, `circle`, `concentric`, a new `path`. Maps are cached, so going back and forth between two
  values is cheap after the first time.
- **A rebuild of the filter (the same):** fringe on or off (`chromAberration` 0 ↔ above 0), frost on or off
  (`blurAmount` 0 ↔ above 0), `bevelMode`, `distortion` on/off, `smooth`, `magnify`, `opacity` 1 ↔ below 1, `refraction` 0 ↔ above 0, a free shape (`squircle`, `path`) on or
  off, `backdrop`.
- **Per frame while anything on the page changes, every backdrop filter costs a little** (Chromium re-runs every
  one). Glass at `strength: 0` and `refraction: 0` costs nothing. Sibling glass shares one filter by itself (see the
  rules for groups); keep many glass elements siblings, not overlapping, and they cost about one. Shapes that may flow
  together go in one `container`.

## Rules that silently break glass

1. **Inside glass that has glass in it, no `mix-blend-mode`** except in an element of its own (`isolation: isolate`
   on its parent): blending isolates the outer glass's stacking context, and its glass, a layer in it, goes blind. Glass
   inside glass itself is fine (the outer one paints on a layer behind its content, and the inner sees through it).
2. **No `opacity` < 1, `filter`, `mask`, `clip-path` or `mix-blend-mode` on an ancestor** of glass: the bending turns
   off. Fade glass with its own `opacity` or `strength`.
3. **The element's own border isn't drawn** (the light is a `border-image`). Use `edgeHighlight`.
4. **Glass needs something behind it** to look like glass: photos, colour, text. Over a flat colour it's just a tint.
5. **Only Chromium's compositor bends whatever is behind the glass** (Electron is Chromium). In Safari and Firefox
   the glass runs the same filter over a live copy of the page behind it (`[data-lg-layer="mirror"]`, inert, in a
   shadow root). Glass inside glass sees the page there, not the outer glass; in Safari the fringe is one bend.
6. **CSP:** `img-src` must allow `data:`.

## Websites: Safari and Firefox

Nothing in this section is needed any more: in Safari and Firefox the glass bends a live copy of the page behind it,
whatever the page is. What follows is the WebGL2 shader those browsers used before, over one picture the page names
(`backdropSource`); it runs now only with `globalThis.LIQUID_GLASS_WEBGL = true`, and goes in a later release. Start
from `demo/web/minimal.html` in the repository (one file, about 50 lines;
https://github.com/CharlExMachina/liquid-glass-electron/blob/main/demo/web/minimal.html), or this:

```html
<img id="backdrop" src="photo.jpg" alt="">   <!-- position: fixed; inset: 0; width/height: 100%; object-fit: cover; z-index: -1 -->
<nav data-glass="regular" data-glass-shape="capsule">…</nav>
<div class="card" data-glass="regular">…</div>
<script type="module">
  import { autoGlass } from './liquid-glass.js';     // dist/liquid-glass.js, copied next to the page: one file, no imports
  autoGlass('[data-glass]', { backdropSource: '#backdrop' });
</script>
```

(`dist/liquid-glass.iife.js` is the same as a classic script, `window.LiquidGlass`; the `.min.js` of either is the
same, smaller. With a bundler: `import { autoGlass } from 'liquid-glass-electron'`. Per element instead:
`data-glass-backdrop-source="#backdrop"`.)

1. **The source is an `<img>`, `<video>` or `<canvas>`**, or a selector for one. A CSS `background-image` can't be
   named: draw the picture as an `<img>` with `object-fit: cover` (`object-fit` and `object-position` are followed).
   Anything else named gets the plain blur, and a warning in the console that says why.
2. **Keep the picture under the glass wherever the glass goes.** Where the glass leaves the picture it stops bending:
   past the picture's edge it's the plain blur glass has without a source (frost and colour, nothing bent), and the
   bent picture fades into that at the edge. A fixed or sticky bar over a page that scrolls past its hero is the usual
   way to get there: make the picture `position: fixed` and as large as the window, as above. Over sections laid on
   the picture, the glass still bends the picture, not the sections (rule 3), so keep them translucent enough that
   this reads.
3. **Only the picture is seen through the glass** there: in Safari and Firefox, text and elements between the picture
   and the glass don't show through it (in Chromium they do, bent). Put text on the glass, not under it.
4. **A selector is looked up again whenever the document changes**, so the picture may come after `glass()` (a
   framework that renders it later), be replaced by another element the selector matches, or get another `src`: the
   glass follows. Until something matches, the glass is the plain blur. Serve the page over http(s): Chrome loads no
   ES module from `file://`.
5. **Same origin**, or served with CORS headers and `crossorigin="anonymous"` on the element; otherwise the plain blur
   (and a warning). It's tried again when the element's `src` or `crossorigin` changes, or another source is set.
6. **What the shader doesn't do:** `container()` (falls back to the blur), glass inside glass sees only the picture,
   `distortion`, `backdrop`, rotation. Groups don't apply and aren't needed.
7. **Check it:** in Firefox or Safari each glass element has a `canvas[data-lg-layer="backdrop"]` child, drawn. No canvas
   means the plain blur (no source, not an image/video/canvas, another origin without CORS, no WebGL2). A canvas with
   a `backdrop-filter` of its own is glass that reaches past its picture (rule 2).
   `globalThis.LIQUID_GLASS_WEBGL = true` before the first `glass()` draws with the shader in Chrome or Electron too,
   to see it there.

## Rules for groups (glassGroup)

`glass()` puts sibling glass in a group by itself; `glassGroup()` makes one you control. A group's layer bends the
backdrop for all its members at once, before any of them paints. So:

1. **Members are siblings that don't overlap.** Elements in another parent, or overlapping one already in, keep a
   filter of their own.
2. **Nothing may be painted between members near their edges.** The rim samples the backdrop up to a few dozen px past
   the edge (more with high `refraction`); separate glass would bend another member's glass, shadow or a sibling drawn
   there, the group bends what's behind all of them (Apple's rule too: glass doesn't sample glass). A group made by
   `glass()` checks: a member with a positioned sibling or stacking context between it and the layer, over what it
   bends, keeps its own filter. A `glassGroup` trusts you: leave the gaps empty, or don't group those.
3. **Moves are fine.** Inline style or class changes on a member, its transitions and animations (CSS or `--glass-*`),
   a size change, hover, press, drag: the member gets its own filter at once, in the same frame. A move that touches
   nothing on it (a stylesheet rule, a layout shift, `el.animate()`) is seen a frame later. It goes back into the group
   once it has stayed put for ~120 ms; one that keeps moving keeps its own filter meanwhile.
4. **What stays out on its own** (glass of its own, still correct): free shapes (`squircle`, `path`), `distortion`,
   `backdrop`, glass that doesn't bend, `position: sticky`, `group: false`, and members with `opacity`, `filter`,
   `mask`, `clip-path`, `mix-blend-mode`, a rotation or a scale on them. A group made by `glass()` also leaves out glass
   far from the rest (its layer would be over 3× the glass in it).
5. In-flow members (`static`/`relative`) make their parent `position: relative` if it's static, so the layer moves
   with them (a group made by `glass()` only if that moves nothing else in the parent; otherwise they keep their own
   filters); members are `isolation: isolate` while the group draws them (a backdrop filter made them stacking contexts
   too).

## Checking your work

Glass is drawn by the compositor, so check it visually: capture the window (`webContents.capturePage()`) or record
frames (`webContents.beginFrameSubscription`), as `demo/main.mjs --shot` and `--record` do, and look at the in-between
frames of animations.

In Safari and Firefox the glass is a canvas inside the element (`canvas[data-lg-layer="backdrop"]`), which a page can
read back (`toDataURL()`): `pnpm test:web` does, against Chromium's own drawing of the same case. No such canvas means
the glass fell back to the blur (no usable `backdropSource`; the console says which, if the page named one that
can't be used).
