// The town as a living picture of one state `s` (see CONTRACT.md). It only looks at the state and never changes it. Ground, light, people, smoke and most models come from the older game in play/fire; the plan of the valley, the buildings that rise and fall, the crises and everybody who runs are here and in the files stage-*.js.
//
//   const stage = await createStage(canvas)
//   stage.show(s)   stage.frame(dt, s, { paused })   stage.inset({ top, bottom, left, right })   stage.resize()
//   stage.at(name) → { x, y, seen }   stage.look(name | null, { zoom, seconds })   stage.tap(x, y) → { domain?, spot?, person?, other? }   stage.pan(dx, dy)   stage.zoom(k, x, y)
//   stage.flare(name, kind, seconds)   stage.glow(name, 0..1, colour)   stage.run({ from, to, n, kind, seconds, done })   stage.people(n)   stage.path(a, b, state)   stage.scene(name)   stage.photo({ w, h })
//   Places: economy military people belief · fields stores market wells houses healers gate watch court temple school boats · fire · other · other:market and so on for the far bank · or { x, z } of the map
//   s.looks: wall 0 to 2, patrol 0 to 4 pairs, shut (the gate), festival, statue, stones [{ crack }], dark, quiet, crowd 'court' …; the same in s.other.looks       What a mark may look like: MARKS in stage-models.js
//   s.looks.bare: nobody walks about by himself, no guards, no boats: another game brings its own people     s.looks.burnt: Set of houses (by order) that have burnt down     stage.trouble.more = { draw(lot), smoke(list) }: things of its own
//   s.looks.gone ['wells', …] spots that are given up · s.looks.whole no scars of our own fall · s.looks.bridge a bridge to s.other · s.other.crisis a crisis over there, like s.crisis
//   stage.people(n, { kind: 'child' | 'guard' | 'old' | 'woman' | 'man' }) those who look like that first       stage.run(…) → { x, y, seen, done } follows the first runner
//   stage.under(x, y) → [x, z] of the map under a point of the screen     stage.hold(x, z, zoom) the camera stands there and stays     s.looks.homes how many houses
//   stage.force: { hour, rain, low … } holds the light still, for pictures and tests      stage.stats
import * as THREE from '../../fire/lib/three.js';
import { createPixels } from '../../fire/view/pixel.js';
import { createGround } from '../../fire/view/ground.js';
import { createLight } from '../../fire/view/light.js';
import { createFx } from '../../fire/view/fx.js';
import { createScenes } from '../../fire/view/scenes.js';
import { Lot, lotsOf, model } from '../../fire/view/stock.js';
import { N } from '../../fire/sim/land.js';
import { hash } from '../../fire/sim/rng.js';
import { clamp, mix, still as quiet } from '../../fire/view/maths.js';
import { HUB, RIVER, forest, middle, valley } from './stage-land.js';
import { register } from './stage-models.js';
import { createTown } from './stage-town.js';
import { createCast } from './stage-cast.js';
import { createTrouble } from './stage-trouble.js';
import { createSigns } from './stage-signs.js';

const Q = Math.PI / 2, IDS = ['economy', 'military', 'people', 'belief'], ease = k => k * k * (3 - 2 * k), GROWS = { era: [60, 600, 3600] };

