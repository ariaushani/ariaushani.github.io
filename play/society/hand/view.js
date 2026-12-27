// Until Nightfall: the town, the finger, and what one hears. The rules are in sim.js, the town itself is drawn by ../core/stage.js.
import { usePlan, HUB, middle } from '../core/stage-land.js';
import { PLAN, HOMES } from './plan.js';
import { createGame, LONG, PLACES } from './sim.js';
import { createNoise } from './noise.js';
import { dye } from '../core/stage-cast.js';
import { icon } from '../../fire/ui/icons.js';

usePlan(PLAN); const { createStage } = await import('../core/stage.js');
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, rnd = Math.random, near = (a, k) => a + (rnd() - .5) * k, TAU = Math.PI * 2, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem(`nightfall.${k}`); } catch { return null; } }, set(k, v) { try { localStorage.setItem(`nightfall.${k}`, v); } catch { /* no memory here: it works without */ } } };
const TURN = .95, PITCH = .86, box = $('game'), canvas = $('town'), over = $('over'), pen = over.getContext('2d'), stage = await createStage(canvas, { turn: TURN, pitch: PITCH }), { K, cast, C } = stage, fx = K.fx, town = stage.towns[0], noise = createNoise();
const X = x => x + HUB[0], Z = z => z + HUB[1], h0 = (x, z) => Math.max(0, K.ground.y(X(x), Z(z))), scr = (x, z, h = 0) => K.px.screen(X(x), h0(x, z) + h, Z(z));

/* ---------- a new day ---------- */

let g = null, state = null, bodies = new Map(), boats = [], camp = [], began = 0, unit = 20, shake = 0, ended = 0, seen = JSON.parse(store.get('seen') || '{}'), best = +(store.get('best') || 0), day = clamp(+(store.get('day') || 1), 1, 99), rounds = 0;
const looks = { bare: true, homes: 4, burnt: new Set(), shut: false, wall: 1 };
function fresh() {
    rounds++; g = createGame(1 + Math.floor(rnd() * 1e6), { teach: !seen.fire, day }); Object.assign(looks, { homes: g.homes, burnt: g.burnt, shut: false, festival: false });
    state = { seed: rounds, v: 'nightfall', t: 0, y: 0, era: 1, pop: 260, falls: 0, d: { economy: 40, military: 46, people: 60, belief: 46 }, m: { trust: 60, fairness: 55, freedom: 50, nature: 62 }, marks: [], warn: [], looks };
    bodies = new Map(); boats = []; camp = []; stage.show(state); for (const q of town.slots) { if (q.cur === 'field') { q.sow = 'wheat'; q.crop = 1; } } town.dirty = true; ended = 0; $('end').hidden = true; finger = null; lit = ''; idleFor = 0; showed = {}; frameIt();
}
function frameIt() {
    const w = innerWidth, h = innerHeight, tall = h > w; unit = Math.min(w / (tall ? 13.6 : 24), (h - 20) / (tall ? 25.5 : 25)); const k = K.px.dot * K.px.scale, up = 5.4; view.x = X(up); view.z = Z(0); view.zoom = unit / k; over.width = Math.ceil(w / 2); over.height = Math.ceil(h / 2);
}
const view = { x: 0, z: 0, zoom: 20 };
addEventListener('resize', () => { stage.resize(); frameIt(); });

/* ---------- the finger ---------- */

let finger = null, down = 0, moved = 0, sx = 0, sy = 0, px = 0, py = 0, touch = false, id = null, idleFor = 0;
const aim = () => { const [x, z] = stage.under(px, py - (touch ? 16 : 0)); finger.x = x - HUB[0]; finger.z = z - HUB[1]; };
canvas.addEventListener('pointerdown', e => { noise.wake(); if (id !== null || g?.over) return; e.preventDefault(); id = e.pointerId; try { canvas.setPointerCapture(id); } catch { /* an old pointer */ } touch = e.pointerType !== 'mouse'; sx = px = e.clientX; sy = py = e.clientY; moved = 0; down = performance.now(); finger = { x: 0, z: 0 }; aim(); g.press(); });
canvas.addEventListener('pointermove', e => { if (e.pointerId !== id) return; px = e.clientX; py = e.clientY; moved = Math.max(moved, Math.hypot(px - sx, py - sy)); aim(); });
const lift = e => { if (e.pointerId !== id) return; id = null; const f = finger; finger = null; if (e.type === 'pointerup' && f && moved < 12 && performance.now() - down < 260 && Math.hypot(f.x - PLACES.gate.x, f.z) < 2.6) g.tapGate(); };
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, lift); canvas.addEventListener('contextmenu', e => e.preventDefault()); box.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
$('gate').addEventListener('click', () => { noise.wake(); if (!g.over) { g.tapGate(); seen.gate = 1; } });
$('mute').replaceChildren(icon('sound')); $('mute').addEventListener('click', () => { noise.wake(); noise.off = !noise.off; $('mute').setAttribute('aria-pressed', noise.off); $('mute').replaceChildren(icon(noise.off ? 'mute' : 'sound')); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { id = null; finger = null; } });

