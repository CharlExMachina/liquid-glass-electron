// The optics against liquidglass's shader formulas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundedRect } from '../../src/field.ts';
import { blurSigma, boxShadow, boxShadowAlpha, colorMatrix, FRINGE, fringeShare, fringeShares, height, macFrost, macLens, macLensSize, macMaxLuma, oddBlurs, outlineShadow, shiftAt, slope, switchLens, tintGains } from '../../src/optics.ts';

const near = (a: number, b: number, eps = 1e-6, msg?: string) => assert.ok(Math.abs(a - b) <= eps, msg ?? `${a} ≉ ${b}`);
const defaults = { refraction: 0.69, bevel: 40, dome: false, magnify: true };

test('the bevel is a quarter circle of radius zR, flat beyond it', () => {
  near(height(0, 40), 0);
  near(height(40, 40), 40);
  near(height(100, 40), 40);
  near(height(20, 40), Math.sqrt(20 * 60));
  // its slope over ±2 px, as the shader takes it: finite at the edge, zero on the flat top
  near(slope(0, 40), Math.sqrt(2 * 78) / 4);
  near(slope(60, 40), 0);
});

test('a pill bends inward at the rim, by liquidglass\'s biconvex formula', () => {
  const f = roundedRect(420, 220, [40, 40, 40, 40]);
  // the middle of the left edge, 2 px in: shift = hGrad·(1 − 1/1.5)·(2 + 0.5·h/zR)·refraction·30 + magnification
  const [x, y] = shiftAt(2, 110, f, { ...defaults, magnify: false });
  const g = (height(4, 40) - height(0, 40)) / 4;
  near(x, g * (1 / 3) * (2 + 0.5 * height(2, 40) / 40) * 0.69 * 30, 1e-9);
  near(y, 0, 1e-9);
  assert.ok(x > 40, 'the rim moves samples far inward');
});

test('the shift is antisymmetric about the middle, and nothing at the middle', () => {
  const f = roundedRect(300, 160, [30, 30, 30, 30]);
  for (const [x, y] of [[3, 80], [20, 15], [150, 5], [60, 40]]) {
    const [a, b] = shiftAt(x, y, f, defaults);
    const [c, d] = shiftAt(300 - x, 160 - y, f, defaults);
    near(a, -c, 1e-9);
    near(b, -d, 1e-9);
  }
  const [mx, my] = shiftAt(150, 80, f, defaults);
  near(mx, 0, 1e-9);
  near(my, 0, 1e-9);
});

test('magnification pulls by refraction × 4 px at the edge of the flat top', () => {
  const f = roundedRect(400, 400, [20, 20, 20, 20]);
  // on the flat top (past the bevel), x = 100: pull (200 − 100)/200 = 0.5
  const [x] = shiftAt(100, 200, f, defaults);
  near(x, 0.5 * 0.69 * 4, 1e-9);
});

test('a dome moves every sample toward the middle by refraction × 0.35 × depth', () => {
  const f = roundedRect(400, 400, [200, 200, 200, 200]);
  const [x, y] = shiftAt(150, 200, f, { ...defaults, dome: true });
  near(x, 50 * 0.69 * 0.35, 1e-9);
  near(y, 0, 1e-9);
});

test('the colour fringe is macOS\'s: a fixed Δ either way of the lens, blue further across and red further down, whatever the refraction', () => {
  // at the rim, where the shift is rimPx × refraction: Δ = chromAberration × FRINGE px either way of green
  for (const refraction of [0.5, 1, 2]) {
    const rim = 40 * refraction;
    near(rim * fringeShare(1, 0.05, 40, refraction) - rim, 0.05 * FRINGE, 1e-9);
    near(rim - rim * fringeShare(-1, 0.05, 40, refraction), 0.05 * FRINGE, 1e-9);
    near(fringeShare(0, 0.05, 40, refraction), 1);
  }
  // blue further along the shift whichever way the lens bends
  near(-40 * fringeShare(1, 0.05, 40, -1) + 40, -0.05 * FRINGE, 1e-9);
  // no bending, no fringe (macOS draws none without its lens); nor before the map is drawn
  near(fringeShare(1, 0.05, 40, 0), 1);
  near(fringeShare(1, 0.05, 0, 1), 1);
  // across, blue is the one further; down, red (as macOS's filter has it); green follows the lens both ways
  const [r, g, b] = fringeShares(0.05, 40, 1);
  assert.ok(b.x > 1 && r.x < 1 && r.y > 1 && b.y < 1);
  near(g.x, 1);
  near(g.y, 1);
  near(r.y, b.x, 1e-12);
});

