// TEMPORARY experiment: Playwright's WebKit build as test:parity's WebKit, measured by the gate's own runner against
// Chrome. PLAYWRIGHT: the path of an installed playwright package. WEBKIT_DPR: its device pixel ratio (1).
//   PLAYWRIGHT=… WEBKIT_DPR=2 node test/parity/experiment-webkit.mjs --browsers=chrome,webkit
import { BROWSERS } from './browsers.mjs';
import { decodePng, toSrgb } from './png.mjs';

const { webkit } = await import(`${process.env.PLAYWRIGHT}/index.mjs`);
BROWSERS.webkit = async ({ width, height }) => {
  const dpr = Number(process.env.WEBKIT_DPR ?? 1);
  const browser = await webkit.launch({ headless: !process.env.WEBKIT_HEADED });
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr })).newPage();
  return {
    name: 'webkit', version: `PlaywrightWebKit/${browser.version()}`, dpr,
    navigate: (url) => page.goto(url),
    evaluate: (expression) => page.evaluate(expression),
    screenshot: async () => toSrgb(decodePng(await page.screenshot())),
    click: (x, y) => page.mouse.click(x, y),
    type: (text) => page.keyboard.type(text),
    close: () => browser.close(),
  };
};
await import('./run.mjs');
