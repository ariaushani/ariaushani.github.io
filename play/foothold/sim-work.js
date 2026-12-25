// Workers: gathering, carrying, building and mending, and finding the next thing to do without being asked.
import { BUILDINGS, GATHER, REPAIR, TICK } from './data.js';
import { hypot } from './util.js';
import { buildingStats, gatherRate, isBuilding, isNode, lacks, pay, unitStats } from './sim-rules.js';
import { SCAFFOLD, body, endNode, find, gap, live, look, midX, midZ, recount, regionOf, regions, tell, tileAt } from './sim-world.js';
import { LOST, THERE, approach, face, rested, setAnim, travel } from './sim-move.js';

export const STROKE = TICK;                    // one swing of a tool takes a second
const SEEK = 10;                               // tiles a worker looks around itself for the next thing to do
const CROWD = { tree: 3, berry: 4, ore: 5, crystal: 5 };       // more than this round one node and the next worker looks for another
const PATIENCE = 3 * TICK;                     // how long menders wait for something to mend with
const EXTRA = .6;                              // what every worker after the first adds to building

// Go on to the next thing in the queue, or stop here.
export function finish(state, u) { u.task = null; u.goal = null; if (u.queue.length) begin(state, u, u.queue.shift()); }
export function begin(state, u, task) {
    u.task = task; u.goal = null; u.target = 0; u.post = null;
    rested(state, u);
    task.since = state.t;
}

// ---- Looking for work
const wanted = (state, L, p) => { const n = new Map(); for (const v of state.units) if (v.p === p && v.task?.kind === 'gather') n.set(v.task.id, (n.get(v.task.id) || 0) + 1); return n; };
const canReach = (map, size, o, home) => { const w = o.size || 1; for (let j = Math.max(0, o.z - 1); j <= Math.min(size - 1, o.z + w); j++) for (let i = Math.max(0, o.x - 1); i <= Math.min(size - 1, o.x + w); i++) if (map[j * size + i] === home) return true; return false; };
// The nearest node of these kinds round (x, z) that this player knows of, can walk to, and isn't crowded.
export function nextNode(state, u, kinds, x, z, reach = SEEK, not = 0) {
    const L = live(state), { size } = state, { sight } = state.players[u.p], map = regions(state, L), home = regionOf(state, u), busy = wanted(state, L, u.p);
    let best = null, least = Infinity;
    for (const o of state.nodes) {
        if (o.id === not || o.kind === 'ruin' || !kinds.includes(o.kind)) continue;
        const far = hypot(o.x + .5 - x, o.z + .5 - z);
        if (far > reach || !sight[o.z * size + o.x]) continue;
        const d = far + hypot(o.x + .5 - u.x, o.z + .5 - u.z) * .25 + Math.max(0, (busy.get(o.id) || 0) - CROWD[o.kind] + 1) * 3;
        if (d < least && canReach(map, size, o, home)) { least = d; best = o; }
    }
    return best;
}
export const slotsUsed = (state, b) => { const used = new Set(); for (const v of state.units) if (v.task?.kind === 'gather' && v.task.id === b.id) used.add(v.task.slot); return used; };
const freeSlot = (state, b) => { const used = slotsUsed(state, b), n = BUILDINGS[b.type].slots || 0; for (let k = 0; k < n; k++) if (!used.has(k)) return k; return -1; };
// A farm or library near here with room for one more.
export function nextPlace(state, u, type, x, z, reach = SEEK + 2) {
    let best = null, least = reach;
    for (const b of state.buildings) if (b.p === u.p && b.type === type && b.done >= 1 && b.hp > 0) { const d = hypot(midX(b) - x, midZ(b) - z); if (d < least && freeSlot(state, b) >= 0) { least = d; best = b; } }
    return best;
}
export const gatherTask = (state, o) => isNode(o) ? { kind: 'gather', id: o.id, what: o.kind, x: o.x + .5, z: o.z + .5, home: 0, tries: 0 } : { kind: 'gather', id: o.id, what: o.type, x: midX(o), z: midZ(o), slot: freeSlot(state, o), home: 0, tries: 0 };
const NODE_OF = { food: 'berry', wood: 'tree', metal: 'ore', insight: 'crystal' }, PLACE_OF = { food: 'farm', insight: 'library' };
// More work like the last, or null. Berries give way to a farm and a full farm to berries.
function another(state, u, what, x, z, not = 0) {
    const { res } = GATHER[what], node = () => nextNode(state, u, [NODE_OF[res]], x, z, SEEK, not), place = () => PLACE_OF[res] && nextPlace(state, u, PLACE_OF[res], x, z);
    return PLACE_OF[res] === what ? place() || node() : node() || place();
}
export function nextDrop(state, u, res, not = 0) {
    let best = null, least = Infinity;
    for (const b of state.buildings) if (b.p === u.p && b.done >= 1 && b.hp > 0 && b.id !== not && BUILDINGS[b.type].takes?.includes(res)) { const d = gap(u, b); if (d < least) { least = d; best = b; } }
    return best;
}