/* ---------- people ---------- */

const PLAIN = ['man', 'woman', 'man2', 'woman2'], CLOTHES = { fire: 'jar', farm: 'bread', build: 'builder' }, RED = [.52, .13, .11], SAND = [.72, .56, .38], team = K.team;
function body(p, set, who, tint, dt, o = {}) {
    let a = bodies.get(p.id); if (a && (a.name !== set || a.gone)) { a.gone = true; a = null; } if (!a) { a = cast.add(set, who, X(p.x), Z(p.z), { own: true, tint, dir: p.dir, seed: (p.id * .377) % 1, size: 1.5, k: o.k ?? .4 }); bodies.set(p.id, a); }
    cast.wear(a, who); a.tint = tint; a.x = X(p.x); a.z = Z(p.z); a.dir = p.dir; a.walk = p.v > .35; a.ph = (a.ph + Math.min(p.v || 0, 4.4) * dt * .92) % 1; a.arms = !!o.arms; a.work = !!o.work; a.pace = o.pace || 0; if (o.glad) a.glad = .2; a.mark = turnNo; return a;
}
let turnNo = 0;
function people(dt) {
    turnNo++; for (const p of g.people) {
        const job = p.busy ? p.job?.kind : '', hits = p.hit && g.t - p.hit < .12, who = p.guard ? 'guard' : p.st === 'act' && CLOTHES[p.job.kind] || PLAIN[p.id % 4], tint = p.guard ? team : p.new ? SAND : dye(p.id * 7 % 97, 2);
        body(p, 'folk', who, tint, dt, { k: began < 1 ? 1 : .3, arms: job === 'drill' || job === 'fire' || hits || g.over?.how === 'stood', work: job === 'build' || job === 'farm', pace: hits ? 2.6 : job === 'fire' ? 1.5 : job === 'drill' ? 1.7 : 1.6, glad: job === 'dance' || g.over?.how === 'stood' });
    }
    for (const o of g.raiders) body(o, 'raiders', o.sack ? 'thief' : 'raider', RED, dt, { k: 1, arms: o.hit && g.t - o.hit < .15, pace: 2.6 });
    for (const o of g.guests) body(o, 'guests', PLAIN[o.id % 4], SAND, dt, { k: 1 });
    // Those who come through the desert to the gate: here they only walk and hammer; once they are in, the rules lead them.
    const s = g.siege; if (s && !camp.length) camp = Array.from({ length: s.n }, (_, i) => ({ id: `s${rounds}.${i}`, x: 32, z: (i % 6 - 2.5) * .75, dir: -1.57, v: 0, row: Math.floor(i / 6) })); if (!s) camp = [];
    for (const [i, o] of camp.entries()) { const to = 20 + o.row * .8 + (s.here ? Math.sin(g.t * 9 + i) * .08 : 0), x0 = o.x; if (!s.here) o.x = mix(to, to + 11, clamp(s.left / 5.5, 0, 1)); else o.x = to; o.v = s.here ? 0 : Math.abs(o.x - x0) / dt || 2; body(o, 'siege', i % 4 === 0 ? 'torch' : 'raider', RED, dt, { k: 1, arms: s.here && o.row === 0, pace: 2.2 }); }
    for (const [k, a] of bodies) if (a.mark !== turnNo) { a.gone = true; bodies.delete(k); }
}

/* ---------- what has happened ---------- */

