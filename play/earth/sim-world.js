// Who is where, whose land it is, and what a game keeps beside its state: things that can be worked out again when it is loaded.
import { AFLOAT, BUILDINGS, GROUND, LIFE, UNITS } from './data.js';
import { R, cellAt, chord, gap2, north, toward, unit } from './globe.js';
import { stats } from './sim-rules.js';

const lives = new WeakMap(), statics = new WeakMap();
const { sqrt, sin, min, max, floor } = Math;

// ---- What never changes in a world: which city a deposit belongs to, and what each city adds to its country.
function facts(world) {
    let f = statics.get(world); if (f) return f;
    const { cities, nations, sites } = world, n = cities.length, curve = ([a, b], x) => a * Math.pow(max(0, x), b);
    f = { siteCity: new Int16Array(sites.length), tax: new Float64Array(n), eats: new Float64Array(n), serve: new Float64Array(n), power: new Float64Array(n), soil: new Float64Array(n) };
    const total = nations.map(v => ({ gdp: v.cities.reduce((s, c) => s + cities[c].gdp, 0) || 1, pop: v.cities.reduce((s, c) => s + cities[c].pop, 0) || 1 }));
    for (const c of cities) {
        const v = nations[c.nation], t = total[c.nation], i = c.i;
        f.tax[i] = curve(LIFE.tax, v.gdp) * c.gdp / t.gdp; f.eats[i] = curve(LIFE.eats, v.pop) * c.pop / t.pop; f.serve[i] = curve(LIFE.serve, v.pop) * c.pop / t.pop; f.power[i] = LIFE.power * max(0, c.size - 2) * (v.cities.length > 1 ? 1 : .6);        // a country of one city has nowhere to put a power station
        f.soil[i] = LIFE.soil[0] + LIFE.soil[1] * (v.traits?.farm ?? 60) / 100;       // farms make up for the rest, or trade does
    }
    for (const s of sites) f.siteCity[s.i] = s.city >= 0 ? s.city : nearestCity(world, s, 14);
    statics.set(world, f); return f;
}
const YIELD = { plain: 1, forest: .85, hills: .62, city: .9, desert: .14, ice: .04, peaks: .12 };
export const SOILS = Object.keys(GROUND);
export const cold = y => { const lat = Math.asin(min(1, Math.abs(y))) * 57.3; return lat > 66 ? .1 : lat > 58 ? .45 : lat > 52 ? .85 : 1; };
// What a farm on this spot gives, beside one on good soil.
export const soilAt = (L, cell, y) => YIELD[SOILS[L.world.nav.ground[cell]]] * cold(y);
function nearestCity(world, p, most) { let best = -1, least = chord(most); for (const c of world.cities) { const d = gap2(c, p); if (d < least) { least = d; best = c.i; } } return best; }

// ---- Bins: a coarse box grid through the ball, so that finding neighbours needs no angles. Places are copied out side by side, which is what makes it quick.
const SIDE = 64, HALF = SIDE / 2, SLACK = 1.3;          // how far anybody can have moved since the bins were filled, in tiles
const binOf = v => { const i = (v + 1) * HALF | 0; return i < 0 ? 0 : i < SIDE ? i : SIDE - 1; };
class Bins {
    constructor() { this.count = new Int32Array(SIDE ** 3); this.start = new Int32Array(SIDE ** 3); this.used = []; this.list = []; this.room(256); }
    room(n) { this.bin = new Int32Array(n); this.who = new Int32Array(n); this.p = new Int16Array(n); this.at = new Float64Array(n * 3); }
    fill(list) {
        const { count, start, used } = this, n = list.length; for (const b of used) count[b] = 0; used.length = 0; this.list = list; if (this.bin.length < n) this.room(n * 2); const { bin, who, p, at } = this;
        for (let i = 0; i < n; i++) { const o = list[i], b = (binOf(o.x) * SIDE + binOf(o.y)) * SIDE + binOf(o.z); bin[i] = b; if (!count[b]++) used.push(b); }
        let k = 0; for (const b of used) { start[b] = k; k += count[b]; count[b] = 0; }
        for (let i = 0; i < n; i++) { const o = list[i], b = bin[i], q = start[b] + count[b]++; who[q] = i; p[q] = o.p ?? -1; at[q * 3] = o.x; at[q * 3 + 1] = o.y; at[q * 3 + 2] = o.z; }
    }
    // Everything within r tiles that still stands, in a steady order; `but` leaves out whatever belongs to one country.
    near(o, r, out, but = -1) {
        out.length = 0; const cc = chord(r), wide = chord(r + SLACK), c = sqrt(wide), { count, start, list, who, p, at } = this, X = o.x, Y = o.y, Z = o.z;
        const x0 = binOf(X - c), x1 = binOf(X + c), y0 = binOf(Y - c), y1 = binOf(Y + c), z0 = binOf(Z - c), z1 = binOf(Z + c);
        for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (let b = (i * SIDE + j) * SIDE + z0, e = b + z1 - z0; b <= e; b++) {
            const n = count[b]; if (!n) continue;
            for (let q = start[b], end = q + n; q < end; q++) {
                if (p[q] === but && but >= 0) continue; let dx = at[q * 3] - X, dy = at[q * 3 + 1] - Y, dz = at[q * 3 + 2] - Z; if (dx * dx + dy * dy + dz * dz > wide) continue;
                const u = list[who[q]]; dx = u.x - X; dy = u.y - Y; dz = u.z - Z; if (dx * dx + dy * dy + dz * dz <= cc && !(u.hp <= 0)) out.push(u);
            }
        }
        return out;
    }
}

