// test:parity: the glass must look the same in Chrome, Safari and Firefox, over the live DOM.
//
// Chrome is the reference. Each browser draws the dashboard without glass once, and every case of cases.js over it,
// captured through the browser's own driver (browsers.mjs), in sRGB, and compared with Chrome's at the same device
// pixel ratio (Safari and Firefox draw at their display's; Chrome's reference is drawn at it), inside the glass and
// around what it holds (the overlay's form, which is page): the mean |difference| per channel (0..255), the same
// within 10 px of the edge (rim), and the share of pixels off by more than 48. The browsers' pages already differ
// (text, images, gradients), and the glass magnifies what it bends, so the bar is the glass, not the page: Chrome
// draws its own glass over a picture of the browser's page without glass, drawn through an SVG filter that changes
// nothing (as the glass outside Chromium draws the page: Safari draws images in a filter unlike on the page), and
// that ideal's distance from Chrome's glass over its own page is what the browser's glass would be if it drew exactly
// as Chrome's. A case passes when the browser's glass is no further from Chrome's than the ideal plus TOLERANCE, in
// every measure. The page without glass (the floor, in the same box, not through the filter) is reported, and one too
// far from Chrome's is a wrong capture. The overlay's form is typed into and clicked in every browser, and the page
// must have seen both. In Safari and Firefox each case's page must say it is that browser, not a Chromium, and show
// the copy of the page the glass bends there ([data-lg-layer="mirror"]). summary.md says what it ran on (macOS, CPU,
// GitHub's runner image) and how Safari drew (its GPU drawing on or off, from its preferences).
//
// On a Mac only (Safari). Safari's and Firefox's windows are captured by the window server, which needs Screen
// Recording permission for the terminal; Safari needs "Allow remote automation" (or `sudo safaridriver --enable`).
//
//   pnpm test:parity                     every case in Chrome, Safari and Firefox
//   pnpm test:parity --self-check        Safari and Firefox bend half as much again; fails unless every case catches it
//   pnpm test:parity --browsers=chrome,firefox    only these (local iteration; CI refuses it). Chrome alone is Chrome
//                                        against a second Chrome, at 1× and 2×: the harness's own sanity check
//   pnpm test:parity --case=bevel0,overlay        only these cases (local iteration; CI refuses it)
//
// test/parity/out/ (the self-check's: out/self-check/): per browser, its page without glass, plain and through the
// filter; per case and browser, Chrome's glass, the browser's, the ideal, the browser's glass's difference from
// Chrome's, the ideal's and the floor's (×4); and summary.md.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { machine } from 'node:os';
import { extname, join, relative, resolve } from 'node:path';
import { BROWSERS, until } from './browsers.mjs';
import { CASES, SCENE, clipOf } from './cases.js';
import { crop, decodePng, encodePng } from './png.mjs';

// How much further from Chrome's glass a browser's glass may be than the ideal (Chrome's glass over the browser's
// page), per measure (levels of 255, and points of %). See the PR that added this gate for what was measured.
const TOLERANCE = { mean: 1.0, rim: 2.0, outliers: 0.5 };
const MEASURES = Object.keys(TOLERANCE);
// Without glass, a browser further than this from Chrome's (mean) isn't showing the same scene, or its capture is
// wrong: every comparison over it means nothing, so the case fails. The worst floor measured on a Mac is 11.3
// (Firefox, over text).
const FLOOR_LIMIT = 20;
const REQUIRED = ['chrome', 'safari', 'firefox'];
// the device pixel ratios Chrome against Chrome runs at (Safari and Firefox are at their display's)
const DPRS = [1, 2];
const TYPED = 'ada@example.com';

const ROOT = resolve(import.meta.dirname, '../..');
const argv = process.argv.slice(2);
const arg = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const selfCheck = argv.includes('--self-check');
const OUT = join(import.meta.dirname, 'out', selfCheck ? 'self-check' : '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function stop(message) {
  console.log(`FAIL ${message}`);
  process.exit(1);
}

if (process.env.CI && (arg('browsers') || arg('case'))) stop('--browsers and --case are for local iteration: CI runs every browser and every case');
const run = arg('browsers')?.split(',') ?? REQUIRED;
for (const b of run) if (!BROWSERS[b]) stop(`no browser named ${b} (${REQUIRED.join(', ')})`);
if (!run.includes('chrome')) stop('Chrome is the reference: --browsers must include chrome');
const compared = run.length === 1 ? ['chrome'] : run.filter((b) => b !== 'chrome');
const only = arg('case')?.split(',');
for (const name of only ?? []) if (!CASES.some((c) => c.name === name)) stop(`no case named ${name}`);
const cases = CASES.filter((c) => !only || only.includes(c.name));

