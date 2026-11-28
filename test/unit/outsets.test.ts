import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webkitOutsets, type Primitive } from '../../src/outsets.ts';
import { gaussianTaps } from '../../src/optics.ts';

/** A filter primitive from its tag and attributes (feMerge's nodes: `nodes`). */
const p = (localName: string, attrs: Record<string, string | number> = {}, nodes: string[] = []): Primitive => ({
  localName,
  getAttribute: (k) => (k in attrs ? String(attrs[k]) : null),
  children: nodes.map((n) => ({ getAttribute: (k: string) => (k === 'in' ? n : null) })),
});

test("WebKit's outsets: a chain adds up, inputs side by side take the most", () => {
  // σ 5.85: a kernel of 11, three halves of it; a displacement: half its scale
  assert.equal(webkitOutsets([p('feGaussianBlur', { stdDeviation: 5.85 })]), 16);
  assert.equal(webkitOutsets([p('feGaussianBlur', { stdDeviation: 5.85, result: 'a' }), p('feDisplacementMap', { in: 'a', in2: 'SourceGraphic', scale: 108 })]), 70);
  // two blurs of the source, blended: the wider one's
  assert.equal(webkitOutsets([
    p('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 2.66, result: 'a' }),
    p('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 15.6, result: 'b' }),
    p('feBlend', { in: 'a', in2: 'b' }),
  ]), 43);
  // a move only reaches the way it moves: right and down is nothing up and to the left
  assert.equal(webkitOutsets([p('feOffset', { dx: 30, dy: 12 })]), 0);
  assert.equal(webkitOutsets([p('feOffset', { dx: -30.5, dy: -12 })]), 30);
  // an input named nowhere: the primitive reads nothing
  assert.equal(webkitOutsets([p('feGaussianBlur', { stdDeviation: 5.85, result: 'a' }), p('feMerge', {}, ['a', 'nowhere']), p('feOffset', { dx: -4 })]), 4);
});

test("WebKit's outsets for macOS's regular glass: 174, as Safari 26.6 drew it moved (70 px past a region of 103)", () => {
  // the gate's regular glass at 1×, as the library builds it in WebKit (the bend's result read twice, by the key
  // light's composite and through its table): WebKit adds what's left of the first walk under the second
  const regular = [
    p('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 5.85, result: 'smooth1' }),
    p('feGaussianBlur', { in: 'smooth1', stdDeviation: 2.66, result: 'smooth' }),
    p('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 15.6, result: 'wide0' }),
    p('feColorMatrix', { in: 'wide0', result: 'wide' }),
    p('feBlend', { in: 'wide', in2: 'smooth', result: 'filled' }),
    p('feColorMatrix', { in: 'filled', result: 'coloured' }),
    p('feImage', { result: 'bentmap' }),
    p('feDisplacementMap', { in: 'coloured', in2: 'bentmap', scale: 108, result: 'bent' }),
    p('feImage', { result: 'keylight' }),
    p('feComponentTransfer', { in: 'bent', result: 'keyd' }),
    p('feComposite', { in: 'keyd', in2: 'keylight', result: 'keym' }),
    p('feComposite', { in: 'bent', in2: 'keym', result: 'keyed' }),
  ];
  assert.equal(webkitOutsets(regular), 174);
});

test("Chromium's Gaussian where WebKit's blur can't be as narrow, and none where it can", () => {
  for (const sigma of [0.3, 1.02, 1.5, 1.85]) {
    const taps = gaussianTaps(sigma)!;
    assert.equal(taps.length, 2 * Math.ceil(3 * sigma) + 1);
    assert.ok(Math.abs(taps.reduce((a, b) => a + b) - 1) < 1e-4);
    // a Gaussian sampled a device pixel apart, as Skia samples one
    const r = taps.length >> 1;
    for (let i = 0; i < r; i++) {
      assert.equal(taps[r - 1 - i], taps[r + 1 + i]);
      assert.ok(Math.abs(taps[r + 1] / taps[r] - Math.exp(-1 / (2 * sigma * sigma))) < 1e-3, `σ ${sigma}`);
    }
  }
  assert.deepEqual(gaussianTaps(0), [1]);
  // from 1.87 device px, WebKit's boxes are 5 and more: two blurs (oddBlurs)
  assert.equal(gaussianTaps(1.87), null);
  assert.equal(gaussianTaps(4), null);
});