test('blurAmount is three passes of liquidglass\'s 9-tap blur, as one Gaussian', () => {
  near(blurSigma(0), 0);
  near(blurSigma(1), Math.sqrt(3) * 1.75 * 2.5);
  near(blurSigma(-1), 0);
});

test('the colour matrix is the identity with nothing set, and applies saturation, brightness and tint', () => {
  const id = colorMatrix(0, 0, [1, 1, 1]);
  assert.deepEqual(id.map((v) => +v.toFixed(12)), [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]);
  // grey stays grey under saturation
  const sat = colorMatrix(0.8, 0, [1, 1, 1]);
  for (let r = 0; r < 3; r++) near(sat[r * 5] + sat[r * 5 + 1] + sat[r * 5 + 2], 1, 1e-9);
  // brightness scales
  near(colorMatrix(0, 0.2, [1, 1, 1])[0], 1.2);
  // liquidglass's cool tint at full strength
  assert.deepEqual(tintGains(1), [0.92, 0.95, 1.05]);
  assert.deepEqual(tintGains(0), [1, 1, 1]);
});

test('the shadow is liquidglass\'s, squared as its canvas draws it', () => {
  // at the edge (from 1 px out): (0.65 + 0.35) × opacity, squared
  near(boxShadowAlpha(-1, 0.3, 10), 0.09, 1e-12);
  near(boxShadowAlpha(-11, 0.3, 10), (0.3 * (0.65 * Math.exp(-1) + 0.35 * Math.exp(-2))) ** 2, 1e-12);
  assert.equal(boxShadow(0, 10, 1), 'none');
  assert.match(boxShadow(0.3, 10, 1), /^0 1px 9px 5px rgb\(0 0 0 \/ 0\.06\), 0 1px 13px -4px rgb\(0 0 0 \/ 0\.186\)$/);
});

test('Apple\'s lens (bevelMode 2) pulls the rim toward the middle and leaves the middle flat', () => {
  const f = roundedRect(113, 83, [41.5, 41.5, 41.5, 41.5]);
  const o = { refraction: 1, bevel: 24, dome: false, rim: true, magnify: false };
  // at the edge, halfway to the middle (refraction 1); the samples on a ray all head for the middle
  const [ex, ey] = shiftAt(0.01, 41.5, f, o);
  near(ex, (56.5 - 0.01) * 0.5 * (1 - 0.01 / 24) ** 2, 1e-6);
  near(ey, 0, 1e-9);
  // falling as (1 − d/zR)²: a quarter at half the depth
  near(shiftAt(12, 41.5, f, o)[0], (56.5 - 12) * 0.5 * 0.25, 1e-6);
  // nothing from zR in, so the middle isn't magnified
  assert.deepEqual(shiftAt(30, 41.5, f, o).map((v) => Math.abs(v)), [0, 0]);
  assert.deepEqual(shiftAt(56.5, 41.5, f, o).map((v) => Math.abs(v)), [0, 0]);
  // linear in refraction
  near(shiftAt(4, 41.5, f, { ...o, refraction: 2 })[0], 2 * shiftAt(4, 41.5, f, o)[0], 1e-9);
});

