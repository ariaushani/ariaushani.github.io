// The fine coast of an invented planet, its lakes, canals and bridges, and the grid that people and ships find their way on.
import { FACES, R, arc, between, cellAt, dot, facePoint, heading, neighbours, toward, walk } from './globe.js';
import { BRIDGE, CANAL, COAST, LAND, SEA, frozen, pieces, spot } from './world.js';
import { H, TILE, W, away, clamp, dice, each, globe, half, noiseOf, parts, pixel, ramp, twice } from './planets-land.js';

const { floor, min, max, abs, sqrt, round, PI } = Math, FW = W * 2, FH = H * 2, BLUR = .42;      // BLUR: tiles from the shore to where the coast picture is all land or all water
const N = 192, S = 8, M = N * S, CELLS = 6 * N * N;
const pointOf = (w, i) => { const p = globe(w).at(i), l = sqrt(dot(p, p)); return p.map(v => v / l); };
// Everything within `r` tiles of a line on a map w wide: fn(index, tiles from the line).
function along(w, a, b, r, fn) {
    const len = arc(a, b), g = globe(w), unit = 256 * PI / g.h, seen = new Map(); for (let t = 0; ; t += unit * .5) {
        const p = between(a, b, len ? min(1, t / len) : 0), i = pixel(w, p), y0 = (i - i % w) / w, rows = floor(r / unit) + 2; for (let y = max(0, y0 - rows); y <= min(g.h - 1, y0 + rows); y++) { const cols = min(w / 2, floor(r / unit / max(g.flat[y], .02)) + 2); for (let x = -cols; x <= cols; x++) { const k = y * w + (i % w + x & w - 1), q = g.at(k), d = sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2) * R; if (d < r && !(seen.get(k) <= d)) seen.set(k, d); } }
        if (t >= len) break;
    }
    for (const [k, d] of seen) fn(k, d);
}

// ---- Canals: from a great lake to the ocean, and through a neck of land that ships would have to go a long way round. Each { a, b }, a little into the water on both sides.
export function findCanals(land, seed) {
    const w = 1024, wet = half(land, W).map(v => v < .5 ? 1 : 0), all = parts(wet, w, true), ways = [], point = i => pointOf(w, i), order = all.size.map((_, i) => i).slice(1).sort((a, b) => all.size[b] - all.size[a] || a - b), main = order[0]; if (!main) return ways;
    const reach = (a, b) => { const x = toward(a, b), y = toward(b, a); return { a: walk(a, x, -.9), b: walk(b, y, -.9) }; }, { h, flat } = globe(w);
    // The nearest water of the ocean to a spot, no more than `far` tiles off.
    const nearest = (i, far, ok) => { const p = point(i), y0 = (i - i % w) / w, rows = floor(far / 1.57) + 1; let best = -1, top = far; for (let y = max(0, y0 - rows); y <= min(h - 1, y0 + rows); y++) { const cols = min(w / 2, floor(far / 1.57 / max(flat[y], .05)) + 1); for (let x = -cols; x < cols; x++) { const k = y * w + (i % w + x & w - 1); if (!ok(k)) continue; const d = arc(p, point(k)); if (d < top) { top = d; best = k; } } } return { k: best, d: top }; };
    const joined = new Set([main]);
    for (let turn = 0; turn < 3; turn++) {       // lakes, the biggest first; one may be reached by way of another
        const open = away(Uint8Array.from(all.id, v => joined.has(v) ? 1 : 0), w), gap = new Map(); for (let i = 0; i < wet.length; i++) { const v = all.id[i]; if (v && !joined.has(v) && open[i] < (gap.get(v)?.d ?? 13)) gap.set(v, { d: open[i], i }); }
        const best = order.filter(v => gap.has(v) && all.size[v] > (gap.get(v).d < 7 ? 180 : 900)).sort((a, b) => all.size[b] / gap.get(b).d - all.size[a] / gap.get(a).d || a - b)[0]; if (!best) break;
        const { i } = gap.get(best), to = nearest(i, 16, k => joined.has(all.id[k])); if (to.k < 0) break; joined.add(best); ways.push({ ...reach(point(i), point(to.k)), lake: true });
    }
    // Necks of land: from the shore straight over to other water, where the way round by sea is long.
    const rnd = dice(seed), M1 = w - 1, found = new Map(); for (let y = 100; y < h - 100; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!joined.has(all.id[i]) || abs(globe(w).up[y]) > .87) continue;
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { if (!wet[i] || wet[i + dy * w + (x + dx & M1) - x]) continue; const step = 1.57 * sqrt(dx * dx * flat[y] * flat[y] + dy * dy); let k = 1; while (k < 8 && !wet[(y + dy * k) * w + (x + dx * k & M1)]) k++; const o = (y + dy * k) * w + (x + dx * k & M1), d = (k - 1) * step; if (k >= 8 || d < 2.2 || d > 8.5 || !joined.has(all.id[o])) continue; const key = floor(y / 14) * 100 + floor(x / 14 * 1), was = found.get(key); if (!was || d + rnd() < was.d) found.set(key, { d, i, o }); }
    }
    const small = Uint8Array.from(half(wet, w), v => v > .3 ? 1 : 0), w2 = 512, sail = (from, to, most) => { const d = new Uint16Array(small.length), q = [from]; d[from] = 1; for (let e = 0; e < q.length; e++) { const c = q[e]; if (c === to) return d[c] * 3.14; if (d[c] * 3.14 > most) break; const x = c % w2, r = c - x; for (const o of [r + (x + 1 & 511), r + (x - 1 & 511), c - w2, c + w2]) if (o >= 0 && o < d.length && !d[o] && small[o]) { d[o] = d[c] + 1; q.push(o); } } return most; };
    const shrink = i => floor(i / w / 2) * w2 + floor(i % w / 2), good = [...found.values()].sort((a, b) => a.d - b.d || a.i - b.i).slice(0, 90).map(c => ({ ...c, gain: sail(shrink(c.i), shrink(c.o), 420) - c.d * 6 })).filter(c => c.gain > 60).sort((a, b) => b.gain - a.gain || a.i - b.i);
    for (const c of good) { if (ways.length >= 2) break; const p = point(c.i); if (ways.some(v => arc(v.a, p) < 60)) continue; ways.push(reach(p, point(c.o))); } return ways;
}

