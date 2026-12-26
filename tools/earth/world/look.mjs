// Loads the world and the look in a real browser and draws pieces of it as the ground will be: node look.mjs [size]
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const size = +(process.argv[2] || 8192), O = new URL('./out/', import.meta.url).pathname, b = await chromium.launch(); const page = await b.newPage(); page.on('console', m => console.log('page:', m.text())); page.on('pageerror', e => console.log('error', e.message));
await page.goto('http://127.0.0.1:8765/robots.txt').catch(() => {}); 
const got = await page.evaluate(async size => {
    const { loadWorld, loadLook } = await import('/play/earth/world.js'); let t = performance.now(); const world = await loadWorld(); const t1 = performance.now() - t; t = performance.now(); const look = await loadLook(world, { size }); const t2 = performance.now() - t; window.w = world; window.l = look;
    const px = (bm) => { const c = new OffscreenCanvas(bm.width, bm.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0); return x.getImageData(0, 0, bm.width, bm.height); }; window.px = { day: px(look.day), winter: px(look.winter), night: px(look.night), cover: null };
    const gl = new OffscreenCanvas(4, 4).getContext('webgl2'); return { t1, t2, h: [look.height.w, look.height.h], coast: look.coast.w, day: [look.day.width, look.day.height], night: look.night.width, cover: look.cover.width, rivers: look.rivers.length, max: gl && gl.getParameter(gl.MAX_TEXTURE_SIZE) };
}, size); console.log(got);
const views = { him: [32, 74, 24, 98], brit: [60, -11, 49, 3], jap: [46, 128, 30, 146], med: [46, 6, 34, 28], indo: [8, 94, -11, 132], nile: [32.5, 28, 27, 36], lakes: [50, -93, 41, -75], casp: [48, 45, 36, 56], world: [90, -180, -90, 180], alps: [48.5, 5, 44, 14] };
for (const [n, v] of Object.entries(views)) {
    const url = await page.evaluate(async ([v, n]) => {
        const l = window.l, w = 1000, [a, b, c, d] = v, h = Math.min(900, Math.round(w * (a - c) / (d - b) / Math.cos((a + c) / 2 * Math.PI / 180 * (n === 'world' ? 0 : 1)))), k = new OffscreenCanvas(w, h), x = k.getContext('2d'), im = x.createImageData(w, h), D = window.px.day, N = window.px.night;
        const at = (p, u, v2) => { const X = u * p.w - .5, Y = Math.max(0, Math.min(p.h - 1.01, v2 * p.h - .5)), i = Math.floor(X), j = Math.floor(Y), s = X - i, t = Y - j, m = (q, r) => p.data[r * p.w + ((q + p.w) % p.w)]; return (m(i, j) * (1 - s) + m(i + 1, j) * s) * (1 - t) + (m(i, j + 1) * (1 - s) + m(i + 1, j + 1) * s) * t; };
        const col = (p, u, v2, q) => at({ w: p.width, h: p.height, data: { get: 0 } } && { w: p.width, h: p.height, data: new Proxy({}, { get: (_, i) => p.data[i * 4 + q] }) }, u, v2);
        for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const la = a + (c - a) * (y + .5) / h, lo = b + (d - b) * (i + .5) / w, u = (lo + 180) / 360, q = (90 - la) / 180, o = (y * w + i) * 4, land = at(l.coast, u, q) >= 127.5, e = at(l.height, u, q), step = (d - b) / w / 360;
            if (land) { const gx = at(l.height, u + step, q) - at(l.height, u - step, q), gy = at(l.height, u, q + step * 2) - at(l.height, u, q - step * 2), run = step * 2 * 40000e3 * Math.cos(la * Math.PI / 180), s = Math.max(.35, Math.min(1.7, 1 - (gx / run + gy / (step * 2 * 40000e3)) * 9)); const j = Math.min(D.height - 1, Math.floor(q * D.height)) * D.width + Math.floor(((u + 1) % 1) * D.width); for (let r = 0; r < 3; r++) im.data[o + r] = Math.min(255, D.data[j * 4 + r] * 1.6 * s + 8); }
            else { const z = Math.min(1, Math.sqrt(-e / 5000)); im.data[o] = 60 * (1 - z) + 6; im.data[o + 1] = 130 * (1 - z) + 28; im.data[o + 2] = 150 * (1 - z) + 62; } im.data[o + 3] = 255; }
        x.putImageData(im, 0, 0); x.strokeStyle = '#4ab'; for (const r of l.rivers) { x.lineWidth = r.wide * .5; x.beginPath(); for (let i = 0; i < r.line.length; i += 3) { const la = Math.asin(r.line[i + 1]) * 57.2958, lo = Math.atan2(-r.line[i + 2], r.line[i]) * 57.2958, X = (lo - b) / (d - b) * w, Y = (a - la) / (a - c) * h; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } if (n !== 'world') x.stroke(); }
        const f = await k.convertToBlob({ type: 'image/png' }), z = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192)); return btoa(s);
    }, [v, n]); writeFileSync(O + 'L-' + n + '.png', Buffer.from(url, 'base64'));
}
await b.close();
