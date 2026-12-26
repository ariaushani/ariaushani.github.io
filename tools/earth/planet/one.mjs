import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [, , page_, out] = process.argv, S = new URL('.', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('console', m => console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.message));
await p.route('**/__planet/**', async r => { const f = S + r.request().url().split('/__planet/')[1].split('?')[0]; try { await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : 'application/octet-stream' }); } catch { await r.fulfill({ status: 404 }); } });
await p.goto('http://127.0.0.1:8765/__planet/' + page_); await p.waitForFunction('window.done', null, { timeout: 60000 }).catch(e => console.log(e.message)); console.log(JSON.stringify(await p.evaluate('window.done'))); await p.screenshot({ path: out }); await b.close();