const pops = []; function pop(x, z, text, colour) { if (pops.length > 9) return; const el = document.createElement('span'), p = scr(x, z, 1.6); el.className = 'pop'; el.textContent = text; el.style.cssText = `left:${p.x}px;top:${p.y}px;--c:${colour}`; $('signs').append(el); pops.push(el); setTimeout(() => { el.remove(); pops.splice(pops.indexOf(el), 1); }, 1000); }
const bits = (x, z, y, n, c, wide = .6, up = 2.6, out = 1.6, size = .07) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = rnd() * out; fx.bit(X(near(x, wide)), h0(x, z) + y, Z(near(z, wide)), Math.cos(a) * r, up * (.6 + rnd() * .6), Math.sin(a) * r, 1 + rnd() * .8, size, c[0] * (.8 + rnd() * .4), c[1] * (.8 + rnd() * .4), c[2] * (.8 + rnd() * .4)); } };
const GOLD = [1, .72, .16], WATER = [.42, .78, 1.2], BLOOD = [.62, .06, .05], CLOTH = [[1, .3, .2], [1, .8, .2], [.3, .7, 1], [.95, .95, .95], [.75, 1, .2]];
const cloud = (x, z, k) => fx.dust(X(x), h0(x, z) + .1, Z(z), k), slot = i => town.slots.find(q => q.home && q.order === i);
const HEAR = {
    join: e => { noise.join(e.n); bump($('count')); }, shy: e => { noise.play('shy'); pop(e.x, e.z, 'No!', '#ff9d8a'); }, fire: () => { noise.play('fire'); }, out: e => { noise.play('out'); pop(e.x, e.z, 'Saved', '#8fd8ff'); bits(e.x, e.z, 1.2, 26, WATER, 1.6, 3.2, 2); for (let i = 0; i < 5; i++) fx.puff(X(near(e.x, 1.6)), h0(e.x, e.z) + 1.4, Z(near(e.z, 1.6))); if (!seen.fire) { seen.fire = 1; keep(); } },
    burnt: e => { noise.play('burnt'); shake = 1; cloud(e.x, e.z, 10); pop(e.x, e.z, 'Burnt', '#ff7a5c'); }, house: e => { noise.play('house'); fx.done(X(e.x), h0(e.x, e.z), Z(e.z), 1.3, 0, 1.6); cloud(e.x, e.z, 4); pop(e.x, e.z, `+${e.n}`, '#c6ff3d'); bump($('folk')); },
    grain: e => { noise.play('grain'); pop(e.x, e.z, '+4', '#ffd45c'); bump($('grain')); }, reaped: e => { noise.play('reaped'); bits(e.x, e.z, .5, 24, GOLD, 2.4, 3, 1.4); }, ripe: () => { noise.play('ripe'); }, guard: e => { noise.play('guard'); bits(e.x, e.z, 1.2, 12, [.5, .8, 1.2], .3, 3, 1.6); pop(e.x, e.z, 'Guard', '#8fd8ff'); },
    boats: e => { noise.play('boats'); const n = Math.max(1, Math.round(e.n / 3)); for (let i = 0; i < n; i++) { const z = e.z + (i - (n - 1) / 2) * 2.3, from = z - 17 - i * 1.4, path = []; for (let u = from; u < z - 2; u += 1.5) path.push([middle(Z(u)) + (i % 2 - .5), Z(u)]); path.push([middle(Z(z)) - .2, Z(z - 1)], [X(-8.5), Z(z)]); let long = 0; for (let k = 1; k < path.length; k++) long += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); boats.push(cast.boat('raid', i % 2 ? 'canoe' : 'war', path, { torch: true, stay: true, speed: long / 5.1, tint: RED })); } },
    landed: e => { noise.play('landed'); if (e.gate) { shake = 1; noise.play('broken'); cloud(18, 0, 10); } }, siege: () => noise.play('siege'), atgate: () => { noise.play('atgate'); shake = .5; }, beaten: e => { noise.play('beaten'); bits(e.x, e.z, .8, 14, RED, .3, 3, 2.2); cloud(e.x, e.z, 2); }, dead: e => { noise.play('dead'); bits(e.x, e.z, .8, 9, BLOOD, .2, 2, 1.2); pop(e.x, e.z, '−1', '#ff7a5c'); }, steal: e => { noise.play('steal'); bits(e.x, e.z, .9, 10, GOLD); }, robbed: () => { noise.play('robbed'); pop(-6.4, 0, 'Stolen', '#ffd45c'); }, hungry: e => { noise.play('hungry'); pop(e.x, e.z, 'Hungry', '#ff9d8a'); },
    guests: () => noise.play('guests'), welcome: e => { noise.play('welcome'); pop(e.x, e.z, '+1', '#c6ff3d'); bump($('folk')); }, gate: e => { noise.play(e.broken ? 'broken' : 'gate'); cloud(18.8, 0, 3); town.dirty = true; }, begin: () => { noise.play('begin'); showed = {}; }, end: () => {}
};
const keep = () => store.set('seen', JSON.stringify(seen)), bump = el => { el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); };

