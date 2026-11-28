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

test('past 126 px each tile of a map reads back every shift, from its source moved by the tile\'s', () => {
  // a field of shifts up to 300 px across and 200 down, each growing outward from the middle, as a lens's do
  const W = 61, H = 41, x = new Int16Array(W * H), y = new Int16Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { x[j * W + i] = Math.round(((i - 30) / 30) * 300); y[j * W + i] = Math.round(((j - 20) / 20) * 200); }
  for (const name of ['chromium', 'webkit', 'firefox'] as const) {
    const { pixels, scale, tiles } = exactMap({ x, y, most: 300 }, W, H, rules[name]);
    assert.ok(tiles.length > 1);
    let covered = 0;
    for (const t of tiles) {
      covered += t.w * t.h;
      for (let j = t.y; j < t.y + t.h; j++) for (let i = t.x; i < t.x + t.w; i++) {
        const p = j * W + i;
        assert.equal(engines[name](scale, pixels.data[p * 4 + 1]) + t.dx, x[p], `${name} across at ${i}, ${j}`);
        assert.equal(engines[name](scale, pixels.data[p * 4]) + t.dy, y[p], `${name} down at ${i}, ${j}`);
      }
    }
    assert.equal(covered, W * H, 'the tiles cover the map once');
  }
  // within 126 px, one tile about no shift
  assert.deepEqual(exactMap({ x: Int16Array.of(-126, 126), y: new Int16Array(2), most: 126 }, 2, 1, rules.firefox).tiles, [{ x: 0, y: 0, w: 2, h: 1, dx: 0, dy: 0 }]);
});

test('uncut, past 126 px a shift without a byte of its own reads the nearest that has one', () => {
  const most = 200, x = Int16Array.from({ length: 2 * most + 1 }, (_, i) => i - most);
  const { pixels, scale, tiles } = exactMap({ x, y: new Int16Array(x.length), most }, x.length, 1, rules.webkit, null, false);
  assert.equal(tiles.length, 1);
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

const greyMap = (n: number, values: number[]) => ({ width: n, height: n, data: Uint8ClampedArray.from(values.flatMap((v) => [v, v, v, 255])) });

test('a map is stretched as Chromium stretches an image, as measured', () => {
  // (a 4 × 4 grey feImage over 160 px at 1×, and what Chromium drew along row 70; bilinear is up to 4 off:
  // 132 137 154 168 174 179 183 185)
  const pixels = greyMap(4, [152, 76, 138, 252, 172, 135, 222, 234, 19, 255, 53, 49, 254, 15, 98, 7]);
  const g = stretchMap(pixels, { x: 0, y: 0, w: 160, h: 160 }, 160, 160, 1);
  assert.deepEqual([5, 25, 45, 65, 85, 105, 125, 145].map((x) => g.across[70 * 160 + x]), [129, 136, 156, 172, 178, 182, 185, 187]);
  // at 2×, a byte per device pixel
  assert.equal(stretchMap(pixels, { x: 0, y: 0, w: 160, h: 160 }, 160, 160, 2).across.length, 320 * 320);
});

test('a map of a pixel per device pixel is read as it is', () => {
  const values = Array.from({ length: 64 }, (_, i) => (i * 97) % 256), g = stretchMap(greyMap(8, values), { x: 0, y: 0, w: 4, h: 4 }, 4, 4, 2);
  assert.deepEqual([...g.across], values);
});
