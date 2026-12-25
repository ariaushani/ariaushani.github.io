// Fighting: who to go for, blows, shots in the air, and what happens when something falls.
import { AURA, BUILDINGS, RALLY, TICK, UNITS } from './data.js';
import { angle, hypot, lerp, wrap } from './util.js';
import { floorAt } from './map.js';
import { bonus, buildingStats, canHit, damage, flies, hostile, isBuilding, isUnit, steps, unitStats } from './sim-rules.js';
import { around, body, gap, live, midX, midZ, reachTo, seen, setTaken, tell, tileAt } from './sim-world.js';
import { JAM, LOST, beside, circle, face, rested, setAnim, travel, winged } from './sim-move.js';

export const REACH = .32;                      // bare space across which a hand-to-hand blow lands
const WINDUP = 2;                              // steps between the start of a stroke and the moment it lands or the shot leaves
const ALERT = 8, ALERT_REACH = 14;             // an alert is given once in this many seconds for one place
const IDLE_TARGETS = new Set(['house', 'farm', 'depot', 'library', 'market']);       // soldiers leave these alone unless they are told

// ---- Shots. [tiles a second, how high the path bends as a share of its length], by age.
const BALL = [26, .015], SHELL = [22, .06], BULLET = [36, 0], LIGHT = [64, 0];
const FLIGHT = {
    foot: [BULLET, BULLET, BALL, BULLET, LIGHT], bow: [[13, .1], [16, .12], [9.5, .3], BULLET, LIGHT], fast: [BULLET, BULLET, BALL, BULLET, LIGHT], siege: [SHELL, SHELL, [14, .16], SHELL, [26, .05]],
    air: [BULLET, BULLET, BULLET, [12, 0], [22, 0]], commander: [BULLET, BULLET, BALL, BULLET, LIGHT], tower: [[16, .06], [16, .06], [14, .1], BULLET, LIGHT], hearth: [[15, .08], [16, .08], BALL, BULLET, LIGHT]
};
const MUZZLE = { foot: .62, bow: .66, fast: .72, siege: [.62, .62, .54, .63, .96], commander: .7, air: 0, tower: 2.3, hearth: 2.4 };       // height a shot leaves from, in tiles over the ground, by age where it changes
const CHEST = .4;

const ground = (state, x, z) => floorAt(state.map, state.size, x, z);
function shoot(state, from, x, z, foe, tx, tz, hit, s, line, age) {
    const [speed, bend] = FLIGHT[line][age], far = hypot(tx - x, tz - z), need = Math.max(1, Math.round(far / speed * TICK)), sy = ground(state, x, z) + (MUZZLE[line][age] ?? MUZZLE[line]) + (isUnit(from) && flies(from) ? UNITS[from.line].fly : 0);
    const ty = ground(state, tx, tz) + (foe && flies(foe) ? UNITS[foe.line].fly : foe && isBuilding(foe) ? Math.min(1, foe.size * .3) : s.splash ? .1 : CHEST);
    state.shots.push({ id: state.next++, p: from.p, line, age, x, y: sy, z, sx: x, sy, sz: z, tx, ty, tz, t: 0, need, by: from.id, target: foe && !s.splash ? foe.id : 0, hit, splash: s.splash || 0, high: !!foe && flies(foe), bend: far * bend });
    tell(state, 'shot', x, z, { line, age, p: from.p, id: from.id, y: sy });
}
// Where a shot is when it is `k` of the way there.
export const shotAt = (s, k) => ({ x: lerp(s.sx, s.tx, k), y: lerp(s.sy, s.ty, k) + s.bend * 4 * k * (1 - k), z: lerp(s.sz, s.tz, k) });
export function flyShots(state, L) {
    let kept = 0;
    for (const s of state.shots) {
        const foe = s.target ? L.byId.get(s.target) : null;
        if (foe && isUnit(foe)) { s.tx = foe.x; s.tz = foe.z; s.ty = ground(state, foe.x, foe.z) + (flies(foe) ? UNITS[foe.line].fly : CHEST); }
        Object.assign(s, shotAt(s, Math.min(1, ++s.t / s.need)));
        if (s.t < s.need) { state.shots[kept++] = s; continue; }
        const struck = s.splash ? null : foe || nearby(state, L, s);
        tell(state, 'land', s.tx, s.tz, { y: s.ty, line: s.line, age: s.age, p: s.p, splash: s.splash, target: struck ? struck.id : 0 });
        if (s.splash) burst(state, L, s); else if (struck) wound(state, struck, s.line, s.hit, s.by, s.p);
    }
    state.shots.length = kept;
}
const crowdNow = [];
// A shot aimed at bare ground by hand still hits whoever is standing there.
function nearby(state, L, s) {
    let best = null, least = .3;
    for (const u of around(state, L, s.tx, s.tz, 1.2, crowdNow)) { const d = hypot(u.x - s.tx, u.z - s.tz) - body(u); if (hostile(state, s.p, u.p) && flies(u) === s.high && d < least) { least = d; best = u; } }
    if (best) return best;
    const o = L.byId.get(state.taken[tileAt(state, s.tx, s.tz)]);
    return o && isBuilding(o) && hostile(state, s.p, o.p) ? o : null;
}
// Full strength in the middle, half at the edge. A shell on the ground doesn't reach what flies.
function burst(state, L, s) {
    const hits = around(state, L, s.tx, s.tz, s.splash + 1, []).filter(u => hostile(state, s.p, u.p) && flies(u) === s.high);
    for (const u of hits) { const d = Math.max(0, hypot(u.x - s.tx, u.z - s.tz) - body(u)); if (d <= s.splash) wound(state, u, s.line, s.hit * (1 - .5 * d / s.splash), s.by, s.p); }
    if (s.high) return;
    for (const b of state.buildings) {
        if (!hostile(state, s.p, b.p) || b.hp <= 0) continue;
        const d = reachTo(s.tx, s.tz, b);
        if (d <= s.splash) wound(state, b, s.line, s.hit * (1 - .5 * d / s.splash), s.by, s.p);
    }
}

