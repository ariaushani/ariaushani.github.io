// node prof.mjs  Where army.update spends its time in the scene `mass` (V8 sampling profiler, nothing drawn while it counts).
import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), D = new URL('.', import.meta.url).pathname, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.stack?.slice(0, 400))); await p.route('**/__army/**', async r => { const f = D + r.request().url().split('/__army/')[1].split('?')[0]; await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : 'text/javascript' }).catch(() => r.abort()); });
    await p.goto('http://127.0.0.1:8765/__army/stage.html?q=2'); await p.waitForFunction('window.done', null, { timeout: 180000 }); 
    const c = await p.context().newCDPSession(p); await p.evaluate(() => S.scenes.mass({})); await p.evaluate(() => S.run(1, 10)); await c.send('Profiler.enable'); await c.send('Profiler.start');
    const ms = await p.evaluate(() => { const v = S.view; v.dt = 1 / 30; const t = performance.now(); for (let i = 0; i < 60; i++) S.army.update(v); return (performance.now() - t) / 60; }); const { profile } = await c.send('Profiler.stop'); console.log('army.update', ms.toFixed(2), 'ms');
    const own = new Map(), dt = profile.timeDeltas, by = new Map(profile.nodes.map(n => [n.id, n])); let all = 0; profile.samples.forEach((s, i) => { const f = by.get(s).callFrame, k = f.functionName + ' ' + f.url.split('/').pop() + ':' + (f.lineNumber + 1); own.set(k, (own.get(k) || 0) + dt[i]); all += dt[i]; });
    for (const [k, v] of [...own].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log((v / all * 100).toFixed(1).padStart(5) + '%', k);
} catch (e) { console.log('FAILED', e.message.slice(0, 600)); } finally { await b.close(); } console.log('ENDED');
