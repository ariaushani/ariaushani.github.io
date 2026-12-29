// Squadron: the rules, without any picture. There is one material, the square. Your wall is made of squares: they are your money and your life.
// You draw a shape, the squares for it come out of your wall, and it flies at the other side. What it can do follows from its shape, for both sides alike:
//   every column of a ship is a gun: the longer the column, the harder and the farther it shoots, always straight ahead
//   the longer it is on the whole, the slower      it stops once enough of its guns have something to shoot at      cut in two, it is two ships
// Rocks drift through the middle. A square shot out of a rock flies to the wall of whoever shot it. Whose wall is gone has lost.
//
//   const g = createGame({ seed })     g.step()  one thirtieth of a second     g.over  0 | 1 | 2 (who has won)
//   What is drawn touching the wall stays there: it is a building, and earns squares.
//   g.launch(own, x, y, shape)  a ship, middle at x, y; shape = { w, h, cells }     g.room(own)  how many squares can be spent
//   g.ships { own, x, y, w, h, cells, n }     g.rocks (the same)     g.bolts { own, x, y, p }     g.wall[own]  how many squares stand in each column     g.news  what has just happened; whoever draws empties it
//   own: 1 you, below; 2 the other, above
export const W = 144, STEP = 1 / 30;
export const RULE = { stock: 1100, keep: 80, income: 13, rate: .13, bite: 9, reach: 26, long: 2.4, far: 110, bolt: 150, v: 32, heavy: 26, stop: .15, rocks: 15, rock: 620, zone: .37, grow: .06 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- shapes ---------- */

export const PEN = 5;
// What a finger draws: a thick line through points (in cells). The result begins at its own upper left corner, { x, y, w, h, cells, n }.
export function stroke(points, pen = PEN) { const s = new Set(), r = pen / 2, dot = (x, y) => { for (let j = Math.ceil(y - r); j < y + r; j++) for (let i = Math.ceil(x - r); i < x + r; i++) if ((i - x) ** 2 + (j - y) ** 2 < r * r + .6) s.add((j + 2048) * 4096 + i + 2048); }; points.forEach(([x, y], k) => { const [a, b] = points[k - 1] || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b))); for (let i = k ? 1 : 0; i <= n; i++) dot(a + (x - a) * i / n, b + (y - b) * i / n); }); return pack([...s].map(v => [v % 4096 - 2048, Math.floor(v / 4096) - 2048])); }
export function pack(list) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of list) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const w = x1 - x0 + 1, h = y1 - y0 + 1, cells = new Uint8Array(w * h); for (const [x, y] of list) cells[(y - y0) * w + x - x0] = 1; return { x: x0, y: y0, w, h, cells, n: list.length }; }

