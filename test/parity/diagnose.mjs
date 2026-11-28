// TEMPORARY: what Safari shows on the runner for the scene, and for pieces of it, served the same way.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { BROWSERS } from './browsers.mjs';

const ROOT = resolve(import.meta.dirname, '../..'), OUT = join(import.meta.dirname, 'out', 'diagnose');
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const PIECES = {
  '/gradient.html': '<body style="margin:0"><div style="position:absolute;inset:0;background:linear-gradient(135deg,#f6d365,#fda085 40%,#5b8def)"><h1>gradient</h1></div>',
  '/image.html': '<body style="margin:0;background:#cde"><img src="/demo/assets/alps.jpg" style="width:340px"><h1>image</h1>',
  '/text.html': '<body style="margin:0;background:#cde"><h1 style="font:44px system-ui">text</h1>',
};
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (PIECES[path]) return res.setHeader('content-type', 'text/html'), res.end(PIECES[path]);
  const file = join(ROOT, decodeURIComponent(path));
  if (!existsSync(file)) return (res.statusCode = 404), res.end();
  res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const s = await BROWSERS.safari({ width: 900, height: 500 });
for (const path of ['/text.html', '/gradient.html', '/image.html', '/test/parity/scene.html?case=bevel0&n=1']) {
  await s.navigate(base + path);
  await new Promise((r) => setTimeout(r, 3000));
  const info = await s.evaluate(`JSON.stringify({ ready: window.ready ?? null, stage: window.stage ?? null, visibility: document.visibilityState, focus: document.hasFocus(), size: [innerWidth, innerHeight, devicePixelRatio], body: document.body.getBoundingClientRect().toJSON(), html: document.documentElement.outerHTML.length })`);
  console.log(path, info);
  execFileSync('screencapture', ['-x', join(OUT, `${path.split('/').pop().split('?')[0]}.png`)]);
}
await s.close();
server.close();
