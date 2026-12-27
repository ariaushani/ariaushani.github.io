// Everybody who moves for a reason of their own: guards at their posts, patrols, people who run with something, a crowd, strangers at the edge, boats on the river. (Those who live and work here are the folk of the older game.)
//
//   const c = createCast(K); scene.add(c.group)      K: { px, solid, ground }
//   c.add(set, look, x, z, { dir, sit, work, tint, speed, seed }) → a person       c.go(a, ways, x, z, then)   by the paths of that side; without ways straight on
//   { own: true }: whoever made this one moves it (x, z, dir, walk, ph), and nobody else      c.wear(a, look)
//   c.set(name) → everybody of one kind       c.drop(name)      c.boat(set, look, path, o) → a boat on [[x, z] …]       c.step(dt, view, now)
import * as THREE from '../../fire/lib/three.js';
import { Lot, model } from '../../fire/view/stock.js';
import { DYES } from '../../fire/view/models/folk.js';

const LONG = 420, TAU = Math.PI * 2, rnd = Math.random, WHITE = [1, 1, 1];
export const dye = (i, age = 2) => { const d = DYES[age], c = d[Math.abs(i) % d.length]; return c[0] > 1 ? c.map(v => v / 255) : c; };
// Who they are, by short names.
const WHO = {
    man: ['man', { v: 0, dye: 1 }], woman: ['woman', { v: 1, dye: 1 }], man2: ['man', { v: 2, dye: 1 }], woman2: ['woman', { v: 0, dye: 1 }], child: ['child', { v: 0 }], girl: ['child', { v: 1 }], old: ['old', { v: 0 }], crone: ['old', { v: 1 }], priest: ['priest', {}], leader: ['leader', {}], scribe: ['scribe', {}], trader: ['trader', {}],
    guard: ['soldier', { role: 'line' }], strong: ['soldier', { role: 'line', grade: 1 }], raider: ['soldier', { role: 'heavy' }], torch: ['man', { v: 1, dye: 1, hold: 'torch' }], jar: ['woman', { v: 1, dye: 1, hold: 'jar' }], healer: ['woman', { v: 2, hold: 'basket' }], bread: ['man', { v: 0, dye: 1, carry: 'food' }], builder: ['man', { v: 2, dye: 1, hold: 'hammer' }], carrier: ['man', { v: 3, dye: 1, carry: 'wood' }], thief: ['man', { v: 4, carry: 'food' }], donkey: ['donkey', { pack: 'cloth' }],
    canoe: ['canoe', { v: 2 }], raft: ['raft', { load: 'food' }], river: ['riverboat', { load: 'food' }], ship: ['tradeship', {}], war: ['warship', {}]
};
export const PEOPLE = ['man', 'woman', 'man2', 'woman2', 'man', 'woman', 'old', 'child', 'girl', 'crone'];