test('Apple\'s switch lens (bevelMode 3) shrinks what\'s behind it, parts at the middle and folds at the rim', () => {
  // the knob as measured: 58 × 37.5, a capsule
  const f = roundedRect(58, 37.5, [18.75, 18.75, 18.75, 18.75]);
  const o = { refraction: 1, bevel: 24, dome: false, minify: true, magnify: false };
  const mid = 18.75;
  // across the middle column, every sample is further out than the point: what's behind looks smaller
  for (const y of [2, 6, 10, 14, 17]) {
    const [sx, sy] = shiftAt(29, mid - y, f, o);
    near(sx, 0, 1e-9);
    near(sy, -switchLens(mid - y, mid), 1e-6);
    assert.ok(sy < 0, `outward ${y} px above the middle`);
  }
  // the two halves part at the middle line: about 1 px each way
  const above = shiftAt(29, mid - 0.25, f, o)[1], below = shiftAt(29, mid + 0.25, f, o)[1];
  assert.ok(above < -0.9 && below > 0.9, `${above}, ${below}`);
  // most a sixth of the way in, about a fifth of the half-side
  near(switchLens(mid * 0.3, mid), 0.2049 * mid, 1e-9);
  // the outermost px fold back inward
  assert.ok(shiftAt(29, 0.3, f, o)[1] > 3);
  // the samples stay on the glass: nothing from beyond its edge
  for (let x = 0.5; x < 58; x += 1.5) {
    for (let y = 0.5; y < 37.5; y += 1.5) {
      if (f.sdf(x, y) > -0.5) continue;
      const [sx, sy] = shiftAt(x, y, f, o);
      assert.ok(f.sdf(x + sx, y + sy) < 0.6, `(${x}, ${y}) samples off the glass`);
    }
  }
  // sideways, the straight part shrinks too: 4.9% of the half-side where the round ends begin, none in the middle,
  // and less where the edge turns to face sideways
  near(shiftAt(29 + 10.25, 6, f, o)[0], 0.0489 * mid, 0.01);
  // near a round end's tip the edge faces sideways: the shift there is the profile's, along the normal, and next to
  // nothing more
  const tip = [29 + 10.25 + 12, mid - 1], depth = -f.sdf(tip[0], tip[1]), r = Math.hypot(12, 1);
  near(shiftAt(tip[0], tip[1], f, o)[0], switchLens(depth, mid) * (12 / r) + 0.0489 * mid * (1 / r) ** 3, 0.02);
  near(shiftAt(29, 6, f, o)[0], 0, 1e-9);
  // linear in refraction
  near(shiftAt(20, 8, f, { ...o, refraction: 0.5 })[1], 0.5 * shiftAt(20, 8, f, o)[1], 1e-9);
});

test('macOS\'s lens (bevelMode 4) samples inward along the normal, by its measured profile', () => {
  const f = roundedRect(340, 200, [40, 40, 40, 40]);
  const mac = macLensSize(200, true, 20);
  // sized as macOS sizes it: 0.65 × the shorter side for clear glass, at most 60; its height at most 20
  near(mac.amount, 60);
  near(mac.height, 20);
  near(macLensSize(44, false, 20).amount, 22);
  near(macLensSize(44, false, 20).height, 11);
  const o = { refraction: 1, bevel: 40, dome: false, magnify: false, mac };
  // the middle of the left edge: inward (to the right), by the profile, nothing across
  for (const d of [0.5, 4, 10, 20, 30]) {
    const [x, y] = shiftAt(d, 100, f, o);
    near(x, macLens(d, 60, 20), 1e-6);
    near(y, 0, 1e-9);
  }
  // falling from the edge to nothing by 0.95 heights in (measured without frost)
  assert.ok(macLens(0, 60, 20) > macLens(4, 60, 20) && macLens(4, 60, 20) > macLens(16, 60, 20) && macLens(16, 60, 20) > 0);
  near(macLens(19, 60, 20), 0);
  near(macLens(40, 60, 20), 0);
  // around a corner it follows the normal: on the diagonal, the same inward and down
  const r = 40, k = 10 / Math.SQRT2, [cx, cy] = shiftAt(r - (r - 10) / Math.SQRT2, r - (r - 10) / Math.SQRT2, f, o);
  near(cx, cy, 1e-3);
  near(Math.hypot(cx, cy), macLens(10, 60, 20), 1e-3);
  assert.ok(k > 0);
});

