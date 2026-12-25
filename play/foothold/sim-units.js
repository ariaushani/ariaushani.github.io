// What each unit does with its step: carry out its task, or look after itself if it has none.
import { AIM, TICK, UNITS } from './data.js';
import { angle, clamp, dist, hypot, wrap } from './util.js';
import { canHit, isBuilding, isNode, isUnit, unitStats } from './sim-rules.js';
import { around, body, gap, midX, midZ, seen, spotFor, tileAt } from './sim-world.js';
import { GOING, JAM, LOST, THERE, circle, pace, rested, setAnim, travel, winged } from './sim-move.js';
import { CANT, CHASING, FIGHTING, REACH, engage, land, pick, swing } from './sim-fight.js';
import { STROKE, begin, build, byHand, deposit, drop, finish, gather, nextDrop } from './sim-work.js';

const LEASH = 9;                               // tiles a unit with no orders will be led from its post
const NOTICE = 6;                              // steps between looks around
const WEARY = 45 * TICK;                       // steps without getting any nearer before a walk is given up
const STRAY = 10;                              // tiles a charging unit turns aside for somebody

export function think(state, L, u, i) {
    const s = unitStats(state, u.p, u.line);
    if (u.cool > 0) u.cool--;
    if (u.blow && state.t >= u.blow.at) { if (u.blow.work) byHand(state, L, u); else land(state, L, u, s); }
    if (u.drive) return driven(state, L, u, i, s);
    if (!u.task && u.queue.length) begin(state, u, u.queue.shift());
    if (u.task) DO[u.task.kind](state, L, u, i, s, u.task); else idle(state, L, u, i, s);
    if (u.anim === 'attack' && !u.target && state.t - u.animAt >= TICK) setAnim(state, u, 'idle');
    if ((u.anim === 'gather' || u.anim === 'build') && !u.task) setAnim(state, u, 'idle');
}

// ---- Groups keep together: whoever is well ahead of the rest falls back to the pace of the slowest.
export function muster(state, L) {
    L.marches.clear(); L.on.clear(); L.hands.clear(); L.tools.clear();
    L.leaders.length = 0;
    for (const u of state.units) {
        if (u.line === 'commander') L.leaders[u.p] = u;
        if (u.target && !unitStats(state, u.p, u.line).range) L.on.set(u.target, (L.on.get(u.target) || 0) + 1);
        const k = u.task;
        if (!k?.march || u.target) continue;
        const left = hypot(k.x - u.x, k.z - u.z), v = unitStats(state, u.p, u.line).speed, m = L.marches.get(k.march);
        if (m) { m.n++; m.left += left; m.slow = Math.min(m.slow, v); } else L.marches.set(k.march, { n: 1, left, slow: v });
    }
}
const inStep = (state, L, u, k) => {
    const m = k.march && L.marches.get(k.march);
    if (!m || m.n < 2) return 1;
    const lead = m.left / m.n - hypot(k.x - u.x, k.z - u.z), same = Math.min(1, m.slow / unitStats(state, u.p, u.line).speed);
    return lead < 1 ? 1 : (1 + (same - 1) * Math.min(1, (lead - 1) / 2)) * (lead > 5 ? .75 : 1);
};

// ---- Tasks
// Walk to the task's own spot. True once there, or as near as the crowd allows.
function walk(state, L, u, i, k, slow = 1) {
    const d = hypot(k.x - u.x, k.z - u.z);
    k.past ||= k.gx === undefined || hypot(k.gx - u.x, k.gz - u.z) < 3;        // through the middle of the group's place once, then to its own
    const how = travel(state, L, u, i, k.x, k.z, .08, slow, k.past ? k.x : k.gx, k.past ? k.z : k.gz);
    if (!(d > k.least - .5)) { k.least = d; k.leastAt = state.t; } else if (state.t - k.leastAt > WEARY) return true;
    if (how === THERE || (d < 1.6 && u.slow > 8) || (how === JAM && d < 2.5) || u.jams > 9) return true;
    if (how === LOST) {
        // The way has closed since the order was given. Settle for the nearest place that can still be reached.
        const s = spotFor(state, u, k.x, k.z);
        if (hypot(s.x - k.x, s.z - k.z) < .05) return true;
        k.x = s.x; k.z = s.z;
    }
    return false;
}
function move(state, L, u, i, s, k) { if (walk(state, L, u, i, k, inStep(state, L, u, k))) finish(state, u); }

