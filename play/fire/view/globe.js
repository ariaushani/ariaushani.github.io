// The world: the real Earth as a globe of small squares. Lands nobody has seen lie under clouds; ours and those of other peoples have their colours, towns, traders, scouts and armies.
//
//   const view = createWorldView(px);      show(s) frame(dt, s) pick(x, y) pan(dx, dy) zoom(k, x, y) turn(quarters) focus(what) news(list) dispose()    x, y in css pixels
//   inset({ top, right, bottom, left })    what the page covers; focus() aims at the middle of the rest
//   focus({ land } | { people } | { army } | { scout } | { home: true } | { all: true } | { lat, lon, near })        near: 0 the whole globe, 1 as close as it gets
//   where({ land } | { people } | { army } | { scout }) → { x, y, on }      mark({ land } | null)      hold(true | false): a finger is down
//   far: how close we are, 0 to 1      still: true for little motion      ready: a promise      fresh(), resize(): draw the next frame whatever happens
// frame() returns true when it has drawn. When nothing has moved it does not draw, and the last picture stays.
import * as THREE from '../lib/three.js';
import { FINDS, LAND, LANDS, SEAS, loadMap as loadLands } from '../data/earth.js';
import { GOODS } from '../data/goods.js';
import { season } from '../sim/core.js';
import * as war from '../sim/war.js';
import { hour } from './light.js';
import { CREDITS, R, RAD, latOf, loadMap, lonOf, nearest, place } from './globe-map.js';
import { OWNERS, createGround } from './globe-ground.js';
import { armyOf, createCrowd, moverOf } from './globe-tokens.js';
import { createLetters, signFor } from './globe-letters.js';
import { AIR, MARCH, RAIL, ROAD, SEA, TRADE, createLines } from './globe-lines.js';
import { createWays } from './globe-ways.js';
import { createKeep } from './globe-keep.js';

export { CREDITS };
const { sin, cos, max, min, floor, abs, PI, sqrt, exp, log, pow } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const NUMBER = Object.fromEntries(LANDS.map((l, i) => [l.id, i + 1])), SEA0 = 400, DIR = LANDS.map(l => place(l.lat, l.lon)), US = 1, STRANGER = OWNERS - 1, CLOSE = 22;
const rgb = h => { const n = parseInt((h || '#8a93a0').slice(1), 16), f = v => (v / 255) ** 2; return [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)]; };
const TINT = { fish: '#8fc6dd', game: '#b98558', rice: '#cfd98a', palms: '#7fb05a', honey: '#f0b43c', flint: '#a3a7ad', obsidian: '#7a6f96', salt: '#f1f3ee', furs: '#b07a4e', timber: '#5f9a55', clay: '#c26a4d', marble: '#e8e4da', wool: '#eee3c8', cotton: '#f1f3ee', dyes: '#b45cc0', silk: '#e79ab4', olives: '#93a653', wine: '#b0466a', copper: '#d9824f', tin: '#c2ccd6', iron: '#a08a80', gold: '#f4c84a', silver: '#dfe6ee', gems: '#5fd0c8', jade: '#58c08a', amber: '#f0a03c', pearls: '#f2e8ee', camels: '#d9b27a', horses: '#b4794a', incense: '#e8c79a', spice: '#e0663c', sugar: '#f1f3ee', tea: '#6fae5e', coffee: '#9a6440', cocoa: '#8a553a', saltpetre: '#e6e2d0', phosphate: '#cfc4a0', coal: '#7b8494', rubber: '#d8d2c2', nickel: '#a9c0b4', bauxite: '#cf6b48', oil: '#7d78a8', uranium: '#a6e05a', rare: '#59c9b4', helium: '#d6b8ff', ice: '#a9dcf5' };
const SHAPE = { rice: 'plant', palms: 'plant', honey: 'drop', timber: 'plant', clay: 'stone', olives: 'plant', wine: 'plant', incense: 'plant', spice: 'plant', sugar: 'plant', tea: 'plant', coffee: 'plant', cocoa: 'plant', phosphate: 'stone', rubber: 'plant', nickel: 'ore', rare: 'gem', ice: 'gem', bauxite: 'ore', amber: 'gem', pearls: 'gem' };

