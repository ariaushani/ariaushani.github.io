// How people get from one place to another. Every place is joined to the fire by its cheapest way over the ground, round houses, through gates, over a bridge where it must; ways that run side by side become one. So a net of paths grows by itself, and to go from A to B is to follow A's way towards the fire until it meets B's.
//
//   const w = createWays(); w.set(L)
//   w.plan({ blocks: [{ x0, z0, x1, z1 }], slow: [{ …, k }], wall: [[x, z]…], gates: [[x, z]…], hub: [x, z], doors: [[x, z, how much it is used]…] })
//   w.node(x, z) → the nearest free half cell       w.route(from, to, out) → how many steps were written into out (nodes)
//   w.x[node], w.z[node]   where a step really is (rounded, and straight on bridges)       w.used[node]   0-1, how much a way is walked       w.bridges: [{ x, z, turn }]
//   w.planned({ … }) the same in small steps: for (const i of w.planned(…)) …; until the last one everybody goes on as before
//   w.exits: nodes at the edge of the map, best first
import { KIND, N } from '../sim/land.js';
import { hash } from '../sim/rng.js';

export const M = N * 2;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], LONG = [1, 1, 1, 1, 1.42, 1.42, 1.42, 1.42], WALL = 1e6;

export function createWays() {
    const n = M * M, base = new Float32Array(n), wet = new Uint8Array(n), stamp = new Int32Array(n), heapK = new Float32Array(n * 4), heapV = new Int32Array(n * 4), sheet = () => ({ cost: new Float32Array(n), dist: new Float32Array(n), up: new Int32Array(n), used: new Float32Array(n), X: new Float32Array(n), Z: new Float32Array(n), bridges: [], exits: [] });
    // Two sheets: people walk by one while the next is being worked out, over several pictures.
    let now = sheet(), next = sheet(), { cost, dist, up, used, X, Z, bridges, exits } = next, mark = 1, size = 0, hub = 0; const w = { x: now.X, z: now.Z, used: now.used, bridges: now.bridges, exits: now.exits, set, plan, planned, node: (x, z) => nearest(now.cost, x, z), route };
    function turnOver() { [now, next] = [next, now]; ({ cost, dist, up, used, X, Z, bridges, exits } = next); w.x = now.X; w.z = now.Z; w.used = now.used; w.bridges = now.bridges; w.exits = now.exits; }
    function plan(o) { for (const i of planned(o)) void i; }
    function set(L) { for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const q = j * M + i, c = (j >> 1) * N + (i >> 1), k = L.kind[c], water = k === KIND.water || k === KIND.deep; wet[q] = water ? 1 : 0; base[q] = k === KIND.deep ? 90 : water ? 16 : (k === KIND.shore ? 1.7 : k === KIND.rock ? 2.4 : 1) + Math.max(0, L.steep(i >> 1, j >> 1) - .25) * 3 + (L.tree[c] ? .5 : 0) + hash(i >> 1, j >> 1, 77) * .5; } }
    function push(k, v) { if (size >= heapK.length - 1) return; let i = size++; while (i > 0) { const p = i - 1 >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; }
    function pop() { const v = heapV[0], k = heapK[--size], e = heapV[size]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= size) break; if (c + 1 < size && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = e; return v; }
    function* flood(from) {
        let many = 0; dist.fill(1e9); up.fill(-1); size = 0; dist[from] = 0; push(0, from);
        while (size) { if (++many % 700 === 0) yield; const k = heapK[0], v = pop(); if (k > dist[v]) continue; const i = v % M, j = (v - i) / M; for (let e = 0; e < 8; e++) { const a = i + DX[e], b = j + DZ[e]; if (a < 1 || b < 1 || a >= M - 1 || b >= M - 1) continue; const q = b * M + a, c = cost[q]; if (c >= WALL) continue; if (e > 3 && (cost[j * M + a] >= WALL || cost[b * M + i] >= WALL)) continue; const t = k + c * LONG[e]; if (t < dist[q] - 1e-4) { dist[q] = t; up[q] = v; push(t, q); } } }
    }
    const each = (r, fn) => { for (let j = Math.max(0, Math.round(r.z0 * 2)); j < Math.min(M, Math.round(r.z1 * 2)); j++) for (let i = Math.max(0, Math.round(r.x0 * 2)); i < Math.min(M, Math.round(r.x1 * 2)); i++) fn(j * M + i); };
    function* planned({ blocks = [], slow = [], wall = null, gates = [], hub: h, doors = [], fringe = true }) {
        cost.set(base); for (const r of slow) each(r, q => { cost[q] += r.k; }); for (const r of blocks) each(r, q => { cost[q] = WALL; });
        if (wall) { for (let k = 0; k < wall.length; k++) { const [x, z] = wall[k]; each({ x0: x - .5, z0: z - .5, x1: x + .5, z1: z + .5 }, q => { if (!wet[q]) cost[q] = WALL; }); } for (const [x, z] of gates) each({ x0: x - 1, z0: z - 1, x1: x + 1, z1: z + 1 }, q => { if (!wet[q]) cost[q] = 1; }); for (const r of blocks) each(r, q => { cost[q] = WALL; }); }
        for (let q = 0; q < n; q++) { X[q] = (q % M + .5) / 2; Z[q] = (Math.floor(q / M) + .5) / 2; } hub = nearest(cost, h[0], h[1]); bridges.length = 0; yield;
        // Twice: the second time the ways of the first are the easier ones, so that neighbours share a street.
        for (let round = 0; round < 2; round++) { yield* flood(hub); used.fill(0); for (const d of doors) { let q = d[3] = nearest(cost, d[0], d[1]); for (let guard = 0; q >= 0 && guard < 900; guard++) { used[q] = Math.min(1, used[q] + d[2]); q = up[q]; } } if (!round) { for (let q = 0; q < n; q++) if (cost[q] < WALL) { if (wet[q]) cost[q] = 90; else if (used[q] > 0) cost[q] = Math.min(cost[q], .62); } fords(doors); } }
        exits.length = 0; if (fringe) { const best = [-1, -1, -1, -1]; for (let i = 8; i < M - 8; i++) [i * M + 1, i * M + M - 2, M + i, (M - 2) * M + i].forEach((q, s) => { if (dist[q] < 1e8 && !wet[q] && (best[s] < 0 || dist[q] < dist[best[s]])) best[s] = q; }); exits.push(...best.filter(q => q >= 0).sort((a, b) => dist[a] - dist[b])); }
        for (const d of doors) span(d[3]); for (let k = 0; k < 3; k++) for (const d of doors) round(d[3]); turnOver();
    }
    // Nobody builds eight bridges side by side: the best places to cross are kept, far enough from each other, and everyone goes there.
    function fords(doors) {
        const found = []; for (const d of doors) { let q = d[3], a = -1; for (let guard = 0; q >= 0 && guard < 900; guard++) { if (wet[q] && a < 0) a = q; else if (!wet[q] && a >= 0) { const x = (X[a] + X[q]) / 2, z = (Z[a] + Z[q]) / 2; let f = found.find(f => Math.hypot(f.x - x, f.z - z) < 7); if (!f) found.push(f = { x, z, many: 0, from: a }); f.many += d[2]; a = -1; } q = up[q]; } }
        found.sort((a, b) => b.many - a.many); const kept = []; for (const f of found) { if (kept.length > 2) break; if (kept.some(k => Math.hypot(k.x - f.x, k.z - f.z) < 15)) continue; kept.push(f); for (let q = f.from; q >= 0 && wet[q]; q = up[q]) { cost[q] = 1.4; const i = q % M, j = Math.floor(q / M); if (i + 1 < M && wet[q + 1]) cost[q + 1] = 1.6; if (j + 1 < M && wet[q + M]) cost[q + M] = 1.6; } }
    }
    // Water on the way: a straight bridge from bank to bank.
    const over = new Set(); function span(q) {
        if (over.size) over.clear(); let last = q; for (let guard = 0; q >= 0 && guard < 900; guard++, last = q, q = up[q]) { if (!wet[q] || wet[last] && last !== q || stamp[q] === -7) continue; let e = q, steps = 0; while (e >= 0 && wet[e]) { e = up[e]; steps++; } if (e < 0) return; const ax = X[last], az = Z[last], bx = X[e], bz = Z[e], long = Math.hypot(bx - ax, bz - az); if (long < 1.7) continue; const turn = Math.atan2(bx - ax, bz - az) / (Math.PI / 2); if (bridges.some(b => Math.hypot(b.x - (ax + bx) / 2, b.z - (az + bz) / 2) < 2.5 && b.mid)) { q = e; continue; }
            let c = q, k = 0; while (c !== e) { const f = ++k / (steps + 1); X[c] = ax + (bx - ax) * f; Z[c] = az + (bz - az) * f; c = up[c]; } const many = Math.max(1, Math.round(long)); for (let i = 0; i <= many; i++) bridges.push({ x: ax + (bx - ax) * i / many, z: az + (bz - az) * i / many, turn, mid: Math.abs(i - many / 2) < .6 }); q = e; }
    }
    function round(q) { let a = -1; for (let guard = 0; q >= 0 && guard < 900; guard++) { const b = up[q]; if (a >= 0 && b >= 0 && !wet[q]) { const x = X[q] * .5 + (X[a] + X[b]) * .25, z = Z[q] * .5 + (Z[a] + Z[b]) * .25; if (cost[Math.floor(z * 2) * M + Math.floor(x * 2)] < WALL) { X[q] = x; Z[q] = z; } } a = q; q = b; } }
    function nearest(cost, x, z) { const i = Math.max(1, Math.min(M - 2, Math.floor(x * 2))), j = Math.max(1, Math.min(M - 2, Math.floor(z * 2))); if (cost[j * M + i] < WALL && !wet[j * M + i]) return j * M + i; let best = j * M + i, least = 1e9; for (let r = 1; r < 9; r++) { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u < 1 || v < 1 || u >= M - 1 || v >= M - 1) continue; const q = v * M + u; if (cost[q] >= WALL || wet[q]) continue; const d = Math.hypot(x * 2 - u - .5, z * 2 - v - .5); if (d < least) { least = d; best = q; } } if (least < 1e8) break; } return best; }
    function route(a, b, out) {
        const { up } = now; mark++; let q = b, m = 0; for (let g = 0; q >= 0 && g < 900; g++) { stamp[q] = mark; q = up[q]; } q = a; for (let g = 0; q >= 0 && g < 900 && stamp[q] !== mark && m < out.length; g++) { out[m++] = q; q = up[q]; } if (q < 0) return 0; const meet = q; let tail = 0; for (q = b; q !== meet; q = up[q]) tail++; if (m + tail + 1 > out.length) return 0; out[m] = meet; let k = m + tail; for (q = b; q !== meet; q = up[q]) out[k--] = q; return m + tail + 1;
    }
    return w;
}
