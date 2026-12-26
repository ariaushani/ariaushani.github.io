// node walk.mjs — flies over the land as a player would, with nothing drawn, and tells how long places.update() takes a frame and how fast the land fills.
import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), S = new URL('.', import.meta.url).pathname, q = process.argv[2] ?? 2;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.slice(0, 500)));
for (const [k, dir] of [['__places', S], ['__planet', S + '../planet/']]) await p.route(`**/${k}/**`, async r => { const f = dir + r.request().url().split(`/${k}/`)[1].split('?')[0]; try { await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : 'application/octet-stream' }); } catch { await r.fulfill({ status: 404 }); } });
await p.goto(`http://127.0.0.1:8765/__places/view.html?q=${q}`); await p.waitForFunction('window.done', null, { timeout: 180000 }); console.log(JSON.stringify(await p.evaluate('window.done')));
const run = o => p.evaluate(async o => {
    const { cam, places, view, sky, place, walk, heading } = window.parts, all = [], slow = []; view.height = 1080; let at = place(o.lat, o.lon); let settled = -1, trees = 0;
    for (let f = 0; f < o.frames; f++) {
        if (f < o.move) at = walk(at, heading(at, o.way), o.speed); cam.look(at, o.dist, true); cam.update(.016); if (f === 0) cam.still(); view.dist = cam.dist; view.near = cam.near;
        const t = performance.now(); places.update(view, null); const ms = performance.now() - t; all.push(ms); const s = places.stats(); if (ms > 12) slow.push([f, +ms.toFixed(1), s.waiting]); if (s.waiting && settled < f) settled = f; trees = s.trees; if (f % 4 === 0) await new Promise(go => setTimeout(go));
    }
    all.sort((a, b) => a - b); const s = places.stats(); return { mean: +(all.reduce((a, b) => a + b) / all.length).toFixed(2), median: +all[all.length >> 1].toFixed(2), p95: +all[all.length * .95 | 0].toFixed(1), p99: +all[all.length * .99 | 0].toFixed(1), worst: +all[all.length - 1].toFixed(1), lastWork: settled, slow: slow.slice(0, 14), calls: s.calls, tris: s.triangles, trees, cities: s.cities };
}, o).catch(e => e.message.slice(0, 600));
console.log('paris  ', JSON.stringify(await run({ lat: 48.8, lon: -1, dist: 14, way: 1.57, speed: .12, move: 400, frames: 1200 })));
console.log('east us', JSON.stringify(await run({ lat: 40, lon: -84, dist: 30, way: 1.4, speed: .25, move: 300, frames: 1200 })));
console.log('ruhr up', JSON.stringify(await run({ lat: 51, lon: 5, dist: 70, way: 1.6, speed: .3, move: 200, frames: 1500 })));
await b.close();