export function createWorldView(px) {
    const U = px.uniforms, scene = new THREE.Scene(); scene.userData.sort = true;
    const ground = createGround(px), u = ground.u, crowd = createCrowd(px, u), letters = createLetters(px, u), lines = createLines(px, u); scene.add(ground.mesh, crowd.group, ...lines.meshes, letters.mesh);
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'), cam = { lat: 30, lon: 20, near: .5 }, hole = { top: 0, right: 0, bottom: 0, left: 0 }, free = { ...hole }, SIDES = Object.keys(hole), speed = { x: 0, y: 0 }, drag = { x: 0, y: 0, moved: false, down: null, quiet: 9 };
    let ways = null, ids = null, ready = false, dirty = true, row = false, moved = false, clock = 0, road = 0, tick = 0, checked = 0, syncT = -1, flight = null, seenNow = null, rev = -1, stateOf = null, age = 1, homeId = null, fogMove = 1, marked = null, W = 0, H = 0, labelAge = 9, moversAge = 9, view, closest = 1, spin = 0, lastSun = 9, fades = false, loaded = false;
    const owners = [null, null], towns = [], routes = [], walkers = [], names = [], pulses = [], held = new Map(), basis = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] }, tmp = [0, 0, 0, 0, 0, 0], P = [0, 0, 0], spot = { x: 0, y: 0, on: false }, fogA = ground.fog, FW = 512, FH = 256, small = new Uint16Array(FW * FH), open = new Uint16Array(FW * FH), whole = new Map();
    const still = () => view?.still ?? !!calm?.matches;

    // ---- The map of lands, and the clouds over what is unknown.
    const load = (async () => {
        const [map, lands] = await Promise.all([loadMap({ quality: px.quality }), loadLands()]), { w, h, land } = lands; ids = { w, h, land }; const t = new Uint16Array(w * h); for (let i = 0; i < t.length; i++) { const v = land[i]; t[i] = v >= 1000 ? SEA0 + v - 1000 : v; }
        for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) small[y * FW + x] = land[(y * 4 + 2) * w + x * 4 + 2];
        ground.setMap(map); ground.setLands(t, w, h); ways = createWays(map.coarse); whole.set('map', map.w); loaded = true; rev = -1; dirty = true;
    })();
    // 0 clear, 128 thick, 255 far from everything we know. Seen lands are clear a little beyond their edge; from the fourth age on, so is every sea with a seen coast.
    function fog(s, seen) {
        const all = age >= 6, sail = age >= 4 || s.flags?.ocean, clear = new Uint8Array(LANDS.length + 1), calmSea = new Uint8Array(SEAS.length + 1), n = FW * FH; for (let i = 0; i < LANDS.length; i++) if (all || seen[LANDS[i].id] !== undefined) { clear[i + 1] = 1; if (sail) for (const id of LANDS[i].sea) { const k = SEAS.findIndex(q => q.id === id); if (k >= 0) calmSea[k + 1] = 1; } }
        SEAS.forEach((q, k) => { let all = 0, known = 0; LANDS.forEach((l, i) => { if (l.sea?.includes(q.id)) { all++; known += clear[i + 1]; } }); if (all && known >= all * .55) calmSea[k + 1] = 1; }); // most of its coast is known
        const now = fogMove; for (let i = 0; i < n; i++) fogA[i * 2] = now < 1 ? mix(fogA[i * 2], fogA[i * 2 + 1], now) : fogA[i * 2 + 1];
        for (let i = 0; i < n; i++) { const v = small[i]; open[i] = v >= 1000 ? calmSea[v - 999] : v ? clear[v] : 0; } const { far } = nearest(open, FW, FH);
        for (let i = 0; i < n; i++) { const d = all ? 0 : far[i]; fogA[i * 2 + 1] = d < 2 ? 0 : d < 6 ? (d - 1.4) * 28 : min(255, 128 + (d - 6) * 2.6); }
        ground.fogMap.needsUpdate = true; fogMove = ready && !still() ? 0 : 1; u.uMix.value = fogMove;
    }

    // ---- From the rules to what stands on the globe.
    const pos = id => { const n = NUMBER[id]; return n ? DIR[n - 1] : null; }, people = id => stateOf?.peoples?.find?.(p => p.id === id), ownerOf = (s, id) => s.world?.owner?.[id] ?? (s.world?.held?.[id] || id === homeId ? 'us' : undefined);
    function sync(s) {
        stateOf = s; rev = s.rev; syncT = s.t; checked = 0; age = s.age || 1; const w = s.world || {}, first = homeId; homeId = LAND[w.home] ? w.home : LAND[s.towns?.[0]?.site?.id] ? s.towns[0].site.id : LANDS.find(l => l.start)?.id || LANDS[0].id;
        const seen = { ...(w.seen || {}), [homeId]: 0 }, count = Object.keys(seen).length + (age >= 6 ? 1e4 : age >= 4 || s.flags?.ocean ? 2e4 : 0) + '|' + homeId; seenNow = seen; const known = id => age >= 6 || seen[id] !== undefined;
        owners.length = 2; owners[US] = { id: 'us', name: s.name, c: rgb(s.colour), hex: s.colour }; const nr = { us: US }; for (const p of s.peoples || []) if (p.alive !== false && p.met && owners.length < STRANGER) { nr[p.id] = owners.length; owners.push({ id: p.id, name: p.name, c: rgb(p.colour), hex: p.colour, p }); } owners.forEach((o, i) => o && u.uOwner.value[i].set(...o.c)); u.uOwner.value[STRANGER].set(.30, .32, .35);
        const st = ground.state; towns.length = 0; names.forEach(n => { n.keep = false; });
        const label = (key, text, style, d, c, rank, from, up, more) => { let n = names.find(n => n.key === key); if (!n) names.push(n = { key, alpha: 0, want: 0, x: 0, y: 0, w: 0, h: 0 }); Object.assign(n, { text, style, d, c, rank, from, up, keep: true, land: null, people: null, army: null, piece: null, signs: null }, more); };
        const asked = new Set();
        LANDS.forEach((l, i) => {
            const n = i + 1, who = ownerOf(s, l.id), mine = w.held?.[l.id], o = who ? nr[who] || STRANGER : 0, k = known(l.id), p = who && who !== 'us' ? people(who) : null, at = n * 4; st[at] = k ? o : 0; st[at + 1] = k ? 255 : 0; const isHome = l.id === homeId, capital = p && p.home === l.id, level = who === 'us' ? isHome ? clamp(2 + floor(age / 2), 2, 5) : mine?.level || 1 : who ? capital ? clamp(2 + floor((p?.lands?.length || 2) / 3), 2, 5) : 1 + (n * 7 % 3 === 0 ? 1 : 0) : 0, a = who === 'us' ? age : p?.age || age;
            st[at + 2] = a > 1 && who ? min(255, 60 + level * 34) : 0; st[at + 3] = 0;
            if (k && who) towns.push({ land: l.id, d: DIR[i], name: `town:${clamp(a, 1, 8)}:${level}${isHome ? ':home' : ''}`, c: o === STRANGER ? [.4, .42, .46] : owners[o]?.c || [.4, .42, .46], seed: n * .37 % 1, level, home: isHome, owner: o, capital });
            if (k) { const c = isHome ? [1.6, 1.5, 1.2] : o === US ? owners[US].c.map(v => .62 + v * .9) : o && o !== STRANGER ? owners[o].c.map(v => .42 + v * .75) : [.80, .84, .90]; label('l' + l.id, l.name, 0, DIR[i], c, isHome ? 1 : o === US ? 3 : 5 - l.size * .3 + (o ? .5 : .9), isHome ? .16 : o === US ? .42 : .52, who ? -1 : 0, { land: l.id, finds: l.finds, wonder: l.wonder }); if (age < 6) for (const m of [...l.near, ...(l.straits || [])]) if (!known(m)) asked.add(m); }
        });
        for (const id of asked) label('q' + id, '?', 2, pos(id), [.72, .80, .92], 8, .40, 0, { land: id });
        for (let i = 2; i < owners.length; i++) { const p = owners[i].p; if (!pos(p.home) || !known(p.home)) continue; label('p' + p.id, p.adj || p.name, 1, pos(p.home), owners[i].c.map(v => .30 + v * 1.0), 2 - min(.9, (p.lands?.length || 1) * .05), -1, 1, { people: p.id }); }
        for (let i = names.length - 1; i >= 0; i--) if (!names[i].keep) names.splice(i, 1); names.sort((a, b) => a.rank - b.rank); ground.stateMap.needsUpdate = true;
        if (loaded) { if (count !== whole.get('fog')) { whole.set('fog', count); fog(s, seen); } travel(s, known); }
        if (!ready && loaded) { ready = true; if (first === null || !flight) go(homeId); } dirty = true; labelAge = 9; moversAge = 9;
    }
    const point = id => ({ lat: LAND[id].lat, lon: LAND[id].lon });
    function travel(s, known) {
        lines.begin(); routes.length = walkers.length = 0; const w = s.world || {}, dry = ['desert', 'dry'].includes(LAND[homeId].climate);
        // Roads: from every land with a road to the nearest land of ours that has one, or home.
        for (const id in w.held || {}) if (w.held[id].road && id !== homeId) { const l = LAND[id], next = l?.near.filter(m => m === homeId || w.held[m]?.road).sort((a, b) => far(id, a) - far(id, b))[0]; if (next && (next === homeId || id < next || !LAND[next].near.includes(id))) lines.add(ways.find([point(id), point(next)], 'land'), age > 4 ? RAIL : ROAD, age > 4 ? [.62, .60, .60] : [.72, .56, .34]); }
        for (const r of s.routes || []) {
            const p = people(r.with), to = r.path?.at(-1) || p?.home, from = r.path?.[0] || homeId; if (!LAND[to] || !LAND[from] || r.way === 'space') continue; const kind = r.way === 'sea' ? 'sea' : r.way === 'air' ? 'air' : 'land', stops = kind === 'land' && r.path?.length > 2 ? r.path.filter(id => LAND[id]).map(point) : [point(from), point(to)], line = ways.find(stops, kind), c = p?.colour ? rgb(p.colour).map(v => .45 + v * .8) : [.95, .80, .42], high = kind === 'air' ? min(9, line.length * 5) : 0;
            lines.add(line, kind === 'sea' ? SEA : kind === 'air' ? AIR : r.way === 'rail' ? RAIL : TRADE, c, high); const long = line.length * R, n = clamp(Math.round(long / (kind === 'land' ? 9 : 16)), 1, 4), pace = (kind === 'air' ? 1.7 : kind === 'sea' ? .62 : r.way === 'rail' ? 1.0 : .36) * (1 + age * .05); for (let i = 0; i < n; i++) routes.push({ line, high, name: moverOf(r.way, age, dry), pace: pace / long, from: (i + .37 * (String(r.id).length % 3)) / n, c: rgb(s.colour), land: kind === 'land', long });
        }
        const walk = (id, a, b, left, total, name, c, more) => { if (!LAND[a]) return; const going = b && LAND[b] && b !== a && left > 0, line = going ? ways.find([point(a), point(b)], 'land') : null; if (going && !(total >= left)) { const k = id + a + b; total = max(left, whole.get(k) || 0); whole.set(k, total); } if (line) lines.add(line, MARCH, c.map(v => .35 + v * .8), 0, 1 - left / total); walkers.push({ id, at: a, d: pos(a), line, left, total, t: s.t, name, c, side: walkers.filter(q => !q.line && !line && q.at === a).length, ...more }); };
        for (const a of w.scouts || []) walk('s' + a.id, a.at || homeId, a.to, a.left, a.whole, 'scout', rgb(s.colour), { scout: a.id });
        for (const a of w.going || []) walk('g' + (a.id ?? a.to), a.at || a.from || homeId, a.to, a.left, a.whole, moverOf('path', age, dry), rgb(s.colour), {});
        const armies = [...(s.armies || []), ...(s.peoples || []).flatMap(p => p.alive === false ? [] : (p.armies || []).map(a => ({ by: p.id, ...a })))]; for (const a of armies) { const by = a.by && a.by !== 'us' ? people(a.by) : null, to = a.way?.[0] || a.to; if (by && !known(a.at) && !known(to)) continue; if (!by && !a.to && a.at === homeId) continue; walk('a' + a.id, a.at, to, a.left, a.whole ?? a.all, armyOf(by ? by.age || age : age), rgb(by ? by.met ? by.colour : null : s.colour), { army: a.id }); }
        let k = 0; try { for (const t of war.threats?.(s) || []) if (!armies.some(a => a.by === t.people && (a.to === t.to || a.at === t.from))) walk('t' + t.people + k++, t.from, t.to, t.left, t.whole ?? t.all, armyOf(people(t.people)?.age || age), rgb(t.colour), { people: t.people }); } catch { /* the rules of war are not there yet */ }
        fronts.length = 0; try { for (const f of war.wars?.(s) || []) { const [a, b] = f.front || []; if (pos(a) && pos(b) && known(a) && known(b)) { const d = pos(a).map((v, i) => v + pos(b)[i]), l = Math.hypot(...d); fronts.push(d.map(v => v / l)); } } } catch { /* not there yet */ }
        lines.end();
    }
    const fronts = [], far = (a, b) => { const p = pos(a), q = pos(b); return p && q ? Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1)) : 9; };

    // ---- The eye.
    const dotsW = () => W - (hole.left + hole.right) / px.dot, dotsH = () => H - (hole.top + hole.bottom) / px.dot, wide = () => max(.6, min(max(dotsW(), W * .5), max(dotsH(), H * .5)) * .475 / R), deep = () => max(wide() * 2.5, CLOSE / max(1, px.dot / 1.6)), zoomAt = n => wide() * pow(deep() / wide(), n), nearAt = z => log(z / wide()) / log(deep() / wide()), tiltAt = n => smooth(.28, .85, n) * 40 * RAD;
    function aim() {
        const z = zoomAt(cam.near), tilt = tiltAt(cam.near), a = (cam.lon / 90 + 1) * PI / 2, p = cam.lat * RAD - tilt, c = cos(a), s = sin(a), cp = cos(p), sp = sin(p), { r, u: up, f } = basis; r[0] = c; r[1] = 0; r[2] = -s; f[0] = -s * cp; f[1] = -sp; f[2] = -c * cp; up[0] = -s * sp; up[1] = cp; up[2] = -c * sp;
        // The whole globe stays in the middle; close by, the place we look at does.
        const T = place(cam.lat, cam.lon, P), ox = (hole.right - hole.left) / 2 / px.dot / z, oy = (hole.top - hole.bottom) / 2 / px.dot / z, C = px.cam; C.x = T[0] * R + r[0] * ox + up[0] * oy; C.y = T[1] * R + r[1] * ox + up[1] * oy; C.z = T[2] * R + r[2] * ox + up[2] * oy; C.turn = cam.lon / 90 + 1; C.pitch = p; C.zoom = z;
        u.uZoom.value = z; u.uNear.value = cam.near; u.uStand.value = 1 / cos(tilt); u.uSteps.value = tilt > .06 ? [8, 11, 15][px.quality] : 6; u.uTree.value = pow(2, floor(log(5.6 / (z * R)) / Math.LN2)); u.uLod.value = max(0, log((whole.get('map') || 4096) / 6.2832 / (z * R)) / Math.LN2); u.uClouds.value = 1 - smooth(.35, 1, cam.near) * .8; u.uBumps.value = mix(1.7, 1.35, cam.near); u.uRelief.value = 1.25;
        const size = mix(4.4, 12.5, smooth(0, 1, cam.near)), E = 34 * RAD, cE = cos(E), sE = sin(E), B = crowd.u.uLean.value; crowd.u.uToken.value = size / z; crowd.u.uFront.value.set(...f); lines.u.uFront.value.set(...f); lines.u.uDash.value = z / 1.0 * .5; lines.u.uShow.value = 1;
        B.set(r[0], up[0] * cE - f[0] * sE, -up[0] * sE - f[0] * cE, r[1], up[1] * cE - f[1] * sE, -up[1] * sE - f[1] * cE, r[2], up[2] * cE - f[2] * sE, -up[2] * sE - f[2] * cE);
    }
    const size = () => crowd.u.uToken.value * px.cam.zoom, flat = (d, out) => { const z = px.cam.zoom, x = d[0] * R - px.cam.x, y = d[1] * R - px.cam.y, w = d[2] * R - px.cam.z, { r, u: up, f } = basis; out.x = W / 2 + (x * r[0] + y * r[1] + w * r[2]) * z; out.y = H / 2 + (x * up[0] + y * up[1] + w * up[2]) * z; out.see = -(d[0] * f[0] + d[1] * f[1] + d[2] * f[2]); return out; }, Q = { x: 0, y: 0, see: 0 };
    function under(x, y) { // the direction of the place under a point of the screen, or null for the sky
        const { r, u: up, f } = basis, z = px.cam.zoom, X = (x / px.dot - W / 2) / z, Y = ((px.cssHeight ?? H * px.dot) / px.dot - y / px.dot - H / 2) / z, C = px.cam, a = [C.x + r[0] * X + up[0] * Y, C.y + r[1] * X + up[1] * Y, C.z + r[2] * X + up[2] * Y], b = a[0] * f[0] + a[1] * f[1] + a[2] * f[2], c = a[0] * a[0] + a[1] * a[1] + a[2] * a[2] - R * R, d = b * b - c; if (d < 0) return null; const t = -b - sqrt(d); return [(a[0] + f[0] * t) / R, (a[1] + f[1] * t) / R, (a[2] + f[2] * t) / R];
    }
    const wrap = l => ((l + 180) % 360 + 360) % 360 - 180, keep = () => { cam.lat = clamp(cam.lat, -72, 78); cam.lon = wrap(cam.lon); cam.near = clamp(cam.near, 0, 1); dirty = true; };
    function fly(lat, lon, n, time) {
        const dl = wrap(lon - cam.lon), away = Math.hypot(lat - cam.lat, dl * cos(cam.lat * RAD)), t = time ?? clamp(.45 + away / 90, .45, 1.5); if (still() || t <= 0) { cam.lat = lat; cam.lon = lon; cam.near = n; flight = null; keep(); return; }
        flight = { t: 0, time: t, a: [cam.lat, cam.lon, cam.near], b: [lat, dl, n], up: min(.4, max(0, away - 12) / 110) * max(.25, min(cam.near, n)) }; speed.x = speed.y = 0;
    }
    function go(id, n) { const l = LAND[id]; if (l) fly(l.lat, l.lon, n ?? max(cam.near, .80), ready && rev >= 0 && clock > .2 ? undefined : 0); }
    function push(dx, dy) { const z = px.cam.zoom * R * RAD, tilt = tiltAt(cam.near); cam.lon -= dx / px.dot / z / max(.34, cos(cam.lat * RAD)); cam.lat += dy / px.dot / z / cos(tilt); keep(); }

    // ---- Names: the important ones first, none over another, none jumping about.
    const box = [], TEXT = 7;
    function arrange(dt) {
        box.length = 0; const n = cam.near, size = crowd.u.uToken.value * px.cam.zoom; fades = false;
        for (const q of names) {
            const p = q.piece ||= q.style === 2 ? letters.sign('ask' + q.c, '#c9d6ea', 'ask') : letters.name(q.text, q.style); flat(q.d, Q); let want = n >= q.from && Q.see > .16 && Q.x > p.w * .3 && Q.x < W - p.w * .3 && Q.y > 2 && Q.y < H - 6; const up = q.up > 0 ? size * 2.9 + 7 : q.up < 0 ? -(size * .9 + 9) : q.style === 2 ? 4 : 0, x = Q.x, y = Q.y + up; if (q.land && marked === q.land && Q.see > .1) want = true;
            const loose = q.style === 2 ? 0 : (1 - n) * 26, w = p.w + 6 + loose, h = TEXT + 4 + loose * .5; if (want) for (const b of box) if (abs(b.x - x) * 2 < b.w + w && abs(b.y - y) * 2 < b.h + h) { want = false; break; }
            const wasOn = q.want; q.want = want ? 1 : 0; q.up1 = up; q.x = x; q.y = y; q.w = w; q.h = h; if (want) box.push(q); const step = still() ? 1 : dt * 5; if (q.alpha !== q.want) { q.alpha = clamp(q.alpha + (q.want > q.alpha ? step : -step), 0, 1); fades = true; }
            // Under the name, what can be found there.
            q.row = 0; if (want && q.finds?.length && n > .60 && !q.style) { const sy = y - TEXT - 5; q.row = q.finds.length; const sw = q.finds.length * 12; for (const b of box) if (b !== q && abs(b.x - x) * 2 < b.w + sw && abs(b.y - sy) * 2 < b.h + 11) { q.row = 0; break; } if (q.row) box.push({ x, y: sy, w: sw, h: 11 }); }
            const rowWant = q.row ? 1 : 0; q.rowA ??= 0; if (q.rowA !== rowWant) { q.rowA = clamp(q.rowA + (rowWant > q.rowA ? step : -step), 0, 1); fades = true; } if (wasOn !== q.want) dirty = true;
        }
        letters.begin(); for (let i = names.length - 1; i >= 0; i--) { const q = names[i]; if (q.alpha <= .01) continue; letters.put(q.piece, q.d, 0, q.up1, q.c[0], q.c[1], q.c[2], q.alpha); if (q.finds && q.rowA > 0) q.finds.forEach((f, k) => letters.put(letters.sign(f, TINT[f] || GOODS[f]?.color, SHAPE[f] || signFor(f)), q.d, (k - (q.finds.length - 1) / 2) * 12, q.up1 - TEXT - 5, 1, 1, 1, min(q.rowA, q.alpha))); }
        for (const f of fronts) letters.put(letters.sign('swords', '#ff8a5c'), f, 0, 0, 1, 1, 1, 1);
        letters.end();
    }

    // ---- What moves. Drawn anew twelve times a second.
    const facing = (dx, dy, dz) => { const { r, u: up } = basis, x = dx * r[0] + dy * r[1] + dz * r[2], y = dx * up[0] + dy * up[1] + dz * up[2]; return Math.atan2(x, -y / .56); };
    function populate(s) {
        crowd.begin(); lines.lightsBegin(); const n = cam.near, t = still() ? 0 : clock, r = still() ? 0 : road, dots = crowd.u.uToken.value * px.cam.zoom, some = smooth(.05, .3, n);
        for (const q of towns) { const see = -(q.d[0] * basis.f[0] + q.d[1] * basis.f[1] + q.d[2] * basis.f[2]); if (see < 0) continue; const k = q.home || q.capital ? 1 : q.level > 2 ? mix(.62, 1, some) : some; if (k > .05) crowd.put(q.name, q.d[0], q.d[1], q.d[2], 0, (q.home ? 1.05 : .82) * k, q.seed, 0, q.c[0] ** .5, q.c[1] ** .5, q.c[2] ** .5, 1, 0); const a = age; lines.light(q.d[0], q.d[1], q.d[2], (1.5 + q.level * .55) * dots * .62 + 2, 0, a > 5 ? 1.0 : 1.2, a > 5 ? .86 : .62, a > 5 ? .62 : .22, mix(.34 + q.level * .10, .13 + q.level * .025, some)); if (q.home) lines.light(q.d[0], q.d[1], q.d[2], dots * (3.2 + (still() ? 0 : .12 * sin(t * 7) + .08 * sin(t * 11.3))), 1, 1.3, .58, .16, .62); }
        for (const m of routes) { if (some < .2 && m.land) continue; let f = (m.from + r * m.pace) % 2; const back = f > 1; if (back) f = 2 - f; ways.along(m.line, f, tmp); const k = back ? -1 : 1; crowd.put(m.name, tmp[0], tmp[1], tmp[2], facing(tmp[3] * k, tmp[4] * k, tmp[5] * k), m.high ? .8 : m.land ? .74 : .78, m.from, m.land && !still() ? (r * 1.5 + m.from) % 1 + .001 : 0, m.c[0] ** .5, m.c[1] ** .5, m.c[2] ** .5, 1, m.high ? .1 + m.high * sin(PI * f) : 0); }
        for (const w of walkers) {
            let d = w.d, face = .5, moving = 0; if (w.line) { const f = clamp(1 - (w.left - (s.t - w.t)) / w.total, 0, 1); ways.along(w.line, f, tmp); d = tmp; face = facing(tmp[3], tmp[4], tmp[5]); moving = still() ? 0 : (r * 1.7) % 1 + .001; } w.now ||= [0, 0, 0]; w.now[0] = d[0]; w.now[1] = d[1]; w.now[2] = d[2]; if (!w.line) { const { r, u: up } = basis, k = (w.side ? 2.1 + w.side * .9 : 2.4) * (w.side % 2 ? -1 : 1) * dots / px.cam.zoom / R, j = -1.3 * dots / px.cam.zoom / R; for (let i = 0; i < 3; i++) w.now[i] += r[i] * k + up[i] * j; const l = Math.hypot(w.now[0], w.now[1], w.now[2]); for (let i = 0; i < 3; i++) w.now[i] /= l; }
            crowd.put(w.name, w.now[0], w.now[1], w.now[2], face, w.army !== undefined ? .95 : 1.05, .3, moving, w.c[0] ** .5, w.c[1] ** .5, w.c[2] ** .5, 1, 0);
        }
        fronts.forEach((f, i) => lines.light(f[0], f[1], f[2], dots * (1.6 + (still() ? 0 : .3 * sin(t * 6 + i))), 1, 1.4, .42, .10, .6));
        for (let i = pulses.length - 1; i >= 0; i--) { const q = pulses[i], a = (clock - q.t) / 1.6; if (a > 1) { pulses.splice(i, 1); continue; } lines.light(q.d[0], q.d[1], q.d[2], 6 + a * 46, 2, ...q.c, (1 - a) * .9); }
        lines.lightsEnd(); crowd.end();
    }

    // ---- The view.
    const shared = createKeep(px);
    function sun(s) {
        const h = view.hour ?? (s ? hour(s) : 10), l = LAND[homeId] || LANDS[0], q = s ? (s.hold ? s.hold.season + .5 : s.t / 60 % 4) : 1.5, lon = l.lon - (h - 12) * 15, lat = 21 * cos((q - 1.5) / 4 * 2 * PI); const key = lon + lat * 7 + q; if (abs(key - lastSun) < .25) return; lastSun = key; const d = place(lat, lon, P); u.uDay.value.set(d[0], d[1], d[2]); u.uWinter.value = clamp(.5 + .62 * cos((q - 3.35) / 4 * 2 * PI), 0, 1); u.uFall.value = clamp(1.25 - abs(q - 2.6) * 1.5, 0, 1); u.uFall2.value = clamp(1.25 - abs(q - .6) * 1.5, 0, 1); dirty = true;
    }
    function draw() {
        aim(); const I = px.ink, S = px.show; shared.save();
        // Light for the small things, in their own upright world: from the top left, as on the hills.
        U.uSun.value.set(-.62, .66, .42).normalize(); U.uSunColor.value.set(1.55, 1.38, 1.12); U.uSky.value.set(.46, .54, .72); U.uGroundLight.value.set(.34, .30, .30); U.uNight.value = 1; U.uSnow.value = 0; U.uLampCount.value = 0; U.uTime.value = still() ? 1 : clock; U.uWind.value = .5; if (U.uCloud) U.uCloud.value.z = 0; if (U.uReach) U.uReach.value.w = 0; I.uRain.value = 0; I.uSnowing.value = 0; I.uInk.value = 1; I.uSpan.value = 200 * px.cam.zoom / 9; I.uGrade.value.set(1, 1, 1, .62); S.uGlowing.value = .5; S.uFade.value = 1; U.uWet.value = 0; u.uStill.value = still() ? 1 : 0;
        
        // pixel.js judges the machine by the time between two pictures. We rest on purpose, so only pictures that follow each other at once may count.
        const auto = px.auto, q = px.quality; if (!row) px.auto = false; px.render(scene); if (!row) px.auto = auto; if (px.quality !== q) dirty = true; shared.back();
    }
    view = {
        get far() { return cam.near; }, get still() { return this.quiet ?? !!(calm?.matches || globalThis.document?.body?.classList.contains('still')); }, set still(v) { this.quiet = v; }, ready: load, hour: null, cam, stats: () => ({ names: letters.count, towns: towns.length, movers: routes.length + walkers.length }),
        show(s) { if (s) sync(s); dirty = true; }, fresh() { dirty = true; }, resize() { dirty = true; labelAge = 9; },
        inset(o) { Object.assign(free, { top: 0, right: 0, bottom: 0, left: 0 }, o); if (still() || !ready || clock < 1) Object.assign(hole, free); else moved = true; dirty = true; labelAge = 9; },
        frame(dt, s = stateOf, o) {
            dt = min(.1, dt || 0); clock += dt; checked += dt; if (!o?.paused) road += dt; if (s && (s !== stateOf || s.rev !== rev || !ready && loaded || checked > 2 && s.t !== syncT)) sync(s); if (W !== px.width || H !== px.height) { W = px.width; H = px.height; dirty = true; labelAge = 9; }
            // The page covers more or less of the picture: the globe slides over.
            if (moved) { const k = still() ? 1 : 1 - exp(-dt * 9); moved = false; for (const q of SIDES) if (abs(free[q] - hole[q]) > .5 && k < 1) { hole[q] += (free[q] - hole[q]) * k; moved = true; } else hole[q] = free[q]; dirty = true; labelAge += dt; }
            // A flight, or the last of a flick.
            if (flight) { flight.t += dt; const k = clamp(flight.t / flight.time, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - pow(-2 * k + 2, 3) / 2, { a, b } = flight; cam.lat = mix(a[0], b[0], e); cam.lon = a[1] + b[1] * e; cam.near = mix(a[2], b[2], e) - flight.up * sin(PI * e); if (k >= 1) { cam.near = b[2]; flight = null; } keep(); labelAge += dt * 3; }
            else if (drag.moved) { const k = min(1, dt * 14); speed.x = mix(speed.x, drag.x / max(dt, .008), k); speed.y = mix(speed.y, drag.y / max(dt, .008), k); drag.x = drag.y = 0; drag.moved = false; drag.quiet = 0; }
            else { drag.quiet += dt; const v = Math.hypot(speed.x, speed.y); if (v > 6 && !still() && drag.down !== true) { push(speed.x * dt, speed.y * dt); const k = exp(-dt * 3.4); speed.x *= k; speed.y *= k; } else if (v) { if (drag.down === true) { const k = exp(-dt * 20); speed.x *= k; speed.y *= k; } else speed.x = speed.y = 0; } }
            if (spin) { const d = spin * min(1, dt * 7); cam.lon += d; spin = abs(spin - d) < .05 ? 0 : spin - d; keep(); }
            if (fogMove < 1) { fogMove = min(1, fogMove + dt / 1.8); u.uMix.value = fogMove; dirty = true; } sun(s);
            tick += dt; const quick = still() ? 2 : pulses.length || flight ? .04 : 1 / 12; labelAge += dt; moversAge += dt; if (tick >= quick) { tick = 0; dirty = true; } if (marked && !still()) u.uMark.value = .5 + .5 * sin(clock * 4); if (fades) dirty = true; if (!dirty) return row = false; dirty = false;
            aim(); if (labelAge > .12 || fades) { arrange(fades ? dt : .016); labelAge = 0; } populate(s || stateOf || { t: 0 }); draw(); return row = true;
        },
        pan(dx, dy) { flight = null; spin = 0; drag.x += dx; drag.y += dy; drag.moved = true; aim(); push(dx, dy); }, hold(on) { drag.down = !!on; if (on) { speed.x = speed.y = 0; flight = null; spin = 0; } },
        zoom(k, x, y) { flight = null; aim(); const a = x === undefined ? null : under(x, y), z = zoomAt(cam.near) * k; cam.near = clamp(nearAt(z), 0, 1); keep(); if (a) { aim(); const b = under(x, y); if (b && a) { const la = latOf(a) - latOf(b), lo = wrap(lonOf(a) - lonOf(b)); if (abs(la) < 40 && abs(lo) < 60) { cam.lat += la; cam.lon += lo; keep(); } } } },
        turn(q) { if (still()) { cam.lon += q * 30; keep(); } else spin += q * 30; flight = null; },
        focus(what, more = {}) {
            if (!what) return; const n = what.near ?? more.near; if (what.all) return fly(clamp(cam.lat, -10, 35), cam.lon, 0); if (what.home) return go(homeId, n ?? .84); if (what.lat !== undefined) return fly(what.lat, what.lon, n ?? max(cam.near, .7)); if (what.land) return go(what.land, n);
            if (what.people) { const p = people(what.people); return go(p?.home || p?.lands?.[0], n ?? clamp(cam.near, .5, .78)); } const w = walkers.find(w => what.army !== undefined && w.army === what.army || what.scout !== undefined && w.scout === what.scout); if (w) { const d = w.now || w.d; fly(latOf(d), lonOf(d), n ?? max(cam.near, .74)); } else if (what.army !== undefined || what.scout !== undefined) go(homeId, n);
        },
        mark(what) { const id = what?.land ?? (typeof what === 'string' ? what : null); marked = NUMBER[id] ? id : null; u.uMarked.value = marked ? NUMBER[marked] : 0; u.uMark.value = .6; dirty = true; labelAge = 9; },
        where(what) { let d = null; const w = what.army !== undefined || what.scout !== undefined ? walkers.find(w => what.army !== undefined ? w.army === what.army : w.scout === what.scout) : null; if (w) d = w.now || w.d; else d = pos(what.land || people(what.people)?.home || (what.home && homeId)); spot.on = false; if (!d) return spot; aim(); flat(d, Q); spot.x = Q.x * px.dot; spot.y = (px.cssHeight ?? H * px.dot) - (Q.y + crowd.u.uToken.value * px.cam.zoom * 2.4) * px.dot; spot.on = Q.see > .1 && spot.x > 0 && spot.y > 0 && spot.x < (px.cssWidth ?? 1e9) && spot.y < (px.cssHeight ?? 1e9); return spot; },
        pick(x, y) {
            aim(); const X = x / px.dot, Y = ((px.cssHeight ?? H * px.dot) - y) / px.dot, reach = 24 / px.dot, tall = crowd.u.uToken.value * px.cam.zoom * .6; let best = null, d = reach;
            for (const w of walkers) if (w.now && (w.army !== undefined || w.people)) { flat(w.now, Q); if (Q.see < .05) continue; const k = Math.hypot(Q.x - X, Q.y + tall - Y); if (k < d) { d = k; best = w; } } if (best) return best.army !== undefined ? { army: best.army, land: best.at } : { people: best.people };
            for (const n of names) if (n.people && n.want && abs(n.x - X) < n.w / 2 + 6 && abs(n.y - Y) < 12) return { people: n.people, land: people(n.people)?.home };
            if (cam.near > .4) { let k = 17 / px.dot + size() * .5; for (const t of towns) { flat(t.d, Q); const e = Math.hypot(Q.x - X, Q.y + tall - Y); if (Q.see > .1 && e < k) { k = e; best = t; } } if (best) return { land: best.land }; }
            const at = (x, y) => { const p = under(x, y); if (!p) return 0; if (!ids) { let n = 0, c = .994; for (let i = 0; i < DIR.length; i++) { const d = DIR[i], k = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; if (k > c) { c = k; n = i + 1; } } return n; } /* the map is still coming: the nearest land within six degrees */ const v = ids.land[clamp(floor((.5 - latOf(p) / 180) * ids.h), 0, ids.h - 1) * ids.w + (floor((lonOf(p) / 360 + .5) * ids.w) % ids.w)]; return v < 1000 ? v : 0; }; let v = at(x, y); for (let r = 6; !v && r <= 22; r += 5) for (let i = 0; i < 8 && !v; i++) v = at(x + cos(i * PI / 4) * r, y + sin(i * PI / 4) * r);
            if (!v) return null; const id = LANDS[v - 1].id, who = stateOf ? ownerOf(stateOf, id) : null, known = age >= 6 || seenNow?.[id] !== undefined, p = who && who !== 'us' ? people(who) : null; if (p?.met && known && cam.near < .26) return { people: p.id, land: id }; return known ? { land: id } : { land: id, unknown: true };
        },
        news(list) { for (const e of list || []) { const d = pos(e.land || (e.type === 'met' && people(e.people)?.home) || e.battle?.land); if (d && !still()) pulses.push({ d, t: clock, c: e.type === 'battle' ? [1.4, .4, .1] : e.type === 'met' ? [.9, .9, 1.1] : [.6, 1.0, .2] }); } if (pulses.length > 12) pulses.splice(0, pulses.length - 12); if (pulses.length) dirty = true; },
        dispose() { ground.dispose(); crowd.dispose(); letters.dispose(); lines.dispose(); }
    };
    return view;
}
