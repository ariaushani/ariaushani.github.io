// Yards at work: buildings going up, forces and missiles being made, and where the finished ones go.
import { BUILDINGS, MEND, TICK, UNITS } from './data.js';
import { pace, times } from './sim-rules.js';
import { addUnit, buildingsOf, live, put, roomAt, tell } from './sim-world.js';
import { nearestDry, nearestSea } from './nav.js';
import { spots } from './sim-move.js';
import { startMove } from './sim-orders.js';

const { min } = Math;
export const daysFor = (state, p, days) => days / times(state.nations[p], 'train') / pace(state, p);
export const silosOf = (state, p) => buildingsOf(state, p).filter(b => b.type === 'silo' && b.done >= 1).length;
// How many missiles there is room for: warheads have places of their own.
export const missileRoom = (state, p, kind) => { const { missiles } = state.nations[p], most = silosOf(state, p) * BUILDINGS.silo.holds; return most - (kind === 'nuke' ? missiles.nuke : missiles.cruise + missiles.ballistic); };

// Each yard is looked at twice a day.
export const SHIFT = TICK / 2;
export function work(state, b) {
    const def = BUILDINGS[b.type], city = b.city >= 0 ? state.cities[b.city] : null, halted = city && (city.riot > 0 || city.by >= 0);
    if (b.done < 1) {
        const share = min(1 - b.done, pace(state, b.p) * SHIFT * (halted ? .5 : 1) / (def.days * TICK)); b.done += share; b.hp = min(b.max, b.hp + b.max * .8 * share);
        if (b.done > 1 - 1e-9) { b.done = 1; tell(state, 'built', b, { id: b.id, p: b.p, type: b.type }); } return;
    }
    if (b.hp < b.max && state.t - b.hurtAt > MEND.after * TICK && !halted) b.hp = min(b.max, b.hp + b.max * MEND.building * SHIFT / TICK);
    const q = b.queue[0]; if (!q || b.off) return;
    if (q.left > 0) { q.left -= b.works * SHIFT / TICK; if (q.left > 0) return; }
    if (q.missile) { if (missileRoom(state, b.p, q.missile) <= 0) return; b.queue.shift(); state.nations[b.p].missiles[q.missile]++; tell(state, 'done', b, { id: b.id, p: b.p, missile: q.missile }); return; }
    leave(state, b, q);
}
function leave(state, b, q) {
    const { world } = live(state), { kind } = UNITS[q.line]; let spot = b, more = {};
    if (kind === 'air') { if (roomAt(state, b) <= 0) return; more = { home: b.id }; }
    else if (kind === 'sea') { const s = nearestSea(world, b); if (s) spot = s; } else { const s = nearestDry(world, b); if (s) spot = s; }
    b.queue.shift(); const u = addUnit(state, b.p, q.line, spot, more); if (kind !== 'air') { const [s] = spots(state, [u, u], spot).slice(-1); if (s) { put(u, ...s.p); u.px = u.x; u.py = u.y; u.pz = u.z; } u.post = [u.x, u.y, u.z]; }
    tell(state, 'trained', u, { id: u.id, p: b.p, line: q.line, at: b.id }); if (b.rally && kind !== 'air') startMove(state, [u], 'move', b.rally, false);
}
