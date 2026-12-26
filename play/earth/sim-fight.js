// Fighting: whom to go for, shots and missiles on their way, what stops them, and what happens when something falls.
import { BUILDINGS, CITY, DODGE, GROUND, MISSILES, NUKE, RANKS, SHOTS, SUPPLY, TICK, UNITS, WEARY } from './data.js';
import { chord, far, gap2, toward, walk } from './globe.js';
import { flies, isUnit, rankUp, stats } from './sim-rules.js';
import { SOILS, WAR, armedNear, buildingsNear, cellOf, chance, changed, citiesNear, find, friends, live, report, seen, softness, tell, unitsNear } from './sim-world.js';
import { The } from './sim-pacts.js';
import { homeless } from './sim-air.js';

const { min, max } = Math, near = [], built = [], towns = [], guards = [];

// ---- What hits what. A force afloat is as good as helpless: whatever could hurt it, or a ship, does so doubly.
export function bite(s, o) {
    if (!isUnit(o)) return s.hit?.build || 0; const cls = UNITS[o.line].class; if (cls === 'air') return o.up ? s.hit?.air || 0 : 0;
    return o.afloat ? max(s.hit?.ship || 0, s.hit?.[cls] || 0) : s.hit?.[cls] || 0;
}
export const reaches = (s, a, o, more = 0) => { const d = gap2(a, o); return d <= chord(s.range + more + (isUnit(o) ? 0 : BUILDINGS[o.type].size * .7)) && !(s.least && d < chord(s.least)); };
const foeTo = (state, a, b) => { const L = live(state); return (L.rel[a * L.n + b] & WAR) > 0; };
// The best thing to go for within r. Of buildings only those that shoot: the rest are worth more taken than broken, so breaking them needs an order.
export function pick(state, o, s, r, { from = o, leash = 0, only = null } = {}) {
    const L = live(state), { rel, n } = L, row = o.p * n; if (!L.foes[o.p].length || !s.hit) return null;
    let best = null, most = 0; const long = chord(r), tied = leash ? chord(leash) : 0, close = s.least ? chord(s.least) : 0;
    for (const u of unitsNear(state, o, r, near, o.p)) {
        if (!(rel[row + u.p] & WAR)) continue; const hit = bite(s, u); if (!hit || only && UNITS[u.line].class !== only || !seen(state, o.p, u)) continue;
        const d = gap2(o, u); if (d > long || d < close || tied && gap2(from, u) > tied) continue;
        const score = hit * (u.hp <= hit ? 1.3 : 1) * softness(u) * (1.5 - .5 * u.hp / u.max) * (u.target === o.id ? 1.3 : 1) * (u.id === o.target ? 1.35 : 1) * (1.6 - d / long);
        if (score > most) { most = score; best = u; }
    }
    if (best || !s.hit.build || only) return best;
    for (const b of armedNear(state, o, r + .6, built, o.p)) {
        if (!(rel[row + b.p] & WAR) || b.done < 1) continue; const d = gap2(o, b); if (d > long || d < close || tied && gap2(from, b) > tied) continue;
        const score = 2 - d / long; if (score > most) { most = score; best = b; }
    }
    return best;
}