/* ---------- what the town looks like after that ---------- */

let sprayAt = 0, chipAt = 0, clapAt = 0, smokeKey = '', lit = '', showed = {};
stage.trouble.more = {
    draw(lot) { for (const f of g?.fires || []) { const l = lot('so_flames', {}), y = h0(f.x, f.z), k = f.k; l.add(X(f.x) - .35, y + 1.0, Z(f.z) + .25, 0, .35 + 1.25 * k, 1, .3, 0, 1, 1, 1, 1); if (k > .28) l.add(X(f.x) + .45, y + .85, Z(f.z) - .25, 1, .2 + 1.1 * k, 1, .7, 0, 1, 1, 1, 1); if (k > .55) { l.add(X(f.x) - .5, y + .1, Z(f.z) + .95, 2, .2 + 1.0 * k, 1, .5, 0, 1, 1, 1, 1); l.add(X(f.x) + 1.0, y + .1, Z(f.z) + .5, 2, .1 + .9 * k, 1, .2, 0, 1, 1, 1, 1); } }
        const n = Math.min(6, Math.ceil((g?.food || 0) / 14)); if (g?.food > 3) lot('so_goods', { n }).add(X(-.2), h0(-.2, 4.5), Z(4.5), .4, 1.1, 1, .5, 0, ...team, 0); const stalls = [[16.9, -1.9], [-4.2, -2.4], [-3.4, 1.6], [4.9, -4.2], [16.9, 4.6]]; for (let i = 0; i < Math.min(5, Math.floor((g?.taken || 0) / 5)); i++) lot('so_stall', { v: i }).add(X(stalls[i][0]), h0(...stalls[i]), Z(stalls[i][1]), Math.PI / 2 * (i % 2), 1, 1, .5, 0, ...team, 0);
        const next = g && !g.burnt.size && g.building < .2 && site(); if (next) { lot('supplies', { v: 1 }).add(X(next.x - .3), h0(next.x, next.z), Z(next.z), .5, 1.5, 1, .4, 0, 1, 1, 1, 0); lot('so_bundle', { v: 1 }).add(X(next.x + .5), h0(next.x, next.z), Z(next.z + .5), 1, 1.2, 1, .4, 0, 1, 1, 1, 0); }
        const banners = Math.min(4, Math.floor(guards() / 5)), B = [[.3, -4.9], [16.9, 1.3], [5.2, -5.6], [-3.6, -4.8]]; for (let i = 0; i < banners; i++) lot('so_spears', {}).add(X(B[i][0]), h0(...B[i]), Z(B[i][1]), Math.PI / 2 * i, .8, 1, .5, 0, ...team, 0); },
    smoke(list) { for (const f of g?.fires || []) list.push({ id: `n${f.i}`, x: X(f.x), y: h0(f.x, f.z) + 1.9, z: Z(f.z), small: false, dark: true, k: .5 + 1.5 * f.k }); }
};
const site = () => PLACES.home[g.burnt.size ? [...g.burnt][0] : g.homes], led = () => g.people.reduce((n, p) => n + (p.st === 'act' && p.job.touch === g.touch), 0), guards = () => g.people.reduce((n, p) => n + p.guard, 0);
function townwork(dt) {
    const d = g.did, S = stage.S[0]; state.d.military = clamp(46 + guards() * 3, 0, 95); state.d.belief = clamp(26 + g.heart * 30 + d.dance * .35, 0, 95); state.d.economy = clamp(34 + g.food * .35 + g.taken * 1.4, 0, 90); looks.festival = d.dance > 26; looks.shut = !g.open; looks.homes = g.homes;
    // The house that grows under their hands, and the one that fell to the fire.
    for (const i of g.burnt) { const q = slot(i); if (q && !q.burnt) { q.burnt = true; town.begin(q, 'burnt', S); q.dur = 1.1; } } for (const q of town.slots) if (q.burnt && !g.burnt.has(q.order)) { q.burnt = false; }
    const at = g.burnt.size ? [...g.burnt][0] : g.homes, q = slot(at); if (q && g.building > .2) { if (q.nxt === null) { town.begin(q, town.name(q, S), S); q.dur = 1e9; q.mine = true; } if (q.mine) { const to = clamp(g.building / (13 + g.homes * 2.2), .02, .96); if (Math.abs(q.p - to) > .02) { q.p = to; town.dirty = true; } } }
    for (const q of town.slots) if (q.mine && q.order < g.homes && !g.burnt.has(q.order)) { q.mine = false; q.p = 1; q.dur = 1; } else if (q.mine && q.order !== at) { q.mine = false; town.settle(q); q.cur = ''; }
    let i = 0; for (const q of town.slots) if (q.kinds[1] === 'field') { const f = g.fields[i++], step = f.ripe ? 3 : f.k > .5 ? 2 : f.k > .12 ? 1 : 4; if (q.crop !== step) { q.crop = step; town.dirty = true; } }
    if (g.fires.length) stage.trouble.dirty = true; const key = g.fires.map(f => f.i + ':' + Math.round(f.k * 5)).join(); if (key !== smokeKey) { smokeKey = key; town.lampAt = true; stage.trouble.dirty = true; } const more = `${Math.ceil(g.food / 14)}.${Math.floor(g.taken / 5)}.${Math.floor(guards() / 5)}.${g.homes}.${g.burnt.size}.${g.building < .2}`; if (more !== lit) { lit = more; stage.trouble.dirty = true; }
    // Water, grain, splinters, sparks: something flies wherever hands are at work.
    if ((sprayAt -= dt) < 0) { sprayAt = .05; for (const p of g.people) { if (!p.busy) { if (p.hit && g.t - p.hit < .1 && rnd() < .3) { noise.play('hit'); bits(p.x, p.z, .9, 2, [1.3, .9, .4], .4, 1.6, 1.6, .05); } continue; } const j = p.job, k = j.kind; if (k === 'fire' && rnd() < .34) { const f = j.at, t = .8; for (let i = 0; i < 3; i++) fx.bit(X(p.x), h0(p.x, p.z) + .9, Z(p.z), (near(f.x, .9) - p.x) / t, 1.9 + rnd() * .5, (near(f.z, .9) - p.z) / t, t + .1, .085, ...WATER); noise.play('splash'); if (rnd() < .3) fx.puff(X(near(f.x, 1.2)), h0(f.x, f.z) + 1.5, Z(near(f.z, 1.2))); } else if (k === 'farm' && rnd() < .16) { bits(p.x, p.z, .4, j.at.ripe ? 3 : 1, j.at.ripe ? GOLD : [.4, .3, .15], .4, 2, .7, .06); noise.play('chop'); } else if (k === 'build' && rnd() < .15) { bits(mix(p.x, j.x, .4), mix(p.z, j.z, .4), .6, 2, [.9, .7, .45], .5, 1.8, 1, .06); noise.play('hammer'); if (rnd() < .3) cloud(mix(p.x, j.x, .5), mix(p.z, j.z, .5), 1); } else if (k === 'drill' && rnd() < .07) { noise.play('stamp'); cloud(p.x, p.z, 1); } } }
    if ((clapAt -= dt) < 0) { clapAt = .38; const n = g.people.filter(p => p.busy && p.job.kind === 'dance'); if (n.length) { noise.play('clap'); for (const p of n) if (rnd() < .5) bits(p.x, p.z, 1.2, 2, CLOTH[Math.floor(rnd() * 5)], .3, 2.4, .8, .07); } if (g.siege?.here && !g.open) { noise.play('ram'); shake = Math.max(shake, .35); cloud(19, near(0, 1.4), 2); } }
    if (boats.length && !g.raiders.length && !g.boats.length) { for (const b of boats) b.gone = true; boats = []; }
    for (const f of g.fires) { K.shine(X(f.x), 1.6, Z(f.z), 4 + 4 * f.k, 1.5 * f.k * (.9 + .15 * Math.sin(g.t * 13)), .6 * f.k, .14 * f.k); if (rnd() < dt * 9 * f.k) fx.spark(X(near(f.x, 1.2)), 1 + rnd(), Z(near(f.z, 1.2)), 1); }
    if (finger) K.shine(X(finger.x), .9, Z(finger.z), 2 + g.reach * .9, .75, .62, .34); let n = 0; for (const [k, a] of bodies) if (a.who === 'torch' && n++ < 4) K.shine(a.x, 1, a.z, 2.6, 1.1, .5, .15);
    const u = clamp(g.clock / LONG, 0, 1), f = stage.force; Object.assign(f, { held: true, rain: 0, low: 0, snow: 0, snowing: 0, hour: g.over ? f.hour + (g.over.how === 'stood' ? clamp(21.4 - f.hour, 0, dt * .4) : 0) : 8.4 + u * 11.9 });
}

