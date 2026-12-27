// The town as it is seen: land, water, trees, buildings, walls, people, weather, night. It only looks at the state and never changes it.
//
//   const v = createTownView(px)
//   v.show(s, townId)   v.frame(dt, s)   v.news(list)
//   v.pick(x, y) → { place?: id, cell: [x, z] }      v.where({ place } | { cell, size }) → { x, y, on }: just above the middle of its roof. All x, y are css pixels of the canvas
//   v.pan(dx, dy)   v.zoom(factor, x, y)   v.turn(quarters)   v.facing() → quarters turned so far   v.focus({ place } | { kind } | { cell } | { fire: true })   v.inset({ top, right, bottom, left })   v.title(on)
//   v.ghost({ kind, x, z, turn, ok } | null)   v.mark(placeId | null)
//   v.photo(w, h, low) → ImageData: the whole town on an evening like this one, w × h dots; `low` is the part at the bottom that words will cover
//   v.force: { hour, season, part, snow, rain, snowing } holds the light still, for pictures and tests      v.stats
import * as THREE from '../lib/three.js';
import { BUILDS, EVENTS } from '../data/index.js';
import { DANGERS } from '../data/dangers.js';
import { KIND, N, land } from '../sim/land.js';
import { output, siteProblem, usable } from '../sim/town.js';
import { hash } from '../sim/rng.js';
import { lookOf, wallOf } from '../data/homelands.js';
import { Lot, has, lotsOf, model } from './stock.js';
import { thumbsOf } from './thumbs.js';
import { treesOf, underOf } from './models/nature.js';
import { inAmericas } from '../data/earth.js';
import { OUT, createGround } from './ground.js';
import { createRails } from './rails.js';
import { createFarBank } from './farbank.js';
import { createTraffic } from './traffic.js';
import { M, createWays } from './ways.js';
import { createLight, hourAt } from './light.js';
import { createFolk } from './folk.js';
import { createFx } from './fx.js';
import { createScenes } from './scenes.js';
import { clamp, mix, still as quiet } from './maths.js';
import { keptLook, print as keptPrint, standing } from './keeps.js';

const Q = Math.PI / 2, HUB = 36, PITCH = .5236, ease = k => k * k * (3 - 2 * k);
const LOOSE = { shelter: 1, tent: 1, knapper: 1, rack: 1, pit: 1, healer: 1, woodcamp: 1, tradestones: 1 };                       // stand a little crooked, as people put them
const OPEN = { farm: 1, herds: 1 }, ROUND = { wood: 1, stone: 1, metal: 1, kiln: 1, tools: 1, ember: 1, bake: 1, hearth: 1, watch: 1 }, INSIDE = { learn: 1, weave: 1, faith: 1, health: 1, guard: 1, market: 0 }; // where one works: in it, round it, behind its door
const RING = { fence: ['fence_wall', 'fence_tower', 'fence_gate'], citywall: ['wall_mud', 'tower_mud', 'gate_mud'], stonewall: ['stone_wall', 'stone_tower', 'stone_gate'], starfort: ['star_wall', 'star_tower', 'star_gate'] };
const GREEN = { pine: 1, palmtree: 1, cypress: 1, olive: 1, jungle: 1, acacia: 1, cactus: 1, tamarisk: 1, thornbush: 1, rock: 1, stump: 1, deadtree: 1, reeds: 1 };          // look the same all year
const CROPS = ['wheat', 'wheat', 'greens', 'wheat', 'flax'];