// ---- Shots
const cls = o => UNITS[o?.line]?.class, ARMS = {
    infantry: () => 'gun', special: o => cls(o) === 'armour' ? 'rocket' : 'gun', mech: () => 'gun', tank: () => 'gun', artillery: () => 'shell', rockets: () => 'rocket', sam: () => 'sam', heli: () => 'rocket', uav: () => 'rocket', bomber: () => 'bomb', submarine: () => 'torpedo',
    fighter: o => o?.up ? 'sam' : 'rocket', strike: o => o?.up ? 'sam' : cls(o) === 'ship' ? 'rocket' : 'bomb', corvette: o => o?.up ? 'sam' : cls(o) === 'sub' ? 'torpedo' : 'gun', destroyer: o => o?.up ? 'sam' : cls(o) === 'sub' ? 'torpedo' : cls(o) === 'ship' ? 'rocket' : 'shell',
    carrier: o => o?.up ? 'sam' : 'gun', battery: () => 'sam', bunker: () => 'gun'
};
const altOf = o => o && isUnit(o) && o.up ? UNITS[o.line].alt : 0;
function send(state, o, kind, line, target, to, ta, need, k, more) {
    const id = state.next++, sa = altOf(o); state.shots.push({ id, kind, p: o.p, by: o.id, line, target, sx: o.x, sy: o.y, sz: o.z, sa, tx: to.x, ty: to.y, tz: to.z, ta, x: o.x, y: o.y, z: o.z, alt: sa, t: 0, need, k, ...more }); return id;
}
export function fire(state, o, s, foe, place = foe) {
    const line = o.line || o.type, kind = ARMS[line](foe), need = max(1, Math.round(far(o, place) / SHOTS[kind] * TICK)); o.cool = s.cool; o.hitAt = state.t; o.target = foe ? foe.id : 0; if (o.rounds > 0) o.rounds--;
    const k = o.line ? rankUp(o) * (o.supply < SUPPLY.low && !flies(o) ? SUPPLY.hit : 1) : o.works > .3 ? 1 : .4, shot = send(state, o, kind, line, foe && !s.splash ? foe.id : 0, place, altOf(foe), need, k);
    tell(state, 'shot', o, { how: kind, by: o.id, p: o.p, line, target: foe ? foe.id : 0, tx: place.x, ty: place.y, tz: place.z, shot });
}
// A missile leaves its complex or ship.
export function launch(state, from, missile, to, target = 0) {
    const def = MISSILES[missile], need = max(4, Math.round(far(from, to) / def.speed * TICK)), shot = send(state, from, missile, missile, target, to, 0, need, 1, { tried: [] });
    from.hitAt = state.t; tell(state, 'launch', from, { by: from.id, p: from.p, how: missile, line: missile, shot, tx: to.x, ty: to.y, tz: to.z, days: need / TICK }); return shot;
}
const ARCH = { shell: .10, rocket: .05 };
export function flyShots(state) {
    const L = live(state), flying = state.shots; let kept = 0; const n = flying.length;
    for (let i = 0; i < n; i++) {
        const s = flying[i], foe = s.target ? L.byId.get(s.target) : null; if (foe && foe.hp > 0) { s.tx = foe.x; s.ty = foe.y; s.tz = foe.z; s.ta = altOf(foe); }
        const k = min(1, ++s.t / s.need), a = 1 - k, big = MISSILES[s.line]; let x, y, z, w = null;
        // Long flights follow the ball at an even pace; for short ones the straight line will do.
        if (big) w = toward([s.sx, s.sy, s.sz], [s.tx, s.ty, s.tz]);
        if (w) [x, y, z] = walk([s.sx, s.sy, s.sz], w, far({ x: s.sx, y: s.sy, z: s.sz }, { x: s.tx, y: s.ty, z: s.tz }) * k);
        else { x = s.sx * a + s.tx * k; y = s.sy * a + s.ty * k; z = s.sz * a + s.tz * k; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; }
        s.x = x; s.y = y; s.z = z;
        s.alt = s.line === 'cruise' ? min(1, k * 8, a * 8) * big.alt : big ? 4 * k * a * min(big.alt, big.alt * (.25 + s.need / 60)) : s.sa * a + s.ta * k + (ARCH[s.kind] || 0) * 4 * k * a * s.need * SHOTS[s.kind] / TICK;
        if (s.t < s.need) { if (!big || !stopped(state, s)) flying[kept++] = s; } else land(state, s, foe && foe.hp > 0 ? foe : null);
    }
    // Whatever was sent up meanwhile stands behind.
    for (let i = n; i < flying.length; i++) flying[kept++] = flying[i]; flying.length = kept;
}
function land(state, s, foe) {
    const spot = { x: s.tx, y: s.ty, z: s.tz }; if (!s.k) return; if (s.line === 'nuke') return blast(state, s, spot);
    const def = stats(state, s.p, s.line), big = MISSILES[s.line], strike = (hit, id) => tell(state, 'land', spot, { how: s.kind, line: s.line, by: s.by, p: s.p, id, alt: s.ta, hit });
    if (def.splash) {
        strike(true, 0); const air = s.ta > .2, share = d => s.k * (1 - .5 * min(1, d / def.splash));
        for (const u of [...unitsNear(state, spot, def.splash + .1, near)]) if (foeTo(state, s.p, u.p) && (flies(u) ? air && u.up : !air)) { const v = big ? def.hit : bite(def, u); if (v) harm(state, u, v * share(far(spot, u)), s); }
        if (!air) for (const b of [...buildingsNear(state, spot, def.splash + 1, built)]) { const d = max(0, far(spot, b) - BUILDINGS[b.type].size * .7); if (d <= def.splash && foeTo(state, s.p, b.p)) harm(state, b, (big ? def.hit : def.hit.build || 0) * share(d), s); }
        return;
    }
    if (!foe) return strike(false, 0);
    const miss = isUnit(foe) && foe.up && chance(state) < DODGE; strike(!miss, foe.id); if (!miss) harm(state, foe, bite(def, foe) * s.k, s);
}