// ---- The coast, twice as fine as the land was made: 0 water to 255 land, the shore at 127.5. The line is bent a little, so that it doesn't show the coarser pixels.
export function shoreline({ F, inland, offshore }, canals, seed) {
    const out = new Uint8Array(FW * FH), n = noiseOf(seed), { flat } = globe(FW), g = globe(FW), MW = W - 1, at = (x, y) => F[clamp(y, 0, H - 1) * W + (x & MW)];
    const line = (x, y) => { const i = floor(x), j = floor(y), a = x - i, b = y - j, u = at(i, j), v = at(i, j + 1); return (u + (at(i + 1, j) - u) * a) * (1 - b) + (v + (at(i + 1, j + 1) - v) * a) * b; }, bend = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
        const deep = inland[k] + offshore[k], o = y * 2 * FW + x * 2, land = F[k] > 0; if (deep > 2.4) { if (land) out[o] = out[o + 1] = out[o + FW] = out[o + FW + 1] = 255; continue; }
        for (let q = 0; q < 4; q++) {
            const X = x * 2 + (q & 1), Y = y * 2 + (q >> 1), f = flat[Y], px = g.cx[X] * f, py = g.up[Y], pz = g.cz[X] * f, u = (X + .5) / 2 - .5 + n(px * 170, py * 170, pz * 170) * .55 + n(px * 390 + 5, py * 390, pz * 390) * .3, v = (Y + .5) / 2 - .5 + n(px * 170 + 9, py * 170, pz * 170) * .55 + n(px * 390, py * 390 + 5, pz * 390) * .3;
            const i = floor(u), j = floor(v), a = u - i, b = v - j, r = e => bend(at(i - 1, e), at(i, e), at(i + 1, e), at(i + 2, e), a), h = bend(r(j - 1), r(j), r(j + 1), r(j + 2), b), gx = (line(u + .6, v) - line(u - .6, v)) / 1.2 / max(f, .05), gy = (line(u, v + .6) - line(u, v - .6)) / 1.2;
            out[Y * FW + X] = round(127.5 + 127.4 * clamp(h / (sqrt(gx * gx + gy * gy) + 1e-5) * TILE / BLUR, -1, 1));
        }
    }
    for (const { a, b } of canals) along(FW, a, b, 1, (k, d) => { out[k] = min(out[k], round(127.5 + 127.4 * clamp((d - .3) / BLUR, -1, 1))); }); return out;
}
// ---- High lakes: a river that spreads out in flat country. Painted, not sailed on. The ground under them is flattened.
export function makeLakes({ h, flow, to, inland, lift, land }, canals, seed, most) {
    const pic = new Uint8Array(FW * FH), rnd = dice(seed), n = noiseOf(seed + 1), all = [];
    for (let tries = 0; tries < 60000 && all.length < most; tries++) {
        const i = floor(rnd() * h.length); if (!land[i] || flow[i] < 260 || inland[i] < 7 || h[i] < 40 || lift[i] > 330) continue; const p = pointOf(W, i); if (abs(p[1]) > .95 || all.some(o => arc(o.p, p) < 22) || canals.some(c => arc(c.a, p) < 20)) continue;
        let q = i; for (let k = 0; k < 5; k++) q = to[q]; const way = toward(p, pointOf(W, q)); if (!way) continue; const long = rnd.in(1.1, 3.4), wide = long * rnd.in(.35, .75), side = [p[1] * way[2] - p[2] * way[1], p[2] * way[0] - p[0] * way[2], p[0] * way[1] - p[1] * way[0]]; all.push({ p, r: long, level: h[i] });
        along(FW, p, p, long * 1.5 + 1.5, k => { const v = pointOf(FW, k), a = dot(v, way) * R / long, b = dot(v, side) * R / wide, e = sqrt(a * a + b * b) + .34 * n(v[0] * 90, v[1] * 90, v[2] * 90) + .16 * n(v[0] * 210, v[1] * 210, v[2] * 210); pic[k] = max(pic[k], round(127.5 + 127.4 * clamp((1 - e) * wide / BLUR, -1, 1))); });
        along(W, p, p, long + 2.5, (k, d) => { if (land[k]) h[k] += (h[i] - h[k]) * ramp(long + 2.4, long * .75, d); });
    }
    for (let i = 0; i < pic.length; i++) if (pic[i] < 2) pic[i] = 0; return { pic, all };
}
// ---- Heights in metres, as fine as the coast, with small ridges on rough ground. Nothing on land lies below 1, nothing under water above -1.
export function fineHeights({ h, relief }, coast, lakes, seed) {
    const tall = twice(h, W), out = new Int16Array(FW * FH), n = noiseOf(seed), { up, flat, cx, cz } = globe(FW);
    for (let y = 0, i = 0; y < FH; y++) { const f = flat[y], Y = up[y], r = (y >> 1) * W; for (let x = 0; x < FW; x++, i++) { const c = coast[i]; let v = tall[i]; if (c > 127) { const rough = relief[r + (x >> 1)]; if (rough > 24 && !lakes[i]) { const X = cx[x] * f, Z = cz[x] * f; v += (.42 - abs(n(X * 330, Y * 330, Z * 330)) * 1.3 - abs(n(X * 700, Y * 700, Z * 700)) * .5) * (rough - 24) * .55; } out[i] = max(v, 1 + (c - 127) / 25); } else out[i] = min(v, -1 - (127 - c) / 25); } } return out;
}

