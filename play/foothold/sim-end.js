// How a war ends: a people falls, everything of theirs crumbles, and somebody is left.
import { BEACON_HOLD, RES, SWAP, TICK, UNITS } from './data.js';
import { hash } from './util.js';
import { midX, midZ, sweep, tell } from './sim-world.js';
import { end } from './sim-fight.js';
import { forgetOrders } from './sim-move.js';

const FORSAKEN = 60;                           // seconds a people lasts with nobody left and no way to feed anybody new
const CRUMBLE = [3, 5];                        // seconds in which a fallen people's units, and their buildings, are all gone

const scoreOf = (state, p) => {
    const { stats, age, res } = state.players[p], sum = o => RES.reduce((s, r) => s + o[r], 0);
    return Math.round(sum(stats.gathered) / 10 + sum(res) / 40 + stats.killed * 5 + stats.razed * 15 + stats.built * 4 + age * 120 + stats.land * 600);
};
export function fall(state, p, why) {
    const player = state.players[p], home = state.buildings.find(b => b.p === p && b.type === 'hearth') || state.buildings.find(b => b.p === p) || state.units.find(u => u.p === p) || { x: state.size / 2, z: state.size / 2, line: 'worker', max: 1 };
    if (!player.alive) return;
    player.alive = false; player.fallen = state.t; state.landOld = true;
    if (player.beacon) { player.beacon = 0; tell(state, 'beacon', midX(home), midZ(home), { p, on: false }); }
    for (const u of state.units) if (u.p === p) { forgetOrders(u); u.drive = false; u.want = null; }
    for (const b of state.buildings) if (b.p === p) { b.queue = []; b.target = 0; }
    tell(state, 'fallen', midX(home), midZ(home), { p });
    settle(state, why);
}
// Over when one is left, or when no person is left to play and only the rivals would go on.
function settle(state, why) {
    if (state.over) return;
    const left = state.players.filter(q => q.alive);
    if (left.length > 1 && !(state.players.some(q => !q.brain) && left.every(q => q.brain))) return;
    const best = left.map(q => [scoreOf(state, q.i), q.i]).sort((a, b) => b[0] - a[0])[0];
    win(state, best ? best[1] : 0, why);
}
function win(state, winner, why) { state.over = { winner, why }; tell(state, 'over', state.size / 2, state.size / 2, { winner, why }); }

// Nobody left, nobody on the way, too little food for one worker and nothing to swap for it.
function forsaken(state, { i, res, age }) {
    if (res.food >= UNITS.worker.cost[age].food || state.units.some(u => u.p === i)) return false;
    const mine = state.buildings.filter(b => b.p === i && b.done >= 1);
    return !mine.some(b => b.queue.length || b.type === 'market' && RES.some(r => r !== 'food' && res[r] >= SWAP.give));
}
export function judge(state) {
    const { t } = state;
    for (const player of state.players) {
        if (!player.alive) { crumble(state, player); continue; }
        if (state.over) continue;
        if (!state.buildings.some(b => b.p === player.i && b.type === 'hearth' && b.done >= 1)) fall(state, player.i, 'hearth');
        else if (!forsaken(state, player)) player.alone = 0;
        else if (!player.alone) player.alone = t;
        else if (t - player.alone >= FORSAKEN * TICK) fall(state, player.i, 'forsaken');
        if (player.alive && !state.over && player.beacon && t - player.beacon >= BEACON_HOLD * TICK) win(state, player.i, 'beacon');
    }
}
function crumble(state, player) {
    const since = state.t - player.fallen, due = (o, most) => hash(o.id, 7) * most * TICK <= since;
    for (const u of state.units) if (u.p === player.i && u.hp > 0 && due(u, CRUMBLE[0])) end(state, u);
    for (const b of state.buildings) if (b.p === player.i && b.hp > 0 && due(b, CRUMBLE[1])) end(state, b);
    sweep(state);
}
export function chronicle(state) {
    for (const player of state.players) {
        let army = 0;
        for (const u of state.units) if (u.p === player.i && u.line !== 'worker') army += UNITS[u.line].pop || 1;
        player.history.push({ t: state.t, pop: player.pop, army, land: player.stats.land, score: scoreOf(state, player.i) });
    }
}