// Damage, and what it teaches whoever did it. Soldiers in a city, a forest or the hills take less of it, and let vehicles come close before they fire.
const cover = (state, L, u) => {
    if (UNITS[u.line].class !== 'soft' || u.afloat) return 1; const cell = cellOf(L, u), r = L.nav.region[cell] - 1;
    return GROUND[r >= 0 && gap2(state.cities[r], u) < chord(CITY.ring) ? 'city' : SOILS[L.nav.ground[cell]]].cover;
};
export function harm(state, o, v, s) {
    if (o.hp <= 0 || !(v > 0)) return; const L = live(state), by = L.byId.get(s.by); v *= .85 + .3 * chance(state);
    if (isUnit(o)) { v *= softness(o) * cover(state, L, o); if (UNITS[o.line].class === 'armour' && by && isUnit(by)) v /= min(1, cover(state, L, by)); } else if (o.done < 1) v *= 1.5;
    const did = min(v, o.hp); o.hp -= v; o.hurtAt = state.t; o.hurtBy = s.by;
    if (by && isUnit(by) && by.hp > 0 && o.p !== by.p) { by.xp += did; while (by.rank < RANKS.length - 1 && by.xp >= RANKS[by.rank + 1]) by.rank++; }
    if (!isUnit(o) && o.city >= 0) state.cities[o.city].hurtAt = state.t;
    tell(state, 'hurt', o, { id: o.id, p: o.p, by: s.p, from: s.by, hp: max(0, o.hp) }); if (o.hp <= 0) kill(state, o, s.by, s.p);
}
// The end of a force or a building. `p` is whose doing it was, or -1; `why` when it wasn't a fight: 'fuel', 'home', 'sold', 'fell'.
export function kill(state, o, by = 0, p = -1, why = '') {
    const L = live(state), mine = state.nations[o.p]; o.hp = 0; L.dead = true; changed(state);
    if (isUnit(o)) {
        if (why !== 'fell') { mine.lost++; mine.weary = min(100, mine.weary + WEARY.lost); } if (p >= 0 && p !== o.p) state.nations[p].killed++;
        tell(state, 'die', o, { id: o.id, p: o.p, by: p, from: by, what: 'unit', line: o.line, hx: o.hx, hy: o.hy, hz: o.hz, up: o.up, afloat: o.afloat, why }); if (UNITS[o.line].holds) homeless(state, o); return;
    }
    if (p >= 0 && p !== o.p) state.nations[p].razed++;
    tell(state, 'die', o, { id: o.id, p: o.p, by: p, from: by, what: 'building', type: o.type, why }); if (o.type === 'airbase') homeless(state, o); if (o.done < 1 || why === 'sold' || why === 'fell') return;
    if (o.type === 'silo') loseSilo(state, o.p);
    if (o.type === 'nuclear' && o.city >= 0) { const c = state.cities[o.city]; c.ruin = min(1, c.ruin + .2); c.calm = max(0, c.calm - 30); c.waste = state.t + NUKE.waste * 3 * TICK; state.waste = max(state.waste, c.waste); report(state, `The nuclear power station near ${L.world.cities[c.i].name} has been destroyed.`, { kind: 'nuke', nations: [o.p], place: o }); }
}
// The missiles that stood in a lost complex are lost with it.
export function loseSilo(state, p) { const { missiles } = state.nations[p]; let left = 0; for (const b of state.buildings) if (b.p === p && b.type === 'silo' && b.done >= 1 && b.hp > 0) left++; for (const k in missiles) missiles[k] = Math.floor(missiles[k] * left / (left + 1)); }

