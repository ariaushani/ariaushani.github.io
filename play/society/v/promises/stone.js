// Stones drawn in fine pixels: a slab with a sentence cut into it, and the small stone that stands in the row.
const STONE = [[64, 55, 43], [124, 111, 90], [153, 139, 114], [172, 158, 131], [193, 179, 151], [224, 212, 186]], COPPER = ['#6b3417', '#c9773a', '#ffc07a'];
export const rnd = seed => { let h = seed >>> 0 || 1; return () => { h = Math.imul(h ^ h >>> 15, 2246822507) + 0x9e3779b9 >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
export const seedOf = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const ink = c => `rgb(${c[0]} ${c[1]} ${c[2]})`;
// A crack runs from an edge into the stone, always the same way for the same law.
export function crack(seed, n, w, h) {
    const r = rnd(seed + n * 7919), from = [[.27, 0], [.74, 1], [.52, 0]][n % 3], L = []; let x = (from[0] + (r() - .5) * .12) * w, y = from[1] ? h - 1 : 0; const d = from[1] ? -1 : 1, long = h * (n === 2 ? 1 : .66 + r() * .22), side = r() < .5 ? -1 : 1; let lean = side * .5;
    for (let i = 0; i < long; i++) { if (r() < .3) lean = side * (r() * 1.5 - .35); x += lean; y += d; L.push([Math.round(x), Math.round(y)]); if (i > h * .3 && r() < .05 && L.length < 90) { let a = x, b = y; for (let k = 0; k < h * .22; k++) { a -= side * (.5 + r()); b += d * (r() < .7 ? 1 : 0); L.push([Math.round(a), Math.round(b)]); } } } return L;
}
const dots = (g, list, k, w, h, seam) => { const n = Math.floor(list.length * k); for (let i = 0; i < n; i++) { const [x, y] = list[i]; if (x < 0 || y < 0 || x >= w || y >= h) continue; g.fillStyle = seam ? COPPER[1] : '#050403'; g.fillRect(x, y, 1, 1); g.fillRect(x + 1, y, 1, 1); if (seam) { g.fillStyle = COPPER[i % 5 ? 0 : 2]; g.fillRect(x + (i % 5 ? 2 : 0), y, 1, 1); } else { g.fillStyle = 'rgb(240 230 206 / .8)'; g.fillRect(x + 2, y, 1, 1); } } };
// Paints the slab behind a sentence. o: { cracks, seams, grow 0..1 of the newest crack, light 0..1 }
export function slab(c, seed, w, h, o = {}) {
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'), r = rnd(seed), light = o.light || 0; g.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const cut = Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y); if (cut < 3) { r(); continue; } let v = 2.05 - y / h * .7 + (r() - .5) * .85; if (y < 2) v = 4.4; else if (y > h - 4) v = .3; else if (x < 2) v = 3.2; else if (x > w - 3) v = .7; v += light * (1.5 - Math.abs(x / w - .5));
        const q = STONE[Math.max(0, Math.min(5, Math.round(v)))]; g.fillStyle = light ? `rgb(${Math.min(255, q[0] + light * 62)} ${Math.min(255, q[1] + light * 34)} ${q[2]})` : ink(q); g.fillRect(x, y, 1, 1);
    }
    for (let i = 0; i < (o.seams || 0); i++) dots(g, crack(seed + 31, i, w, h), 1, w, h, true); const n = o.cracks || 0; for (let i = 0; i < n; i++) dots(g, crack(seed, i, w, h), i === n - 1 ? o.grow ?? 1 : 1, w, h);
}
// The small stone in the row. o: { crack, seams, down, firm, blank }
export function tile(c, seed, o = {}, W = 38, H = 46) {
    c.width = W; c.height = H; const g = c.getContext('2d'), r = rnd(seed), top = x => { const u = (x - W / 2 + .5) / (W / 2 - 2); return Math.round((1 - Math.sqrt(Math.max(0, 1 - u * u))) * 11) + 1; };
    if (o.blank) { g.fillStyle = '#5a6570'; for (let x = 2; x < W - 2; x++) if (x % 4 < 2) { g.fillRect(x, top(x), 1, 1); g.fillRect(x, H - 4, 1, 1); } for (let y = 12; y < H - 4; y++) if (y % 4 < 2) { g.fillRect(2, y, 1, 1); g.fillRect(W - 3, y, 1, 1); } return; }
    for (let y = 0; y < H; y++) for (let x = 2; x < W - 2; x++) {
        const k = top(x), n = r(); if (o.down) { const edge = H - 15 + Math.round(Math.sin(x * .8 + seed % 7) * 3 + (x % 5) - 2); if (y < edge || y > H - 3) continue; } else if (y < k || y > H - 3) continue; let v = 2.3 - y / H * .9 + (n - .5) * .9; if (!o.down && y <= k + 1) v = 4.6; else if (x < 4) v = 3.4; else if (x > W - 5) v = .8; else if (y > H - 6) v = .5; g.fillStyle = ink(STONE[Math.max(0, Math.min(5, Math.round(v)))]); g.fillRect(x, y, 1, 1);
    }
    if (o.down) { for (const [x, y, w] of [[4, H - 19, 8], [20, H - 22, 11], [13, H - 17, 6]]) { g.fillStyle = ink(STONE[3]); g.fillRect(x, y, w, 5); g.fillStyle = ink(STONE[5]); g.fillRect(x, y, w, 1); g.fillStyle = '#050403'; g.fillRect(x, y + 5, w, 1); } return; }
    for (let i = 0; i < (o.seams || 0); i++) dots(g, crack(seed + 31, i, W, H), 1, W - 2, H - 3, true); for (let i = 0; i < (o.crack || 0); i++) dots(g, crack(seed, i, W, H).filter(([x, y]) => x > 2 && x < W - 4 && y >= top(x)), 1, W - 3, H - 3);
}
