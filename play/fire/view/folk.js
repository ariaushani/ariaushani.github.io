// Everyone who moves in the town: people between home, work and store, builders, newcomers, traders with their animals and boats, dogs and deer.
// A person of the rules is a person here (up to so many as the machine can draw). Who works where comes from `work` of the places; the ways from ways.js.
//
//   const f = createFolk(px, solid, { ground, ways, light }); scene.add(f.group)
//   f.plan(s, T, spots, { fire: [x, z, how far they sit], exits })   after every change of the town; spots: [{ id, kind, line, x, z, w, d, node, dx, dz, work, homes, good, open: 0 at the door, 1 in it, 2 round it, inside, store, site }]
//   f.step(dt, view, speed, now)    once a picture        f.cheer(x, z, r) people near look up and clap        f.come(n) the next n newcomers walk in from outside
import * as THREE from '../lib/three.js';
import { N } from '../sim/land.js';
import { Lot, has, lotsOf, model } from './stock.js';
import { DYES, WORK_TOOL } from './models/folk.js';
import { M } from './ways.js';

const MANY = 160, LONG = 420, HID = 0, WALK = 1, WORK = 2, REST = 3, PI = Math.PI;
const rnd = Math.random, hash = (a, b = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + 4.1) * 43758.5453; return s - Math.floor(s); };

