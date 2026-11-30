// test:parity's browsers, stock and driven by their own protocols, on a Mac: Chrome over CDP (headless), Firefox over
// WebDriver BiDi, Safari through safaridriver (W3C WebDriver over HTTP). Each opens at a viewport size; Chrome also at
// the device pixel ratio asked for, Safari and Firefox at their display's (`dpr` says what each got). The same calls:
//
//   navigate(url)    evaluate(expression) → its value, which must be a string
//   screenshot()     what the browser shows in its viewport, as an sRGB image ({ width, height, data }, png.mjs)
//   click(x, y)      a real press and release at a point of the viewport, in CSS px
//   type(text)       real key presses, into whatever has focus                    close()
//
// A browser that can't be started throws, saying why.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crop, decodePng, toSrgb } from './png.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// how long any one command may take to be answered: past it the browser has hung, and the run fails saying so
const ANSWER_MS = 60000;
// how long Safari may be held by another WebDriver session before the run fails
const PAIRING_MS = 180000;
// how long a system tool (open, osascript, screencapture) may take: one waiting on a permission prompt never returns
const TOOL_MS = 30000;

export async function until(what, test, ms = 30000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) {
    const v = await test();
    if (v) return v;
  }
  throw new Error(`no ${what} within ${ms / 1000} s`);
}

const freePort = () => new Promise((done) => {
  const s = createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => done(port));
  });
});

const pids = (pattern) => {
  try {
    return execFileSync('pgrep', ['-f', pattern], { encoding: 'utf8' }).trim().split('\n').map(Number);
  } catch {
    return [];
  }
};

/** JSON messages over a WebSocket, as CDP and BiDi both speak them: { id, method, params } → { id, result | error }. */
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => (ws.close(), fail(new Error(`no WebSocket handshake from ${url} within ${ANSWER_MS / 1000} s`))), ANSWER_MS);
    ws.onopen = () => (clearTimeout(timer), ok());
    ws.onerror = () => (clearTimeout(timer), fail(new Error(`can't connect to ${url}`)));
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data), p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    if (m.error) p.fail(new Error(`${p.method}: ${m.error.message ?? `${m.error}: ${m.message}`}`));
    else p.ok(m.result);
  };
  ws.onclose = () => {
    for (const p of pending.values()) p.fail(new Error(`${p.method}: the browser closed the connection`));
    pending.clear();
  };
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const i = ++id;
    const timer = setTimeout(() => pending.delete(i) && fail(new Error(`${method}: no answer within ${ANSWER_MS / 1000} s`)), ANSWER_MS);
    pending.set(i, { ok: (v) => (clearTimeout(timer), ok(v)), fail: (e) => (clearTimeout(timer), fail(e)), method });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { send, close: () => ws.close() };
}

// W3C input actions, the same in BiDi and in classic WebDriver
const press = (x, y) => ({
  type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' },
  actions: [{ type: 'pointerMove', x: Math.round(x), y: Math.round(y), origin: 'viewport' }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }],
});
const keys = (text) => ({ type: 'key', id: 'keyboard', actions: [...text].flatMap((value) => [{ type: 'keyDown', value }, { type: 'keyUp', value }]) });