const notice = (s, u) => Math.max(s.range, Math.min(s.sight, Math.max(s.range + 2.5, 6.5) + (u.line === 'air' ? 2 : 0)));
const current = (state, L, u, s) => {
    const foe = u.target ? L.byId.get(u.target) : null;
    return foe && foe.p !== u.p && state.players[foe.p].alive && canHit(u.line, s.range, foe) && seen(state, u.p, foe) && (isBuilding(foe) || seen(state, u.p, foe) === 2) ? foe : null;
};
// Fight whatever comes up on the way. True while busy with somebody.
function skirmish(state, L, u, i, s, k, raid) {
    let foe = current(state, L, u, s);
    if (foe && hypot(midX(foe) - k.fx, midZ(foe) - k.fz) > STRAY + s.range) foe = null;
    if ((state.t + u.id) % NOTICE === 0 && !(k.shun > state.t)) {
        if (!foe) { k.fx = u.x; k.fz = u.z; }
        const better = pick(state, L, u, s, notice(s, u), { cx: k.fx, cz: k.fz, far: STRAY + s.range, raid });
        if (better && better !== foe) { foe = better; u.goal = null; rested(state, u); }
    }
    if (!foe) { if (u.target) { u.target = 0; u.goal = null; rested(state, u); } return false; }
    if (engage(state, L, u, i, s, foe, true) !== CANT) return true;
    // Can't be got at: leave it be for a while and go on.
    u.target = 0; u.goal = null; k.shun = state.t + 2 * TICK; rested(state, u);
    return false;
}
function charge(state, L, u, i, s, k) {
    k.fx ??= u.x; k.fz ??= u.z;
    if (skirmish(state, L, u, i, s, k, k.here)) return;
    if (!k.here) { if (!walk(state, L, u, i, k, inStep(state, L, u, k))) return; k.here = state.t; rested(state, u); }
    // Arrived. Take down what is worth taking down round here, and only then call it done.
    if (state.t - k.here > NOTICE * 2 && !(k.shun > state.t)) finish(state, u);
}
function patrol(state, L, u, i, s, k) {
    k.fx ??= u.x; k.fz ??= u.z;
    if (skirmish(state, L, u, i, s, k, false)) return;
    if (!walk(state, L, u, i, k, inStep(state, L, u, k))) return;
    [k.x, k.bx] = [k.bx, k.x]; [k.z, k.bz] = [k.bz, k.z]; [k.gx, k.hx] = [k.hx, k.gx]; [k.gz, k.hz] = [k.hz, k.gz];
    k.past = false; k.least = undefined;
    if (u.queue.length) return finish(state, u);
    rested(state, u);
}
function attack(state, L, u, i, s, k) {
    const foe = L.byId.get(k.id), known = foe && seen(state, u.p, foe);
    if (!foe || !canHit(u.line, s.range, foe) || !state.players[foe.p].alive) return finish(state, u);
    if (isUnit(foe) && known !== 2) {
        // Out of sight: go to where it was last seen, and give up there.
        u.target = 0;
        const how = travel(state, L, u, i, k.x, k.z, .8);
        if (how === THERE || how === LOST || u.jams > 3) finish(state, u);
        return;
    }
    k.x = midX(foe); k.z = midZ(foe);
    // No getting through to it just now? Hit whoever is in reach.
    if (u.slow > 5 && gap(u, foe) > (s.range || REACH)) { const other = pick(state, L, u, s, s.range || REACH); if (other && isUnit(other)) { engage(state, L, u, i, s, other, false); return; } }
    const how = engage(state, L, u, i, s, foe, true);
    if (how === FIGHTING) k.tries = 0;
    if (how === CANT) { k.tries = (k.tries || 0) + 1; u.goal = null; rested(state, u); if (k.tries > 4) finish(state, u); }
}
// Stay near a friend, each at a place of its own round it, and fight beside it.
function follow(state, L, u, i, s, k) {
    const lead = L.byId.get(k.id);
    if (!lead) return finish(state, u);
    k.fx = lead.x; k.fz = lead.z;
    if (UNITS[u.line].class !== 'worker' && dist(u, lead) < STRAY && skirmish(state, L, u, i, s, k, false)) return;
    const a = u.id * 2.4, r = body(lead) + body(u) + .5 + (u.id * .618 % 1) * 1.4 + (lead.drive ? .5 : 0), x = lead.x + Math.sin(a) * r, z = lead.z + Math.cos(a) * r, clear = L.block[tileAt(state, x, z)] === 0;
    const d = dist(u, lead), to = clear ? hypot(x - u.x, z - u.z) : d - r, still = hypot(lead.vx, lead.vz) < .01;
    if (to < (still ? .5 : .15)) { rested(state, u); if (winged(state, u)) circle(state, L, u, i, x, z, 1); return; }
    if (travel(state, L, u, i, clear ? x : lead.x, clear ? z : lead.z, clear ? .1 : r) === JAM && still && d < r + 1.5) rested(state, u);
    if (u.jams > 12) finish(state, u);
}
const DO = { move, charge, patrol, attack, follow, gather, build, drop };

