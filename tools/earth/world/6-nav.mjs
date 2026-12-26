// Step 6: the grid people and ships find their way on, ports, and world.json. Every cell is looked at in 16 x 16 spots, so that what the grid says and what is drawn agree.
import { readFileSync, writeFileSync, statSync } from 'node:fs'; import { gzipSync, gunzipSync } from 'node:zlib';
const E = '/home/user/ariaushani.github.io/play/earth/', O = new URL('./out/', import.meta.url).pathname;
const G = await import(E + 'globe.js'), W = await import(E + 'world.js'), { GROUND } = await import(E + 'data.js');
const N = 192, S = 16, M = N * S, CELLS = 6 * N * N, KINDS = Object.keys(GROUND), { floor, min, max, abs, round, atan2, asin, PI } = Math;
const npy = f => { const b = readFileSync(O + f), h = b.readUInt16LE(8), head = b.subarray(10, 10 + h).toString(), at = 10 + h, T = /u1/.test(head) ? Uint8Array : /<[ui]2/.test(head) ? Uint16Array : Float32Array; const c = new Uint8Array(b.length - at); c.set(b.subarray(at)); return new T(c.buffer); };
const lands = JSON.parse(readFileSync(O + 'lands.json')), sites = JSON.parse(readFileSync(O + 'sites.json')), bridges = JSON.parse(readFileSync(O + 'bridges.json'));
const region = npy('region.npy'), bridge = npy('bridge.npy'), coast8 = npy('coast.npy'), cover = npy('cover.npy'), ice = npy('ice.npy'), high = npy('height.npy');
const un = f => new Uint8Array(gunzipSync(readFileSync(E + 'data/' + f))); const world = { n: N };
{ const H = new Int16Array(high.buffer); W.ground(world, un('coast.gz'), un('lakes.gz'), H, region); }

// ---- The fine grid: 1 land, 2 water, 4 a bridge over water, 0 where nobody goes (ice, lakes, lands of nobody)
const kind = new Uint8Array(6 * M * M), reg = new Uint16Array(6 * M * M); console.time('fine');
for (let f = 0, c = 0; f < 6; f++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++, c++) {
    const p = G.facePoint(f, (i + .5) / M * 2 - 1, (j + .5) / M * 2 - 1), u = atan2(-p[2], p[0]) / (2 * PI) + .5, v = .5 - asin(p[1]) / PI;
    const at8 = min(4095, floor(v * 4096)) * 8192 + (floor(u * 8192) & 8191), r = region[min(2047, floor(v * 2048)) * 4096 + (floor(u * 4096) & 4095)]; reg[c] = r;
    const w = coast8[at8] < 40 ? true : coast8[at8] > 215 ? false : world.wet(p);
    if (w) kind[c] = r && bridge[at8] >= 120 && bridge[at8] - coast8[at8] > 40 ? 6 : 2; else kind[c] = r && world.dry(p) ? 1 : 0;
}
console.timeEnd('fine');
const beside = (c, d) => {                      // the fine spot left, right, above or below, over the edge of a face too
    const f = floor(c / (M * M)), r = c - f * M * M, j = floor(r / M), i = r - j * M, a = i + (d === 0 ? -1 : d === 1 ? 1 : 0), b = j + (d === 2 ? -1 : d === 3 ? 1 : 0);
    if (a >= 0 && b >= 0 && a < M && b < M) return f * M * M + b * M + a;
    const p = G.facePoint(f, (a + .5) / M * 2 - 1, (b + .5) / M * 2 - 1); return G.cellAt(M, ...p);
};
const cellOf = c => { const f = floor(c / (M * M)), r = c - f * M * M, j = floor(r / M), i = r - j * M; return f * N * N + floor(j / S) * N + floor(i / S); };
const first = c => { const f = floor(c / (N * N)), r = c - f * N * N, j = floor(r / N), i = r - j * N; return f * M * M + j * S * M + i * S; };

