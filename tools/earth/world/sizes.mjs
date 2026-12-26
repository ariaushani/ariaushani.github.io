// The look at each size in a real browser: shapes, ranges, and that heights agree with the coast. node sizes.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 960, height: 540 } }); page.on('pageerror', e => console.log('error', e.message)); page.on('console', m => m.type() === 'error' && console.log('page:', m.text(), m.location().url));
await page.goto('http://127.0.0.1:8765/play/earth/world.js');
for (const size of [2048, 4096, 8192]) console.log(JSON.stringify(await page.evaluate(async size => {
    const { loadWorld, loadLook } = await import('/play/earth/world.js'); const w = await loadWorld(), t = performance.now(), l = await loadLook(w, { size }), ms = Math.round(performance.now() - t); const out = { size, ms };
    for (const k of ['height', 'coast', 'lakes', 'region']) { let lo = 1e9, hi = -1e9; for (const v of l[k].data) { if (v < lo) lo = v; if (v > hi) hi = v; } out[k] = [l[k].w, l[k].h, l[k].data.constructor.name, l[k].data.length === l[k].w * l[k].h, lo, hi]; }
    for (const k of ['day', 'winter', 'night', 'cover']) out[k] = [l[k].constructor.name, l[k].width, l[k].height];
    let odd = 0; const f = l.coast.w / l.height.w; if (f === 1) for (let i = 0; i < l.coast.data.length; i++) if ((l.coast.data[i] > 127) !== (l.height.data[i] > 0)) odd++; out.odd = f === 1 ? odd : 'other size';
    out.rivers = [l.rivers.length, l.rivers[0].name, l.rivers[0].wide, l.rivers[0].line.length, Math.hypot(...l.rivers[0].line.slice(0, 3)).toFixed(4)]; return out;
}, size)));
await b.close();
