// A new game, and saving and loading one. Importing this file brings in all of the rules.
import { AGES, BUILDS, GOODS, LAWS, TECHS, TRADITIONS } from '../data/index.js';
import { DANGERS } from '../data/dangers.js';
import { WAYS } from '../data/ways.js';
import { CALLINGS, VOWS } from '../data/callings.js';
import { UNITS } from '../data/units.js';
import { SEASON, everySecond, step as second, remember, season, take, touch } from './core.js';
import { MID } from './land.js';
import { assign, home, newTown } from './town.js';
import './research.js'; import './laws.js'; import './world.js'; import './trade.js'; import './peoples.js'; import './war.js'; import './space.js'; import './ways.js'; import './dangers.js'; import './rival.js'; import './callings.js';
import { startWorld } from './world.js'; import { happen } from './story.js';
export const VERSION = 1;
// pace: 1 is the full game; .5 is a quick one.
export function newGame({ seed = 1, name = 'Emberfall', colour = '#4fb3ff', land = 0, site, pace = 1, story = null } = {}) {
    const s = { v: VERSION, seed, rng: seed * 7919 | 0, t: 0, rev: 1, age: 1, name, colour, pace, towns: [], tech: { done: {}, got: {}, insight: {}, queue: [], now: null, spare: 0, short: null }, open: {}, calling: null, vows: {}, flags: {}, laws: {}, lean: {}, traditions: [], first: {}, tally: {}, wants: {}, effects: [], lasting: [], flows: [], book: [], news: [], hold: null, peoples: [], story: { chapter: 0, goals: {}, seen: {}, later: [], line: [], event: null, aside: null, next: SEASON * 4, turned: { 1: 0 }, closed: null } };
    for (const k in BUILDS) if (BUILDS[k].free) s.open[k] = true; const where = startWorld(s, { land, site }), T = newTown(s, { name, site: where, seed, people: 6 }); T.places.push({ id: T.nextId++, kind: 'campfire', x: MID - 2, z: MID - 2, turn: 0, work: 0, want: null, built: 1, fed: 1 }); Object.assign(T.goods, AGES[0].start); T.steward = false; remember(s, AGES[0].dawn, 'age'); if (TRADITIONS.some(t => t.id === story)) { s.traditions.push(story); remember(s, 'They tell an old story by the fire, of a people who were there before them.', 'tradition'); } assign(s, T); happen(s, 'firstnight'); take(s); return s;
}
export const step = second;
// Winters seen through without hunger or cold, and other things that are counted once a season.
everySecond(5, s => { const T = home(s); if (T.goods.food <= 0) s.flags.hungered = true; if (T.cold) s.flags.froze = true; if (s.t % SEASON) return; const now = season(s); if (now === 0) { if (!s.flags.hungered) { s.tally.winters = (s.tally.winters || 0) + 1; s.tally[`winters${s.age}`] = (s.tally[`winters${s.age}`] || 0) + 1; } s.flags.hungered = false; } });
export const save = s => JSON.stringify({ ...s, news: [] });
// A saved game may come from an older version: what is no longer known is left out, so that it can always go on.
export function load(text) {
    const s = JSON.parse(text); if (!s?.v || !Array.isArray(s.towns) || !s.towns.length) throw new Error('This is not a saved game.');
    for (const T of s.towns) { for (const g in GOODS) T.goods[g] ??= 0; T.places = T.places.filter(p => BUILDS[p.kind]); for (const p of T.places) if (p.next && !BUILDS[p.next.kind]) p.next = null; }
    if (s.tech) { for (const id in s.tech.done) if (!TECHS[id]) delete s.tech.done[id]; if (!TECHS[s.tech.now]) s.tech.now = null; s.tech.queue = s.tech.queue.filter(id => TECHS[id]); }
    for (const k in s.laws) if (!LAWS[s.laws[k]]) delete s.laws[k]; s.traditions = (s.traditions || []).filter(id => TRADITIONS.some(t => t.id === id)); for (const a of s.armies || []) a.units = a.units.filter(u => UNITS[u.kind]);
    if (!CALLINGS[s.calling]) s.calling = null; const V = Object(s.vows); s.vows = {}; for (const v in V) if (VOWS[v]?.answers[V[v]]) s.vows[v] = V[v]; const W = Object(s.ways); s.ways = {}; for (const id in W) if (WAYS[id] && W[id] > 0) s.ways[id] = Math.min(6, Math.floor(W[id])); const D = s.danger; if (!DANGERS[D?.id] || !Array.isArray(D.wants) || !D.wants.every(w => DANGERS[D.id].needs[w?.[0]] && Number.isFinite(w[1])) || !(D.at > D.from)) s.danger = null; if (typeof s.rival?.id !== 'string' || !(s.rival.people > 0)) s.rival = null; /* one that is gone stays gone: nobody takes its place */ else s.rival.won = Object(s.rival.won); if (!(s.dangers?.next >= 0)) s.dangers = null; else s.dangers.seen = Object(s.dangers.seen);
    if (s.tally.dangers === undefined) { const n = end => (s.book || []).filter(b => b.text?.endsWith(end)).length, held = n(' We were ready.'); s.tally.held = held; s.tally.dangers = held + n(' We were not ready.'); } // a game from before these were counted
    s.rev = 1; s.news = []; touch(s); return s;
}