// ---- Bridges: over the narrowest water between two lands, or across a gulf where the way round is long; and one over each canal.
export function findBridges(world, land, canals, seed, most) {
    const all = parts(land, W), out = [], rnd = dice(seed), pairs = new Map(), g = globe(W);
    for (let i = 0; i < land.length; i++) {
        if (!land[i] || all.size[all.id[i]] < 14 || abs(g.up[i >> 11]) > .92) continue; const x = i & W - 1, r = i - x, f = g.flat[i >> 11];
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1], [2, 1], [1, 2], [-1, 2], [-2, 1]]) {
            if (r / W + dy * 4 >= H || land[r + dy * W + (x + dx & W - 1)]) continue; const step = TILE * sqrt(dx * dx * f * f + dy * dy); let k = 1; while (k * step < 3.3 && !land[r + dy * k * W + (x + dx * k & W - 1)]) k++; const o = r + dy * k * W + (x + dx * k & W - 1); if (k * step >= 3.3 || all.id[o] === all.id[i] || all.size[all.id[o]] < 14) continue;
            const a = min(all.id[i], all.id[o]), key = a * 1e5 + max(all.id[i], all.id[o]), score = k * step + rnd() * .4, was = pairs.get(key); if (!was || score < was.score) pairs.set(key, { score, i, o, worth: min(all.size[all.id[i]], all.size[all.id[o]]) });
        }
    }
    const over = (p, q) => {                    // from dry ground to dry ground, no longer than need be
        const len = arc(p, q), dry = []; for (let t = 0; t <= len; t += .1) dry.push(world.dry(between(p, q, t / len))); const wet = dry.indexOf(false), back = dry.lastIndexOf(false); if (wet < 2 || back > dry.length - 3) return null; const a = between(p, q, max(0, wet - 3) * .1 / len), b = between(p, q, min(dry.length - 1, back + 3) * .1 / len); return arc(a, b) < 3.2 && world.dry(a) && world.dry(b) ? { a, b } : null;
    };
    const add = (p, q, water) => { const way = toward(p, q); if (!way) return false; const b = over(walk(p, way, -.9), walk(q, toward(q, p), -.9)); if (!b || out.some(o => arc(o.a, b.a) < 5)) return false; out.push({ ...b, water }); return true; };
    canals.forEach((c, i) => { for (const t of [.5, .38, .62, .3, .7]) { const m = between(c.a, c.b, t), w = toward(m, c.b), s = [m[1] * w[2] - m[2] * w[1], m[2] * w[0] - m[0] * w[2], m[0] * w[1] - m[1] * w[0]]; if (add(walk(m, s, -.5), walk(m, s, .5), { canal: i })) break; } });
    for (const c of [...pairs.values()].sort((a, b) => b.worth / b.score - a.worth / a.score || a.i - b.i)) { if (out.length >= most + canals.length) break; add(pointOf(W, c.i), pointOf(W, c.o), { strait: out.length }); } return out;
}