// turn, pitch: how the camera stands (quarter turns; how steep). Another plan of the town: usePlan in stage-land.js, before this.
export async function createStage(canvas, { quality = 2, auto = true, turn: TURN = .5, pitch: PITCH = .5236 } = {}) {
    register(); const px = createPixels(canvas, { quality }); px.auto = auto; const size = () => px.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio); size();
    const scene = new THREE.Scene(); scene.userData.sort = false; const solid = px.solid(), low = px.solid(); low.userData.shade = null; const ground = createGround(px), light = createLight(px), fx = createFx(px), builds = new THREE.Group(), wood = new THREE.Group(), lots = new Map(), trees = [], treeLots = new Map(), view = { x: 0, y: 0, z: 0, rx: 1, rz: 0, ux: 0, uy: 0, uz: 0, w: 0, up: 0, down: 0 };
    const C = { x: HUB[0], z: HUB[1], zoom: 13, turn: TURN }, L = valley(), Tf = { id: 0, body: 'earth', seed: 11, site: { climate: 'desert' }, places: [], people: 40 }, F = { t: 40, rev: 0, age: 1, seed: 7, towns: [Tf], story: {}, hold: null, world: { home: 'nilevalley' } }, now = light.now; let clock = 40, owed = 0;
    ground.set(L, Tf); trees.push(...forest(ground));
    const K = { px, solid, ground, fx, F, L, crop: 2, team: [.30, .62, .90], lot: lotsOf(builds, solid, lots, 4), relay() { replan = true; }, dust(q, k = 1) { for (let i = 0; i < k; i++) fx.dust(q.x + (Math.random() - .5) * q.w, q.y + .1, q.z + (Math.random() - .5) * q.d, 2); }, party(q) { fx.done(q.x, q.y, q.z, Math.max(q.w, q.d) / 2, 0, 1); } };
    const cast = K.cast = createCast(K), signs = K.signs = createSigns(K, { px, solid, scene }), towns = [createTown(K, 0)]; for (const o of [builds, towns[0].folk.group, cast.group, wood, ground.mesh, ground.water, fx.group]) scene.add(o); fx.colour(...K.team); ground.pave(0); cast.colour(...K.team);
    let s = null, S = [null, null], replan = false, drawAt = 0, readAt = 0, seedOf = null, inset = { top: 0, right: 0, bottom: 0, left: 0 }, turnTo = TURN, glide = null, home = true, hours = 9, wasEra = 0, culled = { x: 1e9 }, season = -1, treeAt = 0, treeMoves = true, share = -1, wearing = null, marksKey = '', thirst = 0, dim = 0, fell = 0, paused = false;
    const trouble = K.trouble = createTrouble(K, { towns, cast, fx, ground, light, signs, S, stage: () => stage });

    /* ---------- what the state says ---------- */

    const soft = [null, null]; // the four domains as they are shown: they follow the real ones within two seconds
    function read(side, o, fresh, dt) {
        const d = o.d, m = o.m || s.m, was = S[side], D = soft[side] ||= { ...d }; for (const k of IDS) D[k] = fresh ? d[k] : D[k] + (d[k] - D[k]) * Math.min(1, dt * 1.6); const R = was && !fresh ? was : S[side] = {}, looks = side ? o.looks || {} : s.looks || {}, c = side ? o.crisis || (s.crisis && /river/.test(s.crisis.id) ? s.crisis : null) : s.crisis;
        const era = clamp(o.era | 0, 0, 2), base = GROWS.era[era], fall = side ? o.fallen === true : !!(s.ruin || s.over?.how === 'fallen'), rich = clamp((o.pop || 40) / base, 0, 1.3), all = [7, 14, 21][era]; R.era = era; R.d = D; R.m = m; R.fallen = fall; R.crisis = c && !fall ? { id: c.id, here: c.phase === 'here', eased: c.eased || 0, from: c.from } : null;
        const n = clamp(Math.round(all * (.22 + .78 * Math.pow(rich, .6)) * (.60 + D.people / 235)), 2, all); R.homes = looks.homes ?? (was && !fresh && Math.abs(n - R.homes) < 2 && n !== all ? R.homes : n);
        const f = m.fairness; R.fair = f < 30 ? -1 : f > 70 ? 1 : R.fair === -1 && f < 36 ? -1 : R.fair === 1 && f > 64 ? 1 : 0; const hurt = !looks.whole && !!(side ? o.falls : s.falls), heal = clamp((Math.min(D.economy, D.military, D.people, D.belief) - 44) / 15, 0, 1), scars = hurt ? .3 * (1 - heal) : 0; /* what is healed breaks open again only when things get clearly worse */ if (!(was && !fresh) || scars < R.scars || scars > R.scars + .06 || !scars) R.scars = scars; R.stones = hurt && heal > .3; R.most = hurt ? mix(16 + 100 * Math.sqrt(rich), 100, heal) : 100; const mil = D.military; R.wall = looks.wall ?? (hurt && (o.pop || 0) < 60 ? 0 : era === 0 ? mil > 74 ? 1 : 0 : era === 1 ? 1 : 2);
        R.shut = m.freedom < 34 || c?.id === 'raiders' && c.phase === 'here' || !!looks.shut; R.shine = looks.dark ? .2 : 1; R.cheer = !!looks.festival || D.belief > 60; R.hurry = !!R.crisis || fall; R.gone = goneOf(looks.gone, R.gone); R.trade = R.gone.has('market') ? 0 : D.economy > 62 && m.freedom > 35 ? 2 : D.economy > 34 && m.freedom > 22 ? 1 : 0; R.looks = looks;
        R.people = looks.bare ? 0 : fall ? s.over ? 0 : 5 : Math.round(clamp(6.2 * Math.pow(Math.max(8, o.pop || 40), .36), 10, 118) * (looks.quiet ? .45 : 1) * (m.trust < 24 ? .7 : 1) * (c?.id === 'fever' && c.phase === 'here' ? .5 : 1) * (s.other ? .55 : 1)); R.eased = c?.eased || 0; trouble.read?.(R, side, o, fresh); return R;
    }
    const NONE = new Set(), goneOf = (l, old) => !l?.length ? NONE : old && old.size === l.length && l.every(k => old.has(k)) ? old : new Set(l), other = () => !!s?.other;
    function second() { if (towns[1]) return towns[1]; const t = createTown(K, 1); towns.push(t); scene.add(t.folk.group); return t; }

    function show(state) {
        s = state; seedOf = s.seed; soft[0] = soft[1] = null; S[0] = S[1] = null; cast.clear(); for (const k in picked) delete picked[k]; others.clear(); fx.clear(); trouble.clear(); signs.clear(); light.reset(); clock = F.t = 40 + (s.t || 0) % 100000; hours = 9 + (s.t || 0) * .055 % 8; share = -1; marksKey = ''; fell = s.ruin ? 9 : 0; read(0, s, true, 0); levels([planBoth(true)]); towns[0].show(S[0]);
        if (other()) { read(1, s.other, true, 0); second().folk.group.visible = true; levels(); towns[1].show(S[1]); } else if (towns[1]) towns[1].folk.group.visible = false; levels(); wear(true); wood2(true); stand(true); home = true; turnTo = C.turn = other() ? .82 : TURN; box = null; place(fit(), 0); trouble.start(true); draw(); lampAgain(); wasOther = other();
    }
    let wasOther = false; const live = () => other() ? towns : [towns[0]]; function planBoth() { return null; }
    function levels() { const flat = []; for (const t of live()) flat.push(...t.flats); if (flat.length) ground.level(flat); for (const t of trees) t.y = ground.y(t.x, t.z); }
    function wear(now1) { const it = ground.wear(function* (dab) { for (const t of live()) { t.wear(dab); yield; } for (const t of trees) if (!t.low && !t.far && t.k > .5) dab.shade(t.x, t.z, 1.4, .5); }, now1); if (now1) for (const i of it) void i; else wearing = it; ground.pave(S[0].era > 1 ? 1 : 0); }
    function stand(fresh) { const key = JSON.stringify([s.marks, s.looks?.stones, s.looks?.statue, s.other?.marks]); if (key === marksKey) return; marksKey = key; const mine = [...(s.marks || [])]; if (s.looks?.statue && !mine.some(m => m.id === s.looks.statue)) mine.push({ id: `statue:${s.looks.statue}`, look: 'hero', own: true }); towns[0].marks(mine, s.looks?.stones || [], fresh); if (other()) towns[1].marks(s.other.marks || [], s.other.looks?.stones || [], fresh); }

    /* ---------- trees: they go one by one where wood is cut, and come back ---------- */

    const treeLot = (name, v, small) => { const key = name + v; let l = treeLots.get(key); if (!l) { l = new Lot(model(name, { v, season: 1 }), small ? low : solid, 16); treeLots.set(key, l); wood.add(l.mesh); } return l; };
    function wood2(fresh, dt = 0) {
        const m = s.m.nature / 100, theirs = (s.other?.m || s.m).nature / 100, aim = clamp(.06 + m * 1.02, .05, 1); if (fresh || Math.abs(aim - share) > .012) { share = aim; treeMoves = true; const both = other(); for (const t of trees) { const a = t.x > RIVER ? aim : clamp(.06 + theirs * 1.02, .05, 1), near = t.far ? .22 : 0; const no = towns[0].keepOut(t.x, t.z) || both && towns[1].keepOut(t.x, t.z) || Math.abs(t.x - HUB[0]) < 3 && Math.abs(t.z - HUB[1]) < 3; t.gone = no ? 1 : !t.low && t.luck > a + near ? 2 : t.low && t.name !== 'rock' && t.name !== 'reeds' && t.luck > a + .15 ? 1 : 0; if (fresh) t.k = t.gone ? 0 : 1; } }
        if (!treeMoves || !fresh && (treeAt -= dt) > 0) return; treeAt = .09; treeMoves = false; for (const l of treeLots.values()) l.clear(); for (const t of trees) { const to = t.gone ? 0 : 1; if (t.k !== to) { t.k = to ? Math.min(1, t.k + .05 + t.luck * .04) : Math.max(0, t.k - .07); treeMoves = true; } if (t.gone === 2 && t.k < .5 && t.luck * 7 % 1 < .6) treeLot('stump', t.v, 1).add(t.x, t.y, t.z, t.turn, .85, 1, t.luck, 0, 1, 1, 1, 0); if (t.k > .02) treeLot(t.name, t.v, t.low).add(t.x, t.y, t.z, t.turn, t.size * t.k, 1, t.luck, 0, 1, 1, 1, 0); } for (const l of treeLots.values()) l.cull(view);
    }

    /* ---------- drawing lists ---------- */

    const cullAll = () => { for (const l of lots.values()) l.cull(view); for (const l of treeLots.values()) l.cull(view); };
    function draw() { for (const l of lots.values()) l.clear(); live().forEach((t, i) => t.draw(S[i])); trouble.draw(K.lot); for (const l of lots.values()) l.cull(view); }
    const lampList = []; let lampN = 0; const lamp = (x, y, z, r, kind, seed, side) => { const i = lampN++ * 6; lampList[i] = x; lampList[i + 1] = y + (y === .7 ? Math.max(0, ground.y(x, z)) : 0); lampList[i + 2] = z; lampList[i + 3] = r; lampList[i + 4] = kind; lampList[i + 5] = seed; };
    function lampAgain() { lampN = 0; K.bright = now.night < .35; const smoke = []; live().forEach((t, i) => { t.lamps(lamp, S[i]); t.smoke(smoke, S[i]); }); trouble.smoke(smoke); fx.smoke(smoke); }
    // Lights that somebody asked for shine by day as well; they take the place of the farthest lamps.
    const extra = [], U = px.uniforms; let extras = 0; const shineOn = (x, y, z, r, a, b, c) => { const o = extra[extras] ||= [0, 0, 0, 0, 0, 0, 0]; extras++; o[0] = x; o[1] = y; o[2] = z; o[3] = r; o[4] = a; o[5] = b; o[6] = c; }; K.shine = shineOn;
    function lamps() { light.lamps(lampList, lampN, C.x, C.z); const most = 32, k = Math.min(extras, 14), from = Math.min(U.uLampCount.value, most - k); for (let i = 0; i < k; i++) { const o = extra[i]; U.uLamps.value[from + i].set(o[0], o[1], o[2], o[3]); U.uLampColor.value[from + i].set(o[4], o[5], o[6]); } U.uLampCount.value = from + k; extras = 0; }

    /* ---------- camera ---------- */

    const wide = () => px.width / px.scale, high = () => px.height / px.scale, square = () => px.dot * px.scale * C.zoom, least = () => Math.max(6.2, high() / 92, wide() / 84), MOST = 40, shift = [0, 0], over = (dx, dy, out = shift) => { const a = C.turn * Q, c = Math.cos(a), i = Math.sin(a), k = square(), u = dx / k, v = dy / k / Math.sin(PITCH); out[0] = c * u + i * v; out[1] = -i * u + c * v; return out; };
    const hold = () => { C.zoom = clamp(C.zoom, least(), MOST); C.x = clamp(C.x, 4, 62); C.z = clamp(C.z, 12, 62); };
    function aim() { hold(); const o = over((inset.left - inset.right) / 2, (inset.top - inset.bottom) / 2); px.cam.x = C.x - o[0]; px.cam.z = C.z - o[1]; px.cam.y = 0; px.cam.zoom = C.zoom * px.scale; px.cam.turn = C.turn; px.cam.pitch = PITCH; }
    // The place from which all of the town is seen, in what the page leaves free. A phone lets the ends of the wall go.
    let box = null, boxKey = ''; function bounds() {
        const more = trouble.extent(), key = `${S[0].era}${other()}${turnTo}${!!more}`; if (box && boxKey === key) return box; boxKey = key; const a = turnTo * Q, c = Math.cos(a), i = Math.sin(a); let l = 1e9, r = -1e9, b = 1e9, t = -1e9; for (const T of live()) for (const q of T.slots) { if (!q.kinds[S[0].era] || q.home && q.order > 10 && !other() || q.id === 5 || q.id === 4) continue; const x = q.x - HUB[0], z = q.z - HUB[1], u = c * x - i * z, v = -(i * x + c * z) * Math.sin(PITCH), h = 1.5; l = Math.min(l, u - 1.2); r = Math.max(r, u + 1.2); b = Math.min(b, v - .8); t = Math.max(t, v + h); } for (const [px1, pz1] of more || []) { const x = px1 - HUB[0], z = pz1 - HUB[1], u = c * x - i * z, v = -(i * x + c * z) * Math.sin(PITCH); l = Math.min(l, u - .5); r = Math.max(r, u + .5); b = Math.min(b, v - .5); } return box = { l, r, b, t };
    }
    function fit() {
        const B = bounds(), k0 = px.dot * px.scale, w = Math.max(200, px.cssWidth - inset.left - inset.right) / k0, h = Math.max(200, px.cssHeight - inset.top - inset.bottom) / k0, zoom = clamp(Math.min(w / (B.r - B.l + (w < h ? -1 : 2)), h / (B.t - B.b + 1.5)), least(), 19), u = (B.l + B.r) / 2, v = (B.b + B.t) / 2, a = turnTo * Q, c = Math.cos(a), i = Math.sin(a), f = -v / Math.sin(PITCH); return { x: HUB[0] + c * u + i * f, z: HUB[1] - i * u + c * f, zoom };
    }
    function place(o, seconds) { if (!seconds) { C.x = o.x; C.z = o.z; C.zoom = o.zoom; glide = null; culled.x = 1e9; } else glide = { t: 0, long: seconds, x0: C.x, z0: C.z, k0: C.zoom, x1: o.x, z1: o.z, k1: clamp(o.zoom, least(), MOST) }; }
    function camera(dt) {
        const to = other() ? .82 : TURN; if (turnTo !== to) { turnTo = to; home = true; box = null; } if (C.turn !== turnTo) { const d = turnTo - C.turn; C.turn = now.still || Math.abs(d) < .002 ? turnTo : C.turn + d * (1 - Math.exp(-dt * 2.4)); }
        if (glide) { glide.t += dt / glide.long; const k = glide.t >= 1 || now.still ? 1 : ease(glide.t); C.x = mix(glide.x0, glide.x1, k); C.z = mix(glide.z0, glide.z1, k); C.zoom = mix(glide.k0, glide.k1, k); if (k === 1) glide = null; } else if (home && !scenes.busy) { const o = fit(), k = now.still ? 1 : 1 - Math.exp(-dt * 2.2); C.x += (o.x - C.x) * k; C.z += (o.z - C.z) * k; C.zoom += (o.zoom - C.zoom) * k; }
        aim(); px.aim(); const b = px.basis; view.x = px.cam.x; view.y = 0; view.z = px.cam.z; view.rx = b.r.x; view.rz = b.r.z; view.ux = b.u.x; view.uy = b.u.y; view.uz = b.u.z; view.w = wide() / C.zoom / 2 + 3; view.up = high() / C.zoom / 2 + 2.4; view.down = high() / C.zoom / 2 + 3.4;
        const c = culled; if (Math.abs(c.x - view.x) + Math.abs(c.z - view.z) > 1.4 || Math.abs(c.zoom / C.zoom - 1) > .04 || c.turn !== C.turn || c.w !== px.width || c.h !== px.height) { c.x = view.x; c.z = view.z; c.zoom = C.zoom; c.turn = C.turn; c.w = px.width; c.h = px.height; cullAll(); }
    }

    /* ---------- where things are ---------- */

    const spotOf = (name, side = 0) => { if (name && typeof name === 'object') return name; if (name === 'other') return { ...towns[other() ? 1 : 0].plan.spots.court, h: 2 }; if (typeof name === 'string' && name.startsWith('other:')) return second().plan.spots[name.slice(6)]; return towns[side].plan.spots[name] || trouble.spot(name) || null; };
    const heres = new Map(); function at(name) { let o = heres.get(name); if (!o) heres.set(name, o = { x: 0, y: 0, seen: false }); if (!s) return o; if (name === 'other' && !other()) { o.x = o.y = 0; o.seen = false; return o; } const p = spotOf(name); if (!p) { o.seen = false; return o; } const q = px.screen(p.x, Math.max(0, ground.y(p.x, p.z)) + (p.h || 0), p.z); o.x = q.x; o.y = q.y; o.seen = q.x > 0 && q.y > 0 && q.x < px.cssWidth && q.y < px.cssHeight; return o; }
    function look(name, { zoom, seconds = 1.1 } = {}) { if (!s) return false; if (name == null) { home = true; place(fit(), seconds); return true; } const p = spotOf(name); if (!p) return false; home = false; const a = turnTo * Q, up = (.6 + (p.h || 0) * .4) / Math.tan(PITCH), f = fit().zoom; place({ x: p.x - Math.sin(a) * up, z: p.z - Math.cos(a) * up, zoom: f * (zoom || 1.5) }, seconds); return true; }
    const ray = { from: new THREE.Vector3(), to: new THREE.Vector3() }; function under(x, y) { px.ray(x, y, ray); const { from: a, to: d } = ray, t = (a.y - .15) / -d.y; return [a.x + d.x * t, a.z + d.z * t]; }
    function tap(x, y) {
        const [gx, gz] = under(x, y), { from: a, to: d } = ray, out = {}; let best = null, near = 1e9, side = 0; for (const T of live()) for (const q of T.slots) { if (!q.cur && !q.nxt) continue; const hx = q.w / 2 - .1, hz = q.d / 2 - .1, h = Math.max(.3, (T.look(q, q.cur || q.nxt).m.size[1]) * .9); let t0 = -1e9, t1 = 1e9; for (const [o, v, lo, hi] of [[a.x, d.x, q.x - hx, q.x + hx], [a.y, d.y, q.y - .2, q.y + h], [a.z, d.z, q.z - hz, q.z + hz]]) { const p = (lo - o) / v, r = (hi - o) / v; t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)); } if (t0 <= t1 && t0 < near) { near = t0; best = q; side = T.side; } }
        if (!best) { near = Math.max(1.6, 26 / square()); for (const T of live()) for (const q of T.slots) { if (!q.kinds[T.plan.era]) continue; const r = Math.hypot(Math.max(Math.abs(gx - q.x) - q.w / 2, 0), Math.max(Math.abs(gz - q.z) - q.d / 2, 0)); if (r < near) { near = r; best = q; side = T.side; } } }
        if (best) { out.domain = best.dom; out.place = best.id; } if (other() && gx < RIVER || side) { out.other = true; } let least = Math.max(2.4, 30 / square()); const sp = towns[out.other && other() ? 1 : 0].plan.spots; for (const k of SPOTS) { const p = sp[k], r = Math.hypot(p.x - (best?.x ?? gx), p.z - (best?.z ?? gz)); if (r < least) { least = r; out.spot = k; } } if (Math.hypot(gx - sp.gate.x, gz - sp.gate.z) < 2.4) { out.spot = 'gate'; out.domain = 'military'; } let who = 20; seePeople(); for (const [i, p] of known) if (p.seen) { const r = Math.hypot(p.x - x, p.y + 6 - y); if (r < who) { who = r; out.person = i; } } for (const p of others.values()) if (p.seen) { const r = Math.hypot(p.x - x, p.y + 6 - y); if (r < who) { who = r; out.person = p.i; } } return out;
    }
    const SPOTS = ['fields', 'stores', 'market', 'wells', 'houses', 'healers', 'gate', 'watch', 'court', 'temple', 'school', 'boats'];

    /* ---------- people who can be known again ---------- */

    // Every one of the folk carries a number of their own in the drawing list; by that they are found again.
    // Guards and the children who run about belong to the cast; those who were asked for get a number from 1000 on.
    const known = new Map(), numbers = new Map(), chosen = [], picked = {}, others = new Map(), looksLike = { child: 'child', girl: 'child', old: 'old', crone: 'old', guard: 'guard', strong: 'guard', priest: 'priest', man: 'man', man2: 'man', woman: 'woman', woman2: 'woman' }; let nextOther = 1000; for (let i = 0; i < 160; i++) { const v = Math.sin(i * 12.9898 + 3 * 78.233 + 4.1) * 43758.5453; numbers.set(Math.fround(v - Math.floor(v)), i); }
    let sawAt = -1; function seePeople() {
        if (sawAt === now.time) return; sawAt = now.time; for (const p of known.values()) p.fresh = false; for (const mesh of towns[0].folk.group.children) { if (!mesh.visible) continue; const g = mesh.geometry, d = g.attributes.iAt.data.array, kind = asked ? kindOf(mesh) : ''; for (let i = 0, n = g.instanceCount * 12; i < n; i += 12) { const id = numbers.get(d[i + 6]); if (id === undefined || d[i + 11] !== -2 || d[i + 4] < .5) continue; let p = known.get(id); /* two may carry the same number after somebody has left: the nearer one is meant */ if (p && now.time - p.last < 2 && Math.hypot(p.wx - d[i], p.wz - d[i + 2]) > 1.5) continue; if (!p) known.set(id, p = { i: id, x: 0, y: 0, seen: false, fresh: true, wx: 0, wy: 0, wz: 0, last: 0 }); p.wx = d[i]; p.wy = d[i + 1]; p.wz = d[i + 2]; p.fresh = true; p.last = now.time; if (kind) p.kind = kind; } }
        for (const [id, p] of known) { if (now.time - p.last > 45) { known.delete(id); continue; } const q = px.screen(p.wx, p.wy + .8, p.wz); p.x = q.x; p.y = q.y; p.seen = p.fresh && q.x > 8 && q.y > 8 && q.x < px.cssWidth - 8 && q.y < px.cssHeight - 8; }
        for (const [a, p] of others) { if (a.gone || a.name !== p.set) { others.delete(a); p.seen = false; continue; } const q = px.screen(a.x, Math.max(0, ground.y(a.x, a.z)) + .8, a.z); p.x = q.x; p.y = q.y; p.seen = q.x > 8 && q.y > 8 && q.x < px.cssWidth - 8 && q.y < px.cssHeight - 8; }
    }
    // What somebody of the folk looks like is told by the clothes: the first corners after the legs are compared with a man, a woman, a child, an old one of this age.
    const CUT = [96, 192], like = new WeakMap(); let cuts = null, cutAge = 0; function kindOf(mesh) {
        const at = mesh.geometry.attributes.position?.array; if (!at) return ''; let k = like.get(at); if (k !== undefined) return k; const age = towns[0].plan.era ? 2 : 1; if (cutAge !== age) { cutAge = age; cuts = []; for (const [who, n] of [['man', 3], ['woman', 3], ['child', 4], ['old', 2]]) for (let v = 0; v < n; v++) cuts.push([who, model(who, who === 'child' || who === 'old' ? { v, age } : { v, age, dye: 1 }).geometry.attributes.position.array]); }
        k = ''; for (const [who, b] of cuts) { let same = at.length > CUT[1]; for (let i = CUT[0]; same && i < CUT[1]; i++) if (Math.abs(at[i] - b[i]) > 1e-4) same = false; if (same) { k = who; break; } } like.set(at, k); return k;
    }
    function lookFor(n, kind) {
        const l = picked[kind] ||= []; for (let i = l.length - 1; i >= 0; i--) if (l[i].a ? others.get(l[i].a) !== l[i] : known.get(l[i].i) !== l[i]) l.splice(i, 1); if (l.length >= n) return l.slice(0, n);
        const used = new Set(chosen); for (const k in picked) for (const p of picked[k]) used.add(p); for (const p of [...known.values()].sort((a, b) => a.i - b.i)) if (l.length < n && p.seen && p.kind === kind && !used.has(p)) l.push(p);
        for (const set of ['child', 'guard', 'patrol', 'priest']) for (const a of cast.set(set)) if (l.length < n && looksLike[a.who] === kind && !a.gone && !others.has(a)) { const q = px.screen(a.x, Math.max(0, ground.y(a.x, a.z)) + .8, a.z), p = { i: nextOther, x: q.x, y: q.y, seen: q.x > 8 && q.y > 8 && q.x < px.cssWidth - 8 && q.y < px.cssHeight - 8, kind, a, set }; if (!p.seen) continue; nextOther++; others.set(a, p); l.push(p); }
        if (l.length >= n) return l.slice(0, n); for (const p of [...known.values()].sort((a, b) => a.i - b.i)) if (l.length < n && p.seen && !used.has(p) && !l.includes(p)) l.push(p); return l.slice(0, n);
    }
    let asked = false; function people(n = 6, { kind } = {}) { if (kind && !asked) { asked = true; sawAt = -1; } seePeople(); if (kind) return lookFor(n, kind); for (let i = chosen.length - 1; i >= 0; i--) if (!known.has(chosen[i].i)) chosen.splice(i, 1); if (chosen.length < n) for (const p of [...known.values()].sort((a, b) => a.i - b.i)) { if (chosen.length >= n) break; if (p.seen && !chosen.includes(p) && !Object.values(picked).some(l => l.includes(p))) chosen.push(p); } return chosen.slice(0, n); }

    /* ---------- once a picture ---------- */

    // The clock runs by itself; a crisis may wish for an hour, and then the day hurries there and waits.
    function hour(dt) { const w = trouble.hour(); if (light.force.held) { hours = light.force.hour; return; } if (w !== null) { const d = (w - hours + 24) % 24; if (d > .04 && d < 23.9) hours = (hours + Math.min(d, dt * Math.min(3.4, .25 + d * 1.1))) % 24; } else { const night = hours > 19.6 || hours < 5.9; hours = (hours + dt * (night ? .42 : .076)) % 24; } }
    function frame(dt, state, { paused: stop = false } = {}) {
        if (!state && !s) return; if (state && (state !== s || state.seed !== seedOf)) { if (!s || state.seed !== s.seed || state.v !== s.v || state.t < s.t) show(state); else s = state; } const k = Math.min(dt, .1); paused = stop; now.still = quiet(); const go = stop ? 0 : k; now.time += now.still ? k * .12 : k; owed += go; if (owed >= 1) { owed -= 1; F.t++; } clock += go;
        if (other() !== wasOther) { wasOther = other(); if (wasOther) { read(1, s.other, true, 0); second().folk.group.visible = true; levels(); towns[1].show(S[1]); } else if (towns[1]) towns[1].folk.group.visible = false; levels(); wear(false); share = -1; marksKey = ''; stand(true); draw(); lampAgain(); box = null; }
        if ((readAt -= k) < 0) { readAt = .2; read(0, s, false, .2); if (other()) read(1, s.other, false, .2); stand(false); } trouble.step(go, k); hour(go); if (!light.force.held && !scenes.busy) light.force.hour = hours; if (!light.force.held) light.force.low = trouble.low(); if (!light.force.held && !scenes.busy) { const r = trouble.rain(); if (r === null) { light.force.rain = 0; } else light.force.rain = r; light.force.snow = light.force.snowing = 0; }
        light.step(k, F, Tf, clock); now.evening = clamp(1.1 - Math.abs(now.hour - 18.6) / 3.2, 0, 1) + .08; now.warm = true; now.grey = false; dusk(k);
        const q = trouble.crop() ?? (now.year % 4 < .5 ? 1 : now.year % 4 < 1.3 ? 2 : now.year % 4 < 2.5 ? 3 : now.year % 4 < 3 ? 4 : 1); K.crop = q; camera(k); let dirty = false; for (let i = 0; i < (other() ? 2 : 1); i++) { const t = towns[i]; t.step(go, S[i], now); t.grow(k, S[i]); dirty ||= t.dirty; } if (replan) { replan = false; for (const t of live()) { t.paths(); t.again(S[t.side]); } signs.relay(n => spotOf(n)); levels(); wear(false); share = -1; box = null; } if (wearing) { const t0 = performance.now(); while (performance.now() - t0 < 2) if (wearing.next().done) { wearing = null; break; } }
        if ((drawAt -= k) < 0 && (dirty || trouble.dirty)) { drawAt = .045; trouble.dirty = false; draw(); } if (live().some(t => t.lampAt) || K.bright !== now.night < .35 && (lampLate -= k) < 0) { lampLate = .5; for (const t of live()) t.lampAt = false; lampAgain(); } wood2(false, k);
        ground.step(k, now); earth(k); for (let i = 0; i < (other() ? 2 : 1); i++) { towns[i].folk.step(go, view, scenes.pace ?? trouble.pace(), now); towns[i].thin(k); } cast.step(go, view, now); trouble.late(go, now); signs.step(k, view, now, C.zoom); fx.step(k, view, now); lamps(); U.uTime.value = now.time % 3600; U.uReach.value.set(N / 2, N / 2, N / 2 + 8, 20); px.render(scene); U.uReach.value.w = 0;
    }
    let lampLate = 0;
    // Where the trees are gone the grass goes too, and the wind has the dust.
    function earth(dt) { const n = s.m.nature, dry = clamp((46 - n) / 40, 0, 1) * .85, want = Math.max(dry, clamp(now.low, 0, 1) * .9), lush = clamp((n - 60) / 40, 0, 1); thirst += (want - thirst) * Math.min(1, dt * .5); const a = ground.uniforms.uGrassA.value, b = ground.uniforms.uGrassB.value, g = now.grass; a.set(mix(g[0], .36, thirst) * (1 - lush * .25), mix(g[1], .27, thirst) * (1 + lush * .06), mix(g[2], .14, thirst)); b.set(mix(g[3], .50, thirst) * (1 - lush * .22), mix(g[4], .40, thirst) * (1 + lush * .06), mix(g[5], .22, thirst)); if (thirst > .45 && Math.random() < dt * 2.2 * thirst && !now.still) fx.dust(C.x + (Math.random() - .5) * 26, .1, C.z + (Math.random() - .5) * 26, 1); }
    // The whole picture darkens when a town falls, and where there is no light left.
    function dusk(dt) { const w = trouble.veil(); dim += (w - dim) * Math.min(1, dt * .9); if (dim < .01) return; const k = 1 - dim * .62; U.uSunColor.value.multiplyScalar(k); U.uSky.value.multiplyScalar(1 - dim * .4); U.uGroundLight.value.multiplyScalar(k); }

    /* ---------- the great moments of the older game, a picture to take home ---------- */

    const info = new Map(), scenes = createScenes({ px, light, folk: towns[0].folk, fx, ground, ways: towns[0].ways, solid, stage: scene, trees, info, C, hold, halt() { glide = null; }, usual: () => fit().zoom, houses() {}, look: k => ['none', {}], now: () => [F, Tf, clock] });
    function gather() { info.clear(); const h = towns[0].plan.hub, B = (line, homes) => ({ line, homes, size: [2, 2] }); info.set('hub', { id: 'hub', kind: 'campfire', x: h[0], z: h[1], y: .1, w: 4, d: 4, h: 1.5, p: { id: 'hub', kind: 'campfire', built: 1, work: 0 }, B: B('hearth') }); for (const q of towns[0].slots) if (q.cur) info.set(q.id, { id: q.id, kind: q.cur, x: q.x, z: q.z, y: q.y, w: q.w, d: q.d, h: 1.5, v: q.v, seed: q.seed, turn: q.turn, door: q.door, m: towns[0].look(q, q.cur).m, p: { id: q.id, kind: q.cur, built: 1, work: 1 }, B: B(q.home ? 'home' : /dock|landing/.test(q.cur) ? 'harbour' : /watch|lookout/.test(q.cur) ? 'watch' : q.dom === 'economy' ? 'farm' : 'faith', q.home ? 5 : 0) }); }
    function play(name) { return new Promise(done => { gather(); const end = () => { scenes.stop(); done(true); }; if (!s || !scenes.can(name) || !scenes.play(name, { still: quiet() }, end)) done(false); }); }
    function photo({ w = 640, h = 400 } = {}) { const was = { ...C }, side = inset, way = glide, lit = { ...light.force }, at1 = home; let im; try { im = px.shoot(w, h, () => { inset = { top: 0, right: 0, bottom: 0, left: 0 }; const B = bounds(), a = turnTo * Q, u = (B.l + B.r) / 2, f = -(B.b + B.t) / 2 / Math.sin(PITCH); C.x = HUB[0] + Math.cos(a) * u + Math.sin(a) * f; C.z = HUB[1] - Math.sin(a) * u + Math.cos(a) * f; C.zoom = clamp(Math.min(w / (B.r - B.l + 1), h / (B.t - B.b + 1)), 5, 24); glide = null; home = false; Object.assign(light.force, { held: true, hour: 15.8, rain: 0, snowing: 0 }); light.reset(); frame(0, s, { paused: true }); }); } finally { Object.assign(C, was); inset = side; glide = way; home = at1; for (const k in light.force) delete light.force[k]; Object.assign(light.force, lit); light.reset(); culled.x = 1e9; } const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(im, 0, 0); return c; }

    const stage = {
        show, frame, at, look, tap, under, hold(x, z, zoom) { glide = null; home = false; C.x = x; C.z = z; C.zoom = zoom; culled.x = 1e9; }, people, photo, scene: play, resize: size, force: light.force, now, C, K, towns, cast, scenes, trouble, S,
        inset(i) { inset = { top: 0, right: 0, bottom: 0, left: 0, ...i }; if (s && !glide && !home) aim(); }, pan(dx, dy) { glide = null; home = false; const o = over(dx, dy); C.x -= o[0]; C.z -= o[1]; hold(); }, zoom(k, x = px.cssWidth / 2, y = px.cssHeight / 2) { glide = null; home = false; const u = x - (px.cssWidth + inset.left - inset.right) / 2, v = y - (px.cssHeight + inset.top - inset.bottom) / 2; let o = over(u, v); C.x += o[0]; C.z += o[1]; C.zoom = clamp(C.zoom * k, least(), MOST); o = over(u, v); C.x -= o[0]; C.z -= o[1]; hold(); },
        flare: (name, kind = 'smoke', seconds) => { const p = spotOf(name); if (p) trouble.flare(p, kind, seconds); }, glow: (name, k, colour) => { const p = spotOf(name); if (p) signs.glow(name, p, k, colour); }, run: o => { const a = spotOf(o.from), b = spotOf(o.to); if (!a || !b) { o.done?.(); return { x: 0, y: 0, seen: false, done: true }; } return trouble.run(a, b, o, towns[o.from?.startsWith?.('other') ? 1 : 0].ways); }, path: (a, b, state) => { const p = spotOf(a), q = spotOf(b); if (p && q) signs.path(`${a}|${b}`, p, q, state, towns[0].ways); },
        get stats() { return { ...px.stats, trees: trees.length, people: towns[0].folk.count, cast: cast.all.length, lamps: lampN, quality: px.quality, hour: hours }; }, get quality() { return px.quality; }, set quality(q) { px.auto = q === 'auto'; if (q !== 'auto') px.setQuality(q); },
        dispose() { scenes.dispose(); for (const l of lots.values()) l.dispose(); for (const l of treeLots.values()) l.dispose(); for (const t of towns) t.folk.dispose(); cast.dispose(); signs.dispose(); ground.dispose(); fx.dispose(); solid.dispose(); low.dispose(); px.dispose(); }
    }; return stage;
}
