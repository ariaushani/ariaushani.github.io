// The ground everyone shares: who stands where, what blocks the way, whose land it is and who can see it.
import { BUILDINGS, DEEP, MAX_POP, UNITS } from './data.js';
import { clamp, hypot } from './util.js';
import { heightAt } from './map.js';
import { Paths } from './path.js';
import { buildingStats, flies, forget, isBuilding, isNode, isUnit, steps, trainTime, unitStats } from './sim-rules.js';

// Things worked out from the state, never saved: they are made again when a game is loaded.
const lives = new WeakMap();
const CELL = 2;                                // tiles across one square of the grid that finds neighbours
export function live(state) {
    let L = lives.get(state);
    if (L) return L;
    const { size } = state, cells = Math.ceil(size / CELL);
    L = {
        byId: new Map(), block: new Uint8Array(size * size), paths: null,
        cells, head: new Int32Array(cells * cells), next: new Int32Array(64), count: 0, wx: new Float64Array(64), wz: new Float64Array(64), sx: new Float64Array(64), sz: new Float64Array(64), firm: new Float64Array(64),
        hands: new Map(), tools: new Map(), on: new Map(), marches: new Map(), leaders: [], way: { dx: 0, dz: 0, there: false, stuck: false }, busy: false, dead: false
    };
    lives.set(state, L);
    for (const list of [state.nodes, state.units, state.buildings]) for (const o of list) L.byId.set(o.id, o);
    for (let i = 0; i < L.block.length; i++) L.block[i] = solid(state, L, i);
    L.paths = new Paths(state);
    sortUnits(state, L);
    return L;
}
const solid = (state, L, i) => {
    if (state.map.ground[i] >= DEEP) return 1;
    const id = state.taken[i], o = id && L.byId.get(id);
    return o && !(isBuilding(o) && BUILDINGS[o.type].flat) ? 1 : 0;
};
export const find = (state, id) => live(state).byId.get(id) || null;

// Events reach everyone once: those from a step with that step, those from an order with the step after it.
export const tell = (state, type, x, z, more) => { (live(state).busy ? state.events : state.pending).push({ type, x, z, ...more }); };

export const tileAt = (state, x, z) => clamp(Math.floor(z), 0, state.size - 1) * state.size + clamp(Math.floor(x), 0, state.size - 1);
const mid = o => isBuilding(o) ? o.size / 2 : isUnit(o) ? 0 : .5;               // from a thing's x and z to its middle
export const midX = o => o.x + mid(o);
export const midZ = o => o.z + mid(o);
export const midOf = o => ({ x: midX(o), z: midZ(o) });
export const body = o => isUnit(o) ? UNITS[o.line].body : 0;

// How far a point is from a square thing's edge, or from a unit's middle.
export function reachTo(x, z, o) {
    if (isUnit(o)) return hypot(o.x - x, o.z - z);
    const w = o.size || 1, dx = Math.max(o.x - x, 0, x - o.x - w), dz = Math.max(o.z - z, 0, z - o.z - w);
    return hypot(dx, dz);
}
// Bare space between a unit and a thing.
export const gap = (u, o) => reachTo(u.x, u.z, o) - body(u) - body(o);

export function setTaken(state, o, on) {
    const L = live(state), w = o.size || 1, { size } = state;
    for (let j = o.z; j < o.z + w; j++) for (let i = o.x; i < o.x + w; i++) { const c = j * size + i; state.taken[c] = on ? o.id : 0; L.block[c] = solid(state, L, c); }
    L.paths.dirty();
}

// Ground that hangs together on foot shares a number; 0 is blocked. Lets an order to an island or a walled-in spot be turned into one that can be kept.
export function regions(state, L = live(state)) { L.paths.fresh(); return L.paths.part; }
const EDGE = .3;                               // nobody is sent closer than this to the edge of the map
export const onMap = (state, v) => clamp(v, EDGE, state.size - EDGE);
// The closest spot to (x, z) that can be stood on, in one region if `region` is given.
export const openNear = (state, x, z, region = 0) => live(state).paths.nearest(onMap(state, x), onMap(state, z), region);
export function regionOf(state, u) {
    const map = regions(state), r = map[tileAt(state, u.x, u.z)];
    if (r) return r;
    const s = openNear(state, u.x, u.z);
    return s ? map[tileAt(state, s.x, s.z)] : 0;
}
// Where this unit should stand to be as near (x, z) as it can get.
export function spotFor(state, u, x, z) {
    if (flies(u)) return { x: onMap(state, x), z: onMap(state, z) };
    return openNear(state, x, z, regionOf(state, u)) || { x: u.x, z: u.z };
}