// ---- Missiles: every defence within reach gets one try at each, and then needs time to load. High flyers can only be met on their way down, by whoever stands near the target.
function stopped(state, s) {
    const L = live(state), low = s.line === 'cruise'; if (!low && s.t < s.need * .6) return false; const spot = low ? s : { x: s.tx, y: s.ty, z: s.tz };
    guards.length = 0; for (const b of armedNear(state, spot, BUILDINGS.battery.range, built)) if (b.type === 'battery' && b.done >= 1 && !b.off) guards.push(b);
    if (L.foes[s.p].length || s.line === 'nuke') for (const u of unitsNear(state, spot, UNITS.destroyer.range, near)) if (UNITS[u.line].stops && !u.afloat && gap2(u, spot) <= chord(UNITS[u.line].range)) guards.push(u);
    if (!guards.length) return false; const r = L.world.regionAt([s.tx, s.ty, s.tz]), aimed = r < 0 ? -1 : state.cities[r].owner;
    for (const o of guards) {
        if (o.cool > 0 || o.p === s.p || s.tried.includes(o.id) || !(foeTo(state, o.p, s.p) || aimed >= 0 && friends(state, o.p, aimed))) continue;
        const st = stats(state, o.p, o.line || o.type); s.tried.push(o.id); o.cool = st.cool; o.hitAt = state.t;
        const line = o.line || o.type, shot = send(state, o, 'sam', line, 0, s, s.alt, max(2, Math.round(far(o, s) / SHOTS.sam * TICK)), 0); tell(state, 'shot', o, { how: 'sam', by: o.id, p: o.p, line, target: 0, tx: s.x, ty: s.y, tz: s.z, shot });
        if (chance(state) >= min(.95, st.stops * (o.type ? o.works : 1)) * (1 - MISSILES[s.line].eludes)) continue;
        tell(state, 'stopped', s, { how: s.kind, line: s.line, alt: s.alt, shot: s.id, p: o.p, by: o.id, from: s.p }); if (s.line === 'nuke') report(state, `${The(state, o.p)} has shot down a nuclear missile.`, { kind: 'nuke', nations: [o.p, s.p], place: s }); return true;
    }
    return false;
}

// A nuclear strike spares nobody within its reach, whoever they are.
const fades = k => k < .4 ? 1 : max(0, 1 - (k - .4) / .6) ** 1.5;
function blast(state, s, spot) {
    const def = MISSILES.nuke, L = live(state); let city = -1, least = Infinity, dead = 0;
    for (const u of [...unitsNear(state, spot, def.splash + 2, near)]) { const d = far(spot, u); if (d <= def.splash) harm(state, u, def.hit * fades(d / def.splash) * (u.up ? .5 : 1), s); }
    for (const b of [...buildingsNear(state, spot, def.splash + 1, built)]) { const d = max(0, far(spot, b) - BUILDINGS[b.type].size); if (d <= def.splash) harm(state, b, def.hit * fades(d / def.splash), s); }
    for (const c of citiesNear(state, spot, def.splash, towns)) {
        const d = far(spot, c), k = d < NUKE.near ? 1 - .3 * d / NUKE.near : .5 * (1 - d / def.splash); if (d < least) { least = d; city = c.i; }
        const gone = c.pop * NUKE.dead * k; dead += gone; c.pop -= gone; c.ruin = min(1, c.ruin + NUKE.ruin * k); c.calm = max(0, c.calm + NUKE.calm * k); c.hp = min(c.hp, 100 * (1 - k)); c.waste = state.t + NUKE.waste * TICK; state.waste = max(state.waste, c.waste); c.hurtAt = state.t; c.grown *= 1 - .3 * k;
    }
    state.nukes.push({ t: state.t, p: s.p, x: spot.x, y: spot.y, z: spot.z }); tell(state, 'nuke', spot, { p: s.p, by: s.p, city, size: def.splash, dead });
    const name = city >= 0 ? L.world.cities[city].name : ''; report(state, `${The(state, s.p)} has used a nuclear weapon${name ? ` against ${name}` : ''}.`, { kind: 'nuke', nations: [s.p, ...(city >= 0 ? [state.cities[city].owner] : [])], place: spot });
}

// ---- Buildings that shoot by themselves
export function guard(state, b) {
    if (b.cool > 0) b.cool--; const L = live(state); if (!L.foes[b.p].length || b.done < 1 || b.off || b.cool > 0) return;
    const s = stats(state, b.p, b.type); let foe = b.target ? find(state, b.target) : null; if (foe && (!isUnit(foe) || !foeTo(state, b.p, foe.p) || !bite(s, foe) || !reaches(s, b, foe) || !seen(state, b.p, foe))) foe = null;
    if (!foe && (state.t + b.id) % 4 === 0) foe = pick(state, b, s, s.range); b.target = foe ? foe.id : 0; if (foe) fire(state, b, s, foe);
}