/* ---------- what lies over the picture ---------- */

const ICON = { raid: ['sword', 'Raiders', '#ff7a5c'], siege: ['sword', 'Raiders', '#ff7a5c'], fire: ['fire', 'Fire', '#ffb347'], guests: ['peoples', 'Strangers', '#8fd8ff'], ripe: ['food', 'Harvest', '#ffd45c'], heart: ['spirits', 'Unhappy', '#d9b3ff'], hunger: ['food', 'Hungry', '#ff9d8a'] }, OFFER = { dance: ['spirits', 'Dance'], drill: ['guard', 'Train'], build: ['home', 'Build'], farm: ['food', 'Farm'] }, offers = new Map(), signs = new Map(); let signAt = 0, wants = [], folkN = -1, foodN = -1;
function overlay(dt) {
    if ((signAt -= dt) < 0) { signAt = .2; wants = g.over ? [] : g.wants(); if (g.teach) wants = wants.filter(w => w.kind === 'fire'); let ripe = 0, fires = 0; wants = wants.filter(w => w.kind === 'ripe' ? !ripe++ : w.kind === 'fire' ? fires++ < 2 : true).filter(w => !(finger && Math.hypot(w.x - finger.x, w.z - finger.z) < 3.2)).filter((w, i, l) => { const p = scr(w.x, w.z); w.px = p.x; w.py = p.y; return !l.slice(0, i).some(o => Math.abs(o.px - p.x) < 118 && Math.abs(o.py - p.y) < 44); }).slice(0, 4); const live = new Set(); wants.forEach((w, i) => { const key = w.kind + (w.kind === 'fire' ? `${w.x},${w.z}` : ''); live.add(key); let s = signs.get(key); if (!s) { const [ic, word, c] = ICON[w.kind], el = document.createElement('div'), inner = document.createElement('div'); el.className = 'sign'; inner.style.setProperty('--c', c); inner.append(icon(ic)); seen[`w${w.kind}`] = (seen[`w${w.kind}`] || 0) + 1; if (seen[`w${w.kind}`] < 7) inner.append(word); el.append(inner); $('signs').append(el); signs.set(key, s = { el }); } s.w = w; }); for (const [k, s] of signs) if (!live.has(k)) { s.el.remove(); signs.delete(k); } }
    for (const { el, w } of signs.values()) { const p = scr(w.x, w.z, w.kind === 'fire' ? 3.1 : w.kind === 'ripe' ? 1 : 2.2); el.style.translate = `${clamp(p.x, 64, innerWidth - 64).toFixed(0)}px ${clamp(p.y, 96, innerHeight - 40).toFixed(0)}px`; }
    // Whoever leads people is shown where they could be useful; the names go again when the finger is lifted.
    const open = finger && !g.teach && !g.over && g.count + led() > 2, near1 = open && g.task(finger), spots = { dance: PLACES.temple, drill: PLACES.drill, build: site(), farm: g.fields.find(f => !f.ripe) }; for (const k in OFFER) { let el = offers.get(k); if (!el) { el = document.createElement('span'); el.className = 'offer'; el.append(icon(OFFER[k][0]), OFFER[k][1]); $('signs').append(el); offers.set(k, el); } const o = spots[k], on = !!(open && o && !g.raiders.length && !(k === 'dance' && wants.some(w => w.kind === 'heart'))); el.classList.toggle('on', on); if (on) { el.classList.toggle('here', near1?.kind === k && Math.hypot(near1.x - o.x, near1.z - o.z) < .1); const p = scr(o.x, o.z, k === 'dance' ? 1.6 : .3); el.style.translate = `calc(${clamp(p.x, 46, innerWidth - 46).toFixed(0)}px - 50%) calc(${p.y.toFixed(0)}px - 50%)`; } }
    const n = g.people.length, f = Math.floor(g.food); if (n !== folkN) { folkN = n; $('folk').replaceChildren(icon('people'), String(n)); } if (f !== foodN) { foodN = f; $('grain').replaceChildren(icon('food'), String(f)); $('grain').classList.toggle('low', f < 6); } $('day').firstElementChild.style.width = `${clamp(g.clock / LONG, 0, 1) * 100}%`;
    const c = $('count'); const n1 = finger ? g.count + led() : 0; c.hidden = !n1; if (n1) { if (c.textContent !== String(n1)) c.textContent = n1; c.style.translate = `calc(${px.toFixed(0)}px - 50%) ${(py - (touch ? 96 : 62)).toFixed(0)}px`; }
    const b = $('gate'), danger = !!g.siege, show = !g.over && (danger || g.guests.length > 0 || !g.open); b.hidden = !show; if (show) { const word = g.open ? 'Shut' : 'Open'; if (b.dataset.w !== word) { b.dataset.w = word; b.replaceChildren(icon('lock'), word); } b.classList.toggle('hot', danger && g.open); const p = scr(18.8, 0); b.style.translate = `${p.x.toFixed(0)}px ${Math.min(p.y + 26, innerHeight - 60).toFixed(0)}px`; }
    ring(dt); teach(dt);
}
// The call goes out over the ground in rings of little squares, as far as it is heard.
let ringAt = 0; function ring(dt) {
    pen.clearRect(0, 0, over.width, over.height); if (!finger) { ringAt = 0; return; } ringAt += dt; const o = scr(finger.x, finger.z, .05), ox = o.x / 2, oy = o.y / 2, u = unit / 2, flat = Math.sin(PITCH), circle = (r, k, c, size = 2) => { const n = Math.max(12, Math.round(r * u * .9)); pen.fillStyle = c; pen.globalAlpha = k; for (let i = 0; i < n; i++) { const a = i / n * TAU + ringAt * .5; pen.fillRect(Math.round(ox + Math.cos(a) * r * u), Math.round(oy + Math.sin(a) * r * u * flat), size, size); } };
    circle(g.reach, .8, '#ffe2a0'); const w = (ringAt * 1.6) % 1; circle(g.reach * w, .7 * (1 - w), '#ffffff'); const T = g.task(finger); if (T) { const p = scr(T.x, T.z, .05), r = (T.r + .5) * u; pen.globalAlpha = .55 + .35 * Math.sin(ringAt * 9); pen.fillStyle = '#c6ff3d'; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; pen.fillRect(Math.round(p.x / 2 + Math.cos(a) * r), Math.round(p.y / 2 + Math.sin(a) * r * flat), 2, 2); } } pen.globalAlpha = 1;
}
// A hand that shows it once: only the first time, and only while the player does nothing.
let ghostAt = 0; function teach(dt) {
    idleFor = finger ? 0 : idleFor + dt; const hand = $('ghost'), hint = $('hint'), first = g.teach && !g.over; let to = null, from = null; if (first) { to = g.fires[0]; from = { x: 4.4, z: -1 }; } else if (idleFor > 2.2 && !g.over && !g.fires.length) { const w = wants.find(w => /ripe|raid/.test(w.kind) && !seen[`h${w.kind}`]); if (w) { to = w; from = { x: 4.4, z: 0 }; showed.now = w.kind; } } else if (finger && showed.now) { seen[`h${showed.now}`] = 1; showed.now = ''; keep(); }
    const words = first ? finger ? led() ? null : g.count > 2 ? ['Lead them to the fire'] : ['Hold'] : ['Hold and drag', 'People follow your finger'] : g.clock < 3.6 && !g.over && !finger && g.clock > 0 ? day > 1 ? [`Day ${day}`, 'More of them are coming.'] : ['Keep them safe until night'] : null, key = words ? words.join() : ''; if (hint.dataset.k !== key) { hint.dataset.k = key; hint.hidden = !words; if (words) { const s = document.createElement('small'); s.textContent = words[1] || ''; hint.replaceChildren(words[0], ...(words[1] ? [s] : [])); } }
    if (!to || finger) { hand.toggleAttribute('hidden', true); ghostAt = 0; return; } ghostAt += dt; const t = ghostAt % 2.6, k = clamp((t - .7) / 1.2, 0, 1), e = k * k * (3 - 2 * k), a = scr(from.x, from.z), b = scr(to.x, to.z), on = t > .3 && t < 2.2; hand.toggleAttribute('hidden', false); hand.style.translate = `${mix(a.x, b.x, e).toFixed(1)}px ${mix(a.y, b.y, e).toFixed(1)}px`; hand.style.scale = on ? '.9' : '1.08'; hand.style.opacity = t > 2.35 ? 0 : 1;
    if (on) { const x = mix(a.x, b.x, e) / 2, y = mix(a.y, b.y, e) / 2, r = 13 + 4 * Math.sin(t * 9); pen.fillStyle = '#ffe2a0'; for (let i = 0; i < 26; i++) { const q = i / 26 * TAU; pen.fillRect(Math.round(x + Math.cos(q) * r), Math.round(y + Math.sin(q) * r * .76), 2, 2); } }
}