// Steps from the shore, up to 6, for each of the two
function depth(is) {
    const d = new Uint8Array(6 * M * M); let ring = [];
    for (let c = 0; c < d.length; c++) if (is(kind[c])) d[c] = 7;
    for (let c = 0; c < d.length; c++) if (d[c]) for (let k = 0; k < 4; k++) if (!d[beside(c, k)]) { ring.push(c); break; }
    for (let step = 1; step < 6; step++) { for (const c of ring) d[c] = min(d[c], step); const more = []; for (const c of ring) for (let k = 0; k < 4; k++) { const o = beside(c, k); if (d[o] === 7) { d[o] = 8; more.push(o); } } ring = more; }
    for (let c = 0; c < d.length; c++) if (d[c] > 6) d[c] = 6;
    return d;
}
// How big the whole water or land is that a spot belongs to
function whole(is) {
    const id = new Int32Array(6 * M * M), size = [0], todo = new Int32Array(6 * M * M); let n = 0;
    for (let s = 0; s < id.length; s++) { if (id[s] || !is(kind[s])) continue; let a = 0, b = 0; todo[b++] = s; id[s] = ++n; while (a < b) { const c = todo[a++]; for (let k = 0; k < 4; k++) { const o = beside(c, k); if (!id[o] && is(kind[o])) { id[o] = n; todo[b++] = o; } } } size.push(b); }
    return { id, size };
}
const home = new Map(); const next = G.neighbours(N), flag = new Uint8Array(CELLS), ground = new Uint8Array(CELLS), cellReg = new Uint16Array(CELLS);
const isCity = new Map(); lands.cities.forEach((c, i) => { const p = G.place(c.lat, c.lon); c.p = p; c.cell = G.cellAt(N, ...p); if (isCity.has(c.cell)) console.log('two cities in a cell', c.name, lands.cities[isCity.get(c.cell)].name); isCity.set(c.cell, i); const [m, a, b] = G.FACES[floor(c.cell / (N * N))], w = G.dot(m, p), at = k => floor(((Math.atan(G.dot(k, p) / w) * 4 / PI + 1) / 2 * N) % 1 * S); home.set(c.cell, at(b) * S + at(a)); });