export function deposit(state, u, b) {
    const { res, n } = u.carry, player = state.players[u.p];
    u.carry = null;
    if (n <= 0) return;
    player.res[res] += n; player.stats.gathered[res] += n;
    tell(state, 'dropped', u.x, u.z, { p: u.p, res, n, id: b.id });
}

// ---- Gathering
export function gather(state, L, u, i) {
    const k = u.task, o = k.id ? L.byId.get(k.id) : null;
    if (k.home) return carryHome(state, L, u, i, k);
    if (!o || (isBuilding(o) && (o.p !== u.p || o.done < 1))) {
        const next = another(state, u, k.what, k.x, k.z);
        if (next) { Object.assign(k, gatherTask(state, next), { tries: k.tries }); u.goal = null; rested(state, u); return; }
        // Nothing left here: bring in what is carried, then stop.
        if (u.carry?.n > 0 && !k.last) { const home = nextDrop(state, u, u.carry.res); if (home) { k.home = home.id; k.last = true; u.goal = null; return; } }
        u.job = null;
        return finish(state, u);
    }
    if (isBuilding(o)) return workIn(state, L, u, i, k, o);
    const { res } = GATHER[o.kind], room = unitStats(state, u.p, u.line).carry;
    if (u.carry && u.carry.res === res && u.carry.n >= room - 1e-6) return sendHome(state, u, k);
    const how = approach(state, L, u, i, o);
    if (how !== THERE) {
        if (how === LOST || u.jams > 4) tryOther(state, u, k, o);
        return;
    }
    // Something else in hand? Put it down first if there is somewhere close by.
    if (u.carry && u.carry.res !== res) { const home = nextDrop(state, u, u.carry.res); if (home && u.carry.n > 0 && gap(u, home) < 6 && !k.put) { k.put = true; k.home = home.id; u.goal = null; return; } u.carry = null; }
    if (u.jams) rested(state, u);
    k.tries = 0; k.put = false;
    u.job = { what: o.kind, id: o.id, x: k.x, z: k.z };
    face(u, midX(o), midZ(o));
    setAnim(state, u, 'gather');
    u.carry ||= { res, n: 0 };
    const got = Math.min(gatherRate(state.players[u.p], o.kind) / TICK, o.left, room - u.carry.n);
    load(u, got, room); o.left -= got;
    if (state.t > u.animAt && (state.t - u.animAt) % STROKE === 0) chop(state, u, o);
    if (o.left <= 1e-6) { spend(state, o); k.id = 0; }
}
const load = (u, n, room) => { u.carry.n += n; if (room - u.carry.n < 1e-6) u.carry.n = room; };        // so that ten is ten
const chop = (state, u, o) => tell(state, 'chop', midX(o), midZ(o), { kind: o.kind, id: o.id, p: u.p });
const spend = (state, o) => { tell(state, 'spent', midX(o), midZ(o), { kind: o.kind, id: o.id }); endNode(state, o); };
const sendHome = (state, u, k) => { const home = nextDrop(state, u, u.carry.res); if (!home) return finish(state, u); k.home = home.id; u.goal = null; rested(state, u); };
// This one can't be got at. Look for another; after a few of those, give up.
function tryOther(state, u, k, o) {
    const next = ++k.tries < 5 && another(state, u, k.what, k.x, k.z, o.id);
    u.goal = null; rested(state, u);
    if (next) Object.assign(k, gatherTask(state, next), { tries: k.tries }); else finish(state, u);
}
function carryHome(state, L, u, i, k) {
    let home = L.byId.get(k.home);
    if (!u.carry || !(u.carry.n > 0)) { k.home = 0; u.goal = null; return; }
    if (!home || home.done < 1) { home = nextDrop(state, u, u.carry.res); if (!home) return finish(state, u); k.home = home.id; }
    const how = approach(state, L, u, i, home);
    if (how === THERE) { deposit(state, u, home); k.home = 0; u.goal = null; rested(state, u); }
    else if (how === LOST || u.jams > 6) { const other = nextDrop(state, u, u.carry.res, home.id); u.goal = null; rested(state, u); if (other && ++k.tries < 5) k.home = other.id; else finish(state, u); }
}
// Where the worker in slot k stands: in the rows of a farm, or along the front of a library.
function standAt(state, o, slot, t) {
    if (BUILDINGS[o.type].flat) { const step = Math.floor((t + slot * 53 + o.id * 17) / 190) % 4, w = o.size; return { x: o.x + w * (slot + .5) / BUILDINGS[o.type].slots, z: o.z + w * [.24, .5, .76, .5][step] }; }
    const s = { x: o.x + o.size * (slot + .5) / BUILDINGS[o.type].slots, z: o.z + o.size + .34 };
    return live(state).block[tileAt(state, s.x, s.z)] ? null : s;
}
function workIn(state, L, u, i, k, o) {
    if (k.slot === undefined || k.slot < 0) { k.slot = freeSlot(state, o); if (k.slot < 0) return tryOther(state, u, k, o); }
    const flat = BUILDINGS[o.type].flat, spot = standAt(state, o, k.slot, state.t), d = gap(u, o) + body(u), near = flat ? d <= 0 : d < .95;
    let how;
    if (spot) { how = travel(state, L, u, i, spot.x, spot.z, .12, near && flat ? .35 : 1); if (how !== THERE && near && u.jams > 1) how = THERE; } else how = approach(state, L, u, i, o);
    if (how === LOST || u.jams > 6) return tryOther(state, u, k, o);
    if (!near) return;
    k.tries = 0;
    u.job = { what: o.type, id: o.id, x: k.x, z: k.z };
    // Moving along the row is part of the work: the pay goes on.
    if (how === THERE) { rested(state, u); if (!flat) face(u, midX(o), midZ(o)); else u.face = turnTo(u, o); setAnim(state, u, 'gather'); }
    const player = state.players[u.p], { res } = GATHER[o.type], n = gatherRate(player, o.type) / TICK;
    player.res[res] += n; player.stats.gathered[res] += n;
    L.hands.set(o.id, (L.hands.get(o.id) || 0) + 1);
}
const turnTo = (u, o) => { face(u, u.x, u.z < midZ(o) ? u.z + 1 : u.z - 1); return u.face; };