export function attach(state, world) {
    const f = facts(world), n = state.nations.length;
    const L = {
        world, nav: world.nav, facts: f, n, byId: new Map(), rel: new Uint8Array(n * n), units: new Bins(), buildings: new Bins(), armed: new Bins(), cities: new Bins(), builtAt: -1, sortedAt: -1, stamp: 0, lists: { stamp: -1 }, homes: { stamp: -1, of: new Map() },
        owner: new Int16Array(world.cities.length + 1).fill(-1), busy: false, dead: false, partners: [], sees: []
    };
    lives.set(state, L); last = null;
    for (const u of state.units) L.byId.set(u.id, u); for (const b of state.buildings) L.byId.set(b.id, b);
    L.cities.fill(state.cities); landlords(state); relate(state); return L;
}
let last = null, kept = null;                 // nearly always the same game asks again
export function live(state) { if (state === last) return kept; const L = lives.get(state); if (!L) throw new Error('This game has no world yet: use load(text, world).'); last = state; return kept = L; }
export const worldOf = state => live(state).world;
export const find = (state, id) => { const o = live(state).byId.get(id); return o && o.hp > 0 ? o : null; };
export const xyz = o => Array.isArray(o) ? o : [o.x, o.y, o.z];
export const at = p => Array.isArray(p) ? { x: p[0], y: p[1], z: p[2] } : { x: p.x, y: p.y, z: p.z };

// Events reach everyone once: those of a step with that step, those of an order with the step after it.
export const tell = (state, kind, where, more) => { const e = { kind, ...more }; if (where) { e.x = where.x; e.y = where.y; e.z = where.z; } (live(state).busy ? state.events : state.pending).push(e); };
export function report(state, text, { kind = 'news', nations = [], place = null } = {}) {
    const line = { t: state.t, text, nations, kind }; if (place) line.place = xyz(place);
    state.news.push(line); if (state.news.length > 80) state.news.splice(0, state.news.length - 80);
    tell(state, 'news', place ? at(place) : null, { text, nations, about: kind });
}
// The only chance there is: it comes out of the seed.
export function chance(state) { let t = state.rng = state.rng + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }

// ---- Land
export const cellOf = (L, o) => cellAt(L.world.n, o.x, o.y, o.z);
export const regionOf = (state, o) => live(state).world.regionAt(xyz(o));
export function landlords(state) { const { owner } = live(state); for (const c of state.cities) owner[c.i + 1] = c.owner; }
export const lordAt = (state, o) => { const L = live(state); return L.owner[L.world.regionNear(xyz(o)) + 1]; };       // -1 at sea
export const siteOwner = (state, s) => { const c = live(state).facts.siteCity[s]; return c < 0 ? -1 : state.cities[c].owner; };