// ---- The grid. Each cell is all land, all water, or, along the coast, looked at in 8 x 8 spots, so that what the grid says and what is drawn agree.
let tans = null;
export function makeNav(world, { inland, offshore, bridges, canals, lakes, kindAt }) {
    tans ||= Float64Array.from({ length: M }, (_, i) => Math.tan(((i + .5) / M * 2 - 1) * PI / 4)); const next = neighbours(N), uni = new Uint8Array(CELLS), slot = new Int32Array(CELLS).fill(-1), special = new Map(), P = [0, 0, 0], flag = new Uint8Array(CELLS), ground = new Uint8Array(CELLS), region = new Uint16Array(CELLS);
    const at = (c, x, y) => { const f = floor(c / (N * N)), r = c - f * N * N, j = floor(r / N), s = tans[(r - j * N) * S + x], t = tans[j * S + y], [m, a, b] = FACES[f], k = 1 / sqrt(1 + s * s + t * t); P[0] = (m[0] + a[0] * s + b[0] * t) * k; P[1] = (m[1] + a[1] * s + b[1] * t) * k; P[2] = (m[2] + a[2] * s + b[2] * t) * k; return P; };
    const mark = (a, b, r, what) => { const len = arc(a, b); for (let t = 0; ; t += .5) { const p = between(a, b, len ? min(1, t / len) : 0); for (let k = 0; k < 9; k++) { const q = k ? walk(p, heading(p, k * PI / 4), r) : p, c = cellAt(N, ...q); let l = special.get(c); if (!l) special.set(c, l = new Set()); l.add(what); } if (t >= len) break; } };
    for (const b of bridges) mark(b.a, b.b, .8, b); for (const c of canals) mark(c.a, c.b, 1.2, null); for (const l of lakes) for (let r = 0; r <= l.r * 1.4 + 1; r += .7) mark(l.p, l.p, r, null);
    let count = 0; for (let c = 0; c < CELLS; c++) { const p = at(c, 4, 4), k = pixel(W, p), deep = inland[k] + offshore[k]; if (deep > 2.7 && !special.has(c)) uni[c] = inland[k] > 0 ? world.regionNear(p) >= 0 ? 1 : 0 : 2; else slot[c] = count++; }
    const kind = new Uint8Array(count * 64), depth = new Float32Array(count * 64); for (let c = 0; c < CELLS; c++) if (slot[c] >= 0) { const o = slot[c] * 64, spans = [...special.get(c) || []].filter(Boolean); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = at(c, x, y), wet = world.wet(p), k = o + y * S + x; kind[k] = wet ? 2 : world.dry(p) && world.regionNear(p) >= 0 ? 1 : 0; depth[k] = min(.9, abs(world.coastAt(p) - 7.5) / 7.5 * BLUR + .5 * max(0, abs(inland[pixel(W, p)] + offshore[pixel(W, p)]) - .8)); if (wet) for (const b of spans) { const l = arc(b.a, b.b), t = clamp(arc(b.a, p) / l, 0, 1); if (arc(between(b.a, b.b, t), p) < .24) kind[k] = 6; } } }
    // The spot over the edge of a cell: to the left, right, up or down.
    let NC = 0, NX = 0, NY = 0; const over = (c, x, y, d) => {
        const f = floor(c / (N * N)), r = c - f * N * N, j = floor(r / N), i = r - j * N; NX = x; NY = y;
        if (d === 0 && i > 0) { NC = c - 1; NX = S - 1; } else if (d === 1 && i < N - 1) { NC = c + 1; NX = 0; } else if (d === 2 && j > 0) { NC = c - N; NY = S - 1; } else if (d === 3 && j < N - 1) { NC = c + N; NY = 0; }
        else { const a = i * S + x + (d === 0 ? -1 : d === 1 ? 1 : 0), b = j * S + y + (d === 2 ? -1 : d === 3 ? 1 : 0), p = facePoint(f, (a + .5) / M * 2 - 1, (b + .5) / M * 2 - 1), q = cellAt(M, ...p), F = floor(q / (M * M)), e = q - F * M * M, J = floor(e / M), I = e - J * M; NC = F * N * N + floor(J / S) * N + floor(I / S); NX = I % S; NY = J % S; }
    };
    const homes = new Map(world.cities.map((c, i) => { const p = [c.x, c.y, c.z], [m, a, b] = FACES[floor(c.cell / (N * N))], w = dot(m, p), k = e => (Math.atan(dot(e, p) / w) * 4 / PI + 1) / 2 * N % 1; return [c.cell, { i, u: k(a), v: k(b) }]; }));
    function make(bit) {
        const mine = bit === 1 ? k => k === 1 || k === 6 : k => k === 2 || k === 6, piece = new Uint8Array(count * 64), main = new Uint8Array(CELLS), list = new Uint8Array(64), links = new Uint8Array(CELLS), touch = new Uint8Array(CELLS), to = new Float32Array(CELLS * 3), of = (c, x, y) => slot[c] < 0 ? uni[c] === bit ? 1 : 0 : piece[slot[c] * 64 + y * S + x];
        for (let c = 0; c < CELLS; c++) {
            if (slot[c] < 0) { main[c] = uni[c] === bit ? 1 : 0; continue; } const o = slot[c] * 64, home = bit === 1 ? homes.get(c) : null, own = home ? floor(home.v * S) * S + floor(home.u * S) : -1; let best = -1, n = 0;
            for (let s = 0; s < 64; s++) {
                if (piece[o + s] || !mine(kind[o + s])) continue; let a = 0, b = 0, sides = 0, has = 0; list[b++] = s; piece[o + s] = ++n;
                while (a < b) { const q = list[a++], x = q & 7, y = q >> 3; if (q === own) has = 1; if (!x) sides |= 1; else step(q - 1); if (x === 7) sides |= 2; else step(q + 1); if (!y) sides |= 4; else step(q - 8); if (y === 7) sides |= 8; else step(q + 8); }
                function step(q) { if (!piece[o + q] && mine(kind[o + q])) { piece[o + q] = n; list[b++] = q; } }
                const ways = (sides & 1) + (sides >> 1 & 1) + (sides >> 2 & 1) + (sides >> 3 & 1), score = b + (ways > 1 ? 15 * (ways - 1) : 0) + has * 1000; if (b >= 2 && score > best) { best = score; main[c] = n; }
            }
        }
        // Which piece of a cell touches which piece of the next, along the coast. Cells that are one piece all through need no list.
        const doors = new Map(), door = (a, b) => { const l = doors.get(a); if (!l) doors.set(a, [b]); else if (!l.includes(b)) l.push(b); }, beside = new Int32Array(CELLS * 4);
        for (let c = 0; c < CELLS; c++) for (let d = 0; d < 4; d++) { over(c, d === 0 ? 0 : d === 1 ? 7 : 4, d === 2 ? 0 : d === 3 ? 7 : 4, d); beside[c * 4 + d] = NC; if (slot[c] < 0) continue; for (let q = 0; q < S; q++) { const x = d === 0 ? 0 : d === 1 ? 7 : q, y = d === 2 ? 0 : d === 3 ? 7 : q, p = of(c, x, y); if (!p) continue; over(c, x, y, d); const o = of(NC, NX, NY); if (o) { door(c * 64 + p, NC * 64 + o); door(NC * 64 + o, c * 64 + p); } } }
        const around = (k, fn) => { const c = k >> 6; for (const o of doors.get(k) || []) fn(o); if (slot[c] < 0) for (let d = 0; d < 4; d++) { const o = beside[c * 4 + d]; if (slot[o] < 0 && uni[o] === bit) fn(o * 64 + 1); } };
        // A narrow way may have lost its cell to a wider piece beside it, and two seas that are one would stand apart: such cells are given to the way through.
        for (let turn = 0; turn < 8; turn++) {
            const id = new Int32Array(CELLS), size = [0], todo = new Int32Array(CELLS); let n = 0, changed = false; for (let s = 0; s < CELLS; s++) if (main[s] && !id[s]) { let a = 0, b = 0; todo[b++] = s; id[s] = ++n; while (a < b) { const c = todo[a++]; around(c * 64 + main[c], k => { const e = k >> 6; if ((k & 63) === main[e] && !id[e]) { id[e] = n; todo[b++] = e; } }); } size.push(b); }
            const top = size.indexOf(max(...size)), cells = new Map(); for (let c = 0; c < CELLS; c++) if (id[c] && id[c] !== top) { let l = cells.get(id[c]); if (!l) cells.set(id[c], l = []); l.push(c); }
            for (const i of [...cells.keys()].sort((a, b) => size[b] - size[a] || a - b)) {
                const from = new Map(), q = []; let hit = -1; for (const c of cells.get(i)) if (main[c]) { const k = c * 64 + main[c]; from.set(k, -1); q.push(k); }
                for (let e = 0; e < q.length && hit < 0 && e < 9000; e++) around(q[e], k => { if (hit >= 0 || from.has(k)) return; from.set(k, q[e]); const c = k >> 6; if ((k & 63) === main[c] && id[c] !== i && size[id[c]] >= size[i]) { hit = k; return; } if (bit === 1 && homes.has(c) || id[c] && size[id[c]] < 10 && id[c] !== i) return; q.push(k); });
                if (hit >= 0) for (let k = from.get(hit); k >= 0; k = from.get(k)) if (main[k >> 6] !== (k & 63)) { main[k >> 6] = k & 63; changed = true; }
            }
            if (!changed) break;
        }
        // Where in the cell one stands: well inside its main piece, near the middle; in a city at its heart.
        for (let c = 0; c < CELLS; c++) {
            if (!main[c]) continue; flag[c] |= bit; let u = 128, v = 128; const home = bit === 1 ? homes.get(c) : null; if (home && of(c, floor(home.u * S), floor(home.v * S)) === main[c]) { u = floor(home.u * 256); v = floor(home.v * 256); }
            else if (slot[c] >= 0) { const o = slot[c] * 64; let top = -1e9; for (let s = 0; s < 64; s++) if (piece[o + s] === main[c]) { const x = (s & 7) - 3.5, y = (s >> 3) - 3.5, k = depth[o + s] * 11 - (x * x + y * y) * .35 - (kind[o + s] === 6 && bit === 1 ? 20 : 0); if (k > top) { top = k; u = (s & 7) * 32 + 16; v = (s >> 3) * 32 + 16; } } } spot(to, c, N, u, v);
        }
        const meet = (c, o) => { for (let k = 0; k < 8; k++) if (next[c * 8 + k] === o) touch[c] |= 1 << k; }; for (let c = 0; c < CELLS; c++) if (main[c]) around(c * 64 + main[c], k => { if ((k & 63) === main[k >> 6]) meet(c, k >> 6); });
        for (let c = 0; c < CELLS; c++) { if (!main[c]) continue; let l = touch[c]; for (let k = 0; k < 8; k++) { const o = next[c * 8 + k]; if (o < 0 || l & 1 << k || !main[o]) continue; for (let j = 0; j < 8 && !(l & 1 << k); j++) if (touch[c] & 1 << j) { const m = next[c * 8 + j]; for (let i = 0; i < 8; i++) if (touch[m] & 1 << i && next[m * 8 + i] === o) { l |= 1 << k; break; } } } links[c] = l; }
        return { to, links };
    }
    const land = make(LAND), sea = make(SEA), nav = { flag, ground, region, land: land.to, sea: sea.to, next, byLand: land.links, bySea: sea.links, ice: new Uint8Array(CELLS) };
    for (let c = 0; c < CELLS; c++) { if ((flag[c] & 3) === 3) flag[c] |= COAST; if (slot[c] >= 0) for (let s = 0; s < 64; s++) if (kind[slot[c] * 64 + s] === 6) { flag[c] |= BRIDGE; break; } }
    for (const { a, b } of canals) { const l = arc(a, b); for (let t = .9; t <= l - .9; t += .2) { const c = cellAt(N, ...between(a, b, t / l)); if (flag[c] & SEA) flag[c] |= CANAL; } }
    for (let c = 0; c < CELLS; c++) { const o = c * 3; if (flag[c] & LAND) { const p = [nav.land[o], nav.land[o + 1], nav.land[o + 2]], home = homes.get(c); region[c] = home ? home.i + 1 : world.regionNear(p) + 1; ground[c] = kindAt(p, !!home); } if (flag[c] & SEA) nav.ice[c] = frozen([nav.sea[o], nav.sea[o + 1], nav.sea[o + 2]]); }
    nav.part = pieces(nav, LAND, nav.byLand, CELLS); nav.pool = pieces(nav, SEA, nav.bySea, CELLS); return nav;
}