// ---- Getting hurt
function wound(state, foe, line, hit, by, p) {
    if (foe.hp <= 0) return;
    const { t } = state, armor = isBuilding(foe) ? buildingStats(state, foe.p, foe.type).armor : unitStats(state, foe.p, foe.line).armor, x = midX(foe), z = midZ(foe), mine = state.players[foe.p];
    foe.hp -= damage(line, hit, armor, foe);
    foe.hurtAt = t; foe.hurtBy = by;
    if (isUnit(foe)) foe.last = t;
    tell(state, 'hurt', x, z, { id: foe.id, p: foe.p, by, hp: Math.max(0, foe.hp) });
    mine.alerts = mine.alerts.filter(a => t - a.t < ALERT * TICK);
    if (!mine.alerts.some(a => hypot(a.x - x, a.z - z) < ALERT_REACH)) { mine.alerts.push({ x, z, t }); tell(state, 'attacked', x, z, { p: foe.p, id: foe.id, by }); }
    if (foe.hp <= 0) end(state, foe, by, p);
}
// Something falls. `p` is whose doing it was, or -1.
export function end(state, o, by = 0, p = -1) {
    const L = live(state), mine = state.players[o.p], theirs = state.players[p];
    o.hp = 0;
    L.byId.delete(o.id); L.dead = true;
    if (isUnit(o)) {
        if (mine.alive) mine.stats.lost++;
        if (theirs) theirs.stats.killed++;
        tell(state, 'death', o.x, o.z, { id: o.id, p: o.p, line: o.line, age: mine.age, face: o.face, by });
    } else {
        if (theirs) theirs.stats.razed++;
        setTaken(state, o, false);
        state.landOld = true;
        tell(state, 'razed', midX(o), midZ(o), { id: o.id, p: o.p, kind: o.type, size: o.size, age: o.age, by });
        if (o.type === 'beacon' && mine.beacon) { mine.beacon = 0; tell(state, 'beacon', midX(o), midZ(o), { p: o.p, on: false }); }
    }
}