// ---- Between countries, in a table that is quick to read. The truth is state.pacts.
export const WAR = 1, ALLY = 2, TRANSIT = 4, TRADES = 8, CALM = 16, SHUNS = 32;
export const pairKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
const flagsOf = q => q ? (q.war !== undefined ? WAR : 0) | (q.ally ? ALLY : 0) | (q.transit ? TRANSIT : 0) | (q.trade ? TRADES : 0) | (q.calm ? CALM : 0) : 0;
// Lists are kept in order, so that a loaded game goes through them the same way.
const sort = (list, b, on) => { const i = list.indexOf(b); if (on && i < 0) { let k = list.length; while (k && list[k - 1] > b) k--; list.splice(k, 0, b); } else if (!on && i >= 0) list.splice(i, 1); };
// One pair has changed.
export function relatePair(state, a, b) {
    const L = live(state), { rel, n } = L, f = flagsOf(state.pacts[pairKey(a, b)]) | (state.sanctions[`${a}-${b}`] !== undefined || state.sanctions[`${b}-${a}`] !== undefined ? SHUNS : 0), old = rel[a * n + b]; if (f === old) return;
    rel[a * n + b] = rel[b * n + a] = f; const both = state.nations[a].alive && state.nations[b].alive;
    for (const [bit, lists] of [[TRADES, L.partners], [WAR, L.foes], [ALLY, L.allies]]) if ((f ^ old) & bit) { sort(lists[a], b, both && f & bit); sort(lists[b], a, both && f & bit); }
}
export function relate(state) {
    const L = live(state), { rel, n } = L, { nations } = state; rel.fill(0); L.partners = nations.map(() => []); L.foes = nations.map(() => []); L.allies = nations.map(() => []);
    for (const key in state.pacts) {
        const i = key.indexOf('-'), a = +key.slice(0, i), b = +key.slice(i + 1), f = flagsOf(state.pacts[key]); rel[a * n + b] = rel[b * n + a] = f; if (!nations[a].alive || !nations[b].alive) continue;
        if (f & TRADES) { L.partners[a].push(b); L.partners[b].push(a); } if (f & WAR) { L.foes[a].push(b); L.foes[b].push(a); } if (f & ALLY) { L.allies[a].push(b); L.allies[b].push(a); }
    }
    for (const lists of [L.partners, L.foes, L.allies]) for (const l of lists) l.sort((x, y) => x - y);
    for (const key in state.sanctions) { const i = key.indexOf('-'), a = +key.slice(0, i), b = +key.slice(i + 1); rel[a * n + b] |= SHUNS; rel[b * n + a] |= SHUNS; }
}
export const hostile = (state, a, b) => a !== b && a >= 0 && b >= 0 && (live(state).rel[a * live(state).n + b] & WAR) > 0;
export const friends = (state, a, b) => a === b || (live(state).rel[a * live(state).n + b] & ALLY) > 0;
export const mayCross = (state, guest, host) => guest === host || host < 0 || (live(state).rel[guest * live(state).n + host] & (WAR | ALLY | TRANSIT)) > 0;
// Whoever may use somebody's depots and cities: their own, their allies, and those with military access.
export const helped = (state, a, b) => a === b || (live(state).rel[a * live(state).n + b] & (ALLY | TRANSIT)) > 0;
export const mayEnter = (state, p, region) => region < 0 || mayCross(state, p, state.cities[region].owner);

// ---- Who has what. The arrays are made once a change and must not be changed by whoever asks.
function lists(state) {
    const L = live(state); if (L.lists.stamp === L.stamp) return L.lists;
    const units = state.nations.map(() => []), buildings = state.nations.map(() => []), cities = state.nations.map(() => []);
    for (const u of state.units) if (u.hp > 0) units[u.p].push(u); for (const b of state.buildings) if (b.hp > 0) buildings[b.p].push(b); for (const c of state.cities) if (c.owner >= 0) cities[c.owner].push(c);
    return L.lists = { stamp: L.stamp, units, buildings, cities };
}
export const unitsOf = (state, p) => lists(state).units[p], buildingsOf = (state, p) => lists(state).buildings[p], citiesOf = (state, p) => lists(state).cities[p];
export const changed = state => { live(state).stamp++; };

export function unitsNear(state, p, r, out, but) { const L = live(state); if (L.sortedAt !== state.t || L.units.list !== state.units) { L.units.fill(state.units); L.sortedAt = state.t; } return L.units.near(p, r, out, but); }
const build = (state, L) => { L.buildings.fill(state.buildings); L.armed.fill(state.buildings.filter(b => BUILDINGS[b.type].hit)); L.builtAt = L.stamp; };
export function buildingsNear(state, p, r, out) { const L = live(state); if (L.builtAt !== L.stamp) build(state, L); return L.buildings.near(p, r, out); }
// Only those that shoot.
export const armed = state => { const L = live(state); if (L.builtAt !== L.stamp) build(state, L); return L.armed.list; };
export function armedNear(state, p, r, out, but) { const L = live(state); if (L.builtAt !== L.stamp) build(state, L); return L.armed.near(p, r, out, but); }
export const citiesNear = (state, p, r, out) => live(state).cities.near(p, r, out);

