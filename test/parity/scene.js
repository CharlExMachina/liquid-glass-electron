// test:parity's page: the dashboard of scene.html, alone (the page without glass) or with one case's glass over it
// (?case=name), made with the public API and nothing else. &wrong=1: the glass bends half as much
// again (the runner's --self-check). &mask=1: also the glass's shape, for the runner to measure inside.
// &backdrop=<png>: the dashboard is that picture instead (another browser's page without glass, captured at this
// device pixel ratio), for Chrome's glass over it: the ideal. &filtered=1: the dashboard drawn through an SVG filter
// that changes nothing, as the glass outside Chromium sees it (Safari draws images in a filter unlike on the page),
// for the picture the ideal is drawn over. &n: the runner's number for this load, given back in
// window.ready when the page is done, with the browser's user agent and the copies of the page drawn under glass.
import { glass, setEnvironment } from '../../dist/liquid-glass.js';
import { CASES, SCENE, clipOf } from './cases.js';

const q = new URLSearchParams(location.search);
const c = CASES.find((k) => k.name === q.get('case'));
const n = Number(q.get('n'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = (k) => new Promise((done) => {
  const step = () => (k-- > 0 ? requestAnimationFrame(step) : done());
  step();
});

/** A surface's gain and offset, greys computed per pixel (so every browser gets the same images). */
function surfaceImages(w, h) {
  const make = (grey) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const o = (j * w + i) * 4;
        img.data.fill(Math.round(grey(i / w, j / h)), o, o + 3);
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  };
  const ring = (d) => (d < 0.5 ? 128 : d < 0.8 ? 128 + ((d - 0.5) / 0.3) * 62 : 190 - Math.min((d - 0.8) / 0.2, 1) * 100);
  return [make((u, v) => 255 - (119 * (u + v)) / 2), make((u, v) => ring(Math.hypot(u - 0.5, v - 0.5) * 2))];
}

/**
 * The glass's shape over the case's clip, white on transparent (what it holds, black), at the device's pixels: where
 * the runner measures.
 */
function maskOf(el) {
  const dpr = devicePixelRatio, [x, y, w, h] = c.box, [cx, cy, cw, ch] = clipOf(c.box), o = c.options;
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(cw * dpr), height: Math.round(ch * dpr) });
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.translate(x - cx, y - cy);
  ctx.fillStyle = '#fff';
  if (o.shape === 'path') {
    if (o.pathBox) {
      const [vx, vy, vw, vh] = o.pathBox.split(/[\s,]+/).map(Number);
      ctx.scale(w / vw, h / vh);
      ctx.translate(-vx, -vy);
    }
    ctx.fill(new Path2D(o.path));
    return canvas.toDataURL('image/png');
  }
  ctx.beginPath();
  if (o.shape === 'squircle') {
    // the library's squircle (src/field.ts): corners |x|⁵ + |y|⁵ = r⁵, r = 1.25 × cornerRadius
    const hx = w / 2, hy = h / 2, r = Math.max(Math.min(o.cornerRadius * 1.25, hx, hy), 0.01);
    for (let k = 0; k <= 720; k++) {
      const t = (k / 720) * 2 * Math.PI, cos = Math.cos(t), sin = Math.sin(t);
      ctx.lineTo(hx + Math.sign(cos) * (hx - r + r * Math.abs(cos) ** 0.4), hy + Math.sign(sin) * (hy - r + r * Math.abs(sin) ** 0.4));
    }
  } else ctx.roundRect(0, 0, w, h, Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2));
  ctx.fill();
  if (c.overlay) {
    // what the glass holds (the overlay's heading, field and button) is page, which each browser draws its own way:
    // black, 2 px around, so the runner leaves it out (the glass's edge stays its shape's)
    const heading = document.createRange();
    heading.selectNodeContents(el.querySelector('h2'));
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = '#000';
    for (const r of [...heading.getClientRects(), ...[...el.querySelectorAll('input, button')].map((e) => e.getBoundingClientRect())]) {
      ctx.fillRect(r.x - x - 2, r.y - y - 2, r.width + 4, r.height + 4);
    }
  }
  return canvas.toDataURL('image/png');
}

