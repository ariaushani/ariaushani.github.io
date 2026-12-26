// node shots.mjs [options as JSON] name=lat,lon,dist[,key:value…] …   Writes shots/<name>.png
import { createRequire } from 'node:module'; import { readFile, mkdir } from 'node:fs/promises'; import { PLACES } from './places.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), S = new URL('.', import.meta.url).pathname, args = process.argv.slice(2), opt = args[0]?.startsWith('{') ? JSON.parse(args.shift()) : {}, w = opt.w || 960, h = opt.h || 540, out = S + (opt.out || 'shots') + '/'; await mkdir(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); let errs = 0; p.on('console', m => { const t = m.text(); if (!/ReadPixels|GPU stall/.test(t) && errs++ < 6) console.log(t.slice(0, 2500)); }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.slice(0, 400)));
await p.route('**/__planet/**', async r => { const f = S + r.request().url().split('/__planet/')[1].split('?')[0]; try { await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : 'application/octet-stream' }); } catch { await r.fulfill({ status: 404 }); } });
await p.goto(`http://127.0.0.1:8765/__planet/view.html?q=${opt.q ?? 2}&w=${w}&h=${h}${opt.real ? '&real=1' : ''}`); await p.waitForFunction('window.done', null, { timeout: 180000 }); console.log(JSON.stringify(await p.evaluate('window.done')));
p.setDefaultTimeout(900000); if (opt.eval) console.log(JSON.stringify(await p.evaluate(opt.eval)));
for (const a of args) { const o = PLACES[a] || JSON.parse(a.slice(a.indexOf('=') + 1)), n = a.split('=')[0]; const s = await p.evaluate(o => window.shoot(o), o).catch(e => e.message.slice(0, 600)); console.log(n, JSON.stringify(s)); await p.screenshot({ path: out + n + '.png' }); }
await b.close();
