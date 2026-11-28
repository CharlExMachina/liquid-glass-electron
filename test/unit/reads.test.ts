import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromiumShifts, exactMap, stretchMap, type Greys } from '../../src/reads.ts';

// How each engine's feDisplacementMap turns a map byte into a whole pixel of shift, in its own floating point:
// Chromium to the nearest; WebKit (FEDisplacementMapSoftwareApplier) toward zero after adding ½, in floats; Firefox
// (FilterNodeSoftware) toward zero, in floats.
const whole = (v: number) => v + 0; // (−0 is 0)
const engines = {
  chromium: (S: number, c: number) => whole(Math.floor(S * (c / 255 - 0.5) + 0.5)),
  webkit: (S: number, c: number) => whole(Math.trunc(Math.fround(Math.fround(Math.fround(S / 255) * c) + Math.fround(0.5 - S * 0.5)))),
  firefox: (S: number, c: number) => whole(Math.trunc(Math.fround(Math.fround(Math.fround(S / 255) * c) + Math.fround(-0.5 * S)))),
};
const rules = { chromium: (v: number) => Math.floor(v + 0.5), webkit: (v: number) => Math.trunc(v + 0.5), firefox: Math.trunc };

test('each engine reads back every shift of a map drawn for it, up to 126 px either way', () => {
  for (const most of [0, 1, 7, 64, 126]) {
    const n = 2 * most + 1, x = new Int16Array(n), y = new Int16Array(n);
    for (let i = 0; i < n; i++) { x[i] = i - most; y[i] = most - i; }
    for (const name of ['chromium', 'webkit', 'firefox'] as const) {
      const { pixels, scale } = exactMap({ x, y, most }, n, 1, rules[name]);
      for (let i = 0; i < n; i++) {
        assert.equal(engines[name](scale, pixels.data[i * 4 + 1]), x[i], `${name} across, shifts up to ${most}`);
        assert.equal(engines[name](scale, pixels.data[i * 4]), y[i], `${name} down, shifts up to ${most}`);
      }
    }
  }
});

test('past 126 px a shift without a byte of its own reads the nearest that has one', () => {
  const most = 200, x = Int16Array.from({ length: 2 * most + 1 }, (_, i) => i - most);
  const { pixels, scale } = exactMap({ x, y: new Int16Array(x.length), most }, x.length, 1, rules.webkit);
  for (let i = 0; i < x.length; i++) assert.ok(Math.abs(engines.webkit(scale, pixels.data[i * 4 + 1]) - x[i]) <= 1);
});

test('Chromium\'s reads, as measured: down premultiplied by an across of 192, scale 260.7', () => {
  // (a picture of its own coordinates under feDisplacementMap, the down grey `c` joined under alpha 192 as the
  // glass's map is: what Chromium read for each)
  const downs = [0, 64, 100, 127, 128, 130, 160, 192, 200, 255], read = [-130, -65, -29, 0, 0, 3, 33, 67, 75, 130];
  const g: Greys = { width: downs.length, height: 1, across: new Uint8Array(downs.length).fill(192), down: Uint8Array.from(downs), cover: null };
  const identity = Uint8Array.from({ length: 256 }, (_, i) => i);
  const s = chromiumShifts(g, identity, identity, { scale: 260.7, dx: 0, dy: 0, down: 1 }, 1);
  assert.deepEqual([...s.y], read);
  assert.deepEqual([...s.x], downs.map(() => 66));
});

test('a map is stretched as Chromium stretches an image: bilinear, the edge carried on, rounded', () => {
  const pixels = { width: 2, height: 1, data: Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 0, 255]) };
  const g = stretchMap(pixels, { x: 0, y: 0, w: 4, h: 1 }, 4, 1, 1);
  assert.deepEqual([...g.across], [0, 64, 191, 255]);
  // at 2×, a byte per device pixel
  assert.equal(stretchMap(pixels, { x: 0, y: 0, w: 4, h: 1 }, 4, 1, 2).across.length, 16);
});
