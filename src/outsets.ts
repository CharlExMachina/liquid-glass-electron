// How far past an element WebKit takes an SVG filter to reach: its SVGFilterRenderer::calculateOutsets, the same in
// Safari 26 and 27 (WebCore/svg/graphics/filters). WebKit draws a filter's input from that far up and to the left of the
// filtered element; where its region reaches less far, Safari 26 draws what it filters moved right and down by the
// difference (dom.ts, engine: `outsets`).

/** A filter primitive, as much of one as its outsets need. */
export interface Primitive {
  readonly localName: string;
  getAttribute(name: string): string | null;
  readonly children: ArrayLike<{ getAttribute(name: string): string | null }>;
}

type Sides = [top: number, right: number, bottom: number, left: number];

// (in floats, as WebKit works it out)
const f = Math.fround, KERNEL = f(0.75 * f(Math.sqrt(f(2 * f(Math.PI)))));
const kernel = (s: number) => (s > 0 ? Math.min(Math.max(2, Math.floor(f(f(f(s) * KERNEL) + 0.5))), 500) : 0);
const numbers = (v: string | null) => (v ?? '0').trim().split(/[\s,]+/).map(Number);

/** A primitive's own outsets (FEGaussianBlur, FEDisplacementMap, FEOffset, FEMorphology; nothing else has any). */
function own(p: Primitive): Sides {
  switch (p.localName) {
    case 'feGaussianBlur': {
      const [sx, sy = sx] = numbers(p.getAttribute('stdDeviation'));
      // half the kernel, three times: it's three box blurs
      const x = Math.floor((3 * kernel(sx)) / 2), y = Math.floor((3 * kernel(sy)) / 2);
      return [y, x, y, x];
    }
    case 'feDisplacementMap': {
      const d = Math.ceil(Math.abs(f(+(p.getAttribute('scale') ?? 0)) / 2));
      return [d, d, d, d];
    }
    case 'feOffset': {
      const x = Math.ceil(f(+(p.getAttribute('dx') ?? 0))), y = Math.ceil(f(+(p.getAttribute('dy') ?? 0)));
      return [Math.max(-y, 0), Math.max(x, 0), Math.max(y, 0), Math.max(-x, 0)];
    }
    case 'feMorphology': {
      const [rx, ry = rx] = numbers(p.getAttribute('radius')).map((v) => Math.trunc(v));
      return [ry, rx, ry, rx];
    }
    default:
      return [0, 0, 0, 0];
  }
}

/** The results a primitive reads: '' is the primitive before it. */
function inputs(p: Primitive): string[] {
  if (p.localName === 'feImage' || p.localName === 'feFlood' || p.localName === 'feTurbulence') return [];
  if (p.localName === 'feMerge') return Array.from(p.children, (n) => n.getAttribute('in') ?? '');
  const two = p.localName === 'feBlend' || p.localName === 'feComposite' || p.localName === 'feDisplacementMap';
  return two ? [p.getAttribute('in') ?? '', p.getAttribute('in2') ?? ''] : [p.getAttribute('in') ?? ''];
}

/**
 * How far up and to the left of the element WebKit draws the input of a filter of `primitives` (userSpaceOnUse), px.
 * Its walk: from the last primitive down through what each reads (a result read twice is walked twice), each
 * primitive's outsets plus the most of what it reads, but a level is only summed into the one above it when the walk
 * next comes up a level, so after a deep input the next input's outsets are added to what's left of the deep one's
 * rather than set beside it.
 */
export function webkitOutsets(primitives: ArrayLike<Primitive>): number {
  const named = new Map<string, Primitive>(), read = new Map<Primitive, Primitive[]>();
  let last: Primitive | null = null;
  for (const p of Array.from(primitives)) {
    // (SourceGraphic and SourceAlpha aren't primitives; an input that's neither nor a result, and none are read)
    let from: Primitive[] | null = [];
    for (const name of inputs(p)) {
      const node = name ? named.get(name) : last;
      if (node) from?.push(node);
      else if (name !== 'SourceGraphic' && name !== 'SourceAlpha') from = null;
    }
    read.set(p, from ?? []);
    last = p;
    const result = p.getAttribute('result');
    if (result) named.set(result, p);
  }
  if (!last) return 0;
  const stack: [Sides, number][] = [];
  const add = (a: Sides, b: Sides) => a.map((v, i) => v + b[i]) as Sides;
  // the entries of the last level taken off, and the most of them
  const lastLevel = () => {
    let most: Sides = [0, 0, 0, 0];
    for (const level = stack[stack.length - 1][1]; stack.length && stack[stack.length - 1][1] === level; stack.pop()) {
      most = most.map((v, i) => Math.max(v, stack[stack.length - 1][0][i])) as Sides;
    }
    return most;
  };
  const visit = (p: Primitive, path: Primitive[], level: number): boolean => {
    if (path.includes(p)) return false;
    if (stack.length && level < stack[stack.length - 1][1]) {
      const below = lastLevel();
      stack[stack.length - 1][0] = add(stack[stack.length - 1][0], below);
    }
    stack.push([own(p), level]);
    for (const q of read.get(p)!) if (!visit(q, [...path, p], level + 1)) return false;
    return true;
  };
  if (!visit(last, [], 0)) return 0;
  while (stack.length > 1) {
    const below = lastLevel();
    stack[stack.length - 1][0] = add(stack[stack.length - 1][0], below);
  }
  const [top, , , left] = stack[0][0];
  return Math.max(top, left);
}
