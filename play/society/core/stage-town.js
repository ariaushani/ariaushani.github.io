// One society on its side of the river: which buildings stand, how they rise and fall, their lights, their smoke, and who lives there. Two of them share all drawing lists.
//
//   const t = createTown(K, side)      K: see stage.js
//   t.show(s, S)   all at once      t.step(dt, S, now)   follows S, which stage.js reads out of the state      t.draw()   puts all buildings into the lists      t.lamps(add), t.smoke(list)
//   t.slots  t.plan  t.ways  t.folk  t.slot(name) → the building of that kind      t.flats → [{ x0, z0, x1, z1, y }]      t.wear(dab)      t.keepOut(x, z)
import { hash } from '../../fire/sim/rng.js';
import { model } from '../../fire/view/stock.js';
import { M, createWays } from '../../fire/view/ways.js';
import { createFolk } from '../../fire/view/folk.js';
import { clamp, mix } from '../../fire/view/maths.js';
import { planOf, valley } from './stage-land.js';
import { LOOKS, MARKS } from './stage-models.js';
import { GONE_AT, goneLook } from './stage-gone.js';

const Q = Math.PI / 2, CROPS = ['wheat', 'greens', 'wheat', 'wheat', 'greens', 'wheat'], OPEN = { field: 1, fallow: 1, dry: 1, rack: 1, circle: 1, spears: 1, market: 1, stalls: 1, well: 1, ruin: 1, burnt: 1, spilt: 1 }, LOW = { field: 1, fallow: 1, dry: 1 }, GONE = { '': 1, ruin: 1, burnt: 1 };
const LINE = { field: 'farm', pit: 'store', granary: 'store', store: 'store', landing: 'harbour', dock: 'harbour', market: 'market', kiln: 'kiln', rack: 'forage', circle: 'story', temple: 'faith', mastaba: 'faith', steps: 'faith', mound: 'faith', school: 'learn', barracks: 'guard', spears: 'guard', watch: 'watch', lookout: 'watch', healer: 'health', well: 'health', bath: 'health' };
const SLOTS = { field: 2, market: 4, store: 2, granary: 2, pit: 1, dock: 2, landing: 2, kiln: 2, rack: 2, circle: 3, temple: 3, mastaba: 1, steps: 2, mound: 1, school: 3, barracks: 2, spears: 1, watch: 1, lookout: 1, healer: 2, well: 2, bath: 2 }, GOOD = { field: 'food', kiln: 'bricks', dock: 'food', landing: 'food', rack: 'hides' };
export const RINGS = [null, { 0: ['fence_wall', 'fence_tower', 'fence_gate'], 1: ['wall_mud', 'tower_mud', 'so_gate'] }, ['nile_wall', 'nile_tower', 'nile_gate']];