export function createTownView(px) {
    const scene = new THREE.Scene(); scene.userData.sort = false; const solid = px.solid(), low = px.solid(); low.userData.shade = null; // low things cast no shadow: it would cost more than it shows
    const ground = createGround(px), ways = createWays(), light = createLight(px), folk = createFolk(px, solid, { ground, ways }), traffic = createTraffic(solid, { ground, ways }), fx = createFx(px), rails = createRails(solid, { ground, fx }), town = new THREE.Group(), wood = new THREE.Group(); for (const o of [town, folk.group, traffic.group, rails.group, wood, ground.mesh, ground.water, fx.group]) scene.add(o);
    const far = createFarBank(px, solid, { ground, ways }); scene.add(far.group);
    const lots = new Map(), kept = new Map(), info = new Map(), trees = [], woods = { n: 0, x: [], y: [], z: [], leafy: [] }, treeLots = new Map(), team = [.3, .62, .95], jobs = [], lampList = []; let lampN = 0, s = null, T = null, L = null, rev = -1, tick = -1, layout = 0, busy = 0, rises = [], ring = null, clock = 0, rate = 1, since = 0, seasonAt = -1, cropAt = -1, makers = [], turnOf = 0, signAt = 0, colour = '', planAt = 0, planDue = false, laid = false, sky = 0;
    const view = { x: 0, y: 0, z: 0, rx: 1, rz: 0, ux: 0, uy: 0, uz: 0, w: 0, up: 0, down: 0 }, culled = { x: 1e9, z: 0, zoom: 0, turn: 0, w: 0, h: 0 }, C = { x: HUB, z: HUB, zoom: 14, turn: .5 }; let turnTo = .5, glide = null, title = false, inset = { top: 0, right: 0, bottom: 0, left: 0 }, ghost = null, marked = null;

    /* ---------- drawing lists ---------- */

    const lot = lotsOf(town, solid, lots, 4), every = fn => { for (const l of lots.values()) fn(l); for (const l of kept.values()) fn(l); for (const l of treeLots.values()) fn(l); }, cullOne = l => l.cull(view); // `kept`: bridges and small houses, which only change with the ways
    const treeLot = (name, v, q, small) => { const key = `${name}${v}${q}${T.body}`; let l = treeLots.get(key); if (!l) { l = new Lot(model(name, { v, season: q, ...on() }), small ? low : solid, 16); treeLots.set(key, l); wood.add(l.mesh); } return l; };
    const put = (name, args, q, built, lit) => { const l = lot(name, args); return [l, l.add(q.x, q.y, q.z, q.turn * Q, 1, built, q.seed, 0, team[0], team[1], team[2], lit)]; };

    /* ---------- where things stand and which way they look ---------- */

    const wet = (x, z) => { const i = Math.floor(x), j = Math.floor(z); if (i < 0 || j < 0 || i >= N || j >= N) return false; const k = L.kind[j * N + i]; return k === KIND.water || k === KIND.deep; };
    function facing(kind, x, z, extra = 0) {
        const B = BUILDS[kind], [w, d] = B.size; let t = 0; if (B.shore) { let best = -1; for (let a = 0; a < 4; a++) { const dx = [0, 1, 0, -1][a], dz = [1, 0, -1, 0][a]; let n = a % 2 && w !== d ? -.8 : 0; for (let r = 0; r < 3; r++) for (let i = -1; i < 2; i++) { const u = x + w / 2 + dx * (w / 2 + r + .5) + dz * i, v = z + d / 2 + dz * (d / 2 + r + .5) + dx * i; if (wet(u, v)) n += 1 - r * .2; } if (n > best) { best = n; t = a; } } } // to the water
        else if (w === d && !B.wild && B.line !== 'hearth') { const u = HUB - x - w / 2, v = HUB - z - d / 2; t = u > 0 && v > 0 ? (u > v ? 1 : 0) : u > 0 ? 1 : v > 0 ? 0 : hash(x, z, 5) < .5 ? 1 : 0; } // doors are seen from where we look, and look at the fire when they can
        return t + extra + (LOOSE[kind] ? (hash(x, z, 9) - .5) * .5 : 0);
    }
    function describe(p) {
        const B = BUILDS[p.kind], [w, d] = B.ring ? [1, 1] : B.size, x = B.ring ? HUB : p.x + w / 2, z = B.ring ? HUB : p.z + d / 2, v = Math.floor(hash(p.id, p.x, 3) * 3), q = { p, B, id: p.id, kind: p.kind, w, d, x, z, v, seed: hash(p.id, 7), turn: facing(p.kind, p.x, p.z, p.turn || 0) };
        let y = 0; for (const [a, b] of [[0, 0], [.4, .4], [-.4, .4], [.4, -.4], [-.4, -.4]]) y += ground.before(x + a * w, z + b * d) / 5; q.y = B.shore && y < .3 ? Math.max(-.06, Math.min(y, .1)) : Math.max(y, B.wild ? -.04 : .02); return q;
    }
    const on = () => T.body === 'earth' ? {} : { on: T.body }; // which world it stands on: other dust, other rocks
    const shapeOf = (kind, v) => { const B = BUILDS[kind], q = light.now.season, own = T.id ? null : lookOf(s.world?.home, kind); if (own) return [own[0], { v, ...own[1] }]; if (B.line === 'farm' && B.age > 2 && has(kind)) return [kind, { v, step: cropAt }]; if (B.line === 'farm' && kind !== 'garden' && has('crop') && B.age < 5) return ['crop', { kind: CROPS[(v + turnOf) % 5], step: cropAt, w: B.size[0] - .3, d: B.size[1] - .3 }]; if (kind === 'berries') return ['berries', { season: q }]; if (kind === 'herd') return ['herd', { empty: 1 }]; if (B.look) return [B.look[0], { v, ...B.look[1], ...on() }]; return [kind, { v, ...on() }]; };
    const shape = q => { if (q.keep) return keptLook(q, light.now.season); turnOf = q.id; return scenes.dream.get(q.id) || shapeOf(q.kind, q.v); };
    function spotAt(q, at, out = []) { const a = q.turn * Q, c = Math.cos(a), i = Math.sin(a); out[0] = q.x + c * at[0] + i * at[2]; out[1] = q.y + at[1]; out[2] = q.z - i * at[0] + c * at[2]; return out; }

    /* ---------- the plan of the town, one step in each picture ---------- */

    function survey() {
        info.clear(); const old = ring; ring = null; for (const p of T.places) { if (p.hidden) continue; const q = describe(p); if (q.B.ring) { ring = q; if (old?.id === p.id) { q.pieces = old.pieces; q.gates = old.gates; q.r = old.r; } continue; } info.set(p.id, q); } for (const q of standing(s, T, ground)) info.set(q.id, q);
        const flat = []; for (const q of info.values()) if (!q.B.shore) flat.push({ x0: q.x - q.w / 2, z0: q.z - q.d / 2, x1: q.x + q.w / 2, z1: q.z + q.d / 2, y: q.y }); far.plan(s, T); flat.push(...far.flat); ground.level(flat); houses(); if (marked !== null) mark(marked);
    }
    function houses() {
        for (const l of lots.values()) l.clear(); rises = []; for (const q of info.values()) {
            const p = q.p, B = q.B, [name, args] = shape(q), m = model(name, args), lit = B.homes ? .75 + q.seed * .25 : B.light ? .8 : .2; q.h = m.size[1]; q.m = m;
            if (p.built < 1) { const [l, i] = put(name, args, q, -.05, 0); rises.push({ q, l, i, h: q.h }); round(q, q.h); } else if (p.next) { turnOf = q.id; const [n2, a2] = shapeOf(p.next.kind, q.v), h = Math.max(q.h, model(n2, a2).size[1]), old = put(name, args, q, 1, lit), fresh = put(n2, a2, q, -.05, 0); rises.push({ q, l: fresh[0], i: fresh[1], l0: old[0], i0: old[1], h }); round(q, h); q.h = h; } else put(name, args, q, 1, lit);
        } walls(); lamps(); culled.x = 1e9; grow();
    }
    function round(q, h) { const B = q.B; if (B.line !== 'farm' && h > .5) put('scaffold', { w: q.w - .1, d: q.d - .1, h: Math.min(6, Math.max(.8, Math.round(h * 2.2) / 2)) }, { ...q, turn: Math.round(q.turn) }, 1, 0); const at = spotAt(q, [q.w / 2 + .15, 0, q.d / 2 + .1]); if (!wet(at[0], at[2])) lot('supplies', { v: q.v }).add(at[0], ground.y(at[0], at[2]), at[2], q.seed * 6, 1, 1, q.seed, 0, 1, 1, 1, 0); }
    // Buildings rise and change while we look.
    function grow() {
        for (const r of rises) { const p = r.q.p, k = p.built < 1 ? p.built : p.next?.done || 0, h = Math.max(.04, k * r.h), was = r.l.data[r.i * 12 + 5]; if (Math.abs(was + h) < .015) continue; r.l.set(r.i, 5, -h); r.l.cull(view); if (r.l0) { r.l0.set(r.i0, 5, 1 + h); r.l0.cull(view); } }
        if (ring && (ring.p.built < 1 || ring.p.next) && ring.lots) { const k = ring.p.built < 1 ? ring.p.built : ring.p.next.done, n = Math.floor(k * ring.pieces.length * 5); if (n !== ring.shown) { ring.shown = n; for (const q of ring.lots) q.clear(); walls(); for (const q of ring.lots) q.cull(view); } }
    }

    // The wall follows the houses: how far they reach in every direction, a little more, and rounded. Fields stay outside.
    function outline() {
        const n = 120, need = new Float32Array(n).fill(6.4), r = new Float32Array(n), cut = []; for (const q of info.values()) { const far = Math.hypot(q.x - HUB, q.z - HUB), out = q.B.wild || q.B.on || q.B.shore || OPEN[q.B.line] || far > 21, b = out ? .5 : 1.2, pts = []; for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) pts.push([q.x - HUB + a * (q.w / 2 + b), q.z - HUB + c * (q.d / 2 + b)]); if (out) { cut.push(q); continue; } for (let i = 0; i < n; i++) { const u = Math.cos(i / n * 6.2832), v = Math.sin(i / n * 6.2832); for (const [a, c] of pts) { const on = a * u + c * v; if (on > 0 && Math.abs(a * v - c * u) < 1.1) need[i] = Math.max(need[i], on); } } }
        for (let i = 0; i < n; i++) { let v = 0; for (let k = -4; k <= 4; k++) v = Math.max(v, need[(i + k + n) % n] - Math.abs(k) * .12); r[i] = v; } const soft = m => { for (let k = 0; k < m; k++) { const a = r.slice(); for (let i = 0; i < n; i++) r[i] = Math.max(need[i], a[i] * .5 + (a[(i + 1) % n] + a[(i + n - 1) % n]) * .25); } }; soft(9);
        for (let i = 0; i < n; i++) { const u = Math.cos(i / n * 6.2832), v = Math.sin(i / n * 6.2832); for (const q of cut) { let near = 1e9, far = 0; for (let k = 5; k < 30; k += .25) if (Math.abs(HUB + u * k - q.x) < q.w / 2 + .7 && Math.abs(HUB + v * k - q.z) < q.d / 2 + .7) { near = Math.min(near, k); far = k; } if (r[i] > near - .1 && r[i] < far + .1) r[i] = near > need[i] ? near : far; } } soft(2);
        const pts = [], len = [0]; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; pts.push([HUB + Math.cos(a) * r[i % n], HUB + Math.sin(a) * r[i % n]]); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
        const many = Math.round(len[n]), step = len[n] / many, out = []; let k = 0; for (let i = 0; i < many; i++) { const at = (i + .5) * step; while (len[k + 1] < at) k++; const f = (at - len[k]) / (len[k + 1] - len[k]), x = mix(pts[k][0], pts[k + 1][0], f), z = mix(pts[k][1], pts[k + 1][1], f), dx = pts[k + 1][0] - pts[k][0], dz = pts[k + 1][1] - pts[k][1]; out.push({ x, z, a: Math.atan2(dz, -dx), size: step, what: 0 }); }
        for (const o of out) { if (ground.before(o.x, o.z) < -.1) o.what = -1; for (const q of info.values()) if (Math.abs(o.x - q.x) < q.w / 2 + .1 && Math.abs(o.z - q.z) < q.d / 2 + .1) o.what = -1; if (far.flat.some(b => o.x > b.x0 - .5 && o.x < b.x1 + .5 && o.z > b.z0 - .5 && o.z < b.z1 + .5)) o.what = -1; } ring.pieces = out; ring.r = r;
    }
    const inRing = (x, z, more = 0) => { if (!ring?.r) return false; const a = Math.atan2(z - HUB, x - HUB) / 6.2832 * 120; return Math.hypot(x - HUB, z - HUB) < ring.r[(Math.floor(a) + 120) % 120] + more; };
    function gates() { // where the ways go through
        const P = ring.pieces, n = P.length, found = []; for (let i = 0; i < n; i++) { if (P[i].what < 0) continue; let k = 0; const a = Math.floor(P[i].x * 2), b = Math.floor(P[i].z * 2); for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) k = Math.max(k, ways.used[(b + v) * M + a + u] || 0); if (k > 0) found.push([k, i]); } found.sort((a, b) => b[0] - a[0]);
        const G = []; for (const [, i] of found) { if (G.length > 3) break; if ([-1, 0, 1].some(k => P[(i + k + n) % n].what < 0) || G.some(g => Math.min(Math.abs(g - i), n - Math.abs(g - i)) < 9)) continue; G.push(i); } if (!G.length) { const i = P.findIndex((p, i) => p.what === 0 && P[(i + 1) % n].what === 0 && P[(i + n - 1) % n].what === 0); if (i >= 0) G.push(i); }
        for (const i of G) { P[i].what = 2; P[(i + 1) % n].what = P[(i + n - 1) % n].what = -2; } for (let i = 0, run = 5; i < n; i++, run++) { const o = P[i]; if (o.what === 0 && (run > 10 && P[(i + 1) % n].what === 0 || P[(i + 1) % n].what === -1 || P[(i + n - 1) % n].what === -1)) { o.what = 1; run = 0; } else if (o.what === 2) run = 4; } ring.gates = G.map(i => [P[i].x, P[i].z]); return ring.gates;
    }
    function walls() {
        if (!ring?.pieces) return; const p = ring.p, rings = kind => wallOf(s.world?.home, kind) || RING[kind] || RING.stonewall, now = rings(p.kind), then = p.next && rings(p.next.kind), P = ring.pieces, done = (p.built < 1 ? p.built : p.next ? p.next.done : 1) * P.length; ring.lots ||= new Set(); let i = 0; for (const o of P) {
            const k = done - i++; if (o.what < 0) continue; let set = now, up = 1; if (p.built < 1) { if (k <= 0) continue; up = k < 1 ? -k * 2.5 : 1; } else if (then && k > 0) { set = then; up = k < 1 ? -k * 2.5 : 1; } const l = lot(set[o.what], { v: set === RING.fence && o.what === 0 ? i % 3 : 0 }); ring.lots.add(l); l.add(o.x, Math.max(ground.y(o.x, o.z), -.05), o.z, o.a, o.what ? 1 : o.size * 1.02, up, hash(i, 4), 0, team[0], team[1], team[2], .4);
        }
    }
    const busyness = q => .06 + q.p.work * .07 + (q.B.homes || 0) * .025 + (q.B.stores ? .2 : 0) + (q.B.line === 'market' ? .25 : 0);
    function door(q) { // the point in front of a place where people stop
        if (q.B.line === 'hearth') { const hub = q.m.spots.find(o => o.name === 'hub'); return hub ? spotAt(q, [0, 0, q.kind === 'campfire' ? 1.7 : q.d / 2 + .5]) : [q.x, 0, q.z + q.d / 2 + .5]; } const at = q.m.spots.find(o => o.name === 'door'); if (at) return spotAt(q, [at.at[0], 0, at.at[2] + .42]);
        if (q.B.wild || OPEN[q.B.line]) { const dx = HUB - q.x, dz = HUB - q.z, k = Math.min(q.w / 2 / Math.max(.01, Math.abs(dx)), q.d / 2 / Math.max(.01, Math.abs(dz))); return [q.x + dx * k * .9, 0, q.z + dz * k * .9]; } return spotAt(q, [0, 0, (Math.round(q.turn) % 2 ? q.w : q.d) / 2 + .35]);
    }
    let hearth = null; function* net(pass) {
        const blocks = [], slow = [], doors = []; hearth = null; for (const q of info.values()) { const b = { x0: q.x - q.w / 2, z0: q.z - q.d / 2, x1: q.x + q.w / 2, z1: q.z + q.d / 2 }; if (q.B.line === 'hearth') hearth ||= q; if (q.B.wild || OPEN[q.B.line] || q.kind === 'campfire' || q.B.line === 'market') slow.push({ ...b, k: q.kind === 'campfire' ? .2 : 3 }); else blocks.push(b); const at = door(q); q.door = at; if (q.B.shore && wet(at[0], at[2])) { q.door = spotAt(q, [0, 0, -(Math.round(q.turn) % 2 ? q.w : q.d) / 2 - .4]); } if (q.B.line !== 'hearth' && (!q.B.wild || q.p.work)) doors.push([q.door[0], q.door[2], busyness(q)]); } blocks.push(...far.flat);
        const hub = hearth ? [hearth.door[0], hearth.door[2]] : [HUB, HUB]; yield* ways.planned({ blocks, slow, hub, doors, wall: pass ? ring.pieces.filter(o => o.what > -1 || o.what === -2).map(o => [o.x, o.z]) : null, gates: pass ? ring.gates : [] }); for (const q of info.values()) { const n = ways.node(q.door[0], q.door[2]), x = ways.x[n], z = ways.z[n]; if (Math.abs(x - q.door[0]) > .55 || Math.abs(z - q.door[2]) > .55) q.door = [x, 0, z]; }
    }
    const TOO = [0, 0, 0]; function* clearing() { // which trees must go, what is worn, and small houses in the gaps of a later town
        { const all = [...info.values()]; rails.plan(s, T, all.filter(q => q.B.line === 'rail' && q.p.built >= 1 && q.kind !== 'airport'), all, L); } for (const l of kept.values()) l.clear(); for (const b of ways.bridges) lot('bridge', { v: s.age > 3 ? 2 : s.age > 1 ? 1 : 0 }, kept).add(b.x, .02, b.z, b.turn * Q, 1.02, 1, 0, 0, 1, 1, 1, 0); houseRow(); for (const l of kept.values()) l.cull(view); yield;
        const near = [...info.values()], cut = near.filter(q => q.B.line === 'wood'), share = Math.min(.5, (s.tally['made.wood'] || 0) / 2600); woods.n = 0; const free = new Uint8Array(N * N); for (const q of near) { const m = q.B.wild ? .4 : .75; for (let j = Math.floor(q.z - q.d / 2 - m); j <= q.z + q.d / 2 + m; j++) for (let i = Math.floor(q.x - q.w / 2 - m); i <= q.x + q.w / 2 + m; i++) if (i >= 0 && j >= 0 && i < N && j < N) free[j * N + i] = 1; }
        for (const t of trees) { t.gone = 0; const { x, z } = t; t.y = ground.y(x, z); if (t.far) continue; const c = Math.floor(z) * N + Math.floor(x), w = ways.used[Math.floor(z * 2) * M + Math.floor(x * 2)]; if (free[c] || w > 0 || Math.hypot(x - HUB, z - HUB) < 4.6 || rails.near(x, z) || far.near(x, z)) t.gone = 1; else if (inRing(x, z, t.low ? .4 : 1.6) && (!t.low || t.luck < .5)) t.gone = 1; else if (!t.low) { for (const q of cut) { const d = Math.hypot(q.x - x, q.z - z); if (d < 9 && t.luck < share * (1.25 - d / 9) * 1.4) { t.gone = 2; break; } } }
            if (!t.gone && !t.low && woods.n < 260 && Math.hypot(x - HUB, z - HUB) < 17) { woods.x[woods.n] = x; woods.y[woods.n] = t.y; woods.z[woods.n] = z; woods.leafy[woods.n++] = !GREEN[t.name]; } } fx.trees(woods); yield; plant(true); yield;
        ground.pave(s.age < 3 ? 0 : s.age < 5 ? 1 : s.age < 6 ? 2 : 3); yield* ground.wear(function* (dab) {
            for (const q of near) { if (q.B.wild) { dab(q.x, q.z, 1.0, .4); continue; } if (OPEN[q.B.line]) { for (let k = 0; k < 8; k++) dab(q.x + Math.cos(k * .785) * q.w * .5, q.z + Math.sin(k * .785) * q.d * .5, .5, .45); continue; } const a = q.B.line === 'hearth' ? .95 : s.age > 1 ? .74 : .62; dab(q.x, q.z, Math.max(q.w, q.d) * a, .8); if (q.w !== q.d) { const e = Math.abs(q.w - q.d) / 2; dab(q.x + (q.w > q.d ? e : 0), q.z + (q.d > q.w ? e : 0), Math.min(q.w, q.d) * .8, .8); dab(q.x - (q.w > q.d ? e : 0), q.z - (q.d > q.w ? e : 0), Math.min(q.w, q.d) * .8, .8); } if (q.door) dab(q.door[0], q.door[2], .8, .85); }
            yield; for (let i = 0; i < M * M; i++) { const u = ways.used[i]; if (i % 4000 === 0) yield; if (u > 0) dab(ways.x[i], ways.z[i], .34 + Math.min(1, u) * .62, .5 + Math.min(1, u * 2.2) * .5); } if (ring?.pieces && ring.p.built >= 1) for (const o of ring.pieces) if (o.what >= 0) dab(o.x, o.z, .7, .52); yield; for (const t of trees) if (!t.low && !t.far && t.gone !== 1) dab.shade(t.x, t.z, 1.5, t.gone ? .3 : .55); far.wear(dab);
        }, !laid); laid = true;
    }
    const rows = []; function houseRow() {
        rows.length = 0; if (s.age < 3 || T.body !== 'earth' ) return; const cottage = `cottage${s.age}`; const taken = new Uint8Array(N * N), full = (x, z) => { if (rails.near(x + .4, z + .4) || rails.near(x + 1.6, z + 1.6)) return true; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const c = (z + j) * N + x + i; if (taken[c] || L.kind[c] === KIND.water || L.kind[c] === KIND.deep || L.kind[c] === KIND.shore || L.steep(x + i, z + j) > .9) return true; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) if (ways.used[((z + j) * 2 + b) * M + (x + i) * 2 + a] > 0) return true; } return false; };
        for (const q of info.values()) for (let j = Math.floor(q.z - q.d / 2); j < q.z + q.d / 2; j++) for (let i = Math.floor(q.x - q.w / 2); i < q.x + q.w / 2; i++) if (i >= 0 && j >= 0 && i < N && j < N) taken[j * N + i] = 1; const want = Math.min(64, Math.round((s.age - 2) * 12 + T.people * .25)), all = []; for (let z = 14; z < 57; z++) for (let x = 14; x < 57; x++) { const d = Math.hypot(x + 1 - HUB, z + 1 - HUB); if (d < 5 || d > 21 || ring?.r && !inRing(x + 1, z + 1, -1.6)) continue; let near = 0; for (let k = 0; k < 8; k++) if (ways.used[Math.floor((z + 1 + Math.sin(k * .785) * 1.7) * 2) * M + Math.floor((x + 1 + Math.cos(k * .785) * 1.7) * 2)] > 0) near = 1; if (near) all.push([d + hash(x, z, 31) * 3, x, z]); } all.sort((a, b) => a[0] - b[0]);
        for (const [, x, z] of all) { if (rows.length >= want) break; if (full(x, z)) continue; for (let j = -0; j < 2; j++) for (let i = 0; i < 2; i++) taken[(z + j) * N + x + i] = 1; rows.push([x + 1, z + 1]); } for (const [x, z] of rows) { const v = Math.floor(hash(x, z, 3) * 3), l = lot(cottage, { v, age: s.age }, kept); l.add(x, ground.y(x, z), z, (x > HUB ? 0 : 1) * Q, 1, 1, hash(x, z, 8), 0, team[0], team[1], team[2], .5); }
    }
    const going = r => !r.closed && (r.state || 'running') === 'running'; function people() {
        const list = [], trade = []; for (const q of info.values()) { const { p, B } = q; if (!q.door) q.door = door(q); const at = q.door, made = B.makes ? Object.keys(B.makes)[0] : null; list.push({ id: p.id, kind: p.kind, line: B.line, wild: !!B.wild, x: q.x, z: q.z, w: q.w, d: q.d, node: ways.node(at[0], at[2]), dx: at[0], dz: at[2], work: p.closed ? 0 : p.work, homes: p.built >= 1 ? B.homes || 0 : 0, good: p.built >= 1 ? made : null, open: B.wild || OPEN[B.line] ? 1 : ROUND[B.line] ? 2 : 0, inside: INSIDE[B.line] ? 1 : 0, store: !!B.stores || B.line === 'hearth', site: p.built < 1 || !!p.next }); }
        const by = k => list.find(o => o.line === k && !o.site), from = by('carts') || by('market') || by('hearth'), quay = [...info.values()].find(q => q.B.line === 'harbour' && q.p.built >= 1); for (const r of s.routes || []) if (T.id === 0 && going(r) && !['rail', 'air', 'space'].includes(r.way)) trade.push({ id: r.id, way: r.way, give: r.give, get: r.get, from, salt: r.id });
        const at = hearth ? hearth.kind === 'campfire' ? [hearth.x, hearth.z, 1.35] : [hearth.door[0], hearth.door[2] + .6, 1.5] : [HUB, HUB, 1.3]; folk.plan(s, T, list, { fire: at, trade, dock: quay && (() => { const o = spotAt(quay, [0, 0, 2.4]); return [o[0], o[2]]; })(), exits: ways.exits.slice(0, 3) }); traffic.plan(s, T, list);
        makers = list.filter(o => o.work && o.good).map(o => info.get(o.id));
    }
    function lamps() {
        lampN = 0; const smoke = [], add = (x, y, z, r, k, seed) => { const i = lampN++ * 6; lampList[i] = x; lampList[i + 1] = y; lampList[i + 2] = z; lampList[i + 3] = r; lampList[i + 4] = k; lampList[i + 5] = seed; }; for (const q of info.values()) { if (q.p.built < 1) continue; const { p, B } = q, on = B.slots ? Math.min(1, p.work / Math.max(1, B.slots * .5)) * (p.fed ?? 1) : 1; for (const o of q.m.spots) { const at = spotAt(q, o.at, TOO); if (o.r) add(at[0], at[1], at[2], o.r, o.name === 'fire' ? 1 : o.cool ? 2 : o.pink ? 3 : 0, q.seed); else if (o.name === 'smoke' && on > .1) smoke.push({ id: `${p.id}${o.at}`, x: at[0], y: at[1], z: at[2], small: !!o.small, house: !!B.homes && B.line === 'home', dark: B.line === 'metal' || B.line === 'kiln', steam: !!o.steam, k: on }); } }
        if (ring?.pieces && ring.p.built >= 1) for (const o of ring.pieces) if (o.what === 2) add(o.x + Math.sin(o.a) * .8, ground.y(o.x, o.z) + 1.1, o.z + Math.cos(o.a) * .8, 3.6, 0, .5); far.lamps(add, smoke); fx.smoke(smoke);
    }

    /* ---------- trees ---------- */

    // Palms stand where their feet are wet, even in the desert.
    const damp = (i, j) => { for (let b = -4; b < 5; b += 2) for (let a = -4; a < 5; a += 2) { const k = L.kind[Math.min(N - 1, Math.max(0, j + b)) * N + Math.min(N - 1, Math.max(0, i + a))]; if (k === KIND.water || k === KIND.shore) return true; } return false; };
    function forest() {
        trees.length = 0; const west = inAmericas(s.world?.home), C1 = treesOf(T.site?.climate, west), U1 = underOf(T.site?.climate, west), earth = T.body === 'earth', seed = T.seed, back = i => i < 0 ? -1 - i : i >= N ? 2 * N - 1 - i : i, reach = earth ? 24 : 20;
        for (let j = -reach; j < N + reach; j++) for (let i = -reach; i < N + reach; i++) {
            const far = i < 0 || j < 0 || i >= N || j >= N, c = back(j) * N + back(i), k = L.kind[c], t = L.tree[c], r = hash(i, j, seed + 81), x = i + .16 + hash(i, j, seed + 82) * .68, z = j + .16 + hash(i, j, seed + 83) * .68, sea = far && earth && ground.y(x, z) < .03; if (sea) continue; const add = (name, low, v, size) => trees.push({ x, z, y: 0, name, v, low, far, size, turn: hash(i, j, seed + 84) * 6.28, luck: hash(i, j, seed + 85), off: hash(i, j, seed + 86) * .5, gone: 0, hide: false, q: -1 });
            if (!earth) { if (r < .035) add('rock', 1, Math.floor(r * 80) % 3, .5 + r * 14); continue; } if (t) { if (far && r > .8) continue; const list = C1[t === 3 && T.site.climate === 'desert' && !damp(i, j) ? 4 : t] || C1[1], name = list[Math.floor(hash(i, j, seed + 87) * list.length)]; add(name, name === 'bush' ? 1 : 0, Math.floor(hash(i, j, seed + 88) * 3), .82 + hash(i, j, seed + 89) * .42); continue; }
            if (far) continue; if (k === KIND.shore && r < .30 && ground.before(x, z) < .0 && ground.before(x, z) > -.32 || k === KIND.water && r < .16 && ground.before(x, z) > -.42) { add('reeds', 1, r < .15 ? 0 : 1, .85 + r); continue; } if (k === KIND.water || k === KIND.deep || k === KIND.shore) continue; const wild = hash(Math.floor(i / 3), Math.floor(j / 3), seed + 90); if (r < (k === KIND.rock ? .16 : wild < .3 ? .26 : .06)) add(k === KIND.rock ? 'rock' : U1[Math.floor(hash(i, j, seed + 91) * U1.length)], 1, Math.floor(r * 971) % 3, .75 + hash(i, j, seed + 92) * .5);
        }
    }
    // Leaves turn tree by tree; so this is looked at every other second while a season begins.
    function plant(force) {
        const y = light.now.year, step = Math.floor(y * 30); if (!force && step === seasonAt) return; seasonAt = step; let any = force; for (const t of trees) { const q = GREEN[t.name] ? 1 : Math.floor(y + 4 - t.off * .8) % 4; if (q !== t.q) { t.q = q; any = true; } } if (!any) return; for (const l of treeLots.values()) l.clear(); const stump = has('stump');
        for (const t of trees) { if (t.gone === 1 || t.hide) continue; if (t.gone === 2) { if (stump && t.luck * 7 % 1 < .5) treeLot('stump', t.v, 1, 1).add(t.x, t.y, t.z, t.turn, .8, 1, t.luck, 0, 1, 1, 1, 0); continue; } treeLot(t.name, t.v, t.q, t.low).add(t.x, t.y, t.z, t.turn, t.size, 1, t.luck, 0, 1, 1, 1, 0); } for (const l of treeLots.values()) l.cull(view);
    }

    /* ---------- following the rules ---------- */

    const print = (h, v) => Math.imul(h ^ v, 16777619) >>> 0; function look() {
        let a = 2166136261, b = a; for (const p of T.places) { a = print(print(print(a, p.id * 4096 + p.x), p.z * 64 + (p.turn || 0) * 8 + (p.built >= 1 ? 4 : 0) + (p.next ? 2 : 0) + (p.hidden ? 1 : 0)), p.kind.length * 31 + p.kind.charCodeAt(0) + p.kind.charCodeAt(p.kind.length - 1) * 7); b = print(b, p.work * 4 + (p.closed ? 1 : 0) + ((p.fed ?? 1) > .4 ? 2 : 0)); } b = print(b, T.people); for (const r of s.routes || []) b = print(b, (r.id | 0) * 9 + (going(r) ? 0 : 1)); a = print(a, s.age * 977 + far.key(s, T) * 16); a = print(a, keptPrint(s, T)); return [a, b];
    }
    function sync() {
        if (s.rev === rev && s.t === tick) return; rev = s.rev; tick = s.t; if (s.colour !== colour) { colour = s.colour; const h = parseInt(colour.slice(1), 16); team[0] = (h >> 16) / 255; team[1] = (h >> 8 & 255) / 255; team[2] = (h & 255) / 255; folk.colour(...team); fx.colour(...team); layout = 0; }
        const [a, b] = look(); if (a !== layout) { layout = a; busy = b; plan(); } else if (b !== busy) { busy = b; planDue = true; }
    }
    function plan() { jobs.length = 0; jobs.push(survey, () => net(0)); if (T.places.some(p => BUILDS[p.kind].ring && !p.hidden)) jobs.push(() => { outline(); gates(); }, () => net(1), houses); jobs.push(clearing, people, lamps); }
    // The plan is made in small pieces: no picture waits for it longer than a few thousandths of a second.
    function toil(most) { const t = performance.now(); while (jobs.length) { const j = jobs[0]; if (typeof j === 'function') { jobs.shift(); const r = j(); if (r?.next) jobs.unshift(r); } else if (j.next().done) jobs.shift(); if (performance.now() - t > most) break; } }
    function show(state, id = 0) {
        if (state === s && T && T === state.towns[id] && laid) { tick = -1; clock = s.t; since = 0; sync(); return; } // back from another picture: all is still there
        scenes.clear(); s = state; T = s.towns[id] || s.towns[0]; L = land(T); thumbsOf(s.world?.home); traffic.clear(); rails.clear(); rev = tick = -1; layout = busy = 0; laid = false; clock = s.t; since = 0; seasonAt = cropAt = -1; ghost = ring = null; marked = null; colour = ''; light.reset(); light.step(0, s, T, clock); crops(); setGhost(null); far.show(s, T); ground.set(L, T); ways.set(L); forest(); folk.reset(); fx.clear(); camera(0, true); sync(); toil(1e9); every(cullOne);
    }
    // Sown in spring, high in summer, cut in autumn.
    const crops = () => { const y = light.now.year, k = y < .25 ? 0 : y < .6 ? 1 : y < 1.35 ? 2 : y < 2.3 ? 3 : y < 3 ? 4 : light.now.snow > .3 ? 4 : 0; if (k === cropAt) return false; cropAt = k; return true; };

    /* ---------- camera ---------- */

    // The zoom counts in dots of the design, and so do the sizes here; the picture may have finer ones (px.scale).
    const wide = () => px.width / px.scale, high = () => px.height / px.scale, square = () => px.dot * px.scale * C.zoom /* css pixels to one square of the ground */, shift = [0, 0], over = (dx, dy, out = shift) => { const a = C.turn * Q, c = Math.cos(a), i = Math.sin(a), k = square(), u = dx / k, v = dy / k / Math.sin(PITCH); out[0] = c * u + i * v; out[1] = -i * u + c * v; return out; };
    const least = () => Math.max(6.5, high() / 86, wide() / 80), MOST = 40, usual = () => clamp(Math.min(wide() / (wide() < high() ? 19 : 25), high() / 17), 11, 18);
    const hold = () => { C.zoom = clamp(C.zoom, least(), MOST); const far = 14 + 17 * clamp((C.zoom - least()) / 6, 0, 1); C.x = clamp(C.x, HUB - far, HUB + far); C.z = clamp(C.z, HUB - far, HUB + far); };
    function aim() { hold(); const o = over((inset.left - inset.right) / 2, (inset.top - inset.bottom) / 2); px.cam.x = C.x - o[0]; px.cam.z = C.z - o[1]; px.cam.y = 0; px.cam.zoom = C.zoom * px.scale; px.cam.turn = C.turn; px.cam.pitch = PITCH; }
    function camera(dt, fresh) {
        if (trip) back(dt);
        if (fresh) { C.x = HUB; C.z = HUB + .3; C.zoom = usual() * (T.people < 12 ? 1.18 : 1); glide = null; turnTo = C.turn = Math.round(turnTo - .5) + .5; }
        if (C.turn !== turnTo) { const d = turnTo - C.turn; C.turn = light.now.still || Math.abs(d) < .004 ? turnTo : C.turn + d * (1 - Math.exp(-dt * 11)); } if (glide) { glide.t += dt / (glide.long || .42); const k = glide.t >= 1 || light.now.still ? 1 : ease(glide.t); C.x = mix(glide.x0, glide.x1, k); C.z = mix(glide.z0, glide.z1, k); C.zoom = mix(glide.k0, glide.k1, k); if (k === 1) glide = null; }
        else if (title && !light.now.still) { sky += dt * .045; C.x = HUB + Math.cos(sky) * 2.6; C.z = HUB + Math.sin(sky * 1.3) * 2.2; }
        aim(); px.aim(); const b = px.basis; view.x = px.cam.x; view.y = 0; view.z = px.cam.z; view.rx = b.r.x; view.rz = b.r.z; view.ux = b.u.x; view.uy = b.u.y; view.uz = b.u.z; view.w = wide() / C.zoom / 2 + 3; view.up = high() / C.zoom / 2 + 2.4; view.down = high() / C.zoom / 2 + 3.4;
        const c = culled; if (Math.abs(c.x - view.x) + Math.abs(c.z - view.z) > 1.6 || Math.abs(c.zoom / C.zoom - 1) > .04 || c.turn !== C.turn || c.w !== px.width || c.h !== px.height) { c.x = view.x; c.z = view.z; c.zoom = C.zoom; c.turn = C.turn; c.w = px.width; c.h = px.height; every(cullOne); far.cull(view); }
    }
    const to = (x, z, k = C.zoom) => { title = false; glide = { t: 0, x0: C.x, z0: C.z, k0: C.zoom, x1: clamp(x, 5, N - 5), z1: clamp(z, 5, N - 5), k1: clamp(k, least(), MOST) }; }, spot = { x: 0, y: 0, z: 0, h: 0, w: 1, d: 1 };
    function find(what) { // what the page means, as a box
        if (!what || !T) return null; if (what.rival) return far.spot(spot); let q = what.place != null ? info.get(what.place) : null; if (!q && what.place != null && ring?.id === what.place) { const g = ring.gates?.[0] || [HUB, HUB]; return Object.assign(spot, { x: g[0], z: g[1], y: ground.y(g[0], g[1]), h: 1.6, w: 2, d: 1 }); } if (!q && what.kind) for (const o of info.values()) if (o.kind === what.kind || o.B.line === what.kind) { q = o; break; } if (!q && what.fire) q = hearth || [...info.values()].find(o => o.B.line === 'hearth'); if (!q && (what.place != null || what.kind)) { const p = T.places.find(p => !p.hidden && (what.place != null ? p.id === what.place : p.kind === what.kind)); if (p) q = describe(p); } /* so new that the picture does not have it yet */ if (q) return Object.assign(spot, { x: q.x, z: q.z, y: q.y, h: q.h ?? 1.2, w: q.w, d: q.d }); if (what.cell) { const [w, d] = what.size || [1, 1], x = what.cell[0] + w / 2, z = what.cell[1] + d / 2; return Object.assign(spot, { x, z, y: ground.y(x, z), h: what.size ? 1.2 : 0, w, d }); } return what.fire ? Object.assign(spot, { x: HUB, z: HUB, y: 0, h: 1, w: 4, d: 4 }) : null;
    }
    function focus(what) { const q = find(what); if (!q) return false; const a = turnTo * Q, up = (q.y + q.h * .4) / Math.tan(PITCH), k = usual() * .82; to(q.x - Math.sin(a) * up, q.z - Math.cos(a) * up, C.zoom < k ? k : C.zoom); trip = null; if (what.slow) glide.long = what.slow; return true; }
    // Over to the other people for a moment, and back to where we were: at once after a tap, not at all when somebody takes hold of the picture.
    let trip; function visit(on) { if (!on) { if (trip) trip.left = 0; return false; } const was = { x: C.x, z: C.z, zoom: C.zoom, left: 4.6 }; if (title || !focus({ rival: true, slow: 1.3 })) return false; trip = was; return true; }
    function back(dt) { if ((trip.left -= dt) > 0) return; to(trip.x, trip.z, trip.zoom); glide.long = 1.3; trip = null; }

    /* ---------- pointing ---------- */

    const ray = { from: new THREE.Vector3(), to: new THREE.Vector3() }, hit = [0, 0]; function under(x, y) { // the ground under a point: down the ray until it is below the hills
        px.ray(x, y, ray); const { from: a, to: d } = ray; let t = (a.y - 9) / -d.y, last = t; const end = (a.y + 1.6) / -d.y; for (; t < end; t += .5) { const u = a.x + d.x * t, v = a.z + d.z * t; if (a.y + d.y * t < Math.max(ground.y(u, v), -.2)) break; last = t; } for (let i = 0; i < 7; i++) { const m = (last + t) / 2; if (a.y + d.y * m < Math.max(ground.y(a.x + d.x * m, a.z + d.z * m), -.2)) t = m; else last = m; } hit[0] = a.x + d.x * t; hit[1] = a.z + d.z * t; return t;
    }
    const coarse = !!globalThis.matchMedia?.('(pointer: coarse)').matches; function pick(x, y) {
        const ground1 = under(x, y), [gx, gz] = hit, { from: a, to: d } = ray; let best = null, near = 1e9; for (const q of info.values()) { const hx = q.w / 2 - .1, hz = q.d / 2 - .1, h = Math.max(.25, q.h * .92); let t0 = -1e9, t1 = 1e9; for (const [o, v, lo, hi] of [[a.x, d.x, q.x - hx, q.x + hx], [a.y, d.y, q.y - .2, q.y + h], [a.z, d.z, q.z - hz, q.z + hz]]) { if (Math.abs(v) < 1e-6) { if (o < lo || o > hi) t0 = 1e9; continue; } const p = (lo - o) / v, r = (hi - o) / v; t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)); } if (t0 <= t1 && t0 < near && t0 < ground1 + .6) { near = t0; best = q; } }
        if (!best) { const reach = (coarse ? 22 : 9) / square(); near = reach; for (const q of info.values()) { const u = Math.max(Math.abs(gx - q.x) - q.w / 2, 0), v = Math.max(Math.abs(gz - q.z) - q.d / 2, 0), r = Math.hypot(u, v); if (r < near) { near = r; best = q; } } } if (!best && ring?.pieces && ring.p.built > 0) for (const o of ring.pieces) if (o.what !== -1 && Math.hypot(o.x - gx, o.z - gz) < .9) { best = ring; break; }
        const out = { cell: [clamp(Math.floor(gx), 0, N - 1), clamp(Math.floor(gz), 0, N - 1)] }; if (best?.keep) out.keep = best.keep; else if (best) out.place = best.id; else if (far.hit(gx, gz, ray)) out.rival = true; return out;
    }
    const seen = { x: 0, y: 0, on: false }; function where(what) { const q = find(what); if (!q) { seen.on = false; return seen; } const p = px.screen(q.x, q.y + q.h + .1, q.z); seen.x = p.x; seen.y = p.y; seen.on = p.x > 0 && p.y > 0 && p.x < px.cssWidth && p.y < px.cssHeight; return seen; }

    /* ---------- the thing in hand, the chosen place ---------- */

    // The thing in hand is drawn last: what stands in front of it lets it shine through.
    const clearGlass = px.solid({ ghost: true }), through = px.solid({ ghost: true }), hand = new THREE.Group(); clearGlass.userData.shade = through.userData.shade = null; through.depthFunc = THREE.GreaterDepth; through.depthWrite = false; through.uniforms.uGhost.value = 2; through.uniforms.uGhostColor = clearGlass.uniforms.uGhostColor; scene.add(hand);
    let ghostLot = null, ghostKey = '', cellKey = ''; const cells = new Uint8Array(N * N), known = new Int8Array(N * N);
    function setGhost(g) {
        ghost = g && BUILDS[g.kind] ? g : null; reach(); hand.visible = !!ghost && !BUILDS[g.kind].ring; if (!ghost) { ground.cells(null); fx.spots(null); if (cellKey) clearView(null); cellKey = ''; return; } const B = BUILDS[g.kind], [w, d] = B.size; if (B.ring) return;
        turnOf = T.nextId || 0; const v = Math.floor(hash(T.nextId, g.x, 3) * 3), [name, args] = shapeOf(g.kind, v), key = name + JSON.stringify(args); if (key !== ghostKey) { ghostLot?.dispose(); hand.clear(); ghostLot = new Lot(model(name, args), clearGlass, 1); ghostKey = key; const dim = new THREE.Mesh(ghostLot.mesh.geometry, through); dim.frustumCulled = dim.matrixAutoUpdate = false; hand.add(dim, ghostLot.mesh); } ghostLot.clear(); const q = describe({ id: T.nextId || 1, kind: g.kind, x: g.x, z: g.z, turn: g.turn || 0 }); ghostLot.add(q.x, q.y + .02, q.z, q.turn * Q, 1, 1, .5, 0, team[0], team[1], team[2], 0); ghostLot.all(); clearView(q);
        if (g.ok === false) clearGlass.uniforms.uGhostColor.value.set(1.15, .22, .14); else clearGlass.uniforms.uGhostColor.value.set(.52, 1.0, .16); ground.at(g.x + w / 2, g.z + d / 2);
        const k = `${g.kind}${layout}`; if (k !== cellKey) { cellKey = k; known.fill(-1); cells.fill(0); if (B.on) { const list = []; for (const q of info.values()) if (q.kind === B.on && !q.p.next) { list.push({ x: q.x, y: q.y + q.h, z: q.z }); for (let j = -1; j <= q.d; j++) for (let i = -1; i <= q.w; i++) cells[(q.p.z + j) * N + q.p.x + i] = 1; } fx.spots(list); ground.cells(cells); ground.uniforms.uGrid.value.z = 200; } else fx.spots(null); }
    }
    // Trees that stand where it goes, or hide it, step aside for the while.
    function clearView(q) { let any = false; const a = C.turn * Q, i = Math.sin(a), c = Math.cos(a), r = q ? Math.max(q.w, q.d) / 2 + .7 : 0; for (const t of trees) { let hide = false; if (q && !t.far) { const dx = t.x - q.x, dz = t.z - q.z, on = dx * i + dz * c, side = Math.abs(dx * c - dz * i); hide = side < r && on > -r && on < r + 3; } if (hide !== t.hide) { t.hide = hide; any = true; } } if (any) plant(true); }
    // Asks the rules about the cells round the ghost, a few in each picture, the nearest first.
    function askRound() {
        const B = BUILDS[ghost.kind], [w, d] = B.size; if (B.on || B.ring) return; let left = 110; for (let r = 0; r < 11 && left > 0; r++) for (let j = -r; j <= r && left > 0; j++) for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : r * 2 || 1) { const x = ghost.x + i, z = ghost.z + j; if (x < 0 || z < 0 || x >= N || z >= N || known[z * N + x] >= 0) continue; known[z * N + x] = siteProblem(s, T, ghost.kind, x, z) ? 0 : 1; left--; } if (left === 110) return;
        for (let i = 0; i < N * N; i++) cells[i] = 0; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const k = known[z * N + x]; if (k > 0) { for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) cells[(z + j) * N + x + i] = 1; } else if (k === 0 && !cells[z * N + x]) cells[z * N + x] = 2; } ground.cells(cells);
    }
    // The circle of what reaches so far: of the thing in hand, or of the chosen place.
    function reach() { const q = ghost || marked !== null && T?.places.find(p => p.id === marked), B = q && BUILDS[q.kind]; if (B?.radius) ground.ring(q.x + B.size[0] / 2, q.z + B.size[1] / 2, B.radius); else ground.ring(0, 0, 0); }
    function mark(id) { marked = id ?? null; reach(); const q = marked !== null ? info.get(marked) : null, r = marked !== null && ring?.id === marked ? find({ place: id }) : null; if (!q && !r) { ground.mark(null); fx.point(null); return; } if (q) { ground.mark({ x0: q.x - q.w / 2, z0: q.z - q.d / 2, x1: q.x + q.w / 2, z1: q.z + q.d / 2 }); fx.point({ x: q.x, y: q.y + q.h, z: q.z }); } else { ground.mark(null); fx.point({ x: r.x, y: r.y + r.h, z: r.z }); } }

    /* ---------- what has happened ---------- */

    function party(q, big) { fx.done(q.x, q.y, q.z, Math.max(q.w, q.d) / 2, big, q.h); folk.cheer(q.x, q.z, big ? 30 : 7); }
    const feasts = []; function news(list) {
        for (const n of list) { if (!T || n.town != null && n.town !== T.id) continue; if (n.type === 'closed') far.evening(); else if (n.type === 'built' || n.type === 'mended' || n.type === 'healed' || n.type === 'kept') feasts.push([n.place, .15]); else if (n.type === 'person' || n.type === 'hunt' && !n.out) folk.come(n.n || 1); else if (n.type === 'age' || n.type === 'calling' || n.type === 'nextchapter' || n.type === 'chapter' && n.chapter > 0) { const q = find({ fire: true }); if (q) { light.now.flare = n.type === 'age' ? 1.6 : 1; party(q, n.type === 'age' ? 2 : 1); } } else if (n.type === 'way') { const q = find({ fire: true }); if (q) { light.now.flare = 1.4; fx.spark(q.x, q.y + .6, q.z, 26); } } else if (n.type === 'greatfire') { const q = find({ fire: true }); if (q) { light.now.flare = 2.6; party(q, 2); fx.spark(q.x, q.y + .8, q.z, 40); } } else if (n.type === 'learned' || n.type === 'insight') { const q = find({ fire: true }); if (q) { light.now.flare = .7; fx.spark(q.x, q.y + .7, q.z, 14); fx.sign(q.x, q.y + 1.6, q.z, 'ideas'); } } else if (n.type === 'goal') { const q = find({ fire: true }); if (q) { light.now.flare = .5; fx.spark(q.x, q.y + .6, q.z, 9); } } }
    }
    function feast(dt) { for (let i = 0; i < feasts.length; i++) { const f = feasts[i]; if ((f[1] -= dt) > 0 || jobs.length) continue; feasts.splice(i--, 1); const q = info.get(f[0]); if (q) party(q, q.B.line === 'wonder' ? 2 : q.B.unique || q.w > 3 ? 1 : 0); else if (ring?.id === f[0]) for (const g of ring.gates || []) fx.done(g[0], ground.y(g[0], g[1]), g[1], 1.3, 0); } }
    // One place after the other is asked what it makes; when a whole one is ready, a small sign goes up.
    let asked = 0; function signs(dt) {
        if (!makers.length || !rate) return; const q = makers[asked++ % makers.length]; if (q.asked !== s.rev) { q.asked = s.rev; if (q.p.work && usable(s, q.p)) { const o = output(s, T, q.p).makes; let g = null, most1 = 0; for (const k in o) if (o[k] > most1) { most1 = o[k]; g = k; } q.good = g; q.rate = most1 / 60; } else q.rate = 0; } signAt -= dt; for (const m of makers) if (m.rate) { m.sum = (m.sum ?? m.seed * 1.5) + m.rate * dt * rate; } if (signAt > 0) return;
        for (let i = 0; i < makers.length; i++) { const m = makers[(asked + i) % makers.length]; if (!m.rate || m.sum < Math.max(1, m.rate * 9)) continue; const n = Math.floor(m.sum); m.sum -= n; const a = m.x - view.x, c = m.z - view.z; if (Math.abs(a * view.rx + c * view.rz) > view.w - 4) continue; const v = a * view.ux + c * view.uz; if (v > view.up - 4 || v < 4 - view.down) continue; fx.sign(m.x, m.y + m.h + .35, m.z, m.good, `+${n}`); signAt = .9; break; }
    }

    /* ---------- once a picture ---------- */

    // The first night is dark until somebody has said what to do, and then the morning comes. When wolves are about, their eyes stand round the fire, nearer and nearer.
    let dark = 0, pack = []; function prowl(dt) {
        const mood = light.mood, first = T.id === 0, night = first && EVENTS[s.story?.event?.id]?.scene === 'night', D = first && DANGERS[s.danger?.id]?.eyes ? s.danger : null, near = night ? 1 : D ? clamp((60 - D.at + s.t) / 60, 0, 1) : 0;
        if (night) { dark = 1; mood.hour = 1.7; } else if (dark > 0) { dark = light.now.still ? 0 : Math.max(0, dark - dt / 6); if (dark) mood.hour = 1.7 + (hourAt(clock) - 1.7) * (1 - dark) ** 1.6; else delete mood.hour; } mood.dark = dark;
        if (!near) { if (pack.length) fx.eyes(pack = []); return; } if (pack.length && pack.near === near) return; const list = []; for (let i = 0; i < 5; i++) { const a = i * 1.257 + hash(i, s.seed) * .8, r = 9.6 - near * 4.6 + hash(i, 5) * 1.3, x = HUB + Math.cos(a) * r, z = HUB + Math.sin(a) * r; list.push({ x, y: ground.y(x, z) + .34, z, seed: hash(i, 9) }); } fx.eyes(pack = Object.assign(list, { near }));
    }
    function frame(dt, state) {
        if (state !== s && state) { if (!T || state.towns[T.id]?.seed !== T.seed || !s) show(state, T?.id || 0); else { s = state; T = s.towns[T.id]; rev = -1; layout = 0; } } if (!T) return; light.now.still = quiet(); const k = Math.min(dt, .1); light.now.time += light.now.still ? k * .12 : k;
        if (s.t !== tick) { const n = tick < 0 ? 1 : s.t - tick; rate = mix(rate, clamp(n / Math.max(.05, since), 0, 8), .3); since = 0; } else { since += dt; if (since > 1.8) rate = 0; } sync(); if (jobs.length) toil(px.quality > 1 ? 2.5 : 4); else if (planDue && (planAt -= dt) < 0) { planDue = false; planAt = .7; people(); lamps(); } else if (crops()) houses(); if (planAt > 0) planAt -= dt;
        const goal = s.t + Math.min(1, since * Math.max(.2, rate)); clock = Math.abs(goal - clock) > 12 || light.force.now ? goal : clock + (goal - clock) * Math.min(1, dt * 3); prowl(dt); light.step(dt, s, T, clock); const now = light.now; now.evening = clamp(1.1 - Math.abs(now.hour - 18.6) / 3.2, 0, 1) + (now.season === 3 ? .45 : .06); now.warm = T.site?.climate !== 'cold'; now.grey = T.body !== 'earth';
        camera(dt); if (s.age > 0 && (now.season !== berry)) { berry = now.season; if (laid) houses(); } plant(false); grow(); if (ghost) askRound(); feast(dt); signs(dt); ground.step(dt, now); folk.step(k, view, scenes.pace ?? (rate ? clamp(.55 + rate * .45, 1, 2.4) : 0), now); traffic.step(light.now.still ? 0 : k, view, now); rails.step(light.now.still ? 0 : k, view, now); if (far.step(rate ? k : 0, view, now, s)) lamps(); fx.step(k, view, now); light.lamps(lampList, lampN, C.x, C.z);
        const U = px.uniforms; U.uTime.value = now.time % 3600; U.uReach.value.set(N / 2, N / 2, N / 2 + 3, OUT - 12); px.render(scene); U.uReach.value.w = 0;
    }
    function photo(w, h, low = 0) {
        const was = { ...C }, side = inset, way = glide, at = turnTo, lit = { ...light.force }; sync(); toil(1e9);
        try {
            return px.shoot(w, h, () => {
                const free = h * (1 - low); let l = -4, r = 4, b = -3, t = 3; for (const q of info.values()) if (!q.B.wild) { const u = (q.x - q.z) * .7071, v = -(q.x + q.z - HUB * 2) * .3536; l = Math.min(l, u - q.w); r = Math.max(r, u + q.w); b = Math.min(b, v - q.d); t = Math.max(t, v + q.d + 1); }
                turnTo = C.turn = .5; glide = null; const u = (l + r) / 2, v = -(b + t) / 2; C.x = HUB + u * .7071 + v * 1.4142; C.z = HUB - u * .7071 + v * 1.4142; C.zoom = clamp(Math.min(w / (r - l + 2), free / (t - b + 2)), 6.5, 18); inset = { top: 0, right: 0, bottom: h * low * px.dot, left: 0 }; Object.assign(light.force, { hour: 17.5, rain: 0, snowing: 0 }); light.reset(); frame(0, s);
            });
        } finally { Object.assign(C, was); inset = side; glide = way; turnTo = at; for (const k in light.force) delete light.force[k]; Object.assign(light.force, lit); light.reset(); culled.x = 1e9; }
    }
    const scenes = createScenes({ px, light, folk, fx, ground, ways, solid, stage: scene, trees, info, C, hold, halt() { glide = null; title = false; }, usual, houses, look: shapeOf, now: () => [s, T, clock] }); // the great moments: shown first, then asked
    let berry = -1; folk.onback = (x, z, good) => { if (good) fx.sign(x, ground.y(x, z) + 1.2, z, good); };
    return {
        scene, show, frame, photo, pick, where, focus, visit, get boat() { return far.boat; }, news, mark, ghost: setGhost, force: light.force, now: light.now, scenes, folk, fx, info, ways, ground, get stats() { return { ...px.stats, trees: trees.length, people: folk.count, lamps: lampN, quality: px.quality }; }, get camera() { return { ...C }; },
        pan(dx, dy) { trip = glide = null; title = false; const o = over(dx, dy); C.x -= o[0]; C.z -= o[1]; hold(); }, zoom(k, x = px.cssWidth / 2, y = px.cssHeight / 2) { trip = glide = null; title = false; const u = x - (px.cssWidth + inset.left - inset.right) / 2, v = y - (px.cssHeight + inset.top - inset.bottom) / 2; let o = over(u, v); C.x += o[0]; C.z += o[1]; C.zoom = clamp(C.zoom * k, least(), MOST); o = over(u, v); C.x -= o[0]; C.z -= o[1]; hold(); },
        turn(q) { turnTo += q; glide = null; }, facing: () => turnTo - .5, title(on) { title = !!on; if (on) { glide = null; sky = 0; } },
        inset(i) { const a = over((inset.left - inset.right) / 2, (inset.top - inset.bottom) / 2), x = C.x - a[0], z = C.z - a[1]; const { x1, z1, k1 } = glide || { x1: C.x, z1: C.z, k1: C.zoom }, far = Math.abs((i.bottom || 0) - inset.bottom) > 90; inset = { top: 0, right: 0, bottom: 0, left: 0, ...i }; const b = over((inset.left - inset.right) / 2, (inset.top - inset.bottom) / 2); C.x = x + b[0]; C.z = z + b[1]; if (glide || far && !title) to(x1, z1, k1); else hold(); },
        dispose() { scenes.dispose(); every(l => l.dispose()); ghostLot?.dispose(); ground.dispose(); folk.dispose(); traffic.dispose(); rails.dispose(); far.dispose(); fx.dispose(); solid.dispose(); low.dispose(); clearGlass.dispose(); through.dispose(); lots.clear(); kept.clear(); treeLots.clear(); }
    };
}