export function createGame({ seed = 1, off = [], rule = {}, stock = [1, 1], tall = 232 } = {}) {
    const H = tall; // rows: as many as the screen has room for; ranges and speeds go with it, so that every screen plays alike
    const rnd = mulberry(seed * 7919 + 13), R = { ...RULE, ...rule }, size = H / 272, no = k => off.includes(k), g = { t: 0, over: 0, ships: [], rocks: [], bolts: [], news: [], wall: [null, new Int16Array(W), new Int16Array(W)], sum: [0, 0, 0], H, spent: [0, 0, 0], mined: [0, 0, 0], done: [0, 0, 0], grown: [0, 0, 0], R }, _ = ['reach', 'long', 'far', 'bolt', 'v'].forEach(k => R[k] *= size), say = (type, o) => g.news.push({ type, ...o }); let ids = 1, earn = [0, 0, 0];

    /* ---------- the walls ---------- */

    // A square more goes where the wall is lowest, a square less comes from where it is highest, both as near to a place as can be.
    const more = (own, at) => { const a = g.wall[own]; let b = 0, l = 1e9; for (let i = 0; i < W; i++) { const v = a[i] * 40 + Math.abs(i - at) * .4; if (v < l) { l = v; b = i; } } a[b]++; g.sum[own]++; return b; }, less = (own, at) => { const a = g.wall[own]; let b = -1, l = -1e9; for (let i = 0; i < W; i++) if (a[i]) { const v = a[i] * 40 - Math.abs(i - at) * .4; if (v > l) { l = v; b = i; } } if (b >= 0) { a[b]--; g.sum[own]--; } return b; };
    for (const own of [1, 2]) { const n = Math.round(R.stock * stock[own - 1]); for (let i = 0; i < W; i++) g.wall[own][i] = Math.floor(n / W) + (i < n % W ? 1 : 0); g.sum[own] = n; } g.more = more; g.less = less; g.room = own => Math.max(0, g.sum[own] - R.keep);
    const front = own => own === 1 ? H - 1 : 0, zone = own => own === 1 ? [Math.round(H * (1 - R.zone)), H] : [0, Math.round(H * R.zone)]; g.zone = zone;

    /* ---------- ships and rocks ---------- */

    const edge = (o, i) => { let n = 0, a = -1, b = -1; for (let j = 0; j < o.h; j++) if (o.cells[j * o.w + i]) { n++; if (a < 0) a = j; b = j; } o.col[i] = n; o.top[i] = a; o.end[i] = b; };
    const body = (o, cells, w, h, x, y) => { const b = { ...o, id: ids++, cells, w, h, x, y, n: 0, col: new Int16Array(w), top: new Int16Array(w), end: new Int16Array(w), cd: new Float32Array(w) }; for (let i = 0; i < w; i++) { edge(b, i); b.n += b.col[i]; b.cd[i] = rnd(); } return b; };
    const line = (own, x, w) => { let h = 0; for (let i = Math.max(0, x); i < x + w && i < W; i++) h = Math.max(h, g.wall[own][i]); return own === 1 ? H - h : h; }; g.line = line;
    // A ship with its upper left corner at x, y. It cannot begin outside its own space; touching the wall, it stays.
    g.launch = (own, x, y, s, paid) => {
        const [a, b] = zone(own), X = clamp(Math.round(x), 0, W - s.w), l = line(own, X, s.w), stay = !no('build') && (own === 1 ? y + s.h >= l - 1 : y <= l + 1), Y = own === 1 ? stay ? l - s.h : Math.max(y, a - s.h * .4) : stay ? l : Math.min(y, b - s.h * .6);
        let n = 0; for (const c of s.cells) n += c; if (!paid) { if (n > g.room(own)) return null; for (let i = 0; i < n; i++) less(own, x + s.w / 2); }
        g.spent[own] += n; const o = body({ own, k: 'ship', stay, v: 0, born: g.t, hit: -9 }, s.cells.slice(), s.w, s.h, X, Y); g.ships.push(o); say('launch', { o }); return o;
    };
    function rock(x, y, n, vx) { const r = Math.sqrt(n / Math.PI), d = Math.ceil(r * 1.3), l = [], k = rnd() * 99; for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) { const a = Math.atan2(j, i); if (Math.hypot(i, j) < r * (1 + .13 * Math.sin(a * 2 + k) + .1 * Math.sin(a * 3 + k * 2.3) + .05 * Math.sin(a * 7 + k))) l.push([i, j]); } const s = pack(l); g.rocks.push(body({ own: 0, k: 'rock', vx, hit: -9 }, s.cells, s.w, s.h, x - s.w / 2, y - s.h / 2)); }
    let next = R.rocks; if (!no('rocks')) { rock(W * (.22 + rnd() * .1), H * .5, R.rock, 0); rock(W * (.72 + rnd() * .1), H * .5, R.rock, 0); }
    // A shot takes out squares of one column, from the side it comes from.
    function bite(o, i, p, by, down) { const { w, h, cells } = o; let n = 0; for (let k = 0; k < h && p > 0; k++) { const j = down ? k : h - 1 - k, c = j * w + i; if (!cells[c]) continue; cells[c] = 0; o.n--; p--; n++; o.torn = true; const x = Math.round(o.x) + i, y = o.y + j; if (o.k === 'rock') { g.mined[by]++; const at = more(by, x); say('ore', { own: by, x, y, at }); } else say('chip', { own: o.own, x, y, by }); } edge(o, i); o.hit = g.t; return p; }
    // What hangs together is one ship; what does not is two. Crumbs are lost.
    function split(o) { o.torn = false; const { w, h, cells } = o, mark = new Uint8Array(w * h), parts = []; for (let s = 0; s < w * h; s++) if (cells[s] && !mark[s]) { const l = [s]; mark[s] = 1; for (let k = 0; k < l.length; k++) { const c = l[k], x = c % w, y = (c - x) / w; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = x + i, b = y + j, d = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && cells[d] && !mark[d]) { mark[d] = 1; l.push(d); } } } parts.push(l); } if (parts.length < 2 && o.n > 5) return [o]; const out = []; for (const l of parts) { if (l.length < 6) { for (const c of l) say('chip', { own: o.own, x: Math.round(o.x) + c % w, y: o.y + Math.floor(c / w), by: 0 }); continue; } const s = pack(l.map(c => [c % w, Math.floor(c / w)])), b = body({ own: o.own, k: o.k, stay: o.stay, v: o.v, vx: o.vx, born: o.born, hit: o.hit }, s.cells, s.w, s.h, o.x + s.x, o.y + s.y); for (let i = 0; i < b.w; i++) b.cd[i] = o.cd[i + s.x]; out.push(b); } return out; }
    // How far it is from a gun to the first thing straight ahead of it.
    function ahead(own, X, y, max) { const up = own === 1; let l = max, b = null; for (const L of [g.ships, g.rocks]) for (const o of L) { if (o.own === own || !o.n) continue; const i = X - Math.round(o.x); if (i < 0 || i >= o.w || !o.col[i]) continue; const e = o.y + (up ? o.end[i] : o.top[i]), d = up ? y - e : e - y; if (d > -o.h && d < l) { l = Math.max(0, d); b = o; } } const e = up ? g.wall[2][X] : H - g.wall[1][X], d = up ? y - e : e - y; if (d < l) { l = Math.max(0, d); b = 'wall'; } return [l, b]; }

    // Nobody flies into one of its own: how fast it may go because of who is right in front.
    function behind(o, up) { let v = 1e9; for (const a of g.ships) { if (a === o || a.own !== o.own || a.stay || a.v >= v) continue; const dx = Math.round(a.x) - Math.round(o.x); if (dx >= o.w || dx <= -a.w || (up ? a.y >= o.y + o.h : a.y + a.h <= o.y)) continue; for (let i = Math.max(0, dx); i < o.w && i < dx + a.w; i++) { if (!o.col[i] || !a.col[i - dx]) continue; const gap = up ? o.y + o.top[i] - a.y - a.end[i - dx] : a.y + a.top[i - dx] - o.y - o.end[i]; if (gap > -3 && gap < 3) { v = a.v; break; } } } return v; }

    /* ---------- one step ---------- */

    g.step = () => {
        g.t += STEP; if (g.over) return;
        for (const own of [1, 2]) { earn[own] += R.income * STEP; if (R.grow) for (const o of g.ships) if (o.stay && o.own === own && g.t - o.born > 1) { o.sown = (o.sown || 0) + o.n * R.grow * STEP; while (o.sown >= 1) { o.sown--; const x = Math.round(o.x + rnd() * (o.w - 1)); g.grown[own]++; say('grow', { own, x, y: o.y + o.h / 2, at: more(own, x) }); } } while (earn[own] >= 1) { earn[own]--; more(own, W / 2 + (rnd() - .5) * W); } }
        for (const o of g.rocks) o.x += o.vx * STEP; if (!no('rocks') && (next -= STEP) < 0) { next = R.rocks * (.8 + rnd() * .4); const s = rnd() < .5 ? -1 : 1; rock(W / 2 - s * (W / 2 + 18), H * (.5 + (rnd() - .5) * .1), R.rock * (.7 + rnd() * .6), s * (5 + rnd() * 3)); }
        for (const o of g.ships) { const up = o.own === 1, S = up ? -1 : 1, X = Math.round(o.x); let busy = 0, guns = 0, touch = 1e9; for (let i = 0; i < o.w; i++) { const k = o.col[i]; if (!k) continue; guns++; const y = o.y + (up ? o.top[i] : o.end[i]), far = Math.min(R.far, R.reach + (no('long') ? 14 : k * R.long)), [d, b] = ahead(o.own, X + i, y, far); if (b) { if (d < far * .82) busy++; if (d < touch) touch = d; const p = no('bite') ? 1 : 1 + Math.floor(k / R.bite); if ((o.cd[i] += k * R.rate * STEP / p) >= 1) { o.cd[i] = rnd() * .15; g.bolts.push({ own: o.own, x: X + i, y: y + S, p, left: far + 6 }); say('shot', { own: o.own, x: X + i, y, p }); } } else if (o.cd[i] < 1) o.cd[i] += k * R.rate * STEP * .5; } const v = o.stay || busy > guns * R.stop || touch < 1.5 ? 0 : R.v / (1 + (no('heavy') ? 9 : o.n / guns) / R.heavy); if (touch < 1.5) o.v = 0; o.v += (v - o.v) * Math.min(1, STEP * 5); if (o.v > .5) o.v = Math.min(o.v, behind(o, up)); o.y += S * o.v * STEP; }
        for (const b of g.bolts) { const up = b.own === 1; let d = R.bolt * STEP; b.left -= d; for (let k = 0; k < 4 && b.p > 0; k++) { const [l, o] = ahead(b.own, b.x, b.y, d); if (!o) break; b.y += up ? -l : l; d -= l; if (o === 'wall') { const f = 3 - b.own; for (; b.p > 0 && g.sum[f] > 0; b.p--) { let c = b.x; if (!g.wall[f][c]) { let l1 = 1e9; for (let i = 0; i < W; i++) if (g.wall[f][i] && Math.abs(i - b.x) < l1) { l1 = Math.abs(i - b.x); c = i; } } g.wall[f][c]--; g.sum[f]--; g.done[b.own]++; say('dent', { own: f, x: c, y: front(f) }); } b.p = 0; } else b.p = bite(o, b.x - Math.round(o.x), b.p, b.own, !up); } b.y += up ? -d : d; }
        g.bolts = g.bolts.filter(b => b.p > 0 && b.left > 0 && b.y > -2 && b.y < H + 2); for (const k of ['ships', 'rocks']) { let l = null; g[k].forEach((o, i) => { if (o.torn) { l ||= g[k].slice(0, i); const p = o.n > 0 ? split(o) : []; if (o.k === 'ship' && !p.length) say('gone', { o }); else if (o.k === 'ship' && p.length > 1) say('split', { o }); l.push(...p); } else l?.push(o); }); if (l) g[k] = l; } g.rocks = g.rocks.filter(o => o.x > -60 && o.x < W + 60);
        for (const own of [1, 2]) if (g.sum[own] <= 0) { g.over = 3 - own; say('over', { won: g.over }); return; }
    };
    g.rnd = rnd; g.ahead = ahead; return g;
}
