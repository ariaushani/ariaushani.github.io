// What good answers leave standing in the town (data/keeps.js). They are no places: nobody works there, nothing counts them, and whatever is built goes before them. If something is put where one stands, it moves aside by itself.
//   T.keeps   [{ id, x, z, turn, t: when it began, v, n: how many had joined by then }] of the first town; x is -1 while there is no room for it
import { KEEPS } from '../data/keeps.js';
import { clamp, commands, everySecond, news, touch, yearAt } from './core.js';
import { acts } from './story.js';
import { build, home } from './town.js';
import { KIND, MID, N, land } from './land.js';
import { hash } from './rng.js';
import { here } from './words.js';

export const keeps = s => (home(s).keeps || []).filter(k => KEEPS[k.id]);
const say = (k, x) => Array.isArray(x) ? x[k.v || 0] || x[0] : x;
export const keepName = (s, k) => here(s, say(k, KEEPS[k.id].name)), keepLine = (s, k) => `${keepName(s, k)}. ${here(s, say(k, KEEPS[k.id].says)).replace('#', `year ${yearAt(s, k.t)}`)}`;
export const keepSays = (s, id) => { const k = keeps(s).find(k => k.id === id); return k ? keepLine(s, k) : ''; };
export const grown = (s, k) => KEEPS[k.id].grows?.(s, home(s), k, yearAt(s, s.t) - yearAt(s, k.t)) || 0;
// The few that tell most about this people.
export const telling = (s, n = 3) => [...keeps(s)].sort((a, b) => KEEPS[b.id].top - KEEPS[a.id].top || a.t - b.t).slice(0, n);

/* ---------- where it stands ---------- */