async function chrome({ width, height, dpr }) {
  const bin = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(bin)) throw new Error(`Google Chrome isn't installed (no ${bin}; CHROME_PATH names another)`);
  const dir = mkdtempSync(join(tmpdir(), 'parity-chrome-'));
  const child = spawn(bin, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--force-color-profile=srgb', '--hide-scrollbars', `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: 'ignore' });
  let gone = null;
  const exited = new Promise((r) => child.on('exit', (code) => r((gone = `exited with ${code}`))));
  child.on('error', (e) => (gone = e.message));
  const portFile = join(dir, 'DevToolsActivePort');
  const port = await until('DevTools port from Chrome', () => {
    if (gone) throw new Error(`Chrome ${gone}`);
    return existsSync(portFile) && readFileSync(portFile, 'utf8').split('\n')[0];
  });
  const http = `http://127.0.0.1:${port}`;
  const page = (await (await fetch(`${http}/json/list`)).json()).find((t) => t.type === 'page');
  const { Browser: version } = await (await fetch(`${http}/json/version`)).json();
  const cdp = await connect(page.webSocketDebuggerUrl);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
  return {
    name: 'chrome', version, dpr,
    navigate: (url) => cdp.send('Page.navigate', { url }),
    async evaluate(expression) {
      const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    // (sRGB already: --force-color-profile)
    screenshot: async () => toSrgb(decodePng(Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))),
    async click(x, y) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    },
    async type(text) {
      for (const key of text) {
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key });
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key });
      }
    },
    async close() {
      cdp.close();
      child.kill();
      await Promise.race([exited, sleep(5000)]);
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/**
 * What the window server shows of a browser's viewport, in sRGB: the window of `processes` that holds the viewport's
 * top left corner (`at`, an expression giving it in screen points), captured, and the viewport cut out of it. Safari's
 * and Firefox's own screenshots aren't what they show (see their drivers).
 */
async function windowShot(name, processes, evaluate, at, file) {
  const [x, y, w, h, d] = JSON.parse(await evaluate(`JSON.stringify([...${at}, innerWidth, innerHeight, devicePixelRatio])`));
  const jxa = `ObjC.import('CoreGraphics'); JSON.stringify(ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(0, 0)))
    .filter((w) => ${JSON.stringify(processes)}.includes(w.kCGWindowOwnerPID) && w.kCGWindowLayer === 0).map((w) => [w.kCGWindowNumber, w.kCGWindowBounds]))`;
  const [id, bounds] = JSON.parse(execFileSync('osascript', ['-l', 'JavaScript', '-e', jxa], { encoding: 'utf8', timeout: TOOL_MS }))
    .filter(([, b]) => x >= b.X && y >= b.Y && x < b.X + b.Width && y < b.Y + b.Height)
    .sort((a, b) => b[1].Width * b[1].Height - a[1].Width * a[1].Height)[0] ?? [];
  if (!id) throw new Error(`${name}'s window isn't on screen`);
  try {
    execFileSync('screencapture', ['-x', '-o', `-l${id}`, file], { stdio: 'pipe', timeout: TOOL_MS });
  } catch (e) {
    throw new Error(`screencapture couldn't take ${name}'s window (does this terminal have Screen Recording permission?): ${e.code === 'ETIMEDOUT' ? `no picture within ${TOOL_MS / 1000} s` : e.stderr}`);
  }
  const img = toSrgb(decodePng(readFileSync(file))), k = img.width / bounds.Width;
  if (Math.abs(k - d) > 0.01) throw new Error(`${name}'s window was captured at ${k}×, its page drawn at ${d}×`);
  return crop(img, Math.round((x - bounds.X) * k), Math.round((y - bounds.Y) * k), Math.round(w * d), Math.round(h * d));
}

async function firefox({ width, height }) {
  const bin = process.env.FIREFOX_APP ?? '/Applications/Firefox.app';
  if (!existsSync(bin)) throw new Error(`Firefox isn't installed (no ${bin}; FIREFOX_APP names another)`);
  const dir = mkdtempSync(join(tmpdir(), 'parity-firefox-'));
  writeFileSync(join(dir, 'user.js'), [
    'browser.shell.checkDefaultBrowser', 'browser.aboutwelcome.enabled', 'app.update.auto', 'app.update.enabled',
  ].map((k) => `user_pref("${k}", false);\n`).join('') + 'user_pref("datareporting.policy.dataSubmissionPolicyBypassNotification", true);\nuser_pref("app.update.disabledForTesting", true);\n');
  const port = await freePort();
  // In a window, not headless: its pictures come from the window server, since BiDi's captureScreenshot paints the
  // page again without its backdrop filters (Firefox 160), which isn't what Firefox shows. Started by LaunchServices,
  // in the background: Firefox started as a child of this process can't find its profile on a Mac
  try {
    execFileSync('open', ['-g', '-na', bin, '--args', '-profile', dir, '--remote-debugging-port', String(port), '--no-remote'], { stdio: 'pipe', timeout: 4 * TOOL_MS });
  } catch (e) {
    throw new Error(`LaunchServices couldn't open ${bin}: ${e.code === 'ETIMEDOUT' ? `no answer within ${(4 * TOOL_MS) / 1000} s (a first launch's verification, or a dialog, waiting?)` : e.stderr}`);
  }
  const bidi = await until('WebDriver BiDi from Firefox', () => connect(`ws://127.0.0.1:${port}/session`).catch(() => null));
  const { capabilities } = await bidi.send('session.new', { capabilities: {} });
  const context = (await bidi.send('browsingContext.getTree')).contexts[0].context;
  // the first tab may hold a privileged page, whose viewport BiDi won't set
  await bidi.send('browsingContext.navigate', { context, url: 'about:blank', wait: 'complete' });
  await bidi.send('browsingContext.setViewport', { context, viewport: { width, height } });
  const evaluate = async (expression) => {
    const r = await bidi.send('script.evaluate', { expression, target: { context }, awaitPromise: true });
    if (r.type === 'exception') throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };
  const shot = join(dir, 'shot.png');
  return {
    name: 'firefox', version: `Firefox/${capabilities.browserVersion}`, dpr: Number(await evaluate('String(devicePixelRatio)')),
    navigate: (url) => bidi.send('browsingContext.navigate', { context, url, wait: 'complete' }),
    evaluate,
    screenshot: () => windowShot('Firefox', pids(dir), evaluate, '[mozInnerScreenX, mozInnerScreenY]', shot),
    click: (x, y) => bidi.send('input.performActions', { context, actions: [press(x, y)] }),
    type: (text) => bidi.send('input.performActions', { context, actions: [keys(text)] }),
    async close() {
      await bidi.send('browser.close').catch(() => {});
      bidi.close();
      await until('exit from Firefox', () => !pids(dir).length, 10000).catch(() => {
        try { execFileSync('pkill', ['-f', dir]); } catch {}
      });
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

// Safari's GPU drawing, as its preferences say: these keys, all NO, turn it off (on GitHub's runners the gate does,
// .github/workflows/parity.yml). Said in its version, so summary.md says how Safari drew
const GPU_KEYS = [
  ...['UseGPUProcessForDOMRenderingEnabled', 'UseGPUProcessForCanvasRenderingEnabled', 'AcceleratedDrawingEnabled', 'CanvasUsesAcceleratedDrawing']
    .flatMap((k) => ['WebKitDebug', 'WebKit', 'WebKitExperimental'].map((p) => p + k)),
  'com.apple.Safari.ContentPageGroupIdentifier.WebKit2AcceleratedDrawingEnabled',
];
function safariDrawing() {
  // each key read on its own, as the workflow reads them back (the whole domain's dump doesn't list them all)
  const read = (k) => {
    try {
      return execFileSync('defaults', ['read', 'com.apple.Safari', k], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: TOOL_MS }).trim();
    } catch {
      return null;
    }
  };
  const on = GPU_KEYS.filter((k) => read(k) !== '0');
  return !on.length ? 'GPU drawing off' : on.length < GPU_KEYS.length ? `GPU drawing partly off, not ${on.join(', ')}` : 'GPU drawing on';
}

async function safari({ width, height }) {
  const port = await freePort();
  const child = spawn('safaridriver', ['-p', String(port)], { stdio: 'ignore' });
  child.on('error', () => {});
  const base = `http://127.0.0.1:${port}`;
  await until('answer from safaridriver', () => fetch(`${base}/status`).then((r) => r.ok, () => false));
  const call = async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(ANSWER_MS) })
      .catch((e) => Promise.reject(new Error(`${method} ${path.replace(/\/session\/[^/]+/, '')}: ${e.name === 'TimeoutError' ? `no answer from Safari within ${ANSWER_MS / 1000} s` : e.message}`)));
    const { value } = await r.json();
    if (value?.error) throw new Error(`${value.error}: ${value.message}`);
    return value;
  };
  let created;
  try {
    // Safari takes one WebDriver session at a time: while another holds it ("already paired"), and when the first
    // session after Safari quits fails to pair, wait and ask again, for up to PAIRING_MS
    for (let wait = 2000, end = Date.now() + PAIRING_MS; !created; wait = Math.min(wait * 2, 30000)) {
      created = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }).catch((e) => {
        if (!/already paired|trying to pair/.test(e.message) || Date.now() + wait > end) throw e;
        return sleep(wait).then(() => null);
      });
    }
  } catch (e) {
    child.kill();
    if (/remote automation/i.test(e.message)) throw new Error(`"Allow remote automation" is off in Safari's Developer settings, so safaridriver can't drive Safari. Turn it on (Safari > Settings > Developer), or run \`sudo safaridriver --enable\`. (safaridriver: ${e.message})`);
    throw new Error(`safaridriver couldn't start Safari: ${e.message}`);
  }
  const s = `/session/${created.sessionId}`;
  const evaluate = (expression) => call('POST', `${s}/execute/sync`, { script: `return ${expression}`, args: [] });
  const dir = mkdtempSync(join(tmpdir(), 'parity-safari-'));
  const close = async () => {
    await call('DELETE', s).catch(() => {});
    child.kill();
    rmSync(dir, { recursive: true, force: true });
  };
  // the window, with Safari's toolbar, around a viewport at least the size asked for
  await call('POST', `${s}/window/rect`, { x: 0, y: 0, width: width + 100, height: height + 200 });
  const [w, h, dpr] = JSON.parse(await evaluate('JSON.stringify([innerWidth, innerHeight, devicePixelRatio])'));
  if (w < width || h < height) {
    await close();
    throw new Error(`Safari's viewport is ${w} × ${h}, smaller than the ${width} × ${height} the scene needs (is the screen that small?)`);
  }
  // Safari's window in front, with the focus: Set Window Rect can leave another app with it, and then Safari delivers
  // no input (a real click would focus the window it lands in; Safari's simulated one doesn't)
  const handle = await call('GET', `${s}/window`);
  const front = () => call('POST', `${s}/window`, { handle });
  await front();
  return {
    name: 'safari', version: `Safari/${created.capabilities.browserVersion} (${safariDrawing()})`, dpr,
    navigate: (url) => call('POST', `${s}/url`, { url }),
    evaluate,
    // From the window server: on the GitHub runner, WebDriver's Take Screenshot came back white over a page that was
    // loaded and took input. The automation Safari is a process of its own (--automation); its viewport's corner is
    // below its toolbar
    async screenshot() {
      await front();
      return windowShot('Safari', pids('MacOS/Safari .*--automation'), evaluate, '[screenX + outerWidth - innerWidth, screenY + outerHeight - innerHeight]', join(dir, 'shot.png'));
    },
    async click(x, y) {
      await front();
      await call('POST', `${s}/actions`, { actions: [press(x, y)] });
    },
    type: (text) => call('POST', `${s}/actions`, { actions: [keys(text)] }),
    close,
  };
}