export function createFolk(px, solid, { ground, ways }) {
    const group = new THREE.Group(), x = new Float32Array(MANY), z = new Float32Array(MANY), dir = new Float32Array(MANY), pace = new Float32Array(MANY), timer = new Float32Array(MANY), phase = new Float32Array(MANY), gx = new Float32Array(MANY), gz = new Float32Array(MANY), state = new Uint8Array(MANY), then = new Uint8Array(MANY), step1 = new Uint8Array(MANY), at = new Int32Array(MANY), long = new Int32Array(MANY), trail = new Int32Array(MANY * LONG), seed = new Float32Array(MANY), tint = new Float32Array(MANY * 3), leaving = new Uint8Array(MANY), glad = new Float32Array(MANY), sits = new Uint8Array(MANY);
    const job = new Array(MANY).fill(null), home = new Array(MANY).fill(null), goal = new Array(MANY).fill(null), body = new Array(MANY).fill(''), lot = new Array(MANY).fill(null), out = new Int32Array(LONG), lots = new Map(); for (let i = 0; i < MANY; i++) seed[i] = hash(i, 3);
    let stare = null, n = 0, age = 0, spots = [], stores = [], sites = [], fire = [36, 38, 1.3], coming = 0, hour = 9, first = true, name = '';
    let suit = false; const wear = (i, args) => { const kind = suit ? 'spaceman 0' : body[i]; if (suit) args = ''; const key = `${kind}|${args}`; let l = lots.get(key); if (!l) { const [who, v] = kind.split(' '); l = new Lot(suit ? model(who) : model(who, { v: +v, age, ...(who === 'child' || who === 'old' || who === 'priest' ? {} : { dye: 1 }), ...(args ? JSON.parse(args) : {}) }), solid, 8); lots.set(key, l); group.add(l.mesh); } lot[i] = l; };
    const TOOL = {}, LOAD = {}, toolOf = p => { if (!p) return ''; const t = p.site ? 'hammer' : WORK_TOOL[p.line] || (age > 4 ? '' : 'basket'); return t ? TOOL[t] ||= JSON.stringify({ hold: t }) : ''; }, loadOf = g => g ? LOAD[g] ||= JSON.stringify({ carry: g }) : '';
    function born(i) { const r = hash(i, 11), v = i % 4 < 2 ? 0 : 1; body[i] = i > 5 && r < .13 ? `child ${i % 4}` : i > 5 && r < .22 ? `old ${i % 2}` : i % 2 ? `woman ${v + (i % 3 === 2 ? 1 : 0)}` : `man ${v + (i % 3 === 2 ? 1 : 0)}`; const d = DYES[age] || DYES[Math.max(...Object.keys(DYES).map(Number))], c = d[Math.floor(hash(i, 5) * d.length)]; for (let k = 0; k < 3; k++) tint[i * 3 + k] = Array.isArray(c) ? (c[k] > 1 ? c[k] / 255 : c[k]) : .8; pace[i] = .82 + hash(i, 8) * .3; if (body[i][0] === 'c') pace[i] *= 1.15; if (body[i][0] === 'o') pace[i] *= .72; leaving[i] = 0; glad[i] = 0; job[i] = home[i] = goal[i] = null; step1[i] = 0; }

    /* ---------- where to go next ---------- */

    function walk(i, to, node, tx, tz, after) {
        goal[i] = to; gx[i] = tx; gz[i] = tz; then[i] = after; const m = ways.route(ways.node(x[i], z[i]), node, out); long[i] = m; at[i] = m > 1 ? 1 : 0; const o = i * LONG; for (let k = 0; k < m; k++) trail[o + k] = out[k]; state[i] = WALK; sits[i] = 0;
    }
    // Nobody stops inside a wall or in the river.
    const free = i => { const q = ways.node(gx[i], gz[i]); if (q !== Math.floor(gz[i] * 2) * M + Math.floor(gx[i] * 2) || ground.wet(gx[i], gz[i])) { gx[i] = ways.x[q]; gz[i] = ways.z[q]; } return q; };
    function spotIn(i, p) { // where at a place this person stands: among the bushes, or by the door
        const edge = p.site || p.open === 2; if (p.open || p.site) for (let k = 0, a = hash(i, p.id + Math.floor(rnd() * 7)) * 6.283; k < 6; k++, a += 1.05) { const r = edge ? 1.05 : .35 + rnd() * .5, e = edge ? .2 : 0; gx[i] = p.x + Math.cos(a) * (p.w / 2 * r + e); gz[i] = p.z + Math.sin(a) * (p.d / 2 * r + e); if (!ground.wet(gx[i], gz[i])) break; if (k === 5) { gx[i] = p.dx; gz[i] = p.dz; } }
        else { gx[i] = p.dx + (rnd() - .5) * .9; gz[i] = p.dz + (rnd() - .5) * .5; }
    }
    function toPlace(i, p, after, args) { spotIn(i, p); wear(i, args || ''); const q = p.wild || p.open === 1 ? p.node : free(i); for (let k = 0; k < 9 && ground.wet(gx[i], gz[i]); k++) { const u = p.x - gx[i], w = p.z - gz[i], m = Math.hypot(u, w) || 1; gx[i] += u / m * .18; gz[i] += w / m * .18; } walk(i, p, q, gx[i], gz[i], after); }
    function toFire(i) {
        const court = fire[2] !== 1.35, r = fire[2] * (.92 + hash(i, 9) * .35); let q = 0; for (let k = 0, a = hash(i, 21 + Math.floor(rnd() * 3)) * 6.283; k < 6; k++, a += 1.05) { gx[i] = fire[0] + Math.cos(a) * r; gz[i] = fire[1] + Math.sin(a) * r; q = ways.node(gx[i], gz[i]); if (!court || q === Math.floor(gz[i] * 2) * M + Math.floor(gx[i] * 2)) break; if (k === 5) free(i); }
        wear(i, ''); walk(i, null, q, gx[i], gz[i], REST);
    }
    const asleep = i => { const h = hour + (seed[i] - .5) * 1.6; return h > 20.6 || h < 5.9; };
    function next(i) {
        if (leaving[i]) { const e = ways.exits[i % Math.max(1, ways.exits.length)]; if (e === undefined) { drop(i); return; } wear(i, ''); walk(i, null, e, ways.x[e], ways.z[e], HID); return; }
        const j = job[i]; if (asleep(i)) { step1[i] = 0; if (!home[i] || home[i].line === 'hearth' || seed[i] > .84) toFire(i); else { wear(i, ''); walk(i, home[i], home[i].node, home[i].dx, home[i].dz, HID); } return; }
        if (j && body[i][0] !== 'c') { if (step1[i] === 1 && j.good && !j.site && stores.length) { step1[i] = 2; let s = stores[0], least = 1e9; for (const q of stores) { const d = Math.abs(q.x - j.x) + Math.abs(q.z - j.z); if (d < least) { least = d; s = q; } } toPlace(i, s, WORK, loadOf(j.good)); return; } step1[i] = 1; toPlace(i, j, j.inside && rnd() < .6 ? HID : WORK, toolOf(j)); return; }
        const r = rnd(); if (sites.length && r < .75 && body[i][0] !== 'c' && body[i][0] !== 'o') { toPlace(i, sites[i % sites.length], WORK, toolOf(sites[i % sites.length])); return; } if (r < .5 || !spots.length) toFire(i); else { const p = spots[Math.floor(rnd() * spots.length)]; if (p.wild && !p.work) toFire(i); else { gx[i] = p.dx + (rnd() - .5) * .8; gz[i] = p.dz + (rnd() - .5) * .8; wear(i, ''); walk(i, p, free(i), gx[i], gz[i], REST); } }
    }
    function arrive(i) { state[i] = then[i]; if (leaving[i] && then[i] === HID) { drop(i); return; } x[i] = gx[i]; z[i] = gz[i]; const p = goal[i]; if (state[i] === WORK && p) { const load = step1[i] === 2; timer[i] = load ? 1.2 : 9 + rnd() * 9; dir[i] = p.open || p.site ? Math.atan2(p.x - x[i], p.z - z[i]) + (p.site ? 0 : (rnd() - .5) * 3) : Math.atan2(p.x - x[i], p.z - z[i]); } else if (state[i] === REST) { timer[i] = 7 + rnd() * 11; if (p) dir[i] = rnd() * 6.283; else { dir[i] = Math.atan2(fire[0] - x[i], fire[1] - z[i]); sits[i] = seed[i] < .62 ? 1 : 0; } } else timer[i] = 5 + rnd() * 6; }
    function drop(i) { n--; for (const a of [x, z, dir, pace, timer, phase, gx, gz, state, then, step1, at, long, leaving, glad, sits, seed]) a[i] = a[n]; for (const a of [job, home, goal, body, lot]) { a[i] = a[n]; a[n] = null; } for (let k = 0; k < 3; k++) tint[i * 3 + k] = tint[n * 3 + k]; trail.copyWithin(i * LONG, n * LONG, n * LONG + LONG); }
    // Put someone where they would be now, without the walk.
    function settle(i) { next(i); arrive(i); if (state[i] === HID) timer[i] = rnd() * 6; timer[i] *= rnd(); }

    function plan(s, T, list, more) {
        const fresh = first || name !== `${T.id}`; name = `${T.id}`; suit = T.body !== 'earth' && has('spaceman'); if (fresh || age !== Math.min(8, s.age)) { age = Math.min(8, s.age); for (const l of lots.values()) l.dispose(); lots.clear(); for (const k in TOOL) delete TOOL[k]; const old = n; if (fresh) n = 0; for (let i = 0; i < old && !fresh; i++) { born(i); wear(i, ''); } }
        spots = list; stores = list.filter(p => p.store && !p.site); sites = list.filter(p => p.site); fire = more.fire; const cap = px.quality > 1 ? 140 : px.quality ? 90 : 48, want = Math.min(cap, T.people - (T.away || 0));
        for (let i = n - 1, over = n - want; i >= 0 && over > 0; i--) { if (!leaving[i]) { leaving[i] = 1; if (state[i] !== WALK) timer[i] = 0; } over--; } let staying = 0; for (let i = 0; i < n; i++) if (!leaving[i]) staying++;
        const byId = new Map(list.map(p => [p.id, p])), room = new Map(); for (const p of list) if (p.work) room.set(p, p.work); for (let i = 0; i < n; i++) { home[i] = home[i] && byId.get(home[i].id); const j = job[i] && byId.get(job[i].id); if (j && room.get(j) > 0 && body[i][0] !== 'c') { room.set(j, room.get(j) - 1); job[i] = j; } else job[i] = null; if (goal[i]) goal[i] = byId.get(goal[i].id) || null; }
        while (staying < want) { const i = n++; staying++; born(i); wear(i, ''); const e = ways.exits; if (!fresh && coming > 0 && e.length) { coming--; const q = e[i % e.length]; x[i] = ways.x[q]; z[i] = ways.z[q]; } else { x[i] = fire[0] + rnd() - .5; z[i] = fire[1] + rnd() - .5; } state[i] = REST; timer[i] = fresh ? -1 : 0; } coming = 0;
        const open = [...room].filter(([, k]) => k > 0); let k = 0; for (let i = 0; i < n && open.length; i++) { if (job[i] || leaving[i] || body[i][0] === 'c') continue; const o = open[k % open.length]; job[i] = o[0]; step1[i] = 0; if (state[i] !== WALK && !asleep(i) && !fresh) timer[i] = Math.min(timer[i], rnd() * 2); if (--o[1] <= 0) open.splice(k % open.length, 1); else k++; }
        const beds = []; for (const p of list) for (let b = 0; b < p.homes; b++) beds.push(p); const free = beds.length; if (free) for (let i = 0; i < n; i++) if (!home[i]) home[i] = beds[(i * 7 + 3) % free];
        for (let i = 0; i < n; i++) { if (fresh) settle(i); else if (state[i] === WALK) { const p = goal[i]; if (p) walk(i, p, p.node, gx[i], gz[i], then[i]); else if (then[i] === REST || leaving[i]) walk(i, null, ways.node(gx[i], gz[i]), gx[i], gz[i], then[i]); else next(i); } else if (!goal[i] && state[i] === WORK) next(i); } first = false; herds(s, T, list); traders(s, T, more);
    }

    /* ---------- animals ---------- */

    const BEASTS = 40, bx = new Float32Array(BEASTS), bz = new Float32Array(BEASTS), bd = new Float32Array(BEASTS), bt = new Float32Array(BEASTS), bp = new Float32Array(BEASTS), hx = new Float32Array(BEASTS), hz = new Float32Array(BEASTS), hr = new Float32Array(BEASTS), tx = new Float32Array(BEASTS), tz = new Float32Array(BEASTS), going = new Uint8Array(BEASTS), kind = new Array(BEASTS).fill(null), beast = new Map(); let b = 0;
    const lotFor = lotsOf(group, solid, beast, 8);
    function add(who, v, cx, cz, r, calm = 1) { if (b >= BEASTS) return; const a = hash(b, 31) * 6.283, d = Math.sqrt(hash(b, 32)) * r; hx[b] = cx; hz[b] = cz; hr[b] = r; bx[b] = tx[b] = cx + Math.cos(a) * d; bz[b] = tz[b] = cz + Math.sin(a) * d; bd[b] = hash(b, 33) * 6.283; bt[b] = hash(b, 34) * 9; going[b] = 0; kind[b] = { walk: lotFor(who, { v }), graze: ['wolf', 'deer', 'sheep', 'goat', 'cattle', 'horse', 'donkey'].includes(who) ? lotFor(who, { v, graze: 1 }) : null, calm, fast: who === 'chicken' ? .5 : who === 'dog' ? 1.5 : .7, swim: who === 'duck' }; b++; }
    function herds(s, T, list) {
        b = 0; if (T.body !== 'earth') return; if (!has('deer')) return; for (const p of list) if (p.kind === 'herd') for (let k = 0; k < (p.work > 2 ? 4 : 6); k++) add('deer', k === 0 ? 0 : k % 3 === 2 ? 2 : 1, p.x, p.z, 3.1); add('dog', 0, fire[0], fire[1], 5, .5); if (n > 10) add('dog', 1, fire[0], fire[1], 7, .5); guests(s, T, list);
        const homes = list.filter(p => p.homes && p.line === 'home' && !p.site), some = s.age === 1 ? 0 : s.age < 5 ? Math.min(5, homes.length) : 0; for (let k = 0; k < some; k++) { const p = homes[k * 3 % homes.length]; if (k % 2) for (let c = 0; c < 3; c++) add('chicken', c, p.dx, p.dz, 1.2, .7); else add('goat', k % 3, p.dx, p.dz, 1.6); }
        const wet = more => { for (let t = 0; t < 60; t++) { const a = hash(t, 41 + more) * 6.283, r = 8 + hash(t, 42 + more) * 9, u = 36 + Math.cos(a) * r, v = 36 + Math.sin(a) * r; if (ground.wet(u, v) && ground.wet(u + 1, v) && ground.wet(u - 1, v) && ground.wet(u, v + 1) && ground.wet(u, v - 1)) return [u, v]; } return null; }; for (let k = 0; k < 2; k++) { const w = wet(k * 9); if (w) for (let c = 0; c < 3; c++) add('duck', c % 2, w[0], w[1], 1.2, .8); }
    }
    // The young wolf that sat down, at the edge of the camp; and the white deer, which comes to the salt stone at dawn.
    function guests(s, T, list) {
        if (T.id || s.age > 2) return; if (s.flags.wolfcub) { const side = hash(s.seed % 997, 61) < .5 ? 1 : -1, open = (u, v) => !ground.wet(u, v) && clear(u, v); let u = fire[0], v = fire[1]; for (let k = 0; k < 64; k++) { const q = .785 + side * (k % 2 ? 1 : -1) * Math.ceil(k % 16 / 2) * .393, r = 5.6 + (k >> 4) * 1.4; u = fire[0] + Math.sin(q) * r; v = fire[1] + Math.cos(q) * r; if (open(u, v) && open(u + .7, v + .7) && open(u + 1.4, v + 1.4) && open(u + .8, v) && open(u, v + .8)) break; } add('wolf', 0, u, v, .9, 2.5); } // where nothing hides it
        const salt = list.find(p => p.id === 'k:whitedeer'); if (salt) { const at = b; add('deer', 3, salt.x, salt.z, 1.7, 2); if (b > at) kind[at].dawn = 1; }
    }
    function animals(dt, view) {
        for (const l of beast.values()) l.clear(); for (let i = 0; i < b; i++) {
            const k = kind[i]; if (going[i]) { const dx = tx[i] - bx[i], dz = tz[i] - bz[i], d = Math.sqrt(dx * dx + dz * dz), go = k.fast * dt; if (d < go + .05) { going[i] = 0; bt[i] = (3 + rnd() * 9) * k.calm; } else { bx[i] += dx / d * go; bz[i] += dz / d * go; bd[i] = turnTo(bd[i], Math.atan2(dx, dz), dt * 5); bp[i] = (bp[i] + go * 1.5) % 1; } }
            else if ((bt[i] -= dt) < 0) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * hr[i], u = hx[i] + Math.cos(a) * r, v = hz[i] + Math.sin(a) * r; if (ground.wet(u, v) === k.swim && clear(u, v)) { tx[i] = u; tz[i] = v; going[i] = 1; } else bt[i] = .5; }
            if (!seen(view, bx[i], bz[i]) || k.dawn && !(hour > 4.2 && hour < 9)) continue; const l = !going[i] && k.graze && (i + Math.floor(bt[i] / 4)) % 3 ? k.graze : k.walk; const o = l.slot(), d = l.data; d[o] = bx[i]; d[o + 2] = bz[i]; if (k.swim) d[o + 1] = Math.max(ground.y(bx[i], bz[i]), -.2 - ground.uniforms.uLow.value); else ground.lay(d, o); d[o + 3] = bd[i]; d[o + 4] = d[o + 5] = 1; d[o + 6] = i * .13 % 1; d[o + 7] = going[i] ? bp[i] || .01 : 0; d[o + 8] = d[o + 9] = d[o + 10] = 1; d[o + 11] = -2;
        }
    }
    const clear = (u, v) => { for (const p of spots) if (!p.open && Math.abs(u - p.x) < p.w / 2 + .1 && Math.abs(v - p.z) < p.d / 2 + .1) return false; return true; };
    const seen = (v, px1, pz1) => { const a = px1 - v.x, c = pz1 - v.z, s = a * v.rx + c * v.rz; if (s > v.w + 1 || s < -v.w - 1) return false; const t = a * v.ux + c * v.uz; return t < v.up + 2 && t > -v.down - 2; };
    const turnTo = (a, to, k) => { let d = (to - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * Math.min(1, k); };

    /* ---------- traders and boats ---------- */

    const TRIPS = 8, FAR = 700, line = new Float32Array(TRIPS * FAR * 3), tl = new Float32Array(TRIPS), tm = new Int32Array(TRIPS), where = new Float32Array(TRIPS), phaseT = new Uint8Array(TRIPS), wait = new Float32Array(TRIPS), team = new Array(TRIPS).fill(null); let trips = 0, tripKey = ''; const p3 = [0, 0, 0], ON = 0, AWAY = 1, BACK = 2, HERE = 3;
    const lay = (t, pts) => { let l = 0, m = 0; for (const [a, c] of pts) { if (m >= FAR) break; const o = (t * FAR + m) * 3; if (m) l += Math.hypot(a - line[o - 3], c - line[o - 2]); line[o] = a; line[o + 1] = c; line[o + 2] = l; m++; } tm[t] = m; tl[t] = l; };
    const along = (t, d) => { const o = t * FAR * 3; let lo = 0, hi = tm[t] - 1; while (hi - lo > 1) { const c = lo + hi >> 1; if (line[o + c * 3 + 2] <= d) lo = c; else hi = c; } const a = o + lo * 3, c = o + hi * 3, f = Math.max(0, Math.min(1, (d - line[a + 2]) / Math.max(.001, line[c + 2] - line[a + 2]))); p3[0] = line[a] + (line[c] - line[a]) * f; p3[1] = line[a + 1] + (line[c + 1] - line[a + 1]) * f; p3[2] = Math.atan2(line[c] - line[a], line[c + 1] - line[a + 1]); return p3; };
    function outward(q) { const a = ways.x[q], c = ways.z[q], pts = [], [dx, dz] = a < 2 ? [-1, 0] : a > N - 2 ? [1, 0] : c < 2 ? [0, -1] : [0, 1]; for (let k = 1; k < 16; k++) pts.push([a + dx * k * 1.2, c + dz * k * 1.2]); return pts; }
    function traders(s, T, { trade = [], dock, exits }) {
        const key = trade.map(r => `${r.id}${r.way}${r.give}`).join() + exits.join(); const kept = tripKey === key; tripKey = key; trips = 0;
        for (const r of trade.slice(0, TRIPS)) {
            const t = trips, sea = r.way === 'sea' || r.way === 'river', from = r.from; let pts = null; if (sea) pts = dock && sail(dock); else if (exits.length && from) { const e = exits[Math.floor(hash(t, r.salt || 3) * exits.length) % exits.length], m = ways.route(from.node, e, out); if (m > 3) { pts = [[from.dx, from.dz]]; for (let k = 0; k < m; k++) pts.push([ways.x[out[k]], ways.z[out[k]]]); pts.push(...outward(e)); } }
            if (!pts) continue; lay(t, pts); if (!kept) { where[t] = tl[t] * hash(t, 51); phaseT[t] = hash(t, 52) < .5 ? ON : BACK; wait[t] = 0; } where[t] = Math.min(where[t], tl[t]);
            const pulled = { 3: 'wain', 4: 'coach', 5: 'lorry', 6: 'truck' }[Math.min(6, age)]; team[t] = sea ? [[lotFor(r.way === 'river' && age === 4 && has('barge') ? 'barge' : has('ship') ? 'ship' : 'boat', { v: t % 3, age }), 0, 0]] : pulled && has(pulled) && (age !== 5 || s.tech.done.smallengine) ? [[lotFor(pulled, { v: t % 3 }), 0, 0]] : age === 5 && has('wain') ? [[lotFor('wain', { v: t % 3 }), 0, 0]] : age === 1 || !has('donkey') ? [[lotFor(has('trader') ? 'trader' : 'man', { v: t % 3, age: Math.min(2, age) }), 0, 0], [lotFor(has('trader') ? 'trader' : 'man', { v: (t + 1) % 3, age: Math.min(2, age) }), .8, 0]] : [[lotFor('trader', { v: t % 3, age: Math.min(age, 2) }), 0, 0], [lotFor('donkey', { v: t % 3, pack: r.give || 'cloth' }), 1.0, 0], [lotFor('donkey', { v: (t + 1) % 3, pack: r.give || 'cloth' }), 2.1, 0]]; team[t].speed = sea ? 1.5 : age > 5 ? 1.5 : age > 2 ? 1.05 : .85; team[t].sea = sea; team[t].get = r.get; trips++;
        }
    }
    // The way of a boat: over the water from the dock to the edge of the map and on.
    function sail([x0, z0]) {
        const Q = [], from = new Map(), id = (i, j) => j * 1000 + i, start = [Math.round(x0), Math.round(z0)]; let best = null, least = 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = start[0] + i, c = start[1] + j, d = Math.hypot(i, j); if (d < least && deepAt(a, c)) { least = d; best = [a, c]; } } if (!best) return null; Q.push(best); from.set(id(...best), null); let end = null;
        for (let k = 0; k < Q.length && !end; k++) { const [i, j] = Q[k]; if (i <= 0 || j <= 0 || i >= N || j >= N) { end = Q[k]; break; } for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const e = id(i + a, j + c); if (from.has(e) || !deepAt(i + a, j + c)) continue; from.set(e, Q[k]); Q.push([i + a, j + c]); } }
        if (!end) return null; const pts = []; for (let q = end; q; q = from.get(id(...q))) pts.push([q[0], q[1]]); pts.reverse(); for (let k = 0; k < 4; k++) for (let i = 1; i < pts.length - 1; i++) { pts[i][0] = pts[i][0] * .5 + (pts[i - 1][0] + pts[i + 1][0]) / 4; pts[i][1] = pts[i][1] * .5 + (pts[i - 1][1] + pts[i + 1][1]) / 4; } const dx = end[0] <= 0 ? -1 : end[0] >= N ? 1 : 0, dz = dx ? 0 : end[1] <= 0 ? -1 : 1; for (let k = 1; k < 22; k++) pts.push([end[0] + dx * k, end[1] + dz * k]); return pts;
    }
    const deepAt = (a, c) => ground.wet(a, c) && ground.wet(a + .6, c) && ground.wet(a - .6, c) && ground.wet(a, c + .6) && ground.wet(a, c - .6);
    function trade(dt, view) {
        for (let t = 0; t < trips; t++) {
            const v = team[t].speed * dt; if (phaseT[t] === ON) { where[t] += v; if (where[t] >= tl[t]) { phaseT[t] = AWAY; wait[t] = 6 + rnd() * 10; } } else if (phaseT[t] === BACK) { where[t] -= v; if (where[t] <= 0) { phaseT[t] = HERE; wait[t] = 5 + rnd() * 5; f.onback?.(line[t * FAR * 3], line[t * FAR * 3 + 1], team[t].get); } } else if ((wait[t] -= dt) < 0) phaseT[t] = phaseT[t] === AWAY ? BACK : ON; if (phaseT[t] === AWAY) continue;
            const sign = phaseT[t] === ON || phaseT[t] === HERE ? -1 : 1, stand = phaseT[t] === HERE; for (const [l, gap] of team[t]) { const p = along(t, Math.max(0, Math.min(tl[t], where[t] + gap * sign))); if (!seen(view, p[0], p[1])) continue; const sea = team[t].sea; l.add(p[0], sea ? -.2 - ground.uniforms.uLow.value : Math.max(ground.y(p[0], p[1]), -.06), p[1], sign < 0 ? p[2] : p[2] + PI, 1, 1, t * .3 + gap * .1, stand || sea ? 0 : (where[t] * 1.15 + gap * .37) % 1 + .001, own[0], own[1], own[2], -2); }
        }
    }

    /* ---------- once a picture ---------- */

    const own = [1, 1, 1];
    function step(dt, view, speed, now) {
        hour = now.hour; const go = dt * speed; for (const l of lots.values()) l.clear(); for (let i = 0; i < n; i++) {
            const s0 = state[i]; if (s0 === WALK) {
                let left = pace[i] * go, guard = 0; while (left > 0 && guard++ < 6 && state[i] === WALK) {
                    let ax, az; const o = i * LONG, last = at[i] >= long[i]; if (last) { ax = gx[i]; az = gz[i]; } else { const q = trail[o + at[i]]; ax = ways.x[q]; az = ways.z[q]; const p = trail[o + Math.max(0, at[i] - 1)], ex = ax - ways.x[p], ez = az - ways.z[p], e = Math.sqrt(ex * ex + ez * ez); if (e > .01) { const side = .05 + seed[i] * .17; ax -= ez / e * side; az += ex / e * side; } }
                    const dx = ax - x[i], dz = az - z[i], d = Math.sqrt(dx * dx + dz * dz); if (d <= left + .02) { x[i] = ax; z[i] = az; left -= d; if (last) arrive(i); else at[i]++; } else { x[i] += dx / d * left; z[i] += dz / d * left; dir[i] = turnTo(dir[i], Math.atan2(dx, dz), go * 9); left = 0; } if (i >= n) break;
                } if (i >= n) break; phase[i] = (phase[i] + pace[i] * go * 1.18) % 1;
            } else if ((timer[i] -= go) < 0) { if (s0 === HID && asleep(i) && !leaving[i]) timer[i] = 2 + rnd() * 3; else if (s0 === REST && !goal[i] && asleep(i) && !leaving[i]) timer[i] = 5; else next(i); }
            if (glad[i] > 0) glad[i] -= dt; if (state[i] === HID || !lot[i] || !seen(view, x[i], z[i])) continue;
            const work = state[i] === WORK && step1[i] !== 2, sit = state[i] === REST && sits[i], hop = glad[i] > 0 && !now.still ? Math.abs(Math.sin(now.time * 7 + seed[i] * 6)) * .09 : 0, stride = stare ? sit ? -11 : i % 5 === 1 ? -.751 : 0 : glad[i] > 0 ? -((now.time * .9 + seed[i]) % 1 + .001) : state[i] === WALK ? phase[i] + .001 : work ? -((now.time * (.55 + seed[i] * .25) + seed[i]) % 1 + .001) : sit ? -11 : 0;
            const l = lot[i], o = l.slot(), d = l.data; d[o] = x[i]; d[o + 2] = z[i]; ground.lay(d, o); if (d[o + 1] < -.03) d[o + 1] = -.03; d[o + 1] += hop - (sit ? .13 : 0); if (stare) dir[i] = turnTo(dir[i], Math.atan2(stare[0] - x[i], stare[1] - z[i]), dt * 4); d[o + 3] = dir[i]; d[o + 4] = d[o + 5] = 1; d[o + 6] = seed[i]; d[o + 7] = stride; d[o + 8] = tint[i * 3]; d[o + 9] = tint[i * 3 + 1]; d[o + 10] = tint[i * 3 + 2]; d[o + 11] = -2;
        }
        animals(go, view); trade(go, view); for (const l of lots.values()) l.all(); for (const l of beast.values()) l.all();
    }
    // For a scene: all stop and look at one point; or all come out of the houses.
    function rush() { for (let i = 0; i < n; i++) { const p = home[i] || goal[i]; if (leaving[i]) continue; if (state[i] === HID && p) { x[i] = p.dx; z[i] = p.dz; gx[i] = p.dx + (rnd() - .5) * 3.4; gz[i] = p.dz + (rnd() - .5) * 3.4; wear(i, ''); walk(i, p, free(i), gx[i], gz[i], REST); } glad[i] = 1.4 + rnd() * 2; } }
    const f = {
        gaze(p) { stare = p; }, out: rush, group, plan, step, onback: null, get count() { return n; }, colour(r, g, b) { own[0] = r; own[1] = g; own[2] = b; }, come(k) { coming += k; }, cheer(cx, cz, r) { for (let i = 0; i < n; i++) if (Math.hypot(x[i] - cx, z[i] - cz) < r && state[i] !== HID && state[i] !== WALK) glad[i] = 1.8 + rnd(); },
        reset() { first = true; n = 0; tripKey = ''; }, dispose() { for (const l of [...lots.values(), ...beast.values()]) l.dispose(); lots.clear(); beast.clear(); }
    };
    return f;
}
