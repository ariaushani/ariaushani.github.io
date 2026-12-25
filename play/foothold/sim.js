// The game itself: a state, a step, and orders. No page, no clock, no chance that isn't in the seed, so the same orders give the same war.
// (In one browser, that is: two can differ in the last digit of a sine. Nothing rests on that, as a save holds the whole state.)
// The parts: sim-rules (strengths and prices), sim-world (ground, land, sight), sim-move (getting about), sim-fight, sim-work (workers),
// sim-units (what each unit does), sim-orders (what a player can tell them), sim-end (how it ends).
import { BUILDINGS, HEAL, NODES, RES, SIDES, SIZES, START, SWAP, TICK } from './data.js';
import { angle, clamp } from './util.js';
import { makeMap } from './map.js';
import { flies, hostile, times } from './sim-rules.js';
import { addBuilding, addUnit, around, claim, endNode, live, look, midX, midZ, openNear, recount, sortUnits, sweep, tell, tileAt } from './sim-world.js';
import { moveAll } from './sim-move.js';
import { flyShots, guard } from './sim-fight.js';
import { raise } from './sim-work.js';
import { muster, think } from './sim-units.js';
import { work } from './sim-orders.js';
import { chronicle, judge } from './sim-end.js';

export { ageReady, buildingStats, hostile, lacks, priceOf, shortOf, unitStats } from './sim-rules.js';
export { find, midOf, seen, tileAt } from './sim-world.js';
export { shotAt } from './sim-fight.js';
export { buildable, canPlace, command, offers, underWay } from './sim-orders.js';

const LOOKS = 6;                               // steps between one player's looks around; players take turns
const RECORD = 10;                             // seconds between lines of the history
const WEAR = .1;                               // hard frontiers wear nobody down below this share of their health

export function newGame({ seed = 1, land = 'vale', players }) {
    const size = SIZES[clamp(players.length, 2, 4)], holder = { rng: seed | 0 }, { map, nodes } = makeMap(holder, size, land, players.length), all = size * size;
    const none = () => Object.fromEntries(RES.map(r => [r, 0]));
    const state = {
        v: 1, seed, rng: holder.rng, t: 0, size, land, map, taken: new Int32Array(all), owner: new Int8Array(all).fill(-1),
        nodes: [], units: [], buildings: [], shots: [],
        players: players.map((who, i) => ({
            i, name: who.name || SIDES[i].name, doctrine: who.doctrine || null, brain: who.brain || null, age: 0, res: Object.fromEntries(RES.map(r => [r, START[r]])), pop: 0, cap: 0, coming: 0, techs: {},
            alive: true, fallen: 0, sight: new Uint8Array(all), swaps: none(), rallyAt: 0, beacon: 0, alerts: [],
            stats: { gathered: none(), trained: 0, lost: 0, killed: 0, built: 0, razed: 0, land: 0 }, history: []
        })),
        events: [], pending: [], next: 1, marches: 0, landOld: true, over: null
    };
    for (const n of nodes) { const o = { ...n, id: state.next++ }; state.nodes.push(o); state.taken[o.z * size + o.x] = o.id; }
    map.starts.slice(0, players.length).forEach((s, p) => {
        const half = BUILDINGS.hearth.size / 2, b = addBuilding(state, p, 'hearth', Math.round(s.x) - half, Math.round(s.z) - half, 1);
        // The first workers stand in a bow before the Hearth, on the side that looks at the middle of the map.
        const to = angle(size / 2 - midX(b), size / 2 - midZ(b));
        for (let k = 0; k < START.workers; k++) { const a = to + (k - (START.workers - 1) / 2) * .34, spot = openNear(state, midX(b) + Math.sin(a) * (half + 1.7), midZ(b) + Math.cos(a) * (half + 1.7)); addUnit(state, p, 'worker', spot.x, spot.z, a); }
    });
    recount(state);
    claim(state);
    for (const p of state.players) look(state, p.i);
    chronicle(state);
    return state;
}