// ---------------------------------------------------------------- measuring

/**
 * Per pixel of a case's clip: 0 outside the glass, within 1.5 px of its edge, or on what it holds (black in its mask);
 * 1 inside; 2 inside and within 10 px of the edge.
 */
function classes(mask, dpr) {
  const { width: W, height: H, data } = mask, out = new Uint8Array(W * H);
  const alpha = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : data[(j * W + i) * 4 + 3]);
  const ring = (d) => {
    const a = Math.round(d), b = Math.round(d / Math.SQRT2);
    return [[-a, 0], [a, 0], [0, -a], [0, a], [-b, -b], [b, -b], [-b, b], [b, b]];
  };
  const inset = ring(1.5 * dpr), rim = ring(10 * dpr);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      if (alpha(i, j) < 255 || data[(j * W + i) * 4] < 128 || inset.some(([x, y]) => alpha(i + x, j + y) < 255)) continue;
      out[j * W + i] = rim.some(([x, y]) => alpha(i + x, j + y) < 128) ? 2 : 1;
    }
  }
  return out;
}

function measure(a, b, cls) {
  let sum = 0, n = 0, rimSum = 0, rimN = 0, far = 0;
  for (let p = 0; p < cls.length; p++) {
    if (!cls[p]) continue;
    let px = 0, s = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a.data[p * 4 + c] - b.data[p * 4 + c]);
      s += d;
      px = Math.max(px, d);
    }
    sum += s;
    n++;
    if (cls[p] === 2) {
      rimSum += s;
      rimN++;
    }
    if (px > 48) far++;
  }
  return { mean: sum / (n * 3), rim: rimN ? rimSum / (rimN * 3) : sum / (n * 3), outliers: (far / n) * 100 };
}

/** |a − b| × 4 per channel; outside the measured area, dimmed. */
function difference(a, b, cls) {
  const data = new Uint8Array(a.data.length);
  for (let p = 0; p < cls.length; p++) {
    const k = cls[p] ? 4 : 1.4;
    for (let c = 0; c < 3; c++) data[p * 4 + c] = Math.min(255, Math.abs(a.data[p * 4 + c] - b.data[p * 4 + c]) * k);
    data[p * 4 + 3] = 255;
  }
  return { width: a.width, height: a.height, data };
}

/** Images side by side, 8 px of grey between. */
function strip(images) {
  const gap = 8, width = images.reduce((w, im) => w + im.width + gap, -gap), height = Math.max(...images.map((im) => im.height));
  const data = new Uint8Array(width * height * 4).fill(128);
  let x = 0;
  for (const im of images) {
    for (let j = 0; j < im.height; j++) data.set(im.data.subarray(j * im.width * 4, (j + 1) * im.width * 4), (j * width + x) * 4);
    x += im.width + gap;
  }
  return { width, height, data };
}

const fmt = (m) => `${m.mean.toFixed(2)} / ${m.rim.toFixed(2)} / ${m.outliers.toFixed(2)}%`;