/** The registration overlay: a form in the glass, which records what the page saw of it in window.seen. */
function overlay() {
  const el = Object.assign(document.createElement('div'), { id: 'signup', className: 'glass' });
  el.innerHTML = '<h2>Create your account</h2><form novalidate><input name="email" type="email" placeholder="you@example.com" autocomplete="off"><button type="submit">Sign up</button></form>';
  const form = el.querySelector('form'), input = el.querySelector('input');
  const seen = (window.seen = { typed: '', clicks: 0, submitted: null });
  input.addEventListener('input', () => (seen.typed = input.value));
  el.querySelector('button').addEventListener('click', () => seen.clicks++);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    seen.submitted = new FormData(form).get('email');
  });
  return el;
}

// how far the page got (with its load's number), for the runner to say where it stopped if it never finishes
const stage = (name) => (window.stage = `load ${n}: ${name}`);

async function show() {
  if (q.has('case') && !c) throw new Error(`no case named ${q.get('case')}`);
  if (q.has('backdrop')) {
    // in the scene's place, a pixel of the picture on each device pixel
    const img = Object.assign(new Image(), { src: q.get('backdrop') });
    Object.assign(img.style, { position: 'absolute', left: '0', top: '0', width: `${SCENE.width}px`, height: `${SCENE.height}px` });
    document.querySelector('#scene').replaceWith(img);
    stage("the backdrop's decode()");
    await img.decode();
  }
  if (q.has('filtered')) {
    const svg = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute"><filter id="unchanged" filterUnits="userSpaceOnUse" x="-10" y="-10" width="${SCENE.width + 20}" height="${SCENE.height + 20}" color-interpolation-filters="sRGB"><feOffset/></filter></svg>`, 'image/svg+xml').documentElement;
    document.body.append(document.importNode(svg, true));
    // (WebKit's user space is the nearest transformed ancestor's)
    Object.assign(document.querySelector('#scene').style, { filter: 'url(#unchanged)', transform: 'translate(0)' });
  }
  stage('document.fonts.ready');
  await document.fonts.ready;
  stage("the photo's decode()");
  await document.querySelector('#scene img')?.decode();
  let el;
  if (c) {
    const [x, y, w, h] = c.box;
    el = c.overlay ? overlay() : Object.assign(document.createElement('div'), { className: 'glass' });
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    document.body.append(el);
    // the same environment in every browser: light or dark as the case says, a focused window, sRGB
    setEnvironment({ dark: !!c.dark, wideGamut: false, appearance: 'clear', reduceTransparency: false, increaseContrast: false, reduceMotion: true, active: true });
    stage('glass()');
    const handle = glass(el, c.surface ? { ...c.options, surface: surfaceImages(w, h) } : c.options);
    stage('handle.drawn()');
    await handle.drawn();
    if (q.has('wrong')) {
      handle.set({ refraction: handle.options.refraction * 1.5 });
      stage('handle.drawn() after the wrong refraction');
      await handle.drawn();
    }
  }
  // a surface's images load on their own
  stage('animation frames');
  await frames(3);
  await sleep(250);
  await frames(2);
  // which browser drew it, and how many copies of the page are drawn under glass (src/mirror.ts: only outside
  // Chromium), for the runner to check that Safari's and Firefox's glass is the one outside Chromium draws
  const mirrors = [...document.querySelectorAll('[data-lg-layer="mirror"]')].filter((m) => getComputedStyle(m).display !== 'none').length;
  const out = { n, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, ua: navigator.userAgent, mirrors };
  if (q.has('mask')) out.mask = maskOf(el);
  return out;
}

show().then((out) => (window.ready = out), (e) => (window.ready = { n, error: String(e?.stack ?? e) }));
