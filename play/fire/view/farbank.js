// The other people of the first two ages, seen from our side: first a thread of smoke behind the trees, then a fire and tents, later houses, fields and boats, their great work as it rises, lights at night, and whoever stands at the water. Where all of it stands is in sim/farbank.js. It only looks at the state.
//
//   const far = createFarBank(px, solid, { ground, ways }); scene.add(far.group)      far.show(s, T)      far.key(s, T) → a number that changes when something new stands there
//   far.plan(s, T)   before the ground is made level: far.flat are the boxes under their houses      far.near(x, z) → no tree there      far.wear(dab)      far.lamps(add, smoke)
//   far.step(dt, view, now, s) → true when the lamps are others than before      far.cull(view)      far.spot(out) → where to look, or null      far.hit(x, z, ray) → was it meant      far.evening()   after the last page: in that night their lights go out one after the other
import * as THREE from '../lib/three.js';
import { camp } from '../sim/farbank.js';
import { N, land as L } from '../sim/land.js';
import { hash } from '../sim/rng.js';
import { SWAY, kit } from './kit.js';
import { DYES } from './models/folk.js';
import { flames, logs } from './models/age1.js';
import { Lot, lotsOf, model } from './stock.js';
import { clamp } from './maths.js';

const Q = Math.PI / 2, MANY = 20, GUARDS = 8, STONES = 7, rnd = Math.random, HOT = [[255, 178, 92], 'plain', { glow: .9 }];
// Their great work of the second age: five steps of brick, each smaller than the one below it.
const W = [3.5, 2.75, 2.1, 1.55, 1.1], H = [1.25, 1.2, 1.1, 1.0, .8], Y = [0, 1.25, 2.45, 3.55, 4.55], TALL = 5.35;
const OWN = {
    // A standing stone, one that still lies on its rollers, and the light in the door of a tent.
    menhir(g) { g.soft(0, 0, 0, .66, 1.72, .40, ['stone', 'rubble'], { r: .17, lean: .075, round: .17, seg: 3 }); for (let i = 0; i < 7; i++) { const a = i * .9; g.ball(Math.cos(a) * .40, .02, Math.sin(a) * .28, .11, .08, .10, i % 2 ? 'stone2' : 'stone3', { across: 5, down: 3, rough: .3, seed: i }); } },
    lying(g) { for (let i = -2; i < 3; i++) g.beam([-.42, .07, i * .36], [.42, .07, i * .36], .13, ['bark', 'bark']); for (const x of [-.24, .24]) g.beam([x, .18, -.95], [x, .18, .95], .09, ['wood', 'bark']); g.soft(0, .22, 0, .60, .36, 1.66, ['stone', 'rubble'], { r: .15, lean: .05, round: .12, seg: 3 }); for (const z of [-.4, .4]) g.box(0, .57, z, .62, .03, .07, ['straw', 'thatch']); for (const x of [-.16, .16]) g.beam([x, .26, .9], [x * 3, .03, 2.0], .035, 'straw'); logs(g, .95, -.5, 1, 2); },
    doorlight(g) { g.face([[-.23, .02, 1.0], [.10, .02, 1.0], [.05, .5, .755], [-.02, .74, .635], [-.15, .5, .755]], HOT); },
    cold(g) { for (let i = 0; i < 10; i++) { const a = i * .628; g.ball(Math.cos(a) * .5, .05, Math.sin(a) * .5, .15, .12, .13, i % 2 ? 'stone' : 'stone2', { across: 5, down: 3, rough: .2, seed: i }); } g.tube(0, 0, 0, .42, .05, [[92, 90, 92], 'earth'], { sides: 9, top: .30 }); for (const [a, l] of [[.3, .34], [2.2, .28], [4.1, .32]]) g.beam([Math.cos(a) * .05, .07, Math.sin(a) * .05], [Math.cos(a) * l, .09, Math.sin(a) * l], .09, [[40, 38, 42], 'bark']); },
    tower(g) {
        const brick = ['mud', 'brick'], top = ['sand', 'blocks']; for (let i = 0; i < 5; i++) { const w = W[i], h = H[i], y = Y[i]; g.soft(0, y, 0, w, h, w, i === 4 ? ['plaster', 'plaster'] : brick, { top, r: .16, lean: .07, round: .03 }); const n = Math.round(w / .62); for (let s = 0; s < 4; s++) g.at(0, y, 0, s, 1, g => { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * (w - .5) / Math.max(1, n - 1); if (i < 4) g.soft(x, 0, w / 2 - .02, .16, h - .06, .10, ['mud', 'plain'], { r: .03, lean: .03, round: .03, seg: 1 }); } g.box(0, h - .13, w / 2 - .035, w - .22, .07, .05, i % 2 ? 'ochre' : 'red'); }); }
        // The stair goes up from the street, then round to the side.
        for (let i = 0; i < 9; i++) g.box(-.3, 0, 2.42 - i * .09, .62, (i + 1) / 9 * H[0], .10, ['plaster', 'plain']); for (let i = 0; i < 8; i++) g.box(1.95 - i * .075, H[0], .2, .085, (i + 1) / 8 * H[1], .5, ['plaster', 'plain']); for (const [y, z] of [[Y[1], W[1] / 2 - .05], [Y[3], W[3] / 2 - .05]]) { g.arch(-.3, y, z, .40, .62, ['plaster', 'plain'], { deep: .06 }); g.arch(-.3, y, z + .02, .28, .52, 'ink', { deep: .05 }); }
        for (let s = 0; s < 4; s++) g.at(0, Y[4], 0, s, 1, g => { g.arch(0, .14, W[4] / 2 - .03, .28, .44, ['night', 'windows'], { deep: .05 }); }); g.soft(0, TALL - .02, 0, 1.18, .09, 1.18, ['wood', 'planks'], { r: .1, round: .02 });
    },
    beacon(g) { g.tube(0, 0, 0, .30, .10, 'bronze', { top: .34, sides: 9 }); g.tube(0, .10, 0, .34, .16, 'bronze', { top: .46, sides: 9, cap: 'coal' }); flames(g, 0, .2, 0, 1.0); },
    // Where nobody works any more, a stork has moved in.
    stork(g) { for (let i = 0; i < 13; i++) { const a = i * .97; g.beam([Math.cos(a) * .40, .04 + i % 3 * .06, Math.sin(a) * .40], [Math.cos(a + 1.5) * .38, .10 + i % 3 * .06, Math.sin(a + 1.5) * .38], .06, i % 2 ? 'wood' : 'reed'); } g.tube(0, 0, 0, .34, .14, ['reed', 'thatch'], { top: .38, sides: 9, cap: 'straw' }); for (const x of [-.05, .05]) g.beam([x, .14, 0], [x, .46, 0], .03, 'red'); g.ball(0, .56, -.02, .12, .12, .22, 'white', { across: 7, down: 4 }); g.box(0, .52, -.24, .10, .06, .16, 'ink'); g.move(SWAY, [0, .5, 0], g => { g.beam([0, .60, .14], [0, .86, .22], .05, 'white'); g.ball(0, .89, .23, .055, .055, .065, 'white', { across: 5, down: 3 }); g.beam([0, .89, .27], [0, .85, .48], .03, 'red'); }); }
};
const made = new Map(), own = name => { let m = made.get(name); if (!m) { const g = kit(); OWN[name](g); made.set(name, m = g.done()); } return m; };
// Who walks about there. One shape each, their clothes in many colours.
const FOLK = [['man', { v: 0, dye: 1 }], ['woman', { v: 1, dye: 1 }], ['man', { v: 2, dye: 1, hold: 'basket' }], ['child', { v: 0 }], ['woman', { v: 0, dye: 1, hold: 'jar' }], ['old', { v: 1 }]];

