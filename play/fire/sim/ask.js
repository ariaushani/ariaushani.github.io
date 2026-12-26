// Questions about the state that the content asks, so that files of ideas, goals and events need no rules of their own: is: (s, q) => [q.count('tent'), 2].
// Other parts of the rules add theirs: questions.met = s => ….
import { SEASON, season, sum, year } from './core.js';
import { cap, count, free, headcount, home, homes, place, rates } from './town.js';
export const questions = {
    count: (s, what) => count(s, what), at: (s, what) => home(s).places.reduce((n, p) => n + (p.kind === what || q0(p, what) ? p.work : 0), 0), has: (s, tech) => +!!s.tech.done[tech], insight: (s, tech) => +!!s.tech.insight[tech], good: (s, g) => Math.floor(home(s).goods[g] || 0), room: (s, g) => cap(s, home(s), g), net: (s, g) => rates(s, home(s))[g]?.net || 0,
    people: s => home(s).people, heads: s => headcount(s), free: s => free(home(s)), homes: s => homes(s, home(s)), spirits: s => home(s).spirits, season: s => season(s), seasonAt: s => s.t % SEASON / SEASON, year: s => year(s), tally: (s, k) => Math.floor(s.tally[k] || 0), flag: (s, f) => +!!s.flags[f], sum: (s, key) => sum(s, key), ideasIn: (s, branch) => Object.keys(s.tech.done).filter(id => branches[id] === branch).length, chapter: s => s.story.chapter
};
let branches = {}, lines = {}; export const introduce = (techs, builds) => { branches = Object.fromEntries(Object.entries(techs).map(([k, t]) => [k, t.branch])); lines = Object.fromEntries(Object.entries(builds).map(([k, b]) => [k, b.line])); };
const q0 = (p, what) => lines[p.kind] === what, bound = new WeakMap(); void place;
export function ask(s) { let q = bound.get(s); if (!q) bound.set(s, q = new Proxy({}, { get: (_, k) => { const f = questions[k]; if (!f) throw new Error(`No such question: ${String(k)}`); return (...a) => f(s, ...a); } })); return q; }
