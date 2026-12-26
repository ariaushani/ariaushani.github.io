// What the tests share: a world, a game, checks that a state is whole, and a place to fight.
import * as sim from '/home/user/ariaushani.github.io/play/earth/sim.js';
import * as W from '/home/user/ariaushani.github.io/play/earth/sim-world.js';
import * as D from '/home/user/ariaushani.github.io/play/earth/data.js';
import * as G from '/home/user/ariaushani.github.io/play/earth/globe.js';
import { loadWorld } from '/home/user/ariaushani.github.io/play/earth/world.js';
export { sim, W, D, G };
// The builder of the world may be writing its files just now: wait a little then.
async function get() { for (let k = 0; ; k++) try { return await loadWorld(); } catch (e) { if (k > 8) throw e; await new Promise(r => setTimeout(r, 4000)); } }
export const world = await get();
export const N = code => { const i = world.nations.findIndex(n => n.code === code); if (i < 0) throw new Error('no ' + code); return i; };
export const game = (me = 'DEU', more = {}) => sim.newGame({ world, me: N(me), seed: 7, ...more });
let fails = 0, passes = 0; export const ok = (cond, what, more = '') => { if (cond) passes++; else { fails++; console.log('  FAIL', what, more); } return !!cond; };
export const refused = (r, part, what) => ok(!r.ok && typeof r.why === 'string' && r.why.length > 5 && (!part || r.why.includes(part)), 'refused: ' + (what || part), JSON.stringify(r));
export const fine = (r, what) => ok(r.ok && r.why === '', what, JSON.stringify(r)), tally = () => { console.log(`${passes} passed, ${fails} failed`); return fails; };
export const run = (state, n, each) => { for (let i = 0; i < n; i++) { sim.step(state); each?.(state, i); } return state; };
// Every number a number, every reference to something that is there, nothing below nothing.
export function whole(state) {
    const bad = [], say = s => { if (bad.length < 8) bad.push(s); }, ids = new Set();
    const walk = (o, path) => { if (bad.length > 5) return; if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path + ' = ' + o); } else if (o === undefined || typeof o === 'function') bad.push(path + ' is ' + typeof o); else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); };
    walk(state, 'state');
    for (const o of [...state.units, ...state.buildings]) {
        if (ids.has(o.id)) say('twice ' + o.id); ids.add(o.id); const l = o.x * o.x + o.y * o.y + o.z * o.z; if (Math.abs(l - 1) > 1e-6) say(`${o.line || o.type} ${o.id} off the ball ${l}`);
        if (o.hp > o.max + 1e-6) say('too healthy ' + o.id); if (!state.nations[o.p]) say('nobody owns ' + o.id); else if (!state.nations[o.p].alive) say(`${o.line || o.type} of the fallen ${o.p}`);
    }
    for (const u of state.units) {
        if (u.home && !ids.has(u.home)) say('home gone ' + u.id); if (u.supply < 0 || u.supply > 1) say('supply ' + u.supply); if (!D.UNITS[u.line]) say('line ' + u.line);
        if (Math.abs(u.hx * u.x + u.hy * u.y + u.hz * u.z) > 1e-3) say('looks into the ground ' + u.line); if (D.UNITS[u.line].kind !== 'air' && u.up) say('flies ' + u.line);
    }
    for (const b of state.buildings) {
        if (b.city < 0 || b.city >= state.cities.length) say('no city ' + b.type); else if (state.cities[b.city].owner !== b.p) say(`${b.type} of ${b.p} in a city of ${state.cities[b.city].owner}`);
        if (b.site >= 0 && state.sites[b.site].b !== b.id) say('site ' + b.site); if (b.done < 0 || b.done > 1) say('done ' + b.done);
    }
    for (const s of state.sites) if (s.b && !ids.has(s.b)) say('site of a dead building ' + s.i);
    for (const c of state.cities) { if (!state.nations[c.owner]?.alive) say('city of the fallen ' + world.cities[c.i].name); if (c.hp < 0 || c.hp > 100 || c.calm < 0 || c.calm > 100 || c.ruin < 0 || c.ruin > 1) say('city out of range ' + JSON.stringify(c)); }
    for (const n of state.nations) {
        for (const r in n.stock) if (n.stock[r] < 0) say(`${n.i} owes ${r} ${n.stock[r]}`); for (const m in n.missiles) if (n.missiles[m] < 0 || !Number.isInteger(n.missiles[m])) say('missiles ' + n.missiles[m]);
        if (n.alive && !state.cities.some(c => c.owner === n.i)) say('alive without a city ' + n.i);
    }
    for (const k in state.pacts) { const [a, b] = k.split('-').map(Number); if (!(a < b)) say('pact ' + k); if (state.pacts[k].war !== undefined && (state.pacts[k].ally || state.pacts[k].calm)) say('war and peace ' + k); }
    return bad;
}
// Open ground with nobody on it, well inside one country: [x, y, z].
export function field(state, p, ground = 'plain', skip = 0) {
    const { nav } = world, g = Object.keys(D.GROUND).indexOf(ground), good = c => c >= 0 && nav.flag[c] === 1 && nav.ground[c] === g && nav.region[c] && state.cities[nav.region[c] - 1].owner === p;
    for (let c = 0; c < nav.flag.length; c++) {
        if (!good(c)) continue; let all = true; for (let k = 0; k < 8 && all; k++) { const o = nav.next[c * 8 + k]; if (o >= 0 && !good(o)) all = false; } if (!all) continue;
        const p0 = [nav.land[c * 3], nav.land[c * 3 + 1], nav.land[c * 3 + 2]], l = Math.hypot(...p0), at = { x: p0[0] / l, y: p0[1] / l, z: p0[2] / l };
        if (state.units.some(u => G.far(u, at) < 12) || state.buildings.some(b => G.far(b, at) < 11) || state.cities.some(c => G.far(c, at) < 9)) continue; if (skip-- > 0) continue; return [at.x, at.y, at.z];
    }
    return null;
}
export const away = (p, e, n) => { const E = G.east(p), M = G.north(p); return G.unit([0, 1, 2].map(i => p[i] + (E[i] * e + M[i] * n) / G.R)); };
export const spawn = (state, p, line, at, more) => W.addUnit(state, p, line, at, more);
export const spec = p => ({ x: p[0], y: p[1], z: p[2] });