export function createFarBank(px, solid, { ground, ways }) {
    const group = new THREE.Group(), lots = new Map(), mine = new Map(), lot = lotsOf(group, solid, lots, 4), special = name => { let l = mine.get(name); if (!l) { l = new Lot(own(name), solid, 4); mine.set(name, l); group.add(l.mesh); } return l; }, still = new Set(), alive = new Set(), team = [.8, .8, .8], flat = [], lit = [], grown = [];
    let s = null, T = null, C = null, A = null, was = '', first = true, out = -1, fire = [0, 0, 0], torches = [], tall = 0, hidden = true, rising = false;

    /* ---------- what is there to see ---------- */

    // How many of everything: tents and houses go up as they grow, and stay when somebody is gone; then one of them is dark.
    function read(s, T) {
        const r = s.rival, at = r?.at; if (!at || s.age > 2 || T.id !== 0) return null; const p = s.peoples.find(p => p.id === r.id), gone = !p; if (gone ? !s.affairs?.gone?.find(g => g.id === r.id)?.met : !p.met && !s.story.seen.r_smoke) return null;
        const c = camp(T, at), most = Math.max(r.peak || 0, r.people), room = c.huts.length, n = Math.min(room, s.age < 2 ? clamp(Math.round(most / 4.4), 2, 6) : clamp(Math.round(most / 5), 4, 12)), cold = gone || r.cold > 0, op = p?.opinion || 0, work = a => { const w = r.won?.[a]; return a > s.age ? 0 : w === 'them' ? 1 : s.age === a && r.race ? clamp((s.t - r.race.from) / r.race.need, .02, .97) : w || r.done?.[a] ? Math.min(.95, r.done?.[a] || .55) : 0; };
        return { c, p, met: gone || !!p.met, n, mud: s.age < 2 ? 0 : clamp(Math.round((most - 14) / 5), 1, n), fields: s.age < 2 || most < 24 ? 0 : most < 38 ? 1 : 2, people: r.people, dark: cold ? n : clamp(Math.ceil((most - r.people - .4) / 4), 0, n - 1), cold, army: !cold && s.danger?.id === 'army', mind: op < -5 ? -1 : op >= 34 ? 1 : 0, stones: work(1), tower: work(2), busy: r.race ? s.age : 0, us: r.won?.[2] === 'us', age: s.age };
    }
    const key = (s, T) => { const a = read(s, T); return !a ? 0 : !a.met ? 1 : 2 + a.n + a.mud * 16 + a.fields * 256 + (a.stones ? 1024 : 0) + (a.tower ? 2048 : 0) + (a.army ? 4096 : 0) + a.age * 8192; };
    function show(state, town) { s = state; T = town; was = ''; first = true; out = -1; boat.own = -1; n = 0; grown.length = 0; boat.st = 0; boat.t = 12 + rnd() * 20; hidden = false; hide(); }
    function plan(state, town) {
        s = state; T = town; A = read(s, T); flat.length = 0; was = ''; C = A?.c || null; if (!A) { for (const l of [...still, ...alive]) { l.clear(); l.all(); } still.clear(); alive.clear(); torches = []; } if (!A?.met) { if (C) C.smoke ||= behind(L(T)); return; } const box = (q, more = 0) => { let y = 0; for (const [a, b] of [[0, 0], [.4, .4], [-.4, .4], [.4, -.4], [-.4, -.4]]) y += ground.before(q.x + a * q.w, q.z + b * q.d) / 5; q.y = Math.max(y, .02); flat.push({ x0: q.x - q.w / 2 + more, z0: q.z - q.d / 2 + more, x1: q.x + q.w / 2 - more, z1: q.z + q.d / 2 - more, y: q.y }); };
        C.huts.slice(0, A.n).forEach(q => box(q)); C.fields.slice(0, A.fields).forEach(q => box(q)); if (A.tower && C.work) box(C.work); if (A.stones && C.stones) box(C.stones, .2); if (A.army) C.tents.forEach(q => box(q)); let y = 0; for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) y += ground.before(C.fire.x + a, C.fire.z + b) / 5; C.fire.y = Math.max(y, .02); flat.push({ x0: C.fire.x - 1.2, z0: C.fire.z - 1.2, x1: C.fire.x + 1.2, z1: C.fire.z + 1.2, y: C.fire.y });
    }
    // Before we have met them their smoke comes from behind the nearest trees.
    function behind(land) { const { x: a, z: b } = C.fire; let best = [a, b], most = 3.5; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const u = Math.floor(a) + i, v = Math.floor(b) + j; if (u < 2 || v < 2 || u > N - 3 || v > N - 3 || Math.hypot(i, j) > 8.4) continue; let n = -Math.hypot(i, j) * .3; for (let d = -1; d < 2; d++) for (let e = -1; e < 2; e++) if (land.tree[(v + d) * N + u + e]) n++; if (n > most) { most = n; best = [u + .5, v + .5]; } } return best; }
    const by = (q, x, z, m) => Math.abs(x - q.x) < q.w / 2 + m && Math.abs(z - q.z) < q.d / 2 + m;
    function near(x, z) { if (!A?.met) return false; const { fire: f, landing: l } = C, u = x - f.x, v = z - f.z; if (u * u + v * v < 9) return true; if (l) { const a = u * l.u + v * l.v; if (a > 0 && a < l.r + .5 && Math.abs(u * l.v - v * l.u) < 1.7) return true; } return C.huts.some((q, i) => i < A.n && (by(q, x, z, .95) || by(q, x - 1, z - 1, .8))) || C.fields.some((q, i) => i < A.fields && by(q, x, z, .4)) || !!A.tower && C.work && by(C.work, x, z, .7) || !!A.stones && C.stones && by(C.stones, x, z, .7) || A.army && C.tents.some(q => by(q, x, z, .4)); }
    function wear(dab) {
        if (!A?.met) return; const { x: a, z: b } = C.fire, path = (x, z, k) => { const m = Math.hypot(x - a, z - b); for (let t = 1.6; t < m; t += .35) dab(a + (x - a) * t / m, b + (z - b) * t / m, .5, k); }; dab(a, b, 2.5, .9); C.huts.slice(0, A.n).forEach(q => { dab(q.x, q.z, 1.45, .8); path(q.x, q.z, .75); }); if (C.landing) path(C.landing.x, C.landing.z, .8); C.fields.slice(0, A.fields).forEach(q => { for (let k = 0; k < 8; k++) dab(q.x + Math.cos(k * .785) * 1.5, q.z + Math.sin(k * .785) * 1.5, .5, .45); path(q.x, q.z, .5); });
        if (A.tower && C.work) { dab(C.work.x, C.work.z, 2.9, .75); path(C.work.x, C.work.z, .7); } if (A.stones && C.stones) for (let i = 0; i < STONES; i++) { const o = row(i); dab(o[0], o[1], .8, .5); } if (A.army) C.tents.forEach(q => dab(q.x, q.z, 1.4, .7));
    }
    const at = [0, 0], row = i => { const q = C.stones, k = (i - (STONES - 1) / 2) * .84; at[0] = q.x + (q.w > q.d ? k : 0); at[1] = q.z + (q.w > q.d ? 0 : k); return at; };

    /* ---------- what stands still ---------- */

    const put = (l, x, y, z, turn = 0, size = 1, built = 1, seed = .5, glow = 0) => { still.add(l); return l.add(x, y, z, turn, size, built, seed, 0, team[0], team[1], team[2], glow); };
    const facing = (q, i) => { if (i >= A.mud) { const a = Math.atan2(C.fire.x - q.x, C.fire.z - q.z); return Math.cos(a - .785) > .15 ? a : Math.cos(a) > Math.sin(a) ? -.5 : 2.07; } const u = C.fire.x - q.x, v = C.fire.z - q.z; return (u > 0 && v > 0 ? u > v ? 1 : 0 : u > 0 ? 1 : v > 0 ? 0 : hash(q.x, q.z) < .5 ? 1 : 0) * Q; };
    function build(night, year, snow) {
        for (const l of still) l.clear(); still.clear(); lit.length = 0; torches = []; if (!A?.met) { first = false; return; } const h = parseInt((A.p?.colour || '#cccccc').slice(1), 16), seed = T.seed; team[0] = (h >> 16) / 255; team[1] = (h >> 8 & 255) / 255; team[2] = (h & 255) / 255; const { fire: f, landing: l } = C, asleep = i => out >= 0 && i < out;
        fire[0] = f.x; fire[1] = f.y; fire[2] = f.z; if (A.cold || asleep(A.n)) put(special('cold'), f.x, f.y, f.z, 0); else put(lot('campfire', {}), f.x, f.y, f.z, hash(seed, 3) * 6.28, 1, 1, .3); rising = false;
        C.huts.forEach((q, i) => {
            if (i >= A.n) return; const house = i < A.mud, v = (i * (seed % 2 ? 1 : 2) + seed) % 3, t = facing(q, i), light = i < A.n - A.dark && !asleep(i) && (A.mind >= 0 || hash(i, seed, 9) < .4); if (grown[i] !== house) { const up = first ? 1 : 0; q.up = up; grown[i] = house; } const m = model(house ? 'mudhouse' : 'tent', { v }), k = q.up ?? 1; if (k < 1) rising = true;
            const l = lot(house ? 'mudhouse' : 'tent', { v }), n1 = put(l, q.x, q.y, q.z, t, 1, k < 1 ? -Math.max(.05, k * m.size[1]) : 1, hash(i, seed), light ? .95 : 0); q.lot = l; q.no = n1; q.h = m.size[1]; q.t = t; q.door = 1.25; if (k < 1) return; if (light) lit.push(q); if (night && light && !house) put(special('doorlight'), q.x, q.y, q.z, t);
        }); grown.length = A.n;
        const step = year < .25 ? 0 : year < .6 ? 1 : year < 1.35 ? 2 : year < 2.3 ? 3 : year < 3 ? 4 : snow > .3 ? 4 : 0; C.fields.forEach((q, i) => { if (i < A.fields) put(lot('crop', { kind: i ? 'greens' : 'wheat', step: A.cold ? 0 : step, w: 2.7, d: 2.7 }), q.x, q.y, q.z); });
        // The stones go up one by one; the next one lies in front of its place.
        if (A.stones && C.stones) { const up = A.stones >= 1 ? STONES : 1 + Math.floor(A.stones * (STONES - 1)), long = C.stones.w > C.stones.d; for (let i = 0; i < up; i++) { row(i); put(special('menhir'), at[0], C.stones.y, at[1], (long ? 0 : Q) + (hash(i, seed) - .5) * .22, .86 + hash(i, 5) * .26, 1, hash(i, 2)); } if (up < STONES) { row(up); put(special('lying'), at[0] + (long ? 0 : .5), C.stones.y, at[1] + (long ? .5 : 0), long ? 0 : Q, 1, 1, .4); if (A.busy === 1) put(lot('scaffold', { w: .7, d: .6, h: 1.4 }), at[0], C.stones.y, at[1], long ? 0 : Q); } }
        if (A.tower && C.work) {
            const q = C.work, k = A.tower >= 1 ? TALL + 1 : Math.max(.3, A.tower * TALL), i = Math.max(0, Y.findLastIndex(y => y < k - .02)); tall = A.tower >= 1 ? TALL : k; put(special('tower'), q.x, q.y, q.z, 0, 1, A.tower >= 1 ? 1 : -k, .4, A.cold ? 0 : .8);
            if (A.tower >= 1) { if (!A.cold && !asleep(A.n + 1)) put(special('beacon'), q.x, q.y + TALL + .06, q.z, 0, 1.5); } else { put(lot('scaffold', { w: W[i], d: W[i], h: H[i] }), q.x, q.y + Y[i], q.z); if (A.busy === 2) put(lot('supplies', { v: 1 }), q.x + 2.05, q.y, q.z + 2.2, .4); else put(special('stork'), q.x + .2, q.y + k - .02, q.z + .1, .7); }
        } else tall = 0;
        if (l && !A.cold) { const m = A.people > 26 ? 1 : 0, x = l.x + l.u * .7, z = l.z + l.v * .7; if (A.age > 1 && m) put(lot('riverboat', { crew: 0 }), x - l.v * 1.9 + l.u * .5, -.2, z + l.u * 1.9 + l.v * .5, Math.atan2(-l.v, l.u) - .12); boat.own = -1; if (A.people > 9 && (!boat.st || !C.across)) boat.own = put(lot('canoe', { v: A.age > 1 ? 2 : 0, crew: 0 }), x + l.v * .7, -.2, z - l.u * .7, Math.atan2(-l.v, l.u) + .25); }
        if (A.army) { C.tents.forEach((q, i) => put(lot('tent', { v: 1 }), q.x, q.y, q.z, Math.atan2(C.fire.x - q.x, C.fire.z - q.z), .98, 1, i * .3)); if (night) for (let i = 0; i < Math.min(6, C.bank.length); i += 2) torches.push(C.bank[i]); } else if (A.age < 2 && C.tents[0] && A.n > 2) { const q = C.tents[0]; put(lot('rack', {}), q.x, ground.y(q.x, q.z), q.z, hash(seed, 6) < .5 ? 0 : Q); }
        if (lotAge !== A.age) cast(); stations(); first = false;
    }
    // The fire, four doors at most, torches and the lamp on the tower: few and small, but they reach the water.
    function lamps(add, smoke) {
        if (!A) return; if (!A.met) { const [x, z] = C.smoke, y = ground.y(x, z); for (let i = 0; i < 3; i++) smoke.push({ id: `far${i}`, x: x + i * .35, y: y + 1.5 + i * 1.5, z: z + i * .06, small: false, steam: true, k: 1 }); if (x !== C.fire.x) add(x, y + .6, z, 3.4, 1, .3); return; }
        if (!A.cold && !(out > A.n)) { add(fire[0], fire[1] + .5, fire[2], 7.5, 1, .3); smoke.push({ id: 'far', x: fire[0], y: fire[1] + .9, z: fire[2], small: false, k: .8 }); } let i = 0; for (const q of lit) { if (i++ < 4) add(q.x + Math.sin(q.t) * 1.2, q.y + .45, q.z + Math.cos(q.t) * 1.2, 2.3, 0, hash(i, 3)); if (i % 2) smoke.push({ id: `far.${q.x}.${q.z}`, x: q.x, y: q.y + q.h - .05, z: q.z, small: true, house: true, k: 1 }); }
        for (const b of torches) add(b[0], ground.y(b[0], b[1]) + .8, b[1], 3.4, 1, hash(b[0], b[1])); if (A.tower >= 1 && C.work && !A.cold && !(out > A.n + 1)) add(C.work.x, C.work.y + TALL + 1, C.work.z, 11, 1, .7);
    }

    /* ---------- who moves ---------- */

    // Everybody goes from where they are to the ring round the fire, along it, and out again: that way nobody walks through a house.
    const x = new Float32Array(MANY), z = new Float32Array(MANY), dir = new Float32Array(MANY), ph = new Float32Array(MANY), wait = new Float32Array(MANY), ang = new Float32Array(MANY), st = new Uint8Array(MANY), to = new Uint8Array(MANY), tint = new Float32Array(MANY * 3), S = [], RING = 1.75; let n = 0;
    function stations() {
        S.length = 0; const { x: a, z: b } = C.fire, clear = (x, z, but) => C.huts.every((q, i) => { if (i >= A.n || q === but) return true; const u = x - a, v = z - b, k = clamp(((q.x - a) * u + (q.z - b) * v) / (u * u + v * v), 0, 1); return Math.hypot(q.x - a - u * k, q.z - b - v * k) > 1.15; }), add = (x, z, fx, fz, kind, but) => { if (clear(x, z, but)) S.push({ x, z, a: Math.atan2(z - b, x - a), d: Math.atan2(fx - x, fz - z), kind }); };
        for (let i = 0; i < 6; i++) { const t = i * 1.047 + .4; S.push({ x: a + Math.cos(t) * 1.45, z: b + Math.sin(t) * 1.45, a: t, d: Math.atan2(-Math.cos(t), -Math.sin(t)), kind: 0 }); } C.huts.forEach((q, i) => { if (i < A.n) { const m = Math.hypot(a - q.x, b - q.z); add(q.x + (a - q.x) / m * 1.35, q.z + (b - q.z) / m * 1.35, q.x, q.z, 1, q); } }); C.bank.forEach(q => add(q[0], q[1], q[0] + C.away[0] * 5, q[1] + C.away[1] * 5, 2));
        C.fields.forEach((q, i) => { if (i < A.fields) for (const [u, v] of [[-.7, .3], [.6, -.5]]) add(q.x + u, q.z + v, q.x, q.z + 3, 3); }); if (A.busy === 2 && C.work) for (const [u, v] of [[2.2, .8], [.9, 2.2], [-1.4, 2.25]]) add(C.work.x + u, C.work.z + v, C.work.x, C.work.z, 4); if (A.busy === 1 && C.stones) { row(Math.min(STONES - 1, 1 + Math.floor(A.stones * 6))); const u = at[0], v = at[1]; for (const [i, j] of [[.9, .9], [-.8, .95], [.2, 1.6]]) add(u + i, v + j, u, v, 4); }
        for (let i = 0; i < n; i++) if (to[i] >= S.length) { to[i] = i % 6; st[i] = 1; }
    }
    function choose(i, hour) { const late = hour > 20.8 || hour < 5.7, r = rnd(); let kind = late ? 0 : r < .2 ? 0 : r < .45 ? 1 : r < .62 ? 2 : A.busy && i % 6 !== 3 ? 4 : A.fields ? 3 : 1; for (let k = 0; k < 12; k++) { const j = Math.floor(rnd() * S.length); if (S[j].kind === kind || k > 8) { let full = false; for (let o = 0; o < n; o++) if (o !== i && to[o] === j) full = true; if (!full) return j; } } return to[i]; }
    function born(i) { const d = DYES[Math.min(2, A.age)], c = d[Math.floor(hash(i, T.seed + 5) * d.length)]; for (let k = 0; k < 3; k++) tint[i * 3 + k] = Array.isArray(c) ? c[k] > 1 ? c[k] / 255 : c[k] : .8; const j = to[i] = (i * 5 + 2) % S.length, q = S[j]; x[i] = q.x; z[i] = q.z; dir[i] = q.d; st[i] = 0; wait[i] = rnd() * 9; }
    const go = (i, tx, tz, by) => { const u = tx - x[i], v = tz - z[i], d = Math.sqrt(u * u + v * v); ph[i] = (ph[i] + by * 1.18) % 1; if (d <= by + .02) { x[i] = tx; z[i] = tz; return true; } x[i] += u / d * by; z[i] += v / d * by; let t = (Math.atan2(u, v) - dir[i]) % 6.2832; if (t > Math.PI) t -= 6.2832; if (t < -Math.PI) t += 6.2832; dir[i] += t * Math.min(1, by * 9); return false; };
    function walk(i, dt, hour) {
        const q = S[to[i]], f = C.fire, by = dt * (i % 6 === 5 ? .6 : i % 6 === 3 ? 1.05 : .85); if (st[i] === 0) { if ((wait[i] -= dt) < 0) { const j = choose(i, hour); if (j === to[i]) { wait[i] = 5; return; } to[i] = j; st[i] = 1; ang[i] = Math.atan2(z[i] - f.z, x[i] - f.x); } return; }
        if (st[i] === 1) { if (go(i, f.x + Math.cos(ang[i]) * RING, f.z + Math.sin(ang[i]) * RING, by)) st[i] = 2; } else if (st[i] === 2) { let d = (q.a - ang[i]) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; const e = by / RING; ang[i] += Math.abs(d) < e ? d : Math.sign(d) * e; go(i, f.x + Math.cos(ang[i]) * RING, f.z + Math.sin(ang[i]) * RING, by * 1.2); if (Math.abs(d) < e) st[i] = 3; } else if (go(i, q.x, q.z, by)) { st[i] = 0; dir[i] = q.d; wait[i] = (q.kind ? 6 : 12) + rnd() * 10; }
    }
    const draw = (l, x, y, z, turn, seed, stride, r, g, b) => { alive.add(l); const o = l.slot(), d = l.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = turn; d[o + 4] = d[o + 5] = 1; d[o + 6] = seed; d[o + 7] = stride; d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = -2; };
    let lotOf = [], lotAge = 0, torch = null, spear = null, rowed = null, empty = null; function cast() { lotAge = A.age; const age = A.age, v = age > 1 ? 2 : 0; lotOf = FOLK.map(([who, o]) => lot(who, { age, ...o })); rowed = lot('canoe', { v, crew: 1, age }); empty = lot('canoe', { v, crew: 0, age }); }
    function crowd(now) {
        for (let i = 0; i < n; i++) { const q = S[to[i]], rest = st[i] === 0, sit = rest && q.kind === 0 && i % 3; draw(lotOf[i % FOLK.length], x[i], Math.max(ground.y(x[i], z[i]), -.03) - (sit ? .13 : 0), z[i], dir[i], hash(i, 8), !rest ? ph[i] + .001 : sit ? -11 : q.kind > 2 ? -((now.time * .7 + i * .37) % 1 + .001) : 0, tint[i * 3], tint[i * 3 + 1], tint[i * 3 + 2]); }
        // At the water: a few who look over when they do not trust us, armed men when they are coming.
        const many = Math.min(C.bank.length, A.army ? GUARDS : A.mind < 0 ? 5 : 0), dark = now.night > .5; for (let i = 0; i < many; i++) { const b = C.bank[i], l = A.army ? dark && i % 2 === 0 ? torch ||= lot('man', { v: 1, age: A.age, hold: 'torch' }) : spear ||= lot('soldier', { role: 'line', age: A.age }) : lotOf[[0, 1, 5, 0, 1][i]], c = i * 5 % n * 3, j = A.army ? 0 : hash(i, 4) * .5; draw(l, b[0] - C.away[0] * j, Math.max(ground.y(b[0], b[1]), -.03), b[1] - C.away[1] * j, Math.atan2(C.away[0], C.away[1]) + (hash(i, 3) - .5) * .5, hash(i, 2), 0, A.army ? team[0] : tint[c], A.army ? team[1] : tint[c + 1], A.army ? team[2] : tint[c + 2]); }
    }
    // Now and then one of those who trust us comes over: in a boat, or on foot where there is no water between us. st: 0 at home, 1 on the way, 2 steps out, 3 stands, 4 goes back to the boat, 5 on the way home.
    const boat = { st: 0, t: 20, k: 0, own: -1 }, trail = { pts: [], len: 0 }, nodes = new Int32Array(420), p3 = [0, 0, 0];
    function set() { trail.pts = []; const { landing: l, across: c, fire: f } = C; if (c) trail.pts = [[l.x + l.u * .5, l.z + l.v * .5], [c.x - c.u * .75, c.z - c.v * .75]]; else { const m = ways.route(ways.node(f.x, f.z), ways.node(36, 38), nodes); for (let i = 3; i < m; i++) { const a = ways.x[nodes[i]], b = ways.z[nodes[i]]; if (Math.hypot(a - 36, b - 36) < 13) break; if (ground.wet(a, b)) { trail.pts = []; break; } trail.pts.push([a, b]); } } trail.len = 0; for (let i = 1; i < trail.pts.length; i++) trail.len += Math.hypot(trail.pts[i][0] - trail.pts[i - 1][0], trail.pts[i][1] - trail.pts[i - 1][1]); return trail.len > 2; }
    function along(d) { const P = trail.pts; for (let i = 1; i < P.length; i++) { const u = P[i][0] - P[i - 1][0], v = P[i][1] - P[i - 1][1], l = Math.sqrt(u * u + v * v); if (d <= l || i === P.length - 1) { const f = Math.min(1, d / l); p3[0] = P[i - 1][0] + u * f; p3[1] = P[i - 1][1] + v * f; p3[2] = Math.atan2(u, v); return p3; } d -= l; } return p3; }
    function visit(dt, now) {
        if (boat.st === 0) { if (A.mind < 1 || A.army || now.night > .5 || (boat.t -= dt) > 0) return; if (!set()) { boat.t = 60; return; } boat.st = 1; boat.k = 0; if (C.across) moored(0); } const c = C.across, wet = !!c, v = dt * (wet ? .75 : .8), guest = lotOf[2];
        if (boat.st === 1 && (boat.k += v) >= trail.len) { boat.st = wet ? 2 : 3; boat.t = wet ? 0 : 9; } else if (boat.st === 2 && (boat.t += dt * .8) > 2) { boat.st = 3; boat.t = 9; } else if (boat.st === 3 && (boat.t -= dt) < 0) { boat.st = wet ? 4 : 5; boat.t = 2; } else if (boat.st === 4 && (boat.t -= dt * .8) < 0) boat.st = 5; else if (boat.st === 5 && (boat.k -= v) <= 0) { boat.st = 0; boat.t = 45 + rnd() * 50; if (boat.own >= 0) moored(1); else was = ''; return; }
        along(clamp(boat.k, 0, trail.len)); const home = boat.st === 5 ? Math.PI : 0; if (!wet) { draw(guest, p3[0], ground.y(p3[0], p3[1]), p3[1], p3[2] + home, .3, boat.st === 3 ? 0 : (boat.k * 1.18) % 1 + .001, tint[3], tint[4], tint[5]); return; }
        draw(boat.st === 1 || boat.st === 5 ? rowed : empty, p3[0], -.2, p3[1], p3[2] + home, .4, 0, team[0], team[1], team[2]); if (boat.st > 1 && boat.st < 5) { const k = boat.st === 3 ? 2 : boat.t, x = c.x + c.u * (k - .6), z = c.z + c.v * (k - .6); draw(guest, x, Math.max(ground.y(x, z), -.12), z, Math.atan2(c.u, c.v) + (boat.st === 4 ? Math.PI : 0), .3, boat.st === 3 ? 0 : (k * 1.18) % 1 + .001, tint[3], tint[4], tint[5]); }
    }
    const moored = on => { const l = lot('canoe', { v: A.age > 1 ? 2 : 0, crew: 0 }); if (boat.own >= 0 && still.has(l)) { l.set(boat.own, 4, on); l.cull(sight); } };
    const hide = () => { if (hidden) return; hidden = true; for (const l of alive) { l.clear(); l.all(); } alive.clear(); };

    /* ---------- once a picture ---------- */

    let sight = null, checked = -1; function step(dt, view, now, state) {
        s = state; sight = view; let changed = false; if (!A) return false; if (out > 0 && now.night < .3) { out = -1; was = ''; } if (out >= 0 && now.night > .5) { evening ??= now.time + 2; const o = Math.floor((now.time - evening) * .55); if (o > out && o < A.n + 3) { out = o; was = ''; } }
        if (s.t !== checked || !was) { checked = s.t; const a = read(s, T); if (a) { const k = `${a.met}${a.n}.${a.mud}.${a.fields}.${a.dark}${a.cold}${a.army}${a.mind}|${a.stones >= 1 ? 9 : Math.floor(a.stones * 6)}${a.stones > 0}|${a.tower}|${a.busy}${a.people > 9}${a.people > 26}${a.age}${now.night > .5}${Math.floor(now.year * 20)}|${out}`; if (k !== was) { if (a.n === A.n && a.mud === A.mud && a.fields === A.fields && a.met === A.met && !a.stones === !A.stones && !a.tower === !A.tower && a.army === A.army) { was = k; A = a; build(now.night > .5, now.year, now.snow); cull(view); changed = true; } } } }
        if (!A.met) { hide(); return changed; } if (rising) { rising = false; for (let i = 0; i < A.n; i++) { const q = C.huts[i]; if (!(q.up < 1)) continue; q.up += dt / 7; if (q.up >= 1 || now.still) { q.up = 1; was = ''; } else rising = true; q.lot.set(q.no, 5, q.up >= 1 ? 1 : -Math.max(.05, q.up * q.h)); q.lot.cull(view); } }
        const u = C.fire.x - view.x, v = C.fire.z - view.z, across = u * view.rx + v * view.rz, up = u * view.ux + v * view.uz, seen = Math.abs(across) < view.w + 9 && up < view.up + 9 && up > -view.down - 9; if (!seen && !boat.st) { hide(); return changed; }
        for (const l of alive) l.clear(); hidden = false; const want = A.cold ? 0 : Math.min(px.quality > 1 ? MANY : px.quality ? 11 : 6, 2 + Math.round(A.people / 3)); while (n < want) born(n++); if (n > want) n = want; for (let i = 0; i < n; i++) walk(i, dt, now.hour); if (!A.cold && n) { crowd(now); visit(dt, now); } for (const l of alive) l.all(); return changed;
    }
    const cull = view => { for (const l of still) l.cull(view); for (const l of [...lots.values(), ...mine.values()]) if (!still.has(l) && !alive.has(l) && l.shown) { l.clear(); l.cull(view); } };
    let evening = null;
    return {
        group, flat, boat, key, show, plan, near, wear, lamps, step, cull, evening() { if (A?.met && !A.cold) { evening = null; out = 0; } },
        spot(o) { if (!A) return null; if (A.met) { o.x = C.fire.x; o.z = C.fire.z; } else [o.x, o.z] = C.smoke; o.y = ground.y(o.x, o.z); o.h = A.met ? 3.2 : 6.6; o.w = o.d = 4; return o; },
        hit(gx, gz, { from: a, to: d }) { if (!A) return false; const f = C.fire; if (!A.met) return Math.hypot(gx - C.smoke[0], gz - C.smoke[1]) < 3.6; if (Math.hypot(gx - f.x, gz - f.z) < 7.6) return true; for (let y = .4; y < Math.max(2, tall); y += .4) { const t = (y - a.y) / d.y, px = a.x + d.x * t, pz = a.z + d.z * t; if (tall > y && by(C.work, px, pz, -.4) || y < 1.8 && C.huts.some((q, i) => i < A.n && by(q, px, pz, -.1))) return true; } return false; },
        dispose() { for (const l of [...lots.values(), ...mine.values()]) l.dispose(); lots.clear(); mine.clear(); }
    };
}
