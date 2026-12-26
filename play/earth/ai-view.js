// What a rival knows and has, gathered afresh each time it thinks, and the small tools all its parts share.
// It knows what everybody knows (borders, cities, buildings, treaties, how strong each country is said to be) and sees only the forces that its own people see.
import { LEVELS, TICK, UNITS } from './data.js';
import { chord, clamp, far, gap2, toward, walk } from './globe.js';
import { command } from './sim.js';
import { buildingsOf, citiesOf, seen, unitsNear, unitsOf, worldOf } from './sim-world.js';
import { WORTH, cityNeighbours, foesOf, kindOf } from './talk.js';

export { clamp, far, gap2, chord };
export const xyz = o => [o.x, o.y, o.z], days = n => n * TICK;
export const random = h => { let t = h.rng = (h.rng + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const pickOne = (h, list) => list[Math.floor(random(h) * list.length)];
export const most = (list, f) => { let best = null, top = -Infinity; for (const o of list) { const v = f(o); if (v > top) { top = v; best = o; } } return best; };
export const nearest = (list, p) => most(list, o => -gap2(o, p));
export const total = (list, f) => { let s = 0; for (const o of list) s += f(o); return s; };
// A place `d` tiles from a towards b, or away from it when d is below nought.
export function towards(a, b, d) { const w = toward(xyz(a), xyz(b)); if (!w) return { x: a.x, y: a.y, z: a.z }; const q = walk(xyz(a), d < 0 ? [-w[0], -w[1], -w[2]] : w, Math.abs(d)); return { x: q[0], y: q[1], z: q[2] }; }
export const worth = u => WORTH[u.line] * (.25 + .75 * u.hp / u.max);
export const crowd = list => total(list, worth);

export function survey(state, mind) {
    const { p } = mind, n = state.nations[p], units = unitsOf(state, p), builds = buildingsOf(state, p), cities = citiesOf(state, p), by = {}, foes = foesOf(state, p), world = worldOf(state);
    const W = { state, mind, p, n, world, units, builds, cities, by, foes, war: foes.length > 0, t: state.t, level: LEVELS[state.level] || LEVELS.fair, kind: kindOf(state, p), rich: (n.worth || .03) * 1.5, land: [], air: [], sea: [], major: n.brain === 'major', touch: cityNeighbours(state) };
    for (const b of builds) (by[b.type] ||= []).push(b);
    for (const u of units) W[UNITS[u.line].kind].push(u);
    W.up = type => (by[type] || []).filter(b => b.done >= 1);
    W.has = type => (by[type] || []).length;
    W.do = cmd => command(state, p, cmd);
    W.name = i => world.nations[i].name;
    // Enemies somebody of ours sees now.
    let list = null; W.enemies = () => { if (list) return list; list = []; if (foes.length) for (const u of state.units) if (u.hp > 0 && u.p !== p && foes.includes(u.p) && seen(state, p, u)) list.push(u); return list; };
    return W;
}
const found = [];
// Our enemies near a place, those we can see.
export function enemiesNear(W, o, r) { if (!W.war) return []; unitsNear(W.state, o, r, found); return found.filter(u => u.p !== W.p && W.foes.includes(u.p) && seen(W.state, W.p, u)); }
export const oursNear = (list, o, r) => { const c = chord(r); return list.filter(u => gap2(u, o) < c); };
export const cityOf = (W, i) => W.state.cities[i];
export const cityName = (W, i) => W.world.cities[i].name;
