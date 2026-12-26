// Who sees whom. Every force, building and city looks round once in half a day, a fifth of them each step; what they found counts from the next round on.
// Only countries somebody plays, countries at war and the allies of both look: nobody asks what the others see.
import { BUILDINGS, CITY, UNITS } from './data.js';
import { chord, gap2 } from './globe.js';
import { stats, times } from './sim-rules.js';
import { live, unitsNear } from './sim-world.js';

const ROUND = 5, near = []; let awake = new Uint8Array(0);
export function look(state) {
    const part = state.t % ROUND, { units, buildings, cities, nations, t } = state;
    const L = live(state); if (awake.length < nations.length) awake = new Uint8Array(nations.length); awake.fill(0);
    for (const n of nations) if (n.alive && (!n.brain || L.foes[n.i].length)) { awake[n.i] = 1; for (const q of L.allies[n.i]) awake[q] = 1; }
    if (!part) for (const u of units) { u.seen = u.spot; if (u.seen.length || u.spot.length) u.spot = []; }
    const eye = (o, p, r, finds) => {
        for (const u of unitsNear(state, o, r, near, p)) {
            const shy = UNITS[u.line].hidden; if (shy && t - u.hitAt > 15 && gap2(o, u) > chord(shy * (finds ? 2 : 1))) continue; if (!u.spot.includes(p)) u.spot.push(p);
        }
    };
    for (let i = part; i < units.length; i += ROUND) { const u = units[i]; if (awake[u.p] && u.hp > 0) eye(u, u.p, u.up || UNITS[u.line].kind !== 'air' ? stats(state, u.p, u.line).sight : 2, false); }
    for (let i = part; i < buildings.length; i += ROUND) { const b = buildings[i], def = BUILDINGS[b.type]; if (!awake[b.p] || b.hp <= 0) continue; const s = stats(state, b.p, b.type); eye(b, b.p, b.done < 1 || def.sight && def.power < 0 && b.works < .3 ? 2 : s.sight, def.finds && b.done >= 1 && b.works > .3); }
    for (let i = part; i < cities.length; i += ROUND) { const c = cities[i]; if (awake[c.owner]) eye(c, c.owner, CITY.sight * times(nations[c.owner], 'sight'), false); }
}