// ---------------------------------------------------------------- the page and the browsers

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = createServer((req, res) => {
  const file = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  res.setHeader('cache-control', 'no-store');
  if (!file.startsWith(ROOT) || !existsSync(file)) {
    res.statusCode = 404;
    return res.end();
  }
  res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const page = `http://127.0.0.1:${server.address().port}/test/parity/scene.html`;

const value = async (session, expression) => JSON.parse(await session.evaluate(`JSON.stringify((${expression}) ?? null)`));
let loads = 0;

/**
 * The page in a browser, with a case's glass (`c`, `flags` added to its query) or without glass (no `c`); once drawn,
 * the scene, at the browser's device pixels.
 */
async function shoot(session, c, flags = '') {
  const n = ++loads;
  await session.navigate(`${page}?n=${n}${c ? `&case=${c.name}` : ''}${flags}`);
  // (a page between documents can't be evaluated: asked again)
  const ready = await until(`${c?.name ?? 'the page without glass'} drawn in ${session.name}`, () => value(session, `window.ready?.n === ${n} ? window.ready : null`).catch(() => null))
    .catch(async (e) => Promise.reject(new Error(`${e.message} (the page got to: ${await value(session, 'window.stage').catch(() => 'nothing it could say')})`)));
  if (ready.error) throw new Error(`${c?.name ?? 'the page without glass'}: the page failed: ${ready.error}`);
  const shot = await session.screenshot(), d = session.dpr, [vw, vh] = ready.viewport;
  if (ready.dpr !== d || shot.width !== Math.round(vw * d) || shot.height !== Math.round(vh * d)) {
    throw new Error(`${session.name}'s screenshot is ${shot.width} × ${shot.height}, not its ${vw} × ${vh} viewport at ${d}× (the page says ${ready.dpr}×)`);
  }
  // the scene has no flat colour across the whole viewport: a screenshot that does is a window the browser didn't paint
  const px = shot.data.subarray(0, 4);
  if (shot.data.every((v, i) => v === px[i % 4])) throw new Error(`${session.name}'s screenshot is one flat colour (${[...px.subarray(0, 3)]}): it didn't paint its window`);
  return { image: crop(shot, 0, 0, SCENE.width * d, SCENE.height * d), ready };
}

// Safari and Firefox must be themselves, not a Chromium, and their glass the one drawn outside Chromium: the filter
// over a copy of the page (src/mirror.ts), shown under the glass. A case that isn't fails
const ENGINES = { safari: /AppleWebKit\/.*Version\/[\d.]+.*Safari\//, webkit: /AppleWebKit\//, firefox: /Gecko\/.*Firefox\// };
function isEngine(name, c, ready) {
  if (!ENGINES[name]) return;
  if (/Chrome\/|Chromium\/|HeadlessChrome/.test(ready.ua) || !ENGINES[name].test(ready.ua)) throw new Error(`${c.name}: ${name}'s page says its browser is ${ready.ua}`);
  if (!ready.mirrors) throw new Error(`${c.name}: ${name} shows no copy of the page under the glass ([data-lg-layer="mirror"]): not the glass drawn outside Chromium`);
}

/** A case's clip of the scene, at `dpr`. */
const inClip = (image, c, dpr) => crop(image, ...clipOf(c.box).map((v) => Math.round(v * dpr)));

/** The overlay's form, used as a person would: a click in its field, the address typed, a click on its button. */
async function useForm(session) {
  const [field, button] = await value(session, "[...document.querySelectorAll('#signup input, #signup button')].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })");
  await session.click(...field);
  await session.type(TYPED);
  await session.click(...button);
  await sleep(200);
  const seen = await value(session, 'window.seen');
  if (seen.typed === TYPED && seen.clicks === 1 && seen.submitted === TYPED) return { ...seen, ok: true };
  // what was under the points, and whether the page had the keyboard
  const why = await value(session, `({ under: ${JSON.stringify([field, button])}.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName.toLowerCase() + (e.closest('#signup') ? ' in the overlay' : ' outside the overlay') : 'nothing'; }), focus: document.hasFocus(), visibility: document.visibilityState })`);
  return { ...seen, ...why, ok: false };
}

// Chrome's page without glass and its glass in every case, with the glass's shape, per device pixel ratio: drawn once,
// when first needed
const references = new Map();
function reference(dpr) {
  if (!references.has(dpr)) references.set(dpr, (async () => {
    const session = await BROWSERS.chrome({ ...SCENE, dpr });
    try {
      const page = (await shoot(session)).image, shots = {};
      let form = null;
      for (const c of cases) {
        const { image, ready } = await shoot(session, c, '&mask=1');
        shots[c.name] = { glass: inClip(image, c, dpr), cls: classes(decodePng(Buffer.from(ready.mask.split(',')[1], 'base64')), dpr) };
        if (c.overlay && !selfCheck) form = await useForm(session);
      }
      return { version: session.version, page, shots, form };
    } finally {
      await session.close();
    }
  })());
  return references.get(dpr);
}

/** The ideal: Chrome's glass in every case over a picture of another browser's page (`file`, served), at its `dpr`. */
async function ideal(dpr, file) {
  const session = await BROWSERS.chrome({ ...SCENE, dpr });
  try {
    const shots = {}, backdrop = encodeURIComponent(`/${relative(ROOT, file)}`);
    for (const c of cases) shots[c.name] = inClip((await shoot(session, c, `&backdrop=${backdrop}`)).image, c, dpr);
    return { version: session.version, shots };
  } finally {
    await session.close();
  }
}

/** Every case in one browser, against Chrome's at the device pixel ratio the browser draws at. */
async function inBrowser(name, dpr) {
  const result = { name, dpr, rows: [], form: null };
  let session;
  try {
    session = await BROWSERS[name]({ ...SCENE, dpr });
  } catch (e) {
    return { ...result, error: `${name} couldn't be started: ${e.message}` };
  }
  const d = session.dpr;
  Object.assign(result, { dpr: d, version: session.version });
  console.log(`\n${name} (${session.version}) at ${d}×, against Chrome`);
  try {
    const glass = {};
    let ref, page, filtered;
    try {
      ref = await reference(d).catch((e) => Promise.reject(new Error(`Chrome, the reference, at ${d}×: ${e.message}`)));
      page = (await shoot(session)).image;
      filtered = (await shoot(session, undefined, '&filtered=1')).image;
      for (const c of cases) {
        const { image, ready } = await shoot(session, c, selfCheck ? '&wrong=1' : '');
        isEngine(name, c, ready);
        glass[c.name] = inClip(image, c, d);
        if (c.overlay && !selfCheck) result.form = await useForm(session);
      }
    } finally {
      // (Safari takes one WebDriver session at a time: let go of it before Chrome draws the ideal)
      await session.close();
    }
    writeFileSync(join(OUT, `${name}-${d}x-page.png`), encodePng(page));
    const file = join(OUT, `${name}-${d}x-page-filtered.png`);
    writeFileSync(file, encodePng(filtered));
    const ideals = await ideal(d, file).catch((e) => Promise.reject(new Error(`Chrome over ${name}'s page, the ideal, at ${d}×: ${e.message}`)));
    result.idealVersion = ideals.version;
    for (const c of cases) {
      const r = ref.shots[c.name], mine = glass[c.name], best = ideals.shots[c.name], chromePage = inClip(ref.page, c, d), myPage = inClip(page, c, d);
      const got = measure(r.glass, mine, r.cls), bar = measure(r.glass, best, r.cls), floor = measure(chromePage, myPage, r.cls);
      const over = MEASURES.filter((k) => got[k] > bar[k] + TOLERANCE[k]), unlike = floor.mean > FLOOR_LIMIT;
      result.rows.push({ case: c.name, got, ideal: bar, floor, over, unlike });
      writeFileSync(join(OUT, `${name}-${d}x-${c.name}.png`), encodePng(strip([r.glass, mine, best, difference(r.glass, mine, r.cls), difference(r.glass, best, r.cls), difference(chromePage, myPage, r.cls)])));
      const verdict = unlike ? 'FAIL  ' : selfCheck ? (over.length ? 'caught' : 'MISSED') : over.length ? 'FAIL  ' : 'ok    ';
      console.log(`${verdict} ${c.name.padEnd(12)} glass ${fmt(got).padEnd(24)} ideal ${fmt(bar).padEnd(24)} floor ${fmt(floor)}${unlike ? `  (the page without glass is ${floor.mean.toFixed(1)} from Chrome's)` : over.length && !selfCheck ? `  (${over.join(', ')} over)` : ''}`);
    }
    if (result.form) console.log(`${result.form.ok ? 'ok    ' : 'FAIL  '} the overlay's form: typed "${result.form.typed}", ${result.form.clicks} click(s), submitted ${JSON.stringify(result.form.submitted)}`);
  } catch (e) {
    result.error = e.message;
    console.log(`FAIL   ${e.message}`);
  }
  return result;
}

// ---------------------------------------------------------------- the run

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const started = Date.now();
const results = [];
// Safari and Firefox draw at their display's device pixel ratio (their pictures come from the window server);
// Chrome, at each
for (const name of compared) for (const dpr of name === 'chrome' ? DPRS : [undefined]) results.push(await inBrowser(name, dpr));
server.close();

const refs = await Promise.all([...references].map(async ([dpr, p]) => ({ dpr, ...(await p.catch(() => ({}))) })));
const problems = [];
// Chrome updates itself on a Mac (it did, from 151 to 158, halfway through a run on GitHub's runner): references drawn
// by two Chromes can't be compared
const chromes = new Set([...refs.map((r) => r.version), ...results.map((r) => (r.name === 'chrome' ? r.version : null)), ...results.map((r) => r.idealVersion)].filter(Boolean));
if (chromes.size > 1) problems.push(`Chrome changed during the run (${[...chromes].join(', ')}): it updated itself`);
for (const r of refs) if (r.form && !r.form.ok) problems.push(`chrome at ${r.dpr}×: the overlay's form didn't see the typing and the click (${JSON.stringify(r.form)})`);
for (const r of results) {
  if (r.error) problems.push(`${r.name}${r.dpr ? ` at ${r.dpr}×` : ''}: ${r.error}`);
  if (r.form && !r.form.ok) problems.push(`${r.name} at ${r.dpr}×: the overlay's form didn't see the typing and the click (${JSON.stringify(r.form)})`);
  for (const row of r.rows) {
    if (row.unlike) problems.push(`${r.name} at ${r.dpr}×: ${row.case}: the page without glass is ${row.floor.mean.toFixed(1)} from Chrome's (over ${FLOOR_LIMIT}): not the same scene, or a wrong capture`);
    else if (selfCheck && !row.over.length) problems.push(`${r.name} at ${r.dpr}×: ${row.case} drawn wrong passed (missed)`);
    else if (!selfCheck && row.over.length) problems.push(`${r.name} at ${r.dpr}×: ${row.case}: ${row.over.map((k) => `${k} ${row.got[k].toFixed(2)} > ideal ${row.ideal[k].toFixed(2)} + ${TOLERANCE[k]}`).join(', ')}`);
  }
}
const ran = ['chrome', ...compared.filter((b) => b !== 'chrome')], skipped = REQUIRED.filter((b) => !run.includes(b));
// the machine it ran on: macOS's version, the CPU (what Node runs on: x86_64 under Rosetta too), and GitHub's runner image
let macos = '?';
try {
  macos = execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8', timeout: 10000 }).trim();
} catch {}
const host = `macOS ${macos}, ${machine()}, ${process.env.ImageOS ? `runner image ${process.env.ImageOS} ${process.env.ImageVersion ?? '?'}` : 'not a GitHub runner'}`;

// summary.md
const md = [
  `# test:parity${selfCheck ? ' --self-check' : ''}`, '',
  `**${problems.length ? 'FAIL' : 'PASS'}**${selfCheck ? ' (the self-check passes when every case catches the glass bent half as much again)' : ''}: ${problems.length} problem(s), ${((Date.now() - started) / 1000).toFixed(0)} s.`, '',
  `Ran: ${ran.map((b) => {
    const versions = [...new Set([...(b === 'chrome' ? refs.map((r) => r.version) : []), ...results.filter((r) => r.name === b).map((r) => r.version)].filter(Boolean))];
    const dprs = [...new Set([...(b === 'chrome' ? refs.map((r) => r.dpr) : []), ...results.filter((r) => r.name === b).map((r) => r.dpr)].filter(Boolean))];
    return `${b}${b === 'chrome' ? ' (the reference)' : ''} ${versions.join(', ') || '(not started)'} at ${dprs.map((d) => `${d}×`).join(', ')}`;
  }).join('; ')}.`, '',
  `On: ${host}.`, '',
  skipped.length ? `Not run (--browsers): ${skipped.join(', ')}. This is not the gate's verdict.` : 'Every required browser ran.', '',
  `A case passes when the browser's glass is no further from Chrome's than Chrome's own glass is over a picture of that browser's page without glass, drawn through an SVG filter that changes nothing (the ideal), plus ${MEASURES.map((k) => `${k} ${TOLERANCE[k]}`).join(', ')}, in every measure. The floor is that page against Chrome's, in the same box, and fails the case only past ${FLOOR_LIMIT} (a wrong capture). Each cell: mean / rim / outliers.`, '',
];
if (problems.length) md.push('## Problems', '', ...problems.map((p) => `- ${p}`), '');
for (const r of results) {
  md.push(`## ${r.name}${r.dpr ? ` at ${r.dpr}×` : ''}`, '');
  if (r.error) md.push(`Not measured: ${r.error}`, '');
  if (!r.rows.length) continue;
  md.push('| case | glass | ideal | floor | |', '|---|---|---|---|---|');
  for (const row of r.rows) md.push(`| ${row.case} | ${fmt(row.got)} | ${fmt(row.ideal)} | ${fmt(row.floor)} | ${row.unlike ? '**fail** (the floor)' : selfCheck ? (row.over.length ? 'caught' : '**missed**') : row.over.length ? `**fail** (${row.over.join(', ')})` : 'ok'} |`);
  md.push('');
}
if (!selfCheck) {
  md.push("## The overlay's form", '', '| browser | typed | clicks | submitted | |', '|---|---|---|---|---|');
  for (const r of [...refs.map((x) => ({ name: 'chrome', ...x })), ...results]) if (r.form) md.push(`| ${r.name} at ${r.dpr}× | ${r.form.typed} | ${r.form.clicks} | ${r.form.submitted} | ${r.form.ok ? 'ok' : '**fail**'} |`);
  md.push('');
}
writeFileSync(join(OUT, 'summary.md'), md.join('\n'));

console.log(`\non: ${host}`);
console.log(`ran: ${ran.join(', ')}${skipped.length ? ` (not run: ${skipped.join(', ')}; not the gate's verdict)` : ''}`);
if (problems.length) console.log(`\n${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`);
console.log(`\n${problems.length ? 'FAIL' : 'PASS'}${selfCheck ? ' (self-check)' : ''}: ${join(OUT, 'summary.md').slice(ROOT.length + 1)}`);
process.exit(problems.length ? 1 : 0);