function grid(is, bit, least) {
    const deep = depth(is), all = whole(is), piece = new Uint8Array(6 * M * M), main = new Uint8Array(CELLS), at = new Int32Array(CELLS).fill(-1), links = new Uint8Array(CELLS), seen = new Uint8Array(S * S), list = new Int32Array(S * S);
    for (let c = 0; c < CELLS; c++) {
        const o = first(c); let best = -1, count = 0; seen.fill(0);
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
            const s = o + y * M + x; if (seen[y * S + x] || !is(kind[s])) continue;
            let a = 0, b = 0, sides = 0, own = 0; list[b++] = y * S + x; seen[y * S + x] = 1; count++;
            while (a < b) { const q = list[a++], qx = q % S, qy = (q - qx) / S; piece[o + qy * M + qx] = count; if (!qx) sides |= 1; if (qx === S - 1) sides |= 2; if (!qy) sides |= 4; if (qy === S - 1) sides |= 8;
                for (const [nx, ny] of [[qx - 1, qy], [qx + 1, qy], [qx, qy - 1], [qx, qy + 1]]) if (nx >= 0 && ny >= 0 && nx < S && ny < S && !seen[ny * S + nx] && is(kind[o + ny * M + nx])) { seen[ny * S + nx] = 1; list[b++] = ny * S + nx; } }
            const city = isCity.get(c); if (bit === 1 && city !== undefined) for (let k = 0; k < b; k++) if (list[k] === home.get(c)) own = 1;
            if (b < least || all.size[all.id[s]] < 40) continue;
            const ways = (sides & 1) + (sides >> 1 & 1) + (sides >> 2 & 1) + (sides >> 3 & 1), score = b * (all.size[all.id[s]] > 20000 ? 2 : 1) + (ways > 1 ? 60 * (ways - 1) : 0) + own * 1000;
            if (score > best) { best = score; main[c] = count; }
        }
    }
    // Where a narrow way lost its cell to a wider piece beside it, two seas (or lands) that are one in life would stand apart: give such cells to the way through.
    const isSet = new Set(), key = s => cellOf(s) * 64 + piece[s], doors = new Map(), door = (a, b) => { let l = doors.get(a); if (!l) doors.set(a, l = []); if (!l.includes(b)) l.push(b); };
    for (let c = 0; c < CELLS; c++) { const o = first(c); for (let q = 0; q < S; q++) for (const [s, d] of [[o + q * M + S - 1, 1], [o + (S - 1) * M + q, 3], [o + q * M, 0], [o + q, 2]]) if (piece[s]) { const t = beside(s, d); if (piece[t]) { const a = c * 64 + piece[s], b = key(t); door(a, b); door(b, a); } } }
    const flood = () => { const id = new Int32Array(CELLS), size = [0]; let n = 0; for (let s = 0; s < CELLS; s++) if (main[s] && !id[s]) { const todo = [s]; id[s] = ++n; let count = 0; while (todo.length) { const c = todo.pop(); count++; for (const b of doors.get(c * 64 + main[c]) || []) { const e = b >> 6; if ((b & 63) === main[e] && !id[e]) { id[e] = n; todo.push(e); } } } size.push(count); } return { id, size }; };
    const tried = new Set();
    for (let round = 0; round < 400; round++) {
        const { id, size } = flood(); const order = size.map((_, i) => i).slice(1).filter(i => size[i] > 2 && !tried.has(id.indexOf(i))).sort((a, b) => size[b] - size[a]).slice(1); let mended = false;
        for (const i of order) {
            const from = new Map(), todo = []; for (let c = 0; c < CELLS; c++) if (id[c] === i) { const k = c * 64 + main[c]; from.set(k, -1); todo.push(k); }
            let hit = -1; for (let q = 0; q < todo.length && hit < 0 && q < 60000; q++) for (const b of doors.get(todo[q]) || []) { if (from.has(b)) continue; from.set(b, todo[q]); const e = b >> 6; if ((b & 63) === main[e] && id[e] !== i && size[id[e]] >= size[i]) { hit = b; break; } if (bit === 1 && isCity.has(e) || id[e] && size[id[e]] < 40 && id[e] !== i) continue; todo.push(b); }
            if (hit < 0) { tried.add(id.indexOf(i)); continue; }
            let way = 0; for (let k = from.get(hit); k >= 0; k = from.get(k)) { const e = k >> 6; if (main[e] !== (k & 63)) { main[e] = k & 63; way++; isSet.add(e); } } mended = true; if (!way) tried.add(id.indexOf(i)); break;
        }
        if (!mended) break;
    }
    console.log('bit', bit, 'cells given to a way through', isSet.size);
    for (let c = 0; c < CELLS; c++) {
        if (!main[c]) continue; const o = first(c);
        let top = -1e9, city = bit === 1 ? isCity.get(c) : undefined;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const s = o + y * M + x; if (piece[s] !== main[c]) continue; const dx = x - 7.5, dy = y - 7.5, v = min(deep[s], bit === 1 ? 4 : 6) * 3 - (dx * dx + dy * dy) * .09 - (kind[s] === 6 && bit === 1 ? 20 : 0) + (city !== undefined && reg[s] === city + 1 ? 100 : 0); if (v > top) { top = v; at[c] = s; } }
        flag[c] |= bit;
    }
    // Two cells hang together where their main pieces touch.
    const f4 = new Uint8Array(CELLS * 8), order = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    const touch = (c, o) => { for (let k = 0; k < 8; k++) if (next[c * 8 + k] === o) f4[c * 8 + k] = 1; };
    for (let c = 0; c < CELLS; c++) { if (!main[c]) continue; const o = first(c); for (let q = 0; q < S; q++) for (const [s, d] of [[o + q * M, 0], [o + q * M + S - 1, 1], [o + q, 2], [o + (S - 1) * M + q, 3]]) { if (piece[s] !== main[c]) continue; const t = beside(s, d); if (is(kind[t])) { const e = cellOf(t); if (piece[t] === main[e]) { touch(c, e); touch(e, c); } } } }
    for (let c = 0; c < CELLS; c++) for (let k = 0; k < 8; k++) {
        const o = next[c * 8 + k]; if (o < 0) continue; if (f4[c * 8 + k]) { links[c] |= 1 << k; continue; } if (!main[c] || !main[o]) continue;
        for (let j = 0; j < 8; j++) { const m = next[c * 8 + j]; if (m < 0 || !f4[c * 8 + j]) continue; let ok = 0; for (let i = 0; i < 8; i++) if (next[m * 8 + i] === o && f4[m * 8 + i]) ok = 1; if (ok) { links[c] |= 1 << k; break; } }
    }
    let lone = 0, cut = 0; for (let c = 0; c < CELLS; c++) if (main[c]) { let n = 0; for (let k = 0; k < 8; k++) if (f4[c * 8 + k]) n++; if (!n) lone++; }
    console.log('bit', bit, 'cells', main.filter(x => x).length, 'alone', lone); return { at, links, main, piece };
}
console.time('grid'); const land = grid(k => k === 1 || k === 6, 1, 6), sea = grid(k => k === 2 || k === 6, 2, 8); console.timeEnd('grid');
// cells with a bridge, and the canals
for (let c = 0; c < CELLS; c++) { if (flag[c] === 3) flag[c] |= 4; const o = first(c); let b = 0; for (let y = 0; y < S && !b; y++) for (let x = 0; x < S; x++) if (kind[o + y * M + x] === 6) { b = 1; break; } if (b) flag[c] |= 8; }
for (const way of [[[31.2, 32.33], [30.7, 32.33], [30.4, 32.36], [30.1, 32.57]], [[9.3, -79.92], [9.15, -79.82], [9.0, -79.6]]]) for (let k = 0; k + 1 < way.length; k++) for (let t = 0; t <= 1; t += .05) flag[G.cellAt(N, ...G.place(way[k][0] + (way[k + 1][0] - way[k][0]) * t, way[k][1] + (way[k + 1][1] - way[k][1]) * t))] |= 16;