/* ---------- nightfall ---------- */

const WORDS = { stores: 'A town of full barns', houses: 'A town of builders', spears: 'A town of spears', dance: 'A town that dances', even: 'A town of many hands', nobody: 'A quiet town' };
function finish() {
    const o = g.over, stood = o.how === 'stood', [title, why] = stood ? [WORDS[o.kind], o.sent > o.taken ? 'Strangers were turned away.' : o.taken ? `${o.taken} strangers found a home.` : ''] : ['The town fell', o.homes ? 'Too few were left.' : 'Every house burnt down.'], end = $('end'), li = (ic, n, name, bad) => { const l = document.createElement('li'); if (bad) l.className = 'bad'; l.append(icon(ic), String(n)); l.setAttribute('aria-label', `${n} ${name}`); return l; }, h = document.createElement('h1'), p = document.createElement('p'), u = document.createElement('ul'), b = document.createElement('button'); noise.play(stood ? 'night' : 'fallen'); const score = stood ? o.people : 0, record = score > best; if (record) { best = score; store.set('best', best); } if (stood) store.set('day', ++day);
    h.textContent = title; p.textContent = stood ? record && rounds > 1 ? `${why} Your most people so far.` : best > score ? `${why} Your best: ${best} people.` : why : why; u.append(li('people', o.people, 'people'), li('home', o.homes, 'houses'), li('guard', o.guards, 'guards')); b.type = 'button'; b.textContent = stood ? `Day ${day}` : 'Again'; b.addEventListener('click', () => { noise.wake(); fresh(); }); end.replaceChildren(h, p, u, b); end.hidden = false; keep();
}