test('macOS\'s frost and brightness cap follow the size, and its outline the edge\'s direction', () => {
  // clear glass: a blur radius from 5 (small) to 10 (120 px and up)
  near(macFrost(44, true, false), 0.5);
  near(macFrost(300, true, false), 1);
  // regular glass: less frost when small, light or dark
  assert.ok(macFrost(44, false, false) < macFrost(200, false, false));
  near(macFrost(200, false, false), 1);
  assert.ok(macFrost(44, false, true) < macFrost(200, false, true));
  // dark regular glass is kept dimmer the larger it is
  assert.ok(macMaxLuma(44) > macMaxLuma(80) && macMaxLuma(80) > macMaxLuma(200));
  near(macMaxLuma(200), macMaxLuma(1000));
  // the outline: a device px outside the edge, as box-shadows moved that far each way, sideways darker than up and down
  assert.equal(outlineShadow({ outline: 0.3, outlineTop: 0.1 }, 1, 2), '-0.5px 0 0 0 rgb(0 0 0 / 0.3), 0.5px 0 0 0 rgb(0 0 0 / 0.3), 0 -0.5px 0 0 rgb(0 0 0 / 0.1), 0 0.5px 0 0 rgb(0 0 0 / 0.1)');
  assert.equal(outlineShadow({ outline: 0.3, outlineTop: 0 }, 0.5, 1), '-1px 0 0 0 rgb(0 0 0 / 0.15), 1px 0 0 0 rgb(0 0 0 / 0.15)');
  assert.equal(outlineShadow({ outline: 0, outlineTop: 0 }), 'none');
});

test("WebKit's two blurs of odd boxes blur a step as Chromium's one blur does", () => {
  // a box blur's size for σ device px, as Skia and WebKit work it out (WebKit's made odd)
  const k = (3 * Math.sqrt(2 * Math.PI)) / 4, size = (sd: number) => Math.floor(sd * k + 0.5);
  const N = 400, step = Array.from({ length: N }, (_, i) => (i >= N / 2 ? 255 : 0));
  const box = (a: number[], n: number, left: number) => a.map((_, i) => {
    let s = 0;
    for (let j = i - left; j < i - left + n; j++) s += a[Math.min(Math.max(j, 0), N - 1)];
    return s / n;
  });
  const webkit = (a: number[], sd: number) => {
    const e = size(sd) | 1;
    return sd > 0 ? box(box(box(a, e, (e - 1) / 2), e, (e - 1) / 2), e, (e - 1) / 2) : a;
  };
  for (const dpr of [1, 2]) for (const sigma of [1.02, 2.1, 3.79, 6.23, 20.19]) {
    const d = size(sigma * dpr);
    const chromium = d % 2 ? box(box(box(step, d, (d - 1) / 2), d, (d - 1) / 2), d, (d - 1) / 2) : box(box(box(step, d, d / 2), d, d / 2 - 1), d + 1, d / 2);
    const [a, b] = oddBlurs(sigma, dpr), ours = webkit(webkit(step, a * dpr), b * dpr), one = webkit(step, sigma * dpr);
    const off = (p: number[]) => Math.max(...p.map((v, i) => Math.abs(Math.round(v) - Math.round(chromium[i]))));
    // (an odd box is WebKit's own; a box of 2, the least, no two odd ones come nearer than one)
    if (d % 2 || d < 4) {
      assert.deepEqual([a, b], [sigma, 0]);
      continue;
    }
    assert.ok(off(ours) < off(one) || off(ours) <= 1, `σ ${sigma} at ${dpr}×: ${off(ours)} levels off, against ${off(one)} with one blur`);
    assert.ok(off(ours) <= (d < 8 ? 5 : 2), `σ ${sigma} at ${dpr}×: ${off(ours)} levels off`);
  }
});