// ---- Choosing
const armed = u => u.line !== 'worker';
const near = [];
// The best thing for this unit to go for within r of it. `far` is how far from (cx, cz) it may be led; `raid` lets soldiers pick buildings worth taking down.
export function pick(state, L, u, s, r, { cx = u.x, cz = u.z, far = Infinity, raid = false, siege = u.line === 'siege' } = {}) {
    const { sight } = state.players[u.p], cls = UNITS[u.line].class;
    let best = null, least = Infinity;
    for (const v of around(state, L, u.x, u.z, r + 1, near)) {
        if (!hostile(state, u.p, v.p) || !state.players[v.p].alive || !canHit(u.line, s.range, v) || sight[tileAt(state, v.x, v.z)] !== 2 || hypot(v.x - cx, v.z - cz) > far) continue;
        const d = gap(u, v);
        if (d > r) continue;
        let score = Math.max(0, d) - (bonus(u.line, v) - 1) * 1.5 + (armed(v) || v.target ? 0 : 3.5) + (siege ? 2 : 0);
        if (v.target === u.id) score -= 2.5;
        if (v.id === u.target) score -= 1.2;                       // don't dither between two that are as good
        if (!s.range && d > REACH) score += Math.max(0, (L.on.get(v.id) || 0) - 4) * 1.5;       // enough of us are on that one
        if (score < least) { least = score; best = v; }
    }
    if (cls === 'air' && best) return best;
    // Only siege and raiders go for buildings of their own accord; the rest answer the one that hurt them.
    if (siege || raid || u.hurtBy) for (const b of state.buildings) {
        if (!hostile(state, u.p, b.p) || !(siege || raid || u.hurtBy === b.id) || b.hp <= 0 || !state.players[b.p].alive) continue;
        const d = gap(u, b);
        if (d > r || hypot(midX(b) - cx, midZ(b) - cz) - b.size / 2 > far) continue;
        const shoots = b.done >= 1 && BUILDINGS[b.type].hit !== undefined;
        if (!siege && !(raid && !IDLE_TARGETS.has(b.type)) && !(shoots && (raid || u.hurtBy === b.id))) continue;
        if (!seen(state, u.p, b)) continue;
        const score = Math.max(0, d) + (siege ? shoots ? -4 : IDLE_TARGETS.has(b.type) ? 1 : -1 : shoots ? 4 : 6);
        if (score < least) { least = score; best = b; }
    }
    return best;
}

// ---- Striking
const leads = (L, u) => { const c = L.leaders[u.p]; return c && c !== u && c.hp > 0 && armed(u) && hypot(c.x - u.x, c.z - u.z) <= AURA.reach; };
export function swing(state, L, u, s, foe, aim = 1, x = 0, z = 0) {
    const { t } = state;
    u.cool = Math.max(2, Math.round(steps(s.cool) * (u.rally > t ? RALLY.cool : 1)));
    u.last = t; u.anim = 'attack'; u.animAt = t;
    u.blow = { id: foe ? foe.id : 0, at: t + WINDUP, hit: s.hit * aim * (leads(L, u) ? AURA.hit : 1), byHand: aim !== 1, x, z };
}
// The stroke that was begun a moment ago lands.
export function land(state, L, u, s) {
    const b = u.blow, foe = b.id ? L.byId.get(b.id) : null, { age } = state.players[u.p];
    u.blow = null;
    u.hitAt = state.t;
    if (s.range) {
        let tx = foe ? midX(foe) : b.x, tz = foe ? midZ(foe) : b.z;
        if (!foe && !b.byHand) return;
        const mx = u.x + Math.sin(u.face) * .45, mz = u.z + Math.cos(u.face) * .45, d = hypot(tx - u.x, tz - u.z), most = s.range + body(u) + (foe ? body(foe) + (isBuilding(foe) ? foe.size : .6) : .3);
        // Shells go where the target will be, not where it is.
        if (foe && isUnit(foe) && s.splash) { const [speed] = FLIGHT[u.line][age], when = d / speed * TICK; tx += foe.vx * when; tz += foe.vz * when; }
        if (d > most) { tx = u.x + (tx - u.x) * most / d; tz = u.z + (tz - u.z) * most / d; }
        return shoot(state, u, mx, mz, foe && d <= most ? foe : null, tx, tz, b.hit, s, u.line, age);
    }
    if (!foe || foe.hp <= 0 || gap(u, foe) > REACH + (b.byHand ? .7 : .5)) return;
    tell(state, 'blow', isBuilding(foe) ? Math.min(Math.max(u.x, foe.x), foe.x + foe.size) : foe.x, isBuilding(foe) ? Math.min(Math.max(u.z, foe.z), foe.z + foe.size) : foe.z, { line: u.line, age, p: u.p, id: u.id, target: foe.id });
    wound(state, foe, u.line, b.hit, u.id, u.p);
}