// A coarse grid of who is where, made fresh each step.
export function sortUnits(state, L) {
    const { units } = state, n = units.length;
    if (L.next.length < n) for (const k of ['next', 'wx', 'wz', 'sx', 'sz', 'firm']) L[k] = new L[k].constructor(n * 2);
    L.head.fill(-1);
    for (let i = n - 1; i >= 0; i--) { const u = units[i], c = Math.floor(u.z / CELL) * L.cells + Math.floor(u.x / CELL); L.next[i] = L.head[c]; L.head[c] = i; }
    L.count = n;
}
// Units whose middles are within r, in a stable order, into `out`.
export function around(state, L, x, z, r, out) {
    out.length = 0;
    const i0 = Math.max(0, Math.floor((x - r) / CELL)), i1 = Math.min(L.cells - 1, Math.floor((x + r) / CELL)), j0 = Math.max(0, Math.floor((z - r) / CELL)), j1 = Math.min(L.cells - 1, Math.floor((z + r) / CELL)), rr = r * r;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = L.head[j * L.cells + i]; k >= 0; k = L.next[k]) {
        const u = state.units[k], dx = u.x - x, dz = u.z - z;
        if (u.hp > 0 && dx * dx + dz * dz <= rr) out.push(u);
    }
    return out;
}

// ---- Sight
const spans = new Map();                       // for a radius in half tiles: how far each row of the circle reaches
const spanOf = half => {
    let s = spans.get(half);
    if (!s) { const r = half / 2, n = Math.floor(r); s = new Int8Array(2 * n + 1); for (let k = -n; k <= n; k++) s[k + n] = Math.floor(Math.sqrt(r * r - k * k)); spans.set(half, s); }
    return s;
};
function light(sight, size, x, z, r) {
    const span = spanOf(Math.round(r * 2)), n = span.length >> 1, ci = clamp(Math.floor(x), 0, size - 1), cj = clamp(Math.floor(z), 0, size - 1);
    for (let k = Math.max(-n, -cj); k <= n && cj + k < size; k++) { const w = span[k + n], row = (cj + k) * size; sight.fill(2, row + Math.max(0, ci - w), row + Math.min(size - 1, ci + w) + 1); }
}
const HILL = .05, HIGH = 1.2;                  // each unit of height adds this share of sight, up to this much in all
export function look(state, p) {
    const player = state.players[p], { sight } = player, { size, map } = state;
    for (let i = 0; i < sight.length; i++) if (sight[i] === 2) sight[i] = 1;
    const eyes = (x, z, r) => light(sight, size, x, z, r * clamp(1 + HILL * (heightAt(map, size, x, z) - 1), 1, HIGH));
    for (const u of state.units) if (u.p === p) eyes(u.x, u.z, unitStats(state, p, u.line).sight);
    for (const b of state.buildings) {
        const x = midX(b), z = midZ(b);
        if (b.p === p) eyes(x, z, b.done < 1 ? b.size : buildingStats(state, p, b.type).sight);
        else if (b.type === 'beacon' && b.done >= 1) light(sight, size, x, z, b.size + 1);        // a lit Beacon shines for everyone
    }
    for (const b of state.buildings) if (b.p === p || b.type === 'beacon' || !(b.known >> p & 1) && touches(state, sight, b)) b.known |= 1 << p;
}
const touches = (state, sight, b) => {
    for (let j = b.z; j < b.z + b.size; j++) for (let i = b.x; i < b.x + b.size; i++) if (sight[j * state.size + i] === 2) return true;
    return false;
};
// 2: in view now. 1: a building or node seen before. 0: this player doesn't know it is there.
export function seen(state, p, o) {
    if (!o) return 0;
    if (o.p === p) return 2;
    const { sight } = state.players[p];
    if (isBuilding(o)) return touches(state, sight, o) ? 2 : (o.known >> p & 1);
    const s = sight[tileAt(state, o.x, o.z)];
    return isNode(o) ? s : s === 2 ? 2 : 0;
}

