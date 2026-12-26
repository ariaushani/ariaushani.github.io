import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), S = new URL('.', import.meta.url).pathname;
// node dbg.mjs q w h file.js : runs the file's async body in the page and prints what it returns; `await snap('name')` saves a picture
const [, , q, w, h, file] = process.argv; const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: +w, height: +h } });
let errs = 0; p.on('console', m => { const t = m.text(); if (!/ReadPixels|GPU stall/.test(t) && errs++ < 12) console.log(t.slice(0, 2500)); }); p.on('pageerror', e => console.log('ERR', e.message));
await p.route('**/__planet/**', async r => { const f = S + r.request().url().split('/__planet/')[1].split('?')[0]; try { await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : 'application/octet-stream' }); } catch { await r.fulfill({ status: 404 }); } });
await p.exposeFunction('snap', async n => { await p.screenshot({ path: S + 'shots/' + n + '.png' }); });
await p.goto(`http://127.0.0.1:8765/__planet/view.html?q=${q}&w=${w}&h=${h}&real=1`); await p.waitForFunction('window.done', null, { timeout: 180000 }); const { PLACES } = await import('./places.mjs'); await p.evaluate(o => { window.PLACES = o; }, PLACES);
console.log(JSON.stringify(await p.evaluate(`(async () => { ${await readFile(file, 'utf8')} })()`), null, 1)); await b.close();
