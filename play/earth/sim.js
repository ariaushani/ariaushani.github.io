// The rules of the game: a state, a step, and orders. No page, no clock, no chance that isn't in the seed, so the same orders give the same war.
//
//   newGame({ world, me, level, seed, start }), step(state), command(state, p, cmd) → { ok, why }, save(state), load(text, world)
//   One step is a tenth of a day. The state is plain JSON; what can be worked out again (neighbours, borders, who has what) is kept beside it.
//
// The parts: sim-rules (strengths, prices), sim-world (who is where, land, bins), sim-pacts (war, peace, treaties), sim-start (the first day), sim-money (the economy,
// calm, research, the market), sim-work (building and making), sim-move (land and sea), sim-air, sim-fight (shots, missiles, nuclear strikes), sim-sight, sim-city (taking, revolts, falling, the end), sim-orders.
//
// Events (state.events, those of the last step), each { kind, x, y, z, p (whose), … }:
//   shot { how, by (id), line (or building type), target, tx, ty, tz, shot }   land { how, line, by, id, alt, hit }   hurt { id, p, by (country), from (id), hp }   die { id, p, by (country or -1), from, what: 'unit' | 'building', line | type, hx, hy, hz, up, afloat, why }
//   launch { by, how, shot, tx, ty, tz, days }   stopped { how, alt, shot, p, by, from }   nuke { by, city, size, dead }   build, built { id, type }   trained { id, line, at }   done { id, missile }   study { tech }   short { what, share }
//   taking { city, p, by }   taken { city, from, to, force }   revolt { city, p, to }   fell { p, to }   war { a, b, quiet }   peace { a, b, quiet }   pact { a, b, pact }   ended { a, b, pact }   broke { a, b, pact }   offer, answer { a, b, act }   news { text, nations }   lost { id, tx, ty, tz } (no way there)   over { winner, why, won }
import { RES, TICK, UNITS } from './data.js';
import { armed, attach, buildingsOf, live, sweep } from './sim-world.js';
import { hooks } from './sim-pacts.js';
import { makeState } from './sim-start.js';
import { cityRuns, cityTax, day, daysOf, flow, market, moodOf } from './sim-money.js';
import { SHIFT, work } from './sim-work.js';
import { seekWays, think, warm } from './sim-move.js';
import { fly } from './sim-air.js';
import { flyShots, guard } from './sim-fight.js';
import { look } from './sim-sight.js';
import { chronicle, judge, siege } from './sim-city.js';
import { BUILDINGS } from './data.js';

export { isBuilding, isUnit, lacks, stats } from './sim-rules.js';
export { buildingsOf, citiesOf, find, friends, hostile, mayCross, mayEnter, report, roomAt, seen, siteOwner, unitsOf, worldOf } from './sim-world.js';
export { allied, alliesOf, atWar, barred, declare, end, foesOf, hand, handOver, pactOf, peace, sanction, setTalk, sign, the, The, tradeBonus, trades, truceLeft } from './sim-pacts.js';
export { income, labRate, moodOf, price, rates, room, upkeep, worthOf } from './sim-money.js';
export { bite, pick, reaches } from './sim-fight.js';
export { buildable, canPlace, command, launchers, limits, offers, studies } from './sim-orders.js';
export { missileRoom } from './sim-work.js';
export { mightOf, scoreOf, shares, standing } from './sim-city.js';

export const newGame = options => makeState(options);
const RECORD = 30;      // days between lines of the history

export function step(state) {
    const L = live(state), t = ++state.t; state.events = state.pending; state.pending = []; L.busy = true;
    look(state); seekWays(state);
    for (let i = 0, n = state.units.length; i < n; i++) { const u = state.units[i]; if (u.hp > 0) UNITS[u.line].kind === 'air' ? fly(state, u) : think(state, L, u); }
    for (let i = t % SHIFT, n = state.buildings.length; i < n; i += SHIFT) { const b = state.buildings[i]; if (b.hp > 0 && (b.done < 1 || b.hp < b.max || b.queue.length)) work(state, b); }
    for (const b of armed(state)) if (b.hp > 0) guard(state, b);
    flyShots(state); siege(state);
    for (const n of state.nations) if (n.alive) { if ((t + n.i) % (TICK * daysOf(n)) === 0) day(state, n); flow(state, n); }
    if (t % TICK === 5) market(state); if (t % TICK === 7) judge(state); if (t % (RECORD * TICK) === 0) chronicle(state);
    hooks.step?.(state); sweep(state); L.busy = false; L.sortedAt = -1; return state;
}

export const save = state => JSON.stringify(state);
export function load(text, world) {
    const state = typeof text === 'string' ? JSON.parse(text) : text; if (state?.v !== 1 || !Array.isArray(state.nations) || state.nations.length !== world.nations.length || state.cities.length !== world.cities.length) throw new Error('Not a saved game of this world.');
    attach(state, world); warm(world); return state;
}
// What one city gives and takes a day, and why it is calm or not.
export function cityOf(state, i) {
    const c = state.cities[i], { facts, world } = live(state), n = state.nations[c.owner], k = cityRuns(c), alive = 1 - .5 * c.ruin;
    return { i, name: world.cities[i].name, tax: cityTax(state, c), food: -facts.eats[i] * alive + facts.eats[i] * facts.soil[i] * Math.min(1, .3 + .7 * k) * alive, power: -facts.power[i] * (1 - .8 * c.ruin), people: c.owner === c.first ? facts.serve[i] * k * alive : 0, calm: c.calm, runs: k, calmWhy: n ? moodOf(state, c) : [], buildings: buildingsOf(state, c.owner).filter(b => b.city === i).map(b => b.id) };
}