// What the ground is like
const near = p => { const u = G.mapU(p), v = G.mapV(p); return min(1023, floor(v * 1024)) * 2048 + (floor(u * 2048) & 2047); }, tally = {};
for (let c = 0; c < CELLS; c++) {
    if (!(flag[c] & 1)) continue;
    let f = 0, b = 0, r = 0, i = 0, h = 0, n = 0; const o = first(c), face = floor(c / (N * N));
    for (let y = 1; y < S; y += 3) for (let x = 1; x < S; x += 3) { const s = o + y * M + x; if (kind[s] !== 1) continue; const q = s - face * M * M, p = G.facePoint(face, (q % M + .5) / M * 2 - 1, (floor(q / M) + .5) / M * 2 - 1), k = near(p); f += cover[k * 4]; b += cover[k * 4 + 2]; r += cover[k * 4 + 3] * 4; i += ice[k]; h += max(0, world.height(p)); n++; }
    n ||= 1; f /= n * 255; b /= n * 255; r /= n; i /= n * 255; h /= n;
    const g = isCity.has(c) ? 'city' : i > .5 ? 'ice' : r > 330 || h > 2800 && r > 220 ? 'peaks' : r > 135 ? 'hills' : f > .52 ? 'forest' : b > .5 ? 'desert' : 'plain';
    ground[c] = KINDS.indexOf(g); tally[g] = (tally[g] || 0) + 1; cellReg[c] = isCity.has(c) ? isCity.get(c) + 1 : reg[land.at[c]];
}
console.log(tally);
const ij = s => { const r = s % (M * M), j = floor(r / M), i = r - j * M; return [(i % S) * 16 + 8, (j % S) * 16 + 8]; }, spots = [[], [], [], []].map(() => new Uint8Array(CELLS));
for (let c = 0; c < CELLS; c++) { if (land.at[c] >= 0) [spots[0][c], spots[1][c]] = ij(land.at[c]); if (sea.at[c] >= 0) [spots[2][c], spots[3][c]] = ij(sea.at[c]); }
for (const [c, i] of isCity) { const p = lands.cities[i].p, f = floor(c / (N * N)), [m, a, b] = G.FACES[f], w = G.dot(m, p), u = (Math.atan(G.dot(a, p) / w) * 4 / PI + 1) / 2 * N, v = (Math.atan(G.dot(b, p) / w) * 4 / PI + 1) / 2 * N; const o = first(c) + floor((v % 1) * S) * M + floor((u % 1) * S); if (land.piece[o] === land.main[c]) { spots[0][c] = floor((u % 1) * 256); spots[1][c] = floor((v % 1) * 256); } else console.log('city off the main piece', lands.cities[i].name); }
const out = Buffer.concat([flag, ground, Uint8Array.from(cellReg, r => r & 255), Uint8Array.from(cellReg, r => r >> 8), land.links, sea.links, ...spots].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
writeFileSync(E + 'data/nav.gz', gzipSync(out, { level: 9 }));

// ---- Ports: where a naval base stands, on the shore of an ocean or the Caspian, nearest to the city on its country's own land
const nav = { flag, next }, pool = W.pieces(nav, 2, sea.links, CELLS), part = W.pieces(nav, 1, land.links, CELLS), poolSize = {}; for (const p of pool) if (p) poolSize[p] = (poolSize[p] || 0) + 1;
console.log('pools', Object.entries(poolSize).filter(([, n]) => n > 8).slice(0, 14).map(([p, n]) => { const c = pool.indexOf(+p), q = G.cellPoint(N, c); return p + ':' + n + '@' + G.latOf(q).toFixed(0) + ',' + G.lonOf(q).toFixed(0); }).join(' '));
const caspian = pool[G.cellAt(N, ...G.place(41.5, 50.8))], black = pool[G.cellAt(N, ...G.place(43, 34))]; console.log('ocean 1, Caspian', caspian, 'Black Sea', black, 'Baltic', pool[G.cellAt(N, ...G.place(58, 20))], 'Azov', pool[G.cellAt(N, ...G.place(46, 36.8))], 'Persian Gulf', pool[G.cellAt(N, ...G.place(27, 51))], 'Red Sea', pool[G.cellAt(N, ...G.place(22, 38))], 'Med', pool[G.cellAt(N, ...G.place(34, 20))]);
const good = new Set([1, caspian]), centre = c => { const o = []; W.spot(o, c, N, spots[2][c], spots[3][c]); return o.slice(c * 3, c * 3 + 3); }, r5 = v => +v.toFixed(5);
let ports = 0;
for (const [i, c] of lands.cities.entries()) {
    let best = null, gap = 9;
    for (let r = 0; r <= 9 && !best; r += .12) for (let k = 0, n = max(1, floor(r * 26)); k < n; k++) {
        const p = r ? G.walk(c.p, G.heading(c.p, k / n * 2 * PI), r) : c.p; if (!world.dry(p)) continue; const own = world.regionNear(p); if (own < 0 || lands.cities[own].nation !== c.nation) continue;
        for (let q = 0; q < 12 && !best; q++) { const w = G.walk(p, G.heading(p, q / 12 * 2 * PI), .34); if (!world.wet(w)) continue; const cell = G.cellAt(N, ...w); if (good.has(pool[cell]) && G.arc(w, centre(cell)) < 2.2) { const back = G.walk(p, G.heading(p, q / 12 * 2 * PI), -.12); best = world.dry(back) && r > .3 ? back : p; gap = r; } }
        if (best) break;
    }
    c.port = best && best.map(r5); c.coast = !!best; if (best) ports++;
}
console.log('ports', ports, 'major countries without', lands.nations.filter(n => n.major && !n.cities.some(c => lands.cities[c].coast)).map(n => n.name));

// ---- Who is whose neighbour, and colours that keep neighbours apart
const A = lands.nations.length, touch = Array.from({ length: A }, () => new Set());
for (let c = 0; c < CELLS; c++) if (cellReg[c]) { const a = lands.cities[cellReg[c] - 1].nation; for (let k = 0; k < 8; k++) { const o = next[c * 8 + k]; if (o >= 0 && cellReg[o]) { const b = lands.cities[cellReg[o] - 1].nation; if (b !== a) { touch[a].add(b); touch[b].add(a); } } } }
const lab = hex => { const [r, g, b] = [1, 3, 5].map(k => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .026 * l + .7828 * m - .8087 * s]; };
const apart = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot((x[0] - y[0]) * 1.1, x[1] - y[1], x[2] - y[2]); };
const rgb = (l, c, h) => { const a = c * Math.cos(h), b = c * Math.sin(h), L = (l + .3963 * a + .2158 * b) ** 3, M2 = (l - .1056 * a - .0639 * b) ** 3, S2 = (l - .0895 * a - 1.2915 * b) ** 3, q = [4.0767 * L - 3.3077 * M2 + .231 * S2, -1.2685 * L + 2.6098 * M2 - .3413 * S2, -.0042 * L - .7034 * M2 + 1.7076 * S2]; if (q.some(v => v < -.002 || v > 1.002)) return null; return '#' + q.map(v => { v = min(1, max(0, v)); return round((v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) * 255).toString(16).padStart(2, '0'); }).join(''); };
const FIXED = { USA: '#4f86e8', CHN: '#dd4a3c', RUS: '#4aa36a', IND: '#ef9a3d', JPN: '#e8a0b4', DEU: '#a9a084', GBR: '#c9506b', FRA: '#6d6fe0', ITA: '#58b57f', BRA: '#8cc152', CAN: '#e07a5f', KOR: '#5cc0d6', AUS: '#e3bf4b', MEX: '#3f9f8f', IDN: '#c85f4a', SAU: '#6fae4e', TUR: '#d2605c', IRN: '#8f6fd0', ISR: '#58a6e6', EGY: '#d8b25a', ZAF: '#d98a3a', NGA: '#4fae7c', PAK: '#3d8f7a', UKR: '#e6cf55', ARG: '#8fc3ea', PRK: '#b0517f' };
const choice = []; for (const l of [.6, .68, .76]) for (const c of [.07, .11, .15]) for (let h = 0; h < 30; h++) { const x = rgb(l, c, h / 30 * 2 * PI + l * 3); if (x) choice.push(x); }
const colour = lands.nations.map(n => FIXED[n.code] || null), cap = lands.nations.map(n => lands.cities[n.capital].p), used = {};
for (const a of lands.nations.map((_, i) => i).filter(i => !colour[i]).sort((a, b) => touch[b].size - touch[a].size || a - b)) {
    let best = null, top = -9; for (const h of choice) { let v = 1; for (let b = 0; b < A; b++) if (colour[b] && b !== a) { const d = apart(h, colour[b]), g = G.arc(cap[a], cap[b]); v = min(v, touch[a].has(b) ? d : g < 60 ? d * 1.25 + .02 : d * 2 + .1); } v -= (used[h] || 0) * .02; if (v > top) { top = v; best = h; } }
    colour[a] = best; used[best] = (used[best] || 0) + 1;
}
let least = [9]; for (let a = 0; a < A; a++) for (const b of touch[a]) if (a < b) { const d = apart(colour[a], colour[b]); if (d < least[0]) least = [d, lands.nations[a].name, lands.nations[b].name]; } console.log('nearest colours of neighbours', least);