export function createCast({ px, solid, ground }) {
    const group = new THREE.Group(), lots = new Map(), all = [], sets = new Map(), out = new Int32Array(LONG), pool = [], boats = []; let age = 2, team = WHITE;
    const lot = who => { const key = who + age; let l = lots.get(key); if (!l) { const [name, o] = WHO[who]; l = new Lot(model(name, { age, ...o }), solid, 8); lots.set(key, l); group.add(l.mesh); } return l; };
    const set = name => { let l = sets.get(name); if (!l) sets.set(name, l = []); return l; };
    function add(name, who, x, z, o = {}) {
        const a = pool.pop() || { trail: new Int32Array(LONG) }; Object.assign(a, { name, who, lot: lot(who), x, z, dir: o.dir ?? rnd() * TAU, sit: !!o.sit, work: !!o.work, arms: !!o.arms, tint: o.tint || WHITE, speed: o.speed || .9, seed: o.seed ?? rnd(), ph: rnd(), n: 0, i: 0, gx: x, gz: z, walk: false, then: null, wait: 0, glad: 0, ways: null, size: o.size || 1, k: o.k ?? 0, gone: false, own: !!o.own, pace: 0, data: o.data }); all.push(a); set(name).push(a); return a;
    }
    // By the paths of the town, or straight on where there are none.
    function go(a, ways, x, z, then = null) { a.gx = x; a.gz = z; a.then = then; a.ways = ways; a.i = 1; a.n = 0; a.walk = true; if (ways) { const n = ways.route(ways.node(a.x, a.z), ways.node(x, z), out); a.n = n > 2 ? n : 0; for (let i = 0; i < n; i++) a.trail[i] = out[i]; } return a; }
    const drop = name => { const l = sets.get(name); if (l) for (const a of l) a.gone = true; };
    function boat(name, who, path, o = {}) { const len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const b = { name, lot: lot(who), path, len, long: len[len.length - 1], d: o.d || 0, speed: o.speed ?? 1, torch: !!o.torch, stay: !!o.stay, then: o.then || null, tint: o.tint || team, seed: rnd(), gone: false, x: path[0][0], z: path[0][1], dir: 0, k: 0 }; boats.push(b); return b; }
    const turn = (a, to, k) => { let d = (to - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * Math.min(1, k); };
    const seen = (v, x, z) => { const a = x - v.x, c = z - v.z, s = a * v.rx + c * v.rz; if (s > v.w + 1 || s < -v.w - 1) return false; const t = a * v.ux + c * v.uz; return t < v.up + 2 && t > -v.down - 2; };
    function move(a, dt) {
        let left = a.speed * dt; for (let g = 0; left > 0 && g < 5; g++) { const last = a.i >= a.n, q = last ? -1 : a.trail[a.i], tx = last ? a.gx : a.ways.x[q], tz = last ? a.gz : a.ways.z[q], dx = tx - a.x, dz = tz - a.z, d = Math.sqrt(dx * dx + dz * dz); if (d <= left + .02) { a.x = tx; a.z = tz; left -= d; if (last) { a.walk = false; const f = a.then; a.then = null; f?.(a); break; } a.i++; } else { a.x += dx / d * left; a.z += dz / d * left; a.dir = turn(a.dir, Math.atan2(dx, dz), dt * 9); left = 0; } } a.ph = (a.ph + a.speed * dt * 1.18) % 1;
    }
    function step(dt, view, now) {
        for (const l of lots.values()) l.clear(); let gone = false; for (let i = 0; i < all.length; i++) {
            const a = all[i]; if (a.gone) { a.k -= dt * 1.6; if (a.k <= 0) { gone = true; continue; } } else if (a.k < 1) a.k = Math.min(1, a.k + dt * 1.6); if (a.wait > 0) a.wait -= dt; else if (a.walk && !a.own) move(a, dt); if (a.glad > 0) a.glad -= dt; if (!seen(view, a.x, a.z)) continue;
            const l = a.lot, o = l.slot(), d = l.data, t = now.time, hop = a.glad > 0 && !now.still ? Math.abs(Math.sin(t * 7 + a.seed * 6)) * .10 : 0, walk = a.walk && !(a.wait > 0); d[o] = a.x; d[o + 2] = a.z; ground.lay(d, o); if (d[o + 1] < -.03) d[o + 1] = -.03; if (me.deck) d[o + 1] = Math.max(d[o + 1], me.deck(a.x, a.z)); d[o + 1] += hop - (a.sit && !walk ? .13 : 0); d[o + 3] = a.dir; d[o + 4] = a.size * (a.k < 1 ? Math.max(.02, a.k) : 1); d[o + 5] = 1; d[o + 6] = a.seed;
            d[o + 7] = walk ? a.ph + .001 : a.glad > 0 || a.arms ? -((t * (a.pace || .8) + a.seed) % 1 + .001) : a.sit ? -11 : a.work ? -((t * (a.pace || .6) + a.seed) % 1 + .001) : 0; d[o + 8] = a.tint[0]; d[o + 9] = a.tint[1]; d[o + 10] = a.tint[2]; d[o + 11] = -2;
        }
        if (gone) for (let i = all.length - 1; i >= 0; i--) { const a = all[i]; if (!a.gone || a.k > 0) continue; all[i] = all[all.length - 1]; all.pop(); const l = sets.get(a.name), j = l.indexOf(a); l[j] = l[l.length - 1]; l.pop(); a.then = a.data = null; pool.push(a); }
        const low = ground.uniforms.uLow.value; for (let i = boats.length - 1; i >= 0; i--) {
            const b = boats[i]; b.k = b.gone ? b.k - dt * .8 : Math.min(1, b.k + dt * .8); if (b.k <= 0 && b.gone) { boats.splice(i, 1); continue; } if (b.d < b.long) { b.d = Math.min(b.long, b.d + b.speed * dt); if (b.d >= b.long) { const f = b.then; b.then = null; f?.(b); if (!b.stay && !f) b.gone = true; } }
            let k = 1; while (k < b.len.length - 1 && b.len[k] < b.d) k++; const f = (b.d - b.len[k - 1]) / Math.max(.001, b.len[k] - b.len[k - 1]), p = b.path[k - 1], q = b.path[k]; b.x = p[0] + (q[0] - p[0]) * f; b.z = p[1] + (q[1] - p[1]) * f; const to = Math.atan2(q[0] - p[0], q[1] - p[1]); b.dir = b.turned ? turn(b.dir, to, dt * 1.5) : to; b.turned = true; if (!seen(view, b.x, b.z)) continue;
            b.lot.add(b.x, -.2 - low * .9 + (now.still ? 0 : Math.sin(now.time * 1.3 + b.seed * 9) * .015), b.z, b.dir, Math.max(.05, b.k), 1, b.seed, 0, b.tint[0], b.tint[1], b.tint[2], -2);
        }
        for (const l of lots.values()) l.all();
    }
    // deck(x, z) → how high the planks are there, when there is a bridge
    const me = { deck: null, group, all, boats, add, go, set, drop, boat, step, colour(r, g, b) { team = [r, g, b]; }, dress(a) { age = a; }, /* somebody puts on other clothes, or takes something in the hand */ wear(a, who) { if (a.who !== who) { a.who = who; a.lot = lot(who); } }, clear() { for (const a of all) { a.gone = true; a.k = 0; } boats.length = 0; }, dispose() { for (const l of lots.values()) l.dispose(); lots.clear(); } }; return me;
}
