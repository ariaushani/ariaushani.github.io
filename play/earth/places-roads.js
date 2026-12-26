// The main roads between neighbouring cities. They are found once for the Earth (data in models/places-roads.gz) and for any other planet while the game loads.
// A road keeps to the plains and the valleys, crosses narrow water on a bridge, and joins a road that is already there when that is not much further.
import { R, arc, cellAt, cross, dot, unit, walk } from './globe.js';
import { unzip } from './assets.js';

const { floor, abs, min, max, sqrt, hypot, round } = Math;
// Which cities are joined: neighbours with no third city lying between them.
export function pairs(world) {
    const c = world.cities, at = c.map(q => [q.x, q.y, q.z]), out = [], part = world.nav?.part; const d = at.map(a => at.map(b => dot(a, b)));
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
        const far = arc(at[i], at[j]); if (far > (c[i].nation === c[j].nation ? 46 : 30)) continue; if (part && part[c[i].cell] !== part[c[j].cell]) continue;
        let free = true; const slack = 1 - d[i][j]; for (let k = 0; k < c.length && free; k++) if (k !== i && k !== j && max(1 - d[i][k], 1 - d[j][k]) < slack * .86) free = false; if (free) out.push([i, j, far]);
    }
    return out.sort((a, b) => a[2] - b[2]);
}
export function* findRoads(world) {
    const out = [], used = new Map(), dry = world.dry || (p => world.height(p) > 0), key = p => cellAt(192 * 5, p[0], p[1], p[2]);
    for (const [i, j, far] of pairs(world)) {
        const a = world.cities[i], b = world.cities[j], line = trace(world, dry, [a.x, a.y, a.z], [b.x, b.y, b.z], far, used, key); if (line) out.push({ a: i, b: j, line }); yield out;
    }
    return out;
}
function trace(world, dry, a, b, far, used, key) {
    const STEP = max(.32, far / 90), mid = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), ux = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), uy = cross(mid, ux), wide = max(3.5, far * .34), nx = round((far + 5) / STEP), ny = round(wide * 2 / STEP), n = nx * ny;
    const at = (i, j) => { const x = (i - (nx - 1) / 2) * STEP / R, y = (j - (ny - 1) / 2) * STEP / R; return unit([mid[0] + ux[0] * x + uy[0] * y, mid[1] + ux[1] * x + uy[1] * y, mid[2] + ux[2] * x + uy[2] * y]); };
    const near = p => { const d = dot(p, mid), x = dot(p, ux) / d * R / STEP + (nx - 1) / 2, y = dot(p, uy) / d * R / STEP + (ny - 1) / 2; return round(y) * nx + round(x); }, from = near(a), to = near(b);
    const high = new Float32Array(n).fill(NaN), h = k => { if (high[k] !== high[k]) { const p = at(k % nx, floor(k / nx)); high[k] = dry(p) ? max(world.height(p), 1) : -1; } return high[k]; }, known = new Map(), old = k => { let v = known.get(k); if (v === undefined) known.set(k, v = used.has(key(at(k % nx, floor(k / nx))))); return v; };
    const cost = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), shut = new Uint8Array(n), heap = [], tx = to % nx, ty = floor(to / nx);
    const push = (k, f) => { let i = heap.length; heap.push([f, k]); while (i) { const q = i - 1 >> 1; if (heap[q][0] <= f) break; heap[i] = heap[q]; heap[q] = [f, k]; i = q; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top[1]; };
    cost[from] = 0; push(from, 0);
    const WAYS = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if ((x || y) && !(abs(x) % 2 === 0 && abs(y) % 2 === 0)) WAYS.push([x, y, hypot(x, y)]);
    while (heap.length) {
        const k = pop(); if (shut[k]) continue; shut[k] = 1; if (k === to) break; const x = k % nx, y = floor(k / nx), hk = h(k);
        for (const [dx, dy, l] of WAYS) {
            const i = x + dx, j = y + dy; if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const o = j * nx + i; if (shut[o]) continue; const ho = h(o), water = ho < 0 || hk < 0, climb = water ? 0 : abs(ho - hk) / (l * STEP) / 100;
            const c = cost[k] + l * (water ? 14 : (old(o) ? .5 : 1) * (1 + climb * climb * .5 + climb * .8 + max(ho - 1200, 0) / 2600)); if (c < cost[o]) { cost[o] = c; came[o] = k; push(o, c + hypot(i - tx, j - ty) * .5); }
        }
    }
    if (!shut[to] || cost[to] * STEP > far * 6) return null;
    let line = [], wet = 0, most = 0; for (let k = to; k >= 0; k = came[k]) { line.push(at(k % nx, floor(k / nx))); wet = h(k) < 0 ? wet + 1 : 0; most = max(most, wet); } if (most * STEP > 2.4) return null; line.reverse(); line[0] = a; line[line.length - 1] = b;
    for (const p of line) used.set(key(p), 1);
    // Rounder: corners are cut twice, ends stay.
    for (let r = 0; r < 2; r++) { const l = [line[0]]; for (let i = 0; i + 1 < line.length; i++) { const p = line[i], q = line[i + 1]; if (i) l.push(unit(p.map((v, k) => v * .75 + q[k] * .25))); if (i + 2 < line.length) l.push(unit(p.map((v, k) => v * .25 + q[k] * .75))); } l.push(line[line.length - 1]); line = l; }
    // No more points than the bends need.
    const keep = [line[0]]; let s = 0; for (let i = 1; i < line.length; i++) { let ok = i - s < 12; if (ok) for (let m = s + 1; m < i && ok; m++) { const n = unit(cross(line[s], line[i])); ok = abs(dot(n, line[m])) * R < .035; } if (!ok) { keep.push(line[i - 1]); s = i - 1; } } keep.push(line[line.length - 1]); return keep;
}
export function pack(roads) {
    const n = roads.reduce((s, r) => s + r.line.length, 0), out = new Int16Array(1 + roads.length * 3 + n * 3); let k = 0; out[k++] = roads.length; for (const r of roads) { out[k++] = r.a; out[k++] = r.b; out[k++] = r.line.length; }
    for (let q = 0; q < 3; q++) for (const r of roads) { let was = 0; for (const p of r.line) { const v = round(p[q] * 32767); out[k++] = v - was; was = v; } } return new Uint8Array(out.buffer);
}
export function unpack(b) {
    const d = new Int16Array(b.buffer, b.byteOffset, b.byteLength >> 1), n = d[0]; let k = 1; const out = []; for (let i = 0; i < n; i++) { out.push({ a: d[k], b: d[k + 1], line: Array.from({ length: d[k + 2] }, () => [0, 0, 0]) }); k += 3; }
    for (let q = 0; q < 3; q++) for (const r of out) { let v = 0; for (const p of r.line) { const s = d[k++]; v += s; if (v > 32768) v -= 65536; if (v < -32768) v += 65536; p[q] = v / 32767; } } for (const r of out) r.line = r.line.map(unit); return out;
}
export async function loadRoads(world) {
    if (world.kind === 'earth') try { const r = unpack(await unzip('models/places-roads.gz')); if (r.every(q => q.b < world.cities.length)) { for (const q of r) { const a = world.cities[q.a], b = world.cities[q.b]; q.line[0] = [a.x, a.y, a.z]; q.line[q.line.length - 1] = [b.x, b.y, b.z]; } return r; } } catch { /* not there: found again below */ }
    let last = [], t = performance.now(); for (const r of findRoads(world)) { last = r; if (performance.now() - t > 60) { await new Promise(go => setTimeout(go)); t = performance.now(); } } return last;
}

// Things that lie along lines (roads, rivers), found by the grid cell they run through.
export function createLines(n, next) {
    const cells = new Map(), put = (c, s) => { const l = cells.get(c); if (!l) cells.set(c, [s]); else if (l[l.length - 1] !== s) l.push(s); };
    return {
        cells,
        add(line, half, what) {
            for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * R, s = { a, b, half: Array.isArray(half) ? (half[i] + half[i + 1]) / 2 : half, what }, k = max(1, Math.ceil(l / .7)); const seen = new Set(); for (let j = 0; j <= k; j++) { const t = j / k, c = cellAt(n, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); if (seen.has(c)) continue; seen.add(c); put(c, s); for (let q = 0; q < 8; q++) { const o = next[c * 8 + q]; if (o >= 0 && !seen.has(o)) { seen.add(o); put(o, s); } } } }
        },
        // Tiles from the edge of the nearest one, below 0 on it; 9 where none is near.
        gap(p, c = cellAt(n, p[0], p[1], p[2])) {
            const l = cells.get(c); let best = 9; if (l) for (const { a, b, half } of l) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], t = min(max((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1), 0), 1), d = sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) * R - half; if (d < best) best = d; } return best;
        }
    };
}