// ---- world.json
const T = JSON.parse(readFileSync(O + 'extra.json')), index = Object.fromEntries(lands.nations.map((n, i) => [n.code, i]));
const nations = lands.nations.map((n, i) => { const navy = n.cities.some(c => lands.cities[c].coast) ? min(100, round(n.arms * (T.navy[n.code] || .8))) : 0, w = T.words[n.code];
    return { i, code: n.code, iso2: n.iso2, name: n.name, adj: n.adj, color: colour[i], pop: n.pop, gdp: n.gdp, land: n.land, capital: n.capital, cities: n.cities, major: n.major, blocs: n.blocs, arms: n.arms, nukes: n.nukes, near: [...touch[i]].sort((a, b) => a - b), traits: { farm: n.farm, tech: n.tech, industry: n.industry, navy, calm: n.calm }, ...(w ? { good: w[0].split('|'), bad: w[1].split('|') } : {}) }; });
const cities = lands.cities.map((c, i) => ({ i, name: c.name, nation: c.nation, x: r5(c.p[0]), y: r5(c.p[1]), z: r5(c.p[2]), cell: c.cell, pop: c.pop, gdp: c.gdp, capital: c.capital, coast: c.coast, port: c.port, size: c.size }));
const place = ([la, lo]) => G.place(la, lo).map(r5);
const wells = sites.map((s, i) => { const p = G.place(s.lat, s.lon); return { i, res: s.res, x: r5(p[0]), y: r5(p[1]), z: r5(p[2]), cell: G.cellAt(N, ...p), city: s.city, sea: s.sea, rich: s.rich, name: s.name }; });
const ties = T.ties.map(([kind, a, b]) => ({ kind, a: index[a], b: index[b] }));
writeFileSync(E + 'data/world.json', JSON.stringify({ n: N, nations, cities, sites: wells, bridges: bridges.map(b => ({ name: b.name, water: b.water, a: place(b.a), b: place(b.b) })), ties }).replaceAll('},{', '},\n{'));
for (const f of ['world.json', 'nav.gz', 'coast.gz', 'height.gz', 'region.gz', 'lakes.gz']) console.log(f, statSync(E + 'data/' + f).size);
