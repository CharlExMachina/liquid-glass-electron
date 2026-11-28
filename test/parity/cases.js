// The cases of test:parity: glass over the live DOM of scene.html (a dashboard: a gradient, a grid, a heading, a
// paragraph, a photo, a form, black and white bars). `box`: the glass, x y w h in CSS
// px of the 900 × 500 scene. `dark`: the glass's dark look. `overlay`: the registration panel, fixed, its form inside
// the glass. The glass's light and shadow are on, as users see them.
export const SCENE = { width: 900, height: 500 };

// what the screenshots take around the glass, px: room for its shadow
export const MARGIN = 32;

export const CASES = [
  { name: 'bevel0', box: [30, 10, 400, 180], options: { cornerRadius: 40 } },
  { name: 'bevel1', box: [600, 290, 180, 180], options: { shape: 'circle', bevelMode: 1, refraction: 1.4 } },
  { name: 'bevel2', box: [560, 120, 160, 110], options: { cornerRadius: 55, bevelMode: 2, zRadius: 24, refraction: 1.15 } },
  { name: 'bevel3', box: [430, 330, 120, 76], options: { shape: 'capsule', bevelMode: 3 } },
  { name: 'bevel4', box: [40, 230, 300, 130], options: { cornerRadius: 30, bevelMode: 4 } },
  // (the variants' lens is a narrow band along the rim, and their frost blurs fine detail away: these edges frame the
  // photo 10 px out and cut through the heading and the paragraph, where a wrong bend shows)
  { name: 'regular', box: [510, 30, 360, 240], options: { variant: 'regular', cornerRadius: 32 } },
  { name: 'regulardark', box: [100, 40, 300, 130], options: { variant: 'regular', cornerRadius: 32 }, dark: true },
  { name: 'clear', box: [540, 50, 300, 200], options: { variant: 'clear', cornerRadius: 32 } },
  { name: 'cleardark', box: [500, 310, 380, 140], options: { variant: 'clear', cornerRadius: 32 }, dark: true },
  { name: 'fringe', box: [300, 360, 460, 100], options: { shape: 'capsule', chromAberration: 0.3 } },
  { name: 'frost', box: [30, 70, 450, 150], options: { cornerRadius: 30, blurAmount: 0.5 } },
  { name: 'colour', box: [540, 60, 280, 180], options: { cornerRadius: 40, saturation: 0.4, tintStrength: 0.6, tint: 'rgb(255 180 120)', brightness: 0.1 } },
  { name: 'opacity', box: [530, 310, 320, 140], options: { cornerRadius: 40, opacity: 0.5 } },
  { name: 'strength', box: [30, 10, 420, 120], options: { cornerRadius: 40, strength: 0.45, blurAmount: 0.3 } },
  { name: 'capsule', box: [70, 290, 380, 64], options: { shape: 'capsule' } },
  { name: 'circle', box: [640, 70, 150, 150], options: { shape: 'circle' } },
  { name: 'squircle', box: [600, 180, 200, 200], options: { shape: 'squircle', cornerRadius: 60 } },
  { name: 'path', box: [150, 0, 220, 220], options: { shape: 'path', path: 'M50 4 61 36 96 36 68 57 79 91 50 70 21 91 32 57 4 36 39 36Z', pathBox: '0 0 100 100' } },
  { name: 'unsmoothed', box: [40, 230, 300, 130], options: { cornerRadius: 40, smooth: false } },
  { name: 'surface', box: [560, 80, 240, 160], options: { cornerRadius: 30 }, surface: true },
  { name: 'overlay', box: [270, 110, 360, 270], options: { variant: 'regular', cornerRadius: 28 }, overlay: true },
];

/** What a case's screenshots take: its glass and MARGIN around it, within the scene. */
export function clipOf([x, y, w, h]) {
  const left = Math.max(x - MARGIN, 0), top = Math.max(y - MARGIN, 0);
  return [left, top, Math.min(x + w + MARGIN, SCENE.width) - left, Math.min(y + h + MARGIN, SCENE.height) - top];
}