// ---- Closing in
const ring = [];
// Where to go to hit somebody by hand: the free place round them nearest to where we are, or on the way round to it.
function place(state, L, u, foe) {
    const r = body(u) + body(foe) + REACH * .5, from = angle(u.x - foe.x, u.z - foe.z), need = 1.9 * Math.asin(Math.min(1, body(u) / r)), at = (a, r) => ({ x: foe.x + Math.sin(a) * r, z: foe.z + Math.cos(a) * r });
    const taken = [];
    for (const v of around(state, L, foe.x, foe.z, r + .7, ring)) if (v !== u && v !== foe && !flies(v) && (v.p !== u.p || v.target === foe.id) && hypot(v.x - foe.x, v.z - foe.z) < r + .2) taken.push(angle(v.x - foe.x, v.z - foe.z));
    for (let k = 0; k < 9; k++) for (const side of k ? [1, -1] : [1]) {
        const a = from + side * k * .36, spot = at(a, r);
        if (L.block[tileAt(state, spot.x, spot.z)] || taken.some(b => Math.abs(wrap(a - b)) < need)) continue;
        return k < 3 ? spot : at(from + side * .8, r + body(u) * 2 + .15);            // too far round to walk straight there: skirt those already fighting
    }
    return null;
}
export const FIGHTING = 1, CHASING = 2, CANT = 3;
// Fight this one: hit it if it can be reached, else go to it if `chase`.
export function engage(state, L, u, i, s, foe, chase) {
    const d = gap(u, foe), range = s.range || REACH, big = isBuilding(foe);
    u.target = foe.id;
    if (d <= range) {
        u.goal = null;
        if (u.jams || state.t - u.jt > 10) rested(state, u);
        const wings = winged(state, u);
        if (wings) circle(state, L, u, i, midX(foe), midZ(foe), Math.min(1.8, range * .6)); else face(u, midX(foe), midZ(foe));
        if (u.cool <= 0 && !u.blow && (wings || Math.abs(wrap(angle(midX(foe) - u.x, midZ(foe) - u.z) - u.face)) < .5)) swing(state, L, u, s, foe);
        else if (u.anim !== 'attack') setAnim(state, u, 'idle');
        return FIGHTING;
    }
    if (!chase) return CANT;
    let how;
    if (big && !flies(u)) {
        if (!u.goal || u.goal.id !== foe.id) { u.goal = beside(state, L, u, foe); rested(state, u); if (!u.goal) return CANT; }
        how = travel(state, L, u, i, u.goal.x, u.goal.z, .05, 1, midX(foe), midZ(foe));
        if (how === JAM) u.goal = beside(state, L, u, foe, u.goal) || u.goal;
    } else {
        let x = foe.x, z = foe.z;
        if (big) { x = midX(foe); z = midZ(foe); }
        else if (!s.range && d < 2.2) { const p = place(state, L, u, foe); if (p) { x = p.x; z = p.z; } else if (d < .9) return waitBehind(state, u, foe); }
        else if (d > 5) {
            // Far off, follow a remembered place and only look again when it is out of date, so the way there isn't worked out afresh each step.
            if (!u.goal || u.goal.id !== foe.id || hypot(u.goal.x - foe.x, u.goal.z - foe.z) > 1 + d * .15) u.goal = { id: foe.id, x: foe.x, z: foe.z };
            x = u.goal.x; z = u.goal.z;
        }
        how = travel(state, L, u, i, x, z, .02);
    }
    return how === LOST ? CANT : u.jams > 5 ? CANT : CHASING;
}
// No room round the target: stand ready.
function waitBehind(state, u, foe) { face(u, foe.x, foe.z); if (u.anim !== 'attack') setAnim(state, u, 'idle'); return CHASING; }

// ---- Buildings that shoot
export function guard(state, L, b) {
    const s = buildingStats(state, b.p, b.type);
    if (b.cool > 0) b.cool--;
    if (!s.hit || b.done < 1) return;
    const x = midX(b), z = midZ(b), { sight } = state.players[b.p];
    let foe = b.target ? L.byId.get(b.target) : null;
    if (foe && (gap(foe, b) > s.range || sight[tileAt(state, foe.x, foe.z)] !== 2)) foe = null;
    if (!foe && (state.t + b.id) % 5 === 0) {
        let least = Infinity;
        for (const u of around(state, L, x, z, s.range + b.size, near)) {
            if (!hostile(state, b.p, u.p) || !state.players[u.p].alive || sight[tileAt(state, u.x, u.z)] !== 2) continue;
            const d = gap(u, b), score = d - (bonus(b.type, u) - 1) * 3 + (armed(u) ? 0 : 3) - (u.target === b.id ? 2 : 0);
            if (d <= s.range && score < least) { least = score; foe = u; }
        }
    }
    b.target = foe ? foe.id : 0;
    if (!foe || b.cool > 0) return;
    b.cool = steps(s.cool); b.hitAt = state.t;
    shoot(state, b, x, z, foe, foe.x, foe.z, s.hit, s, b.type, state.players[b.p].age);
}