/* ---------- once a picture ---------- */

let before = 0; function advance(dt) { for (let left = dt; left > 1e-4;) { const k = Math.min(left, 1 / 30); left -= k; g.step(k, finger); } for (const e of g.news.splice(0)) HEAR[e.type]?.(e); }
function draw(dt) {
    if (g.over && !ended) { ended = 1e-6; finger = null; id = null; } if (ended) { ended += dt; if (g.over.how === 'stood') for (const p of g.people) p.v = 0; if (ended > 1.4 && $('end').hidden) finish(); if (g.over.how === 'stood' && rnd() < dt * 7) bits(near(6, 14), near(0, 12), 2, 5, CLOTH[Math.floor(rnd() * 5)], .6, 3, 1.4, .08); }
    people(dt); townwork(dt); shake = Math.max(0, shake - dt * 2.2); const q = still ? 0 : shake * shake * .35; stage.hold(view.x + near(0, q), view.z + near(0, q), view.zoom); stage.frame(dt, state); overlay(dt); began++; noise.beat({ crowd: finger ? g.count : 0, danger: g.over ? 0 : g.raiders.length + g.fires.length + (g.siege ? 1 : 0), night: g.clock / LONG });
}
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - before) / 1000 || .016); before = t; if (document.hidden || hand.held) return; if (!g.over) advance(dt); draw(dt); }
const hand = globalThis.hand = { get g() { return g; }, get finger() { return finger; }, stage, held: false, fresh, advance, draw, scr, noise, set f(v) { if (v && !finger) { finger = { ...v }; g.press(); } else if (v) Object.assign(finger, v); else finger = null; if (v) { const p = scr(v.x, v.z); px = p.x; py = p.y; } }, HOMES };
fresh(); $('wait').hidden = true; document.body.dataset.ready = ''; requestAnimationFrame(frame);