export function step(state) {
    const L = live(state), t = ++state.t;
    state.events = state.pending; state.pending = [];
    L.busy = true;
    for (const u of state.units) { u.px = u.x; u.pz = u.z; u.pface = u.face; }
    sortUnits(state, L);
    muster(state, L);
    for (let i = 0; i < L.count; i++) { const u = state.units[i]; L.wx[i] = L.wz[i] = 0; if (u.hp > 0 && state.players[u.p].alive) think(state, L, u, i); }
    moveAll(state, L);
    for (const b of state.buildings) if (b.hp > 0 && state.players[b.p].alive) { raise(state, L, b); guard(state, L, b); work(state, L, b); }
    flyShots(state, L);
    if (t % 4 === 0) mend(state, 4 / TICK);
    if (t % 4 === 2) visit(state, L);
    sweep(state);
    judge(state);
    if (state.landOld) claim(state);
    for (const p of state.players) {
        for (const r of RES) if (p.swaps[r]) p.swaps[r] = Math.max(0, p.swaps[r] - SWAP.back / TICK);
        if ((t + p.i) % LOOKS === 0 && p.alive) look(state, p.i);
    }
    if (t % (RECORD * TICK) === 0 && !state.over) chronicle(state);
    L.busy = false;
    return state;
}

// Wounds close on your own land once the fight is over, and a hard frontier wears down whoever has no business there.
function mend(state, seconds) {
    const { owner, players, t } = state;
    for (const u of state.units) {
        if (u.hp <= 0 || !players[u.p].alive) continue;
        const lord = owner[tileAt(state, u.x, u.z)];
        if (lord === u.p) { if (u.hp < u.max && t - Math.max(u.last, u.hurtAt) >= HEAL.wait * TICK) u.hp = Math.min(u.max, u.hp + HEAL.rate * times(players[u.p], 'heal') * seconds); continue; }
        const wear = hostile(state, u.p, lord) ? times(players[lord], 'attrition') : 1;
        if (wear > 1 && u.hp > u.max * WEAR) u.hp = Math.max(u.max * WEAR, u.hp - wear * seconds);
    }
}
// Whoever first walks up to a ruin takes what lies in it.
const callers = [];
function visit(state, L) {
    for (const o of state.nodes.filter(n => n.kind === 'ruin')) {
        const [u] = around(state, L, o.x + .5, o.z + .5, 1.25, callers).filter(v => state.players[v.p].alive && !flies(v));
        if (!u) continue;
        const { gift } = NODES.ruin, player = state.players[u.p];
        for (const r in gift) player.res[r] += gift[r];
        tell(state, 'ruin', o.x + .5, o.z + .5, { p: u.p, gift: { ...gift }, id: o.id });
        endNode(state, o);
    }
}

// ---- Saving. Long rows of numbers are packed so a save stays small enough to keep in the browser.
const pack = a => { const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const unpack = (s, Kind) => { const text = atob(s), bytes = new Uint8Array(text.length); for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i); return new Kind(bytes.buffer); };
const land = new WeakMap(), packOnce = a => { let s = land.get(a); if (!s) land.set(a, s = pack(a)); return s; };       // the land never changes once it is made
export const save = state => JSON.stringify({
    ...state, map: { ...state.map, height: packOnce(state.map.height), ground: packOnce(state.map.ground) }, taken: pack(state.taken), owner: pack(state.owner),
    players: state.players.map(p => ({ ...p, sight: pack(p.sight) }))
});
export function load(text) {
    const state = JSON.parse(text);
    if (state?.v !== 1 || !state.players) throw new Error('Not a saved game.');
    const { map } = state;
    map.height = unpack(map.height, Float32Array); map.ground = unpack(map.ground, Uint8Array);
    state.taken = unpack(state.taken, Int32Array); state.owner = unpack(state.owner, Int8Array);
    for (const p of state.players) p.sight = unpack(p.sight, Uint8Array);
    live(state);
    return state;
}