const wet = k => k === KIND.water || k === KIND.deep;
// Our side of the river: what can be reached from the fire with dry feet.
const banks = new WeakMap(), ours = L => { let on = banks.get(L); if (!on) { banks.set(L, on = new Uint8Array(N * N)); const go = [MID * N + MID]; on[go[0]] = 1; while (go.length) { const c = go.pop(), x = c % N, z = (c - x) / N; for (const [i, j] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) { const q = j * N + i; if (i < 0 || j < 0 || i >= N || j >= N || on[q] || wet(L.kind[q])) continue; on[q] = 1; go.push(q); } } } return on; };
// The best free ground for it: near what it belongs to, not at a wall, and not hidden behind one. `old`: where it stood, when it has to move.
function spot(s, T, id, old) {
    const { size: [w, d], near } = KEEPS[id], L = land(T), dry = ours(L), taken = new Uint8Array(N * N), fill = (x, z, a, b, v) => { for (let j = Math.max(0, z); j < Math.min(N, z + b); j++) for (let i = Math.max(0, x); i < Math.min(N, x + a); i++) taken[j * N + i] = Math.max(v, taken[j * N + i]); };
    for (const p of T.places) { const B = build(p), [a, b] = B.size; if (B.ring) continue; fill(p.x - 1, p.z - 1, a + 2, b + 2, 1); fill(p.x, p.z, a, b, 3); if (!B.wild) fill(p.x - 2, p.z - 2, a, b, 2); } for (const k of T.keeps) if (k.id !== id && k.x >= 0 && KEEPS[k.id]) { const [a, b] = KEEPS[k.id].size; fill(k.x - 1, k.z - 1, a + 2, b + 2, 1); fill(k.x, k.z, a, b, 3); }
    const what = near.find(q => ['fire', 'path', 'edge', 'wood', 'water'].includes(q) || T.places.some(p => build(p).line === q && p.built >= 1 && !p.hidden)) || 'path', beside = T.places.filter(p => build(p).line === (what === 'water' ? 'harbour' : what) && p.built >= 1 && !p.hidden).map(p => [p.x + build(p).size[0] / 2, p.z + build(p).size[1] / 2]);
    const away = (x, z) => beside.reduce((n, [a, b]) => Math.min(n, Math.hypot(a - x, b - z)), 99), round = (x, z, r, is) => { for (let q = 1; q <= r; q++) for (let j = -q; j < d + q; j++) for (let i = -q; i < w + q; i++) if (is((z + j) * N + x + i)) return q; return r + 4; };
    let best = null, least = 1e9; for (let z = 3; z < N - 4; z++) for (let x = 3; x < N - 4; x++) {
        const u = x + w / 2, v = z + d / 2, far = Math.hypot(u - MID, v - MID); if (far > 24) continue; let no = 0; for (let j = 0; j < d && no < 99; j++) for (let i = 0; i < w; i++) { const c = (z + j) * N + x + i, k = L.kind[c]; if (taken[c] === 3 || wet(k) || L.steep(x + i, z + j) > .9) { no = 99; break; } no += taken[c] * 1.6 + (k === KIND.shore && what !== 'water' ? 1.5 : 0); } if (no >= 99 || no >= least) continue;
        let cost = no + hash(x, z, s.seed) * 1.6; if (!dry[z * N + x] && !old && (what === 'water' || !beside.length)) cost += 7; if (old) cost += Math.hypot(x - old.x, z - old.z); else if (what === 'fire') cost += Math.abs(far - 4.6) * 1.4; else if (what === 'path') cost += Math.abs(far - 7) * 1.1; else if (what === 'edge' || what === 'wood' && !beside.length) cost += Math.abs(far - 11.5) + round(x, z, 2, c => L.tree[c]) * .8; else if (what === 'water') cost += round(x, z, 3, c => wet(L.kind[c])) * 2.2 + (beside.length ? Math.abs(away(u, v) - 3.2) * .5 : far * .3); else cost += Math.abs(away(u, v) - 2.4) * 1.3 + far * .12;
        if (cost < least) { least = cost; best = { x, z }; }
    } return best;
}
const under = (T, k) => { const [a, b] = KEEPS[k.id].size; return k.x < 0 || T.places.some(p => { const B = build(p), [w, d] = B.size; return !B.ring && p.x < k.x + a && k.x < p.x + w && p.z < k.z + b && k.z < p.z + d; }); };
// Whatever has been built over steps aside, to the nearest free ground.
export function aside(s) { const T = home(s); let any = false; for (const k of T.keeps || []) { if (!KEEPS[k.id] || !under(T, k)) continue; const was = k.x, at = spot(s, T, k.id, was < 0 ? null : k); Object.assign(k, at || { x: -1, z: -1 }); any ||= k.x !== was; } if (any) touch(s); }
const put = commands.build.act; commands.build.act = (s, c) => { const id = put(s, c); if (!c.town) aside(s); return id; };
everySecond(52, s => { if (s.t % 5 === 0 && home(s).keeps?.length) aside(s); });

acts.keep = {
    do(s, e) {
        const K = KEEPS[e.id], T = home(s); if (!K) return; T.keeps ||= []; const old = T.keeps.find(k => k.id === e.id); if (old) { old.v = e.v || old.v || 0; touch(s); return; }
        const began = s.story.seen[K.from], at = spot(s, T, e.id) || { x: -1, z: -1 }; T.keeps.push({ id: e.id, ...at, turn: hash(at.x, at.z, 6) < .5 ? 0 : 1, t: began >= 0 ? began : s.t, v: e.v || 0, n: T.born || 0 }); news(s, { type: 'kept', place: `k:${e.id}` }); touch(s);
    }, says: (s, e) => KEEPS[e.id] && !home(s).keeps?.some(k => k.id === e.id) ? 'It stays in the town' : ''
};
// Out of a saved game: only what is known, and where it can be drawn.
export function tidy(s) { const T = home(s), ok = Number.isFinite, seen = new Set(); if (T.keeps === undefined) return; T.keeps = (Array.isArray(T.keeps) ? T.keeps : []).filter(k => KEEPS[k?.id] && !seen.has(k.id) && seen.add(k.id)).map(({ id, x, z, turn, t, v, n }) => ({ id, x: ok(x) && x >= 0 && ok(z) && z >= 0 && x < N - 2 && z < N - 2 ? Math.floor(x) : -1, z: ok(z) ? Math.floor(clamp(z, -1, N - 3)) : -1, turn: turn ? 1 : 0, t: ok(t) ? t : s.t, v: v ? 1 : 0, n: ok(n) ? n : 0 })); aside(s); }