// ---- Carrying in by order
export function drop(state, L, u, i) {
    const o = L.byId.get(u.task.id);
    if (!o || !u.carry) return finish(state, u);
    const how = approach(state, L, u, i, o);
    if (how === THERE) { deposit(state, u, o); if (u.queue.length || !resume(state, u)) finish(state, u); } else if (how === LOST || u.jams > 6) finish(state, u);
}
// Back to the work this one was doing before.
function resume(state, u) {
    const job = u.job;
    if (!job) return false;
    const o = job.id && find(state, job.id), next = o && (isNode(o) || freeSlot(state, o) >= 0) ? o : another(state, u, job.what, job.x, job.z);
    if (!next) return false;
    begin(state, u, gatherTask(state, next));
    return true;
}

// ---- Building and mending
const mendCost = (b, share) => Object.fromEntries(Object.entries(BUILDINGS[b.type].cost).map(([res, n]) => [res, n * REPAIR * share]));
export function build(state, L, u, i) {
    const o = L.byId.get(u.task.id);
    if (!o) return finish(state, u);
    if (o.done >= 1 && (o.hp >= o.max || o.short > PATIENCE)) return afterwards(state, u, o);
    const flat = BUILDINGS[o.type].flat, how = approach(state, L, u, i, o, flat ? .3 : .55);
    if (how !== THERE) { if (how === LOST || u.jams > 8) finish(state, u); return; }
    if (u.jams) rested(state, u);
    face(u, midX(o), midZ(o));
    setAnim(state, u, 'build');
    L.tools.set(o.id, (L.tools.get(o.id) || 0) + 1);
}
// One step of work by everybody at this building.
export function raise(state, L, b) {
    const n = L.tools.get(b.id) || 0;
    b.crew = n + (L.hands.get(b.id) || 0);
    if (n) hammer(state, b, (1 + EXTRA * (n - 1)) / (buildingStats(state, b.p, b.type).time * TICK));
}
// Put in this share of the whole work of building something, or of mending it.
function hammer(state, b, share) {
    const player = state.players[b.p];
    if (b.done >= 1) {
        const mend = Math.min(share, 1 - b.hp / b.max), cost = mendCost(b, mend);
        if (lacks(player, cost)) { b.short++; return; }
        pay(player, cost); b.short = 0;
        b.hp = mend < share ? b.max : b.hp + b.max * mend;
        return;
    }
    const more = Math.min(share, 1 - b.done);
    b.done += more; b.hp = Math.min(b.max, b.hp + b.max * more * (1 - SCAFFOLD));
    if (b.done < 1 - 1e-9) return;
    b.done = 1; b.age = player.age;
    player.stats.built++;
    state.landOld = true;
    recount(state);
    look(state, b.p);                          // what can be seen from it counts at once, when its builders look for more to do
    tell(state, 'built', midX(b), midZ(b), { id: b.id, p: b.p, kind: b.type });
    if (b.type === 'beacon') { player.beacon = state.t; tell(state, 'beacon', midX(b), midZ(b), { p: b.p, on: true }); }
}
// The building stands. What next? What is in the queue, then what the new building is for, then the old job, then whatever is near.
function afterwards(state, u, b) {
    if (u.queue.length) return finish(state, u);
    const go = o => { begin(state, u, gatherTask(state, o)); return true; }, def = BUILDINGS[b.type], x = midX(b), z = midZ(b);
    if (def.slots && freeSlot(state, b) >= 0) return go(b);
    if (u.carry?.n > 0 && def.takes?.includes(u.carry.res)) deposit(state, u, b);
    if (def.slots) { const more = another(state, u, b.type, x, z); if (more) return go(more); }
    if (def.takes) { const node = nextNode(state, u, ['tree', 'berry', 'ore', 'crystal'], x, z); if (node) return go(node); }
    const half = state.buildings.find(o => o.p === u.p && o.done < 1 && hypot(midX(o) - x, midZ(o) - z) < SEEK);
    if (half) return begin(state, u, { kind: 'build', id: half.id });
    if (resume(state, u)) return;
    const node = nextNode(state, u, ['tree', 'berry', 'ore', 'crystal'], x, z, SEEK);
    if (node) return go(node);
    finish(state, u);
}
// One stroke struck by hand, in first person: worth a second of work, and a bit more for doing it yourself.
export function byHand(state, L, u) {
    const { id, hit } = u.blow, o = L.byId.get(id), player = state.players[u.p];
    u.blow = null; u.hitAt = state.t;
    if (!o || o.hp <= 0) return;
    if (isBuilding(o)) {
        const { takes } = BUILDINGS[o.type];
        if (o.done >= 1 && u.carry?.n > 0 && takes?.includes(u.carry.res)) deposit(state, u, o); else hammer(state, o, hit / buildingStats(state, o.p, o.type).time);
        return;
    }
    if (o.kind === 'ruin') return;
    const { res } = GATHER[o.kind], room = unitStats(state, u.p, u.line).carry;
    if (!u.carry || u.carry.res !== res) u.carry = { res, n: 0 };
    const got = Math.min(gatherRate(player, o.kind) * hit, o.left, room - u.carry.n);
    if (got <= 0) return;
    load(u, got, room); o.left -= got;
    chop(state, u, o);
    if (o.left <= 1e-6) spend(state, o);
}