// ---- Coming and going
export function addUnit(state, p, line, where, more) {
    const s = stats(state, p, line), spot = at(unit(xyz(where))), way = north([spot.x, spot.y, spot.z]);
    const u = { id: state.next++, p, line, ...spot, hx: way[0], hy: way[1], hz: way[2], px: spot.x, py: spot.y, pz: spot.z, hp: s.hp, max: s.hp, xp: 0, rank: 0, task: null, queue: [], target: 0, cool: 0, stance: 'free', afloat: false, boards: 0, home: 0, up: false, rounds: s.rounds || 0, gas: 0, rest: 0, supply: 1, hurtAt: -9999, hitAt: -9999, seen: [], spot: [], still: false, ...more };
    state.units.push(u); const L = live(state); L.byId.set(u.id, u); L.stamp++; L.sortedAt = -1; return u;
}
export function addBuilding(state, p, type, where, more) {
    const def = BUILDINGS[type], spot = at(unit(xyz(where))), b = { id: state.next++, p, type, ...spot, a: 0, city: -1, site: -1, good: 1, hp: def.hp, max: def.hp, done: 1, queue: [], rally: null, cool: 0, target: 0, works: 1, lack: '', off: false, hurtAt: -9999, ...more };
    state.buildings.push(b); if (b.site >= 0) state.sites[b.site].b = b.id; const L = live(state); L.byId.set(b.id, b); L.stamp++; return b;
}
// What has come to an end is taken out of the lists at the end of the step.
export function sweep(state) {
    const L = live(state); if (!L.dead) return; L.dead = false;
    const keep = o => { if (o.hp > 0) return true; L.byId.delete(o.id); return false; };
    state.units = state.units.filter(keep); state.buildings = state.buildings.filter(b => { if (b.hp <= 0 && b.site >= 0 && state.sites[b.site].b === b.id) state.sites[b.site].b = 0; return keep(b); }); L.stamp++; L.sortedAt = -1;
}
// How many squadrons call this base or carrier home.
export function guests(state, id) {
    const { homes, stamp } = live(state); if (homes.stamp !== stamp) { homes.of.clear(); homes.stamp = stamp; for (const u of state.units) if (u.home && u.hp > 0) homes.of.set(u.home, (homes.of.get(u.home) || 0) + 1); }
    return homes.of.get(id) || 0;
}
export const roomAt = (state, o) => (UNITS[o.line]?.holds || BUILDINGS[o.type]?.holds || 0) - guests(state, o.id);
export const face = (u, to) => { const w = toward([u.x, u.y, u.z], xyz(to)); if (w) { u.hx = w[0]; u.hy = w[1]; u.hz = w[2]; } };
// Put somewhere without going there: keeps looking the same way, along the ground.
export function put(u, x, y, z) {
    u.still = false; u.x = x; u.y = y; u.z = z; const d = u.hx * x + u.hy * y + u.hz * z; if (Math.abs(d) < 1e-9) return; let a = u.hx - x * d, b = u.hy - y * d, c = u.hz - z * d; const l = sqrt(a * a + b * b + c * c); if (l < 1e-6) [a, b, c] = north([x, y, z]); else { a /= l; b /= l; c /= l; } u.hx = a; u.hy = b; u.hz = c;
}
export const chordOf = r => { const c = 2 * sin(r / R / 2); return c * c; };

// ---- Sight. Buildings and cities are known to everyone; forces have to be seen. `u.seen` lists who sees it by themselves; allies share.
export function seen(state, p, u) {
    if (u.p === p || u.line === undefined || p < 0) return true; const { seen: by } = u; if (by.includes(p)) return true;
    const L = live(state), row = p * L.n; if (L.rel[row + u.p] & ALLY) return true;
    for (const q of by) if (L.rel[row + q] & ALLY) return true; return false;
}
export const softness = u => u.afloat ? AFLOAT.soft : 1;
