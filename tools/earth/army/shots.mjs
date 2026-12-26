// node shots.mjs out-prefix scene '{options}' step step …   a step is a number (seconds to run, then a picture) or `js:…` (evaluated in the page)
import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), D = new URL('.', import.meta.url).pathname, [name, scene, opts, ...steps] = process.argv.slice(2), o = JSON.parse(opts || '{}'), w = o.w || 960, h = o.h || 540;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let errs = 0;
try {
    const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', m => { const t = m.text(); if (!/ReadPixels|GPU stall/.test(t) && errs++ < 8) console.log(t.slice(0, 2500)); }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.slice(0, 600)));
    await p.route('**/__army/**', async r => { const f = D + r.request().url().split('/__army/')[1].split('?')[0]; await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : 'text/javascript' }).catch(() => r.abort()); });
    await p.goto(`http://127.0.0.1:8765/__army/stage.html?q=${o.q ?? 2}&w=${w}&h=${h}${o.sub === 0 ? '&sub=0' : ''}`); await p.waitForFunction('window.done', null, { timeout: 180000 }); console.log('made', await p.evaluate('window.done'));
    await p.evaluate(([s, o]) => S.scenes[s](o), [scene, o]); let i = 0;
    for (const s of steps) { if (s.startsWith('js:')) { const r = await p.evaluate(s.slice(3)); if (r !== undefined && r !== null) console.log(JSON.stringify(r)?.slice(0, 1500)); continue; } const r = await p.evaluate(t => { S.run(t); return S.render(); }, +s); const f = `${D}shots/${name}-${i++}.png`; await p.screenshot({ path: f }); console.log(f, JSON.stringify(r)); }
} catch (e) { console.log('FAILED', e.message.slice(0, 1500)); } finally { await b.close(); console.log('ENDED'); }