/**
 * WebKit as Playwright builds it (not Safari): on a Mac Apple's port, on Linux the GTK/WPE one. PLAYWRIGHT names the
 * playwright package's directory (else `playwright` is imported), with its WebKit installed (`playwright install
 * webkit`). WEBKIT_CAPTURE: `window` (headed, the window server's picture of its window, as Safari's and Firefox's:
 * on a Mac only) or `page` (headless, Playwright's screenshot); by default `window` on a Mac, `page` elsewhere.
 */
const SETTLE_MS = 300;
async function webkit({ width, height, dpr }) {
  const capture = process.env.WEBKIT_CAPTURE ?? (process.platform === 'darwin' ? 'window' : 'page');
  if (!['window', 'page'].includes(capture)) throw new Error(`WEBKIT_CAPTURE is ${capture}, not window or page`);
  if (capture === 'window' && process.platform !== 'darwin') throw new Error('WEBKIT_CAPTURE=window is for a Mac (the window server)');
  const from = process.env.PLAYWRIGHT;
  let pw, pwVersion = '?';
  try {
    pw = await import(from ? pathToFileURL(join(from, 'index.mjs')).href : 'playwright');
    if (from) pwVersion = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8')).version;
  } catch (e) {
    throw new Error(`Playwright can't be loaded (PLAYWRIGHT names the playwright package's directory; install it with npm install --prefix <dir> playwright, then <dir>/node_modules/.bin/playwright install webkit): ${e.message}`);
  }
  const headless = capture === 'page';
  let browser;
  try {
    browser = await pw.webkit.launch({ headless });
  } catch (e) {
    throw new Error(`Playwright's WebKit couldn't be started: ${e.message.split('\n')[0]}`);
  }
  // headless, at the device pixel ratio asked for (1 when none is); headed, at its display's, as Safari and Firefox
  const page = await (await browser.newContext({ viewport: { width, height }, ...(headless ? { deviceScaleFactor: dpr ?? 1 } : {}) })).newPage();
  const evaluate = (expression) => page.evaluate(expression);
  const dir = mkdtempSync(join(tmpdir(), 'parity-webkit-'));
  const port = process.platform === 'darwin' ? "Apple's port" : 'GTK/WPE port';
  // the window's owner: a process of Playwright's WebKit build (its directory is in every one's path)
  const build = dirname(pw.webkit.executablePath());
  return {
    name: 'webkit', version: `PlaywrightWebKit/${browser.version()} (Playwright ${pwVersion}, ${port}, ${capture === 'window' ? 'window server capture' : 'Playwright screenshot'})`,
    dpr: Number(await evaluate('String(devicePixelRatio)')),
    navigate: (url) => page.goto(url),
    evaluate,
    async screenshot() {
      if (capture === 'page') return toSrgb(decodePng(await page.screenshot()));
      // A headed WebKit's window can still show tiles of the page from before after the page says it's drawn: the
      // window is taken until two pictures SETTLE_MS apart are the same, and one that never settles fails
      const shot = () => windowShot('WebKit', pids(build), evaluate, '[screenX + outerWidth - innerWidth, screenY + outerHeight - innerHeight]', join(dir, 'shot.png'));
      let last = await shot();
      for (let end = Date.now() + 10000; Date.now() < end;) {
        await sleep(SETTLE_MS);
        const next = await shot();
        if (next.width === last.width && next.height === last.height && Buffer.from(next.data).equals(Buffer.from(last.data))) return next;
        last = next;
      }
      throw new Error(`WebKit's window didn't settle: no two pictures ${SETTLE_MS} ms apart were the same within 10 s`);
    },
    click: (x, y) => page.mouse.click(x, y),
    type: (text) => page.keyboard.type(text),
    async close() {
      await browser.close().catch(() => {});
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export const BROWSERS = { chrome, firefox, safari, webkit };