export function createTown(K, side) {
    const { px, solid, ground, lot } = K, ways = createWays(), folk = createFolk(px, solid, { ground, ways }), T = { id: side, body: 'earth', people: 0, away: 0 }, F = { t: 0, age: 1, seed: 7 + side, flags: {}, routes: [], tech: { done: {} } }, blocked = new Uint8Array(M * M), pieces = []; let plan = planOf(side, 0), slots = [], flats = [], era = -1, crop = 2, dirty = true, starts = 0, peopleAt = 0, signature = '', wall = 0, wallKind = 0, wallMax = 1, lampAt = true, sites = [], stones = [], off = { gate: 0, court: 0, houses: 0 };
    ways.set(valley());

    /* ---------- the plan of an era ---------- */

    function lay(e, fresh) {
        const old = new Map(slots.map(q => [q.id, q])); era = e; plan = planOf(side, e); slots = plan.slots; flats = []; for (const q of slots) {
            const was = old.get(q.id); Object.assign(q, was && !fresh ? { cur: was.cur, nxt: was.nxt, p: was.p, dur: was.dur, lit: was.lit, had: was.had, down: was.down, off: was.off } : { cur: '', nxt: null, p: 0, dur: 1, lit: 0, had: false, down: false, off: 0 }, { memo: {}, on: true, glow: 0, luck: hash(q.id, 91, side), order: 0 });
            let y = 0; for (const [a, b] of [[0, 0], [.4, .4], [-.4, .4], [.4, -.4], [-.4, -.4]]) y += ground.before(q.x + a * q.w, q.z + b * q.d) / 5; q.shore = /dock|landing/.test(q.kinds[e]); q.y = q.shore ? Math.max(-.06, Math.min(y, .1)) : Math.max(y, .02); if (q.kinds[e] && !q.shore) flats.push({ x0: q.x - q.w / 2, z0: q.z - q.d / 2, x1: q.x + q.w / 2, z1: q.z + q.d / 2, y: q.y });
        }
        flats.push({ x0: plan.hub[0] - 2, z0: plan.hub[1] - 2, x1: plan.hub[0] + 2, z1: plan.hub[1] + 2, y: Math.max(.02, ground.before(...plan.hub)) }); const homes = slots.filter(q => q.need && q.dom === 'people' && /house|long|yard/.test(q.kinds[e])).sort((a, b) => a.need - b.need); homes.forEach((q, i) => { q.home = true; q.order = i; }); for (const q of slots) { const near = plan.spots.houses; q.part = q.home ? Math.hypot(q.x - near.x, q.z - near.z) < 3.5 ? 'houses' : '' : q.id === 15 && !e ? 'school' : GONE_AT[q.id] || ''; } plan.homes = homes; signature = ''; dirty = lampAt = true;
    }
    // The ways are laid round everything that may stand here in this era, so that they change only with it.
    function paths() {
        const blocks = [], slow = [], doors = [], hub = plan.hub; for (const q of slots) { const k = q.kinds[era]; if (!k) continue; const b = { x0: q.x - q.w / 2, z0: q.z - q.d / 2, x1: q.x + q.w / 2, z1: q.z + q.d / 2 }; if (OPEN[k]) slow.push({ ...b, k: 3 }); else blocks.push(b); q.door = door(q, k); doors.push([q.door[0], q.door[2], LOW[k] ? .1 : q.home ? .12 : .3]); }
        if (era) blocks.push({ x0: hub[0] - 2, z0: hub[1] - 2, x1: hub[0] + 2, z1: hub[1] + 1.6 }); else slow.push({ x0: hub[0] - .7, z0: hub[1] - .7, x1: hub[0] + .7, z1: hub[1] + .7, k: 3 }); const out = side ? -1 : 1, g = plan.gate; doors.push([g[0] + out * 2.5, g[1], .8], [g[0] + out * 9, g[1] + 1, .5]);
        for (const i of ways.planned({ blocks, slow, hub: [hub[0], hub[1] + 2.3], doors, wall: plan.wall.filter(o => o.what > -1 || o.what === -2).map(o => [o.x, o.z]), gates: [g] })) void i; for (let i = ways.exits.length - 1; i >= 0; i--) { const x = ways.x[ways.exits[i]]; if (side ? x > 6 : x < 60) ways.exits.splice(i, 1); }
        for (const q of slots) if (q.door) { q.node = ways.node(q.door[0], q.door[2]); const x = ways.x[q.node], z = ways.z[q.node]; if (Math.abs(x - q.door[0]) > .55 || Math.abs(z - q.door[2]) > .55) q.door = [x, 0, z]; }
        blocked.fill(0); const fill = (x0, z0, x1, z1) => { for (let j = Math.max(0, Math.floor(z0 * 2)); j < Math.min(M, z1 * 2); j++) blocked.fill(1, j * M + Math.max(0, Math.floor(x0 * 2)), j * M + Math.min(M, Math.ceil(x1 * 2))); }; for (const q of slots) if (q.kinds[era]) fill(q.x - q.w / 2 - .6, q.z - q.d / 2 - .6, q.x + q.w / 2 + .6, q.z + q.d / 2 + .6); fill(hub[0] - 4, hub[1] - 4, hub[0] + 4, hub[1] + 4); fill(g[0] - 2, g[1] - 1.5, g[0] + 2, g[1] + 1.5); if (plan.clear) fill(...plan.clear);
        for (let i = 0; i < M * M; i++) if (ways.used[i] > 0) { const a = i % M, b = (i - a) / M; fill(a / 2 - .4, b / 2 - .4, a / 2 + .9, b / 2 + .9); } for (const o of plan.wall) if (o.what > -1) fill(o.x - .7, o.z - .7, o.x + .7, o.z + .7); for (const o of [...plan.sites, plan.hero]) fill(o.x - .6, o.z - .6, o.x + .6, o.z + .6);
    }
    const spotAt = (q, at) => { const a = q.turn * Q, c = Math.cos(a), i = Math.sin(a); return [q.x + c * at[0] + i * at[2], q.y + at[1], q.z - i * at[0] + c * at[2]]; };
    function door(q, k) { if (LOW[k]) { const h = plan.hub, dx = h[0] - q.x, dz = h[1] - q.z, m = Math.min(q.w / 2 / Math.max(.01, Math.abs(dx)), q.d / 2 / Math.max(.01, Math.abs(dz))); return [q.x + dx * m * .9, 0, q.z + dz * m * .9]; } if (q.shore) return spotAt(q, [0, 0, -(Math.round(q.turn) % 2 ? q.w : q.d) / 2 - .4]); const m = look(q, name(q, k)).m, at = m.spots.find(o => o.name === 'door'); return at ? spotAt(q, [at.at[0], 0, at.at[2] + .42]) : spotAt(q, [0, 0, (Math.round(q.turn) % 2 ? q.w : q.d) / 2 + .35]); }

    /* ---------- what should stand there ---------- */

    // A name in the plan and how it looks just now: a house of the village is not the house of the city, and where few have much the others have little.
    const name = (q, k, S) => k === 'house' ? S?.fair < 0 && q.order % 4 !== 1 ? `hut${q.v}` : S?.fair > 0 ? era === 0 ? 'palm0' : era === 1 ? 'palm1' : 'brick0' : era === 0 ? (q.order % 3 ? `hut${q.v}` : `palm${q.v % 2}`) : era === 1 ? (q.order % 3 ? `palm${q.v}` : `brick${q.v}`) : `brick${q.v}` : k === 'yard' ? S?.fair < 0 ? 'rich' : S?.fair > 0 ? 'long' : `yard${q.v % 2}` : k;
    function look(q, k) { let l = q.memo[k]; const at = q.crop ?? crop; if (l && l.crop === (k === 'field' ? at : undefined)) return l; const [n, o] = LOOKS[k] || LOOKS.ruin, args = k === 'field' ? { kind: q.sow || CROPS[q.id % 6], step: at, w: 2.8, d: 2.8 } : n === 'so_ruin' ? { w: q.w, d: q.d, v: q.v, burnt: k === 'burnt' ? 1 : 0 } : /^so_(fallow|dry)/.test(n) ? { v: q.v } : o || {}; return q.memo[k] = { l: lot(n, args), m: model(n, args), crop: k === 'field' ? at : undefined }; }
    function want(q, S) {
        const k = q.kinds[era], c = S.crisis; if (!k) return GONE[q.cur] || !q.cur ? q.cur && S.fallen ? q.cur : '' : ''; const v = Math.min(S.d[q.dom], S.most) + (q.on && !GONE[q.cur] && q.cur ? 3 : 0);
        if (S.fallen) return q.luck < .1 && !q.had || q.shore ? '' : k === 'field' ? 'dry' : k === 'well' ? k : 'ruin'; if (S.scars && q.luck < S.scars && k !== 'field' && !q.shore && q.need > 8) return 'ruin';
        if (q.home) { const n = S.homes, dead = Math.floor(plan.homes.length * clamp((27 - S.d.people) / 30, 0, .75)); if (S.burn?.has(q.order) && !S.saved) return q.burnt ? 'burnt' : name(q, k, S); if (q.order >= n) return q.had && S.d.people < 40 ? 'ruin' : q.had && q.order < n + 2 ? name(q, k, S) : ''; return q.order >= n - dead && q.order > 1 ? 'ruin' : name(q, k, S); }
        if (k === 'field') { if (c?.id === 'lowriver') return c.here ? q.need < 20 ? 'fallow' : 'dry' : q.need > 40 ? 'dry' : v >= q.need ? 'field' : 'fallow'; return v >= q.need ? 'field' : v < q.need - 26 ? 'dry' : 'fallow'; }
        if (k === 'market') return v >= q.need && !(c?.id === 'strike' && c.here) ? k : 'stalls'; if (c?.id === 'thief' && c.here && /pit|granary/.test(k)) return 'spilt'; if (k === 'well') return k;
        return v >= q.need ? k : v < q.need - 14 && (q.had || S.fresh && q.need < 45) ? q.shore ? '' : 'ruin' : q.had || q.cur && !GONE[q.cur] ? k : '';
    }
    const good = (q, S) => Math.min(S.d[q.dom], S.most) + 3 >= q.need && !GONE[q.cur];
    function begin(q, to, S) { const down = GONE[to] && !GONE[q.cur]; q.nxt = to; q.p = 0; q.down = down; q.dur = LOW[to] ? 2.6 : down ? S.fallen ? 1.6 : 2.8 : LOW[q.cur] ? 2.6 : 4.2; if (down && !LOW[q.cur]) K.dust(q, 3); dirty = true; }
    function settle(q) { q.cur = q.nxt; q.nxt = null; q.p = 0; if (!GONE[q.cur]) q.had = true; dirty = lampAt = true; }

    function show(S) { lay(S.era, true); paths(); S.fresh = true; for (const q of slots) { q.cur = want(q, S) || ''; q.had = !GONE[q.cur]; } for (const q of slots) { if (q.home) q.burnt = false; q.off = S.gone.has(q.part) ? 1 : 0; } for (const k in off) off[k] = S.gone.has(k) ? 1 : 0; light(1, S); S.fresh = false; wall = wallAim(S); wallKind = S.wall; folk.reset(); T.people = 0; hide = hideTo = 0; signature = ''; lampAt = true; people(S); }
    const wallAim = S => S.fallen ? .22 : S.wall ? clamp((S.d.military - 4) / 46, .1, 1) : 0;
    const light = (k, S) => { let i = 0; for (const q of slots) { const c = S.crisis, ill = c?.id === 'fever' && c.here && q.home && S.ill(q), idle = c?.id === 'strike' && c.here && q.dom === 'economy', v = S.d[q.dom], on = S.fallen || GONE[q.cur] || q.off > 0 || q.id === 13 && S.gone.has('temple') ? 0 : idle ? .03 : q.home ? ill ? .06 : clamp(((v - 6) / 52 - q.order / plan.homes.length) * 3 + .35, 0, 1) : good(q, S) ? clamp(.45 + (v - q.need) / 40, .3, 1) : .04, to = on * S.shine; if (Math.abs(to - q.lit) > .02) { const was = q.lit; q.lit = k === 1 ? to : q.lit + clamp(to - q.lit, -k * .7, k * .5); if ((was < .25) !== (q.lit < .25)) lampAt = true; i++; } } if (i) dirty = true; };

    /* ---------- once a picture ---------- */

    function step(dt, S, now) {
        if (S.era !== era && !S.fallen) { lay(S.era, false); K.relay(); } if (K.crop !== crop) { crop = K.crop; dirty = true; } let busy = 0; starts -= dt; for (const q of slots) { if (q.nxt === null) continue; busy++; q.p += dt / q.dur; dirty = true; if (q.down && !LOW[q.cur] && Math.random() < dt * 2.2) K.dust(q, 1); if (q.p >= 1) { settle(q); if (!GONE[q.cur] && !LOW[q.cur] && S.cheer) K.party(q); } }
        if (starts <= 0) { const slow = S.most < 90 && !S.fallen; starts = S.fallen ? .12 : slow ? 1.1 : S.hurry ? .16 : .34; if (busy < (S.fallen ? 14 : slow ? 3 : 7)) { let best = null, to = null; const n = slots.length, o = Math.floor(Math.random() * n); for (let i = 0; i < n; i++) { const q = slots[(i + o) % n]; if (q.nxt !== null) continue; const w = want(q, S); if (w !== q.cur && (!best || GONE[q.cur] && !q.cur)) { best = q; to = w; if (LOW[w]) break; } } if (best) begin(best, to, S); } }
        light(dt, S); const aim = wallAim(S); if (S.wall !== wallKind) { wall -= dt * .5; if (wall <= .02 || !wallKind) { wallKind = S.wall; wall = Math.max(0, wall); } dirty = true; } else if (Math.abs(aim - wall) > .004) { wall += clamp(aim - wall, -dt * .06, dt * .05); dirty = true; }
        if ((peopleAt -= dt) < 0) { peopleAt = 1.1; people(S); } if (S.shut !== shut) { shut = S.shut; dirty = true; }
    }
    let shut = false, hide = 0, hideTo = 0;
    // Those who stay at home just now: everybody of the folk carries a number, and by that some of them are left out of the picture.
    function thin(dt) { hide += clamp(hideTo - hide, -dt * .25, dt * .25); if (hide < .01) return; for (const mesh of folk.group.children) { if (!mesh.visible) continue; const g = mesh.geometry, d = g.attributes.iAt.data.array; for (let i = 0, n = g.instanceCount * 12; i < n; i += 12) { if (d[i + 11] !== -2) continue; const k = (d[i + 6] * 7.31 % 1 - hide) * 9 + .5; if (k < 1) d[i + 4] *= k < 0 ? 0 : k; } } }
    function draw(S) {
        dirty = false; const [a, b, c] = K.team; for (const q of slots) {
            if (q.off > 0 && !S.fallen && !(GONE[q.cur] && !q.nxt)) { const k = q.cur && !GONE[q.cur] ? q.cur : q.nxt, l = look(q, k), [n, o] = goneLook(k, q); if (q.off < 1) l.l.add(q.x, q.y, q.z, q.turn * Q, 1, -Math.max(.03, l.m.size[1] * (1 - q.off)), q.seed, 0, a, b, c, q.lit); lot(n, o).add(q.x, q.y, q.z, q.turn * Q, 1, q.off < 1 ? -Math.max(.03, 2.4 * q.off) : 1, q.seed, 0, 1, 1, 1, 0); continue; }
            if (q.cur) { const l = look(q, q.cur); let cut = 1; if (q.nxt !== null) { const h = Math.max(l.m.size[1], q.nxt ? look(q, q.nxt).m.size[1] : 0); cut = q.down || !q.nxt ? -Math.max(.03, l.m.size[1] * (1 - q.p)) : GONE[q.cur] || LOW[q.cur] && LOW[q.nxt] ? (q.p > .8 ? -Math.max(.02, l.m.size[1] * (1 - q.p) * 5) : 1) : 1 + h * q.p; } l.l.add(q.x, q.y, q.z, q.turn * Q, 1, cut, q.seed, 0, a, b, c, q.lit); }
            if (q.nxt) { const l = look(q, q.nxt), h = l.m.size[1]; l.l.add(q.x, q.y, q.z, q.turn * Q, 1, q.down ? 1 : -Math.max(.03, h * q.p), q.seed, 0, a, b, c, 0); if (!q.down && !LOW[q.nxt] && h > .5) lot('scaffold', { w: q.w - .1, d: q.d - .1, h: Math.min(6, Math.max(.8, Math.round(h * 2.2) / 2)) }).add(q.x, q.y, q.z, Math.round(q.turn) * Q, 1, 1, q.seed, 0, 1, 1, 1, 0); }
        }
        const h = plan.hub, y = Math.max(.02, ground.y(h[0], h[1])); if (S.fallen) lot('keep_tablets', {}).add(h[0] + 1.4, y, h[1] - 1, .4, 1, 1, .4, 0, 1, 1, 1, 0); if (off.court > 0 && !S.fallen) { const n = era ? 'lo_court' : 'lo_ash'; if (off.court < 1) lot(era ? 'nilecourt' : 'campfire', {}).add(h[0], y, h[1], 0, era ? .98 : 1, -Math.max(.03, 2.3 * (1 - off.court)), .3, 0, a, b, c, 0); lot(n, {}).add(h[0], y, h[1], 0, 1, off.court < 1 ? -Math.max(.03, 1.7 * off.court) : 1, .3, 0, 1, 1, 1, 0); } else if (era === 0 || S.fallen) lot('campfire', {}).add(h[0], y, h[1], 0, 1, 1, .3, 0, a, b, c, 1); else if (S.scars && S.d.belief + S.d.people < 60) lot('campfire', {}).add(h[0], y, h[1], 0, 1, 1, .3, 0, a, b, c, 1); else lot('nilecourt', {}).add(h[0], y, h[1], 0, .98, 1, .3, 0, a, b, c, S.shine);
        for (const o of sites) { const [n, args] = o.look; lot(n, args || {}).add(o.x, Math.max(.02, ground.y(o.x, o.z)), o.z, o.turn, o.size * o.k, 1, o.seed, 0, a, b, c, .8); } for (const o of stones) lot('so_law', { crack: o.crack }).add(o.x, Math.max(.02, ground.y(o.x, o.z)), o.z, o.turn, 1.15 * o.k, 1, .5, 0, 1, 1, 1, 0); rampart(a, b, c, S);
        // A town that fell and is well again keeps a few black stones between its new houses.
        if (S.stones && !S.fallen) { let n = 0; for (const q of slots) if (q.luck < .3 && q.need > 8 && q.cur && !GONE[q.cur] && !LOW[q.cur] && !q.shore && n < 5) { const x = q.x + q.w * .5 - .02, z = q.z + q.d * .5 + .12; lot('lo_black', { v: n++ % 2 }).add(x, Math.max(.02, ground.y(x, z)), z, q.seed * 6, 1.7, 1, q.seed, 0, 1, 1, 1, 0); } }
        if (off.houses > 0 && !S.fallen) { const x = h[0] + (side ? -5.5 : 5.5), z = h[1] + 5.5; lot('lo_oven', {}).add(x, Math.max(.02, ground.y(x, z)), z, 0, .62, off.houses < 1 ? -Math.max(.03, off.houses) : 1, .4, 0, 1, 1, 1, 0); }
        if (off.gate > 0 && !S.fallen) { const g = plan.wall[plan.wall.gate], v = era && wallKind ? 0 : 1; lot('lo_gate', { v }).add(g.x, Math.max(ground.y(g.x, g.z), -.05), g.z, g.a, 1, off.gate < 1 ? -Math.max(.03, 2 * off.gate) : 1, .4, 0, 1, 1, 1, 0); } S.extra?.(side, lot);
    }
    // The wall has gaps where nobody looks after it: long ones, always at the same places.
    function rampart(a, b, c, S) {
        if (!wallKind || wall <= 0) return; const R = wallKind === 2 ? RINGS[2] : RINGS[1][era ? 1 : 0], P = plan.wall, fence = R[0] === 'fence_wall'; for (let i = 0; i < P.length; i++) { const o = P[i]; if (o.what < 0) continue; const luck = o.what === 2 ? .02 : clamp(.5 + (Math.sin(i * .37 + side) + Math.sin(i * .83 + 2)) * .27, .04, .97), k = clamp((wall - luck * .94) * 9 + .5, 0, 1), y = Math.max(ground.y(o.x, o.z), -.05); if (o.what === 2 && off.gate > 0) { if (off.gate < 1) lot(R[2], {}).add(o.x, y, o.z, o.a, 1, -Math.max(.03, 2.8 * (1 - off.gate)), hash(i, 4), 0, a, b, c, 0); continue; } if (k <= 0) { if (o.what === 0 && i % 2) lot('supplies', { v: i % 3 }).add(o.x, y, o.z, i, 1, 1, .4, 0, 1, 1, 1, 0); continue; } lot(R[o.what], fence && o.what === 0 ? { v: i % 3 } : {}).add(o.x, y, o.z, o.a, o.what ? 1 : o.size * 1.02, k < 1 ? -k * 2.6 : 1, hash(i, 4), 0, a, b, c, .4); if (o.what === 2 && shut) lot('so_shut', { v: fence ? 1 : 0 }).add(o.x, y, o.z, o.a, 1, 1, .5, 0, 1, 1, 1, 0); }
    }

    /* ---------- lights, smoke, people ---------- */

    function lamps(add, S) {
        lampAt = false; const h = plan.hub; if (!off.court || S.fallen) add(h[0], .7, h[1] + .4, S.fallen ? 4.5 : 6.5, 1, .3, side); let n = 0; for (const q of slots) { if (GONE[q.cur] || q.nxt !== null || LOW[q.cur] || q.off > 0) continue; const m = look(q, q.cur).m, on = q.lit; const holy = /temple|steps/.test(q.cur); for (const o of m.spots) if (o.r && on > .25 && !(holy && (o.name === 'lamp' || o.at[0] < 0))) { const p = spotAt(q, o.at); add(p[0], p[1], p[2], o.r, o.name === 'fire' ? 1 : 0, q.seed, side); } if (q.home && on > .4 && n++ < 14) { const p = spotAt(q, [0, .5, (Math.round(q.turn) % 2 ? q.w : q.d) / 2 + .3]); add(p[0], p[1], p[2], 2.3, 0, q.seed, side); } } if (wallKind && !S.fallen && !off.gate && S.d.military > 25) add(plan.gate[0] + (side ? -.9 : .9), 1.1, plan.gate[1], 3.6, 1, .5, side);
    }
    function smoke(list, S) {
        for (const q of slots) { if (GONE[q.cur] || q.nxt !== null || LOW[q.cur] || q.off > 0) continue; const m = look(q, q.cur).m, ill = S.crisis?.id === 'fever' && S.crisis.here && q.home && S.ill(q); if (q.home) { const at = m.spots.find(o => o.name === 'smoke'); if (ill) { const p = spotAt(q, [.7, .2, (Math.round(q.turn) % 2 ? q.w : q.d) / 2 + .1]); list.push({ id: `i${side}.${q.id}`, x: p[0], y: p[1], z: p[2], small: false, k: .55, dark: true }); } else if (q.lit > .3) { const p = at ? spotAt(q, at.at) : [q.x, q.y + m.size[1] - .1, q.z]; list.push({ id: `h${side}.${q.id}`, x: p[0], y: p[1], z: p[2], small: true, house: true, k: q.lit }); } continue; }
            if (q.lit < .2) continue; const holy = /temple|circle|steps/.test(q.cur); for (const o of m.spots) if (o.name === 'smoke' || holy && o.name === 'fire') { const p = spotAt(q, o.at); list.push({ id: `${side}.${q.id}.${o.at}`, x: p[0], y: p[1] + (holy ? .3 : 0), z: p[2], small: false, dark: q.cur === 'kiln', steam: holy && K.bright, k: holy ? clamp((S.d.belief - 30) / 45, 0, 1) * .8 : .8 }); } }
    }
    function people(S) {
        const c = S.crisis, strike = c?.id === 'strike' && c.here, list = []; let sig = `${era}${S.people}`; for (const q of slots) {
            const k = q.cur; if (!k || k === 'ruin' || k === 'burnt' || q.off > 0 || !q.door) { if (q.off > 0) sig += `-${q.id}`; continue; } const kind = q.home ? 'home' : k, v = S.d[q.dom], at = Math.round((SLOTS[k] || 0) * clamp((v - q.need) / 34 + .5, 0, 1)), work = strike && q.dom !== 'belief' ? 0 : LOW[k] && k !== 'field' ? 0 : S.fallen ? 0 : at, site = q.nxt !== null && !q.down && !LOW[k] && !LOW[q.nxt]; sig += `${q.id}${k}${work}${site ? 1 : 0}${q.lit > .2 ? 1 : 0}`;
            list.push({ id: q.id, kind, line: q.home ? 'home' : LINE[k] || 'farm', wild: false, x: q.x, z: q.z, w: q.w, d: q.d, node: q.node, dx: q.door[0], dz: q.door[2], work, homes: q.home && q.lit > .2 ? 5 : 0, good: GOOD[k] || null, open: LOW[k] || k === 'rack' || k === 'circle' ? 1 : /kiln|watch|lookout|spears|well/.test(k) ? 2 : 0, inside: /temple|school|barracks|healer|bath/.test(k) ? 1 : 0, store: /pit|granary|store/.test(k), site });
        } for (const q of slots) if (!q.cur && q.nxt && q.door) list.push({ id: q.id, kind: 'site', line: 'build', x: q.x, z: q.z, w: q.w, d: q.d, node: q.node, dx: q.door[0], dz: q.door[2], work: 0, homes: 0, good: null, open: 0, inside: 0, store: false, site: true });
        // Many who go at once do not all walk out of the gate: they stay in their houses (`thin`). Only when it lasts are they really fewer.
        const late = T.people, few = S.people < late * .8; hideTo = few ? 1 - S.people / late : 0; if (few && !(S.fallen || S.people < 20) || few && hide < hideTo - .02) { if (sig === signature) return; } else if (few) { folk.reset(); hide = hideTo = 0; T.people = S.people; signature = ''; } if (sig === signature) return; signature = sig; const h = plan.hub; if (!few) { if (S.people < late && folk.count > late + 1) signature = ''; else T.people = S.people < late ? Math.max(S.people, late - 4) : S.people; if (T.people > S.people) signature = ''; if (T.people > late && late) folk.come(T.people - late); } F.age = era ? 2 : 1; F.t++; const from = list.find(o => o.kind === 'market') || list.find(o => o.kind === 'home'); folk.plan(F, T, list, { fire: era && !S.fallen ? [h[0] + (side ? -1.3 : 1.3), h[1] + 3.9, 1.25] : [h[0], h[1], 1.35], trade: S.trade && from ? [{ id: 1, way: 'land', give: 'cloth', get: 'food', from, salt: 3 }, ...(S.trade > 1 ? [{ id: 2, way: 'land', give: 'food', get: 'cloth', from, salt: 9 }] : [])] : [], dock: null, exits: ways.exits.slice(0, 2) }); lampAt = true;
    }
    function wear(dab) {
        for (const q of slots) { if (!q.kinds[era]) continue; if (LOW[q.kinds[era]]) { for (let k = 0; k < 8; k++) dab(q.x + Math.cos(k * .785) * 1.5, q.z + Math.sin(k * .785) * 1.5, .5, .45); continue; } const r = Math.max(q.w, q.d) * (era ? .74 : .62); dab(q.x, q.z, r, .8); if (q.w !== q.d) for (const e of [-1, 1]) dab(q.x + (q.w > q.d ? e : 0), q.z + (q.d > q.w ? e : 0), 1.6, .8); if (q.door) dab(q.door[0], q.door[2], .8, .85); } dab(plan.hub[0], plan.hub[1], era ? 3.9 : 2.8, .95);
        for (let i = 0; i < M * M; i++) { const u = ways.used[i]; if (u > 0) dab(ways.x[i], ways.z[i], .34 + Math.min(1, u) * .62, .5 + Math.min(1, u * 2.2) * .5); } if (wallKind) for (const o of plan.wall) if (o.what >= 0) dab(o.x, o.z, .7, .52);
    }
    // What stays for good, and the stones with the laws: they grow out of the ground when they are new.
    function marks(list, laws, fresh) {
        const at = new Map(fresh ? [] : sites.map(o => [o.id, o])), n = plan.sites.length, taken = new Set(list.map(m => at.get(m.id)?.place)), free = last => { for (let j = 0; j < n; j++) { const i = last ? n - 1 - j : j; if (!taken.has(i)) { taken.add(i); return i; } } return -1; };
        // Each keeps its place as long as it stands, whatever comes or goes beside it.
        sites = list.map(m => { const old = at.get(m.id), i = old ? old.place : m.own ? -1 : free(m.look === 'ruin'), p = m.own ? plan.hero : plan.sites[i]; if (!p) return null; const keys = Object.keys(MARKS), look = MARKS[m.look] || (/stat|king|hero/.test(m.look) ? MARKS.statue : /tree|palm/.test(m.look) ? MARKS.tree : /stone|law/.test(m.look) ? MARKS.stone : MARKS[keys[Math.floor(hash(m.id.length * 31 + m.id.charCodeAt(0), 5) * 14)]]); return { id: m.id, place: i, x: p.x, z: p.z, look, k: old || fresh ? old?.k ?? 1 : 0, size: /tree|memorial|graves|oven|well|ring|circle/.test(m.look) ? .82 : 1, turn: hash(i, 9) * .4, seed: hash(i, 8) }; }).filter(Boolean);
        stones = laws.slice(0, 8).map((o, i) => { const old = stones[i], p = plan.stones[i], h = plan.hub; return { x: p.x, z: p.z, crack: clamp(o.crack | 0, 0, 3), k: old || fresh ? old?.k ?? 1 : 0, turn: p.x > h[0] + 2.5 ? Q * .5 : 0 }; }); dirty = true;
    }
    // What nobody keeps up any more goes to seed within a second and a half, and comes back as fast.
    const wane = (k, to, dt) => k + clamp(to - k, -dt / 1.5, dt / 1.5);
    function grow(dt, S) {
        for (const l of [sites, stones]) for (const o of l) if (o.k < 1) { o.k = Math.min(1, o.k + dt * .7); dirty = true; } if (!S) return;
        for (const q of slots) { const to = S.gone.has(q.part) ? 1 : 0; if (q.off === to) continue; if (q.off === 0 || q.off === 1) { signature = ''; if (q.cur && !GONE[q.cur]) K.dust(q, 4); } q.off = wane(q.off, to, dt); dirty = lampAt = true; }
        for (const k in off) { const to = S.gone.has(k) ? 1 : 0; if (off[k] === to) continue; if ((off[k] === 0 || off[k] === 1) && k !== 'houses') { const p = plan.spots[k]; K.dust({ x: p.x, z: p.z, y: 0, w: 3, d: 3 }, 6); } off[k] = wane(off[k], to, dt); dirty = lampAt = true; }
    }
    return {
        side, ways, folk, show, step, draw, thin, lamps, smoke, wear, marks, grow, paths, look, get plan() { return plan; }, get slots() { return slots; }, get flats() { return flats; }, get dirty() { return dirty; }, set dirty(v) { dirty = v; }, get lampAt() { return lampAt; }, set lampAt(v) { lampAt = v; }, get sites() { return sites; }, get wall() { return wall; }, keepOut: (x, z) => { const i = Math.floor(x * 2), j = Math.floor(z * 2); return i >= 0 && j >= 0 && i < M && j < M && blocked[j * M + i] === 1; }, slot: k => slots.find(q => q.kinds[era] === k), again: S => { signature = ''; people(S); }, spotAt, settle, begin, name: (q, S) => name(q, q.kinds[era], S)
    };
}