// ---- Nothing to do
function idle(state, L, u, i, s) {
    const free = u.stance === 'free', worker = u.line === 'worker', { t } = state;
    u.post ||= { x: u.x, z: u.z, away: false };
    let foe = current(state, L, u, s);
    const far = LEASH + s.range, led = o => hypot(midX(o) - u.post.x, midZ(o) - u.post.z) - (isBuilding(o) ? o.size / 2 : 0);
    if (foe && led(foe) > (worker ? 5 : far)) foe = null;
    if (!foe && t - u.hurtAt < TICK && u.hurtBy && !(u.post.shun > t)) {
        // Somebody hurt us: hit back, if it is somebody we can hit.
        const by = L.byId.get(u.hurtBy);
        if (by && canHit(u.line, s.range, by) && led(by) < (worker ? 4 : far) && seen(state, u.p, by) && (!worker || isUnit(by))) foe = by;
    }
    if (!worker && (t + u.id) % NOTICE === 0 && !(u.post.shun > t)) {
        const better = pick(state, L, u, s, free ? notice(s, u) : s.range || REACH, { cx: u.post.x, cz: u.post.z, far });
        if (better) foe = better;
    }
    if (foe) {
        if (foe.id !== u.target) { u.goal = null; rested(state, u); }
        const how = engage(state, L, u, i, s, foe, free || worker);
        if (how === CHASING) u.post.away = true;
        if (how !== CANT) return;
        if (free) u.post.shun = t + 2 * TICK;
    }
    if (u.target) { u.target = 0; u.goal = null; rested(state, u); }
    if (winged(state, u) && (!u.post.away || dist(u, u.post) < 2.5)) { u.post.away = false; circle(state, L, u, i, u.post.x, u.post.z); return; }
    if (!u.post.away) { u.post.x = u.x; u.post.z = u.z; return; }
    if (travel(state, L, u, i, u.post.x, u.post.z, .3) !== GOING || u.slow > 12) { u.post.x = u.x; u.post.z = u.z; u.post.away = false; }
}

// ---- Under direct control
const HOLD = 7;                                // steps a click is remembered while the last stroke finishes
const near = [];
export function strike(state, u, target, x, z) { u.want.hit = { id: target, x, z, until: state.t + HOLD }; }
function driven(state, L, u, i, s) {
    const w = u.want, v = pace(state, u);
    L.wx[i] = w.dx * v; L.wz[i] = w.dz * v;
    if (u.anim !== 'walk' && u.anim !== 'idle' && state.t - u.animAt >= TICK) setAnim(state, u, 'idle');
    if (u.line === 'worker' && u.carry?.n > 0 && (state.t + u.id) % 6 === 0) { const home = nextDrop(state, u, u.carry.res); if (home && gap(u, home) < .5) deposit(state, u, home); }
    if (!w.hit) { if (state.t - u.hitAt > 2 * TICK) u.target = 0; return; }
    if (w.hit.until < state.t) { w.hit = null; return; }
    if (u.cool > 0 || u.blow) return;
    const { x, z } = w.hit;
    let foe = w.hit.id ? L.byId.get(w.hit.id) : null;
    w.hit = null;
    if (foe && u.line === 'worker' && (isNode(foe) || (isBuilding(foe) && foe.p === u.p)) && gap(u, foe) < 1.1) {
        u.anim = isBuilding(foe) ? 'build' : 'gather';
        u.target = foe.id; u.animAt = state.t - STROKE + 8; u.cool = STROKE;                                  // the tool is already raised: it lands in 8 steps
        u.blow = { id: foe.id, at: state.t + 8, work: true, hit: AIM, x, z };
        return;
    }
    if (foe && (isNode(foe) || foe.p === u.p || !canHit(u.line, s.range, foe))) foe = null;
    if (!s.range && (!foe || gap(u, foe) > REACH + .5)) {
        // By hand: whoever stands in front of us within arm's length.
        let least = 1;
        foe = null;
        for (const o of around(state, L, u.x, u.z, 2.2, near)) { if (o.p === u.p || !canHit(u.line, 0, o) || gap(u, o) > REACH + .5) continue; const off = Math.abs(wrap(angle(o.x - u.x, o.z - u.z) - u.face)); if (off < least) { least = off; foe = o; } }
        if (!foe) for (const b of state.buildings) if (b.p !== u.p && b.hp > 0 && gap(u, b) <= REACH + .5 && Math.abs(wrap(angle(clamp(u.x + Math.sin(u.face), b.x, b.x + b.size) - u.x, clamp(u.z + Math.cos(u.face), b.z, b.z + b.size) - u.z) - u.face)) < 1) { foe = b; break; }
    }
    swing(state, L, u, s, foe, AIM, foe ? midX(foe) : x, foe ? midZ(foe) : z);
    u.target = foe ? foe.id : 0;
}