// ---- Ports: on the shore of the ocean, nearest to the city and on its country's own land.
export function findPorts(world, inland) {
    const { nav, cities } = world, r5 = v => +v.toFixed(5);
    for (const c of cities) {
        const home = [c.x, c.y, c.z], from = inland[pixel(W, home)]; let best = null; if (from < 10) for (let r = max(0, from - 1.4); r <= 9 && !best; r += .16) for (let k = 0, n = max(1, floor(r * 22)); k < n && !best; k++) {
            const p = r ? walk(home, heading(home, k / n * 2 * PI), r) : home; if (inland[pixel(W, p)] > 2 || !world.dry(p)) continue; const own = world.regionNear(p); if (own < 0 || cities[own].nation !== c.nation) continue;
            for (let q = 0; q < 12 && !best; q++) { const way = heading(p, q / 12 * 2 * PI), w = walk(p, way, .34); if (!world.wet(w)) continue; const cell = cellAt(N, ...w), o = cell * 3; if (nav.pool[cell] === 1 && arc(w, [nav.sea[o], nav.sea[o + 1], nav.sea[o + 2]]) < 2.2) { const back = walk(p, way, -.12); best = world.dry(back) && r > .3 ? back : p; } }
        }
        c.port = best && best.map(r5); c.coast = !!best;
    }
}