// ---- Land
// Every finished building pulls at the tiles around it, most strongly up close, and a wide reach pulls harder: the strongest pull owns the tile.
export function claim(state) {
    const { size, owner, map } = state, pull = new Float32Array(size * size);
    owner.fill(-1);
    for (const b of state.buildings) {
        if (b.done < 1 || !state.players[b.p].alive) continue;
        const r = BUILDINGS[b.type].land + b.size / 2, x = midX(b), z = midZ(b);
        for (let j = Math.max(0, Math.floor(z - r)); j < Math.min(size, z + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(size, x + r); i++) {
            const v = r - hypot(i + .5 - x, j + .5 - z), c = j * size + i;
            if (v > 0 && v > pull[c]) { pull[c] = v; owner[c] = b.p; }
        }
    }
    const tiles = new Array(state.players.length).fill(0);
    let all = 0;
    for (let c = 0; c < owner.length; c++) { if (map.ground[c] >= DEEP) continue; all++; if (owner[c] >= 0) tiles[owner[c]]++; }
    for (const p of state.players) p.stats.land = tiles[p.i] / (all || 1);
    state.landOld = false;
}

// ---- People
export function recount(state) {
    for (const p of state.players) p.pop = p.cap = p.coming = 0;
    for (const u of state.units) state.players[u.p].pop += UNITS[u.line].pop;
    for (const b of state.buildings) {
        const p = state.players[b.p];
        if (b.done >= 1) p.cap += BUILDINGS[b.type].pop || 0;
        for (const q of b.queue) if (q.kind === 'unit') p.coming += UNITS[q.id].pop;
    }
    for (const p of state.players) p.cap = Math.min(MAX_POP, p.cap);
}
// After a study or a new age: new strength for all that stands, with the same share of health.
export function refresh(state, p) {
    const player = state.players[p];
    forget(player);
    const grow = (o, max) => { o.hp = Math.max(Math.min(1, o.hp), o.hp / o.max * max); o.max = max; };
    for (const u of state.units) if (u.p === p) grow(u, unitStats(state, p, u.line).hp);
    for (const b of state.buildings) if (b.p === p) {
        grow(b, buildingStats(state, p, b.type).hp);
        if (b.done >= 1) b.age = player.age;
        for (const q of b.queue) if (q.kind === 'unit') { const need = steps(trainTime(player, q.id)); q.t = q.t / q.need * need; q.need = need; }
    }
}

// ---- Coming and going
export function addUnit(state, p, line, x, z, face = 0) {
    const s = unitStats(state, p, line), u = {
        id: state.next++, p, line, x, z, px: x, pz: z, vx: 0, vz: 0, face, pface: face, hp: s.hp, max: s.hp,
        task: null, queue: [], stance: 'free', carry: null, target: 0, cool: 0, last: -9999, hitAt: -9999, hurtAt: -9999, hurtBy: 0, blow: null,
        anim: 'idle', animAt: state.t, rally: 0, group: 0, drive: false, want: null, post: null, goal: null, job: null, jx: x, jz: z, jt: state.t, jams: 0, veer: 0, veerTo: 0, slow: 0
    };
    state.units.push(u);
    live(state).byId.set(u.id, u);
    return u;
}
export function addBuilding(state, p, type, x, z, done = 0) {
    const s = buildingStats(state, p, type), b = {
        id: state.next++, p, type, x, z, size: BUILDINGS[type].size, hp: done >= 1 ? s.hp : Math.max(1, s.hp * SCAFFOLD), max: s.hp, done, queue: [], rally: null, cool: 0, target: 0, hitAt: -9999, hurtAt: -9999, hurtBy: 0,
        age: state.players[p].age, crew: 0, short: 0, known: 1 << p, since: state.t
    };
    state.buildings.push(b);
    live(state).byId.set(b.id, b);
    setTaken(state, b, true);
    return b;
}
export const SCAFFOLD = .08;                   // share of its health a building has when the first worker sets to it
export function endNode(state, node) {
    const L = live(state);
    L.byId.delete(node.id);
    state.nodes.splice(state.nodes.indexOf(node), 1);
    setTaken(state, node, false);
    L.dead = true;
}

// Take the dead out of the lists, and out of everyone's mind.
export function sweep(state) {
    const L = live(state);
    if (!L.dead) return;
    L.dead = false;
    state.units = state.units.filter(u => u.hp > 0);
    state.buildings = state.buildings.filter(b => b.hp > 0);
    const gone = id => id && !L.byId.has(id);
    // Work on a spent node goes on with the next one like it; any other task about something gone is over.
    const keep = k => { if (gone(k.home)) k.home = 0; if (!gone(k.id)) return true; if (k.kind !== 'gather') return false; k.id = 0; return true; };
    for (const u of state.units) {
        if (gone(u.target)) u.target = 0;
        if (gone(u.hurtBy)) u.hurtBy = 0;
        if (u.goal && gone(u.goal.id)) u.goal = null;
        if (u.blow && gone(u.blow.id)) u.blow = null;
        if (u.want?.hit && gone(u.want.hit.id)) u.want.hit.id = 0;
        if (u.job && gone(u.job.id)) u.job.id = 0;
        if (u.task && !keep(u.task)) { u.task = null; u.goal = null; }
        if (u.queue.length) u.queue = u.queue.filter(keep);
    }
    for (const b of state.buildings) { if (gone(b.target)) b.target = 0; if (gone(b.hurtBy)) b.hurtBy = 0; if (b.rally && gone(b.rally.id)) b.rally.id = 0; }
    for (const s of state.shots) { if (gone(s.target)) s.target = 0; if (gone(s.by)) s.by = 0; }
    recount(state);
    sortUnits(state, L);                       // the grid holds places in the list, and an order may ask it before the next step
}
export const inside = (state, u) => !flies(u) && live(state).block[tileAt(state, u.x, u.z)] === 1;
