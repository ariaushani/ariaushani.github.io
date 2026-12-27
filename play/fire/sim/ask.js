// Questions about the state that the content asks, so that files of ideas, goals and events need no rules of their own: is: (s, q) => [q.count('tent'), 2].
// Other parts of the rules add theirs: questions.met = s => ….
import { season } from './core.js';
import { cap, count, home, homes, isOne, rates } from './town.js';
// Does snow ever lie there? Whoever speaks of winter asks this first: in hot, wet and desert lands it never does.
export const snows = T => !['hot', 'wet', 'desert'].includes(T.site?.climate);
export const questions = {
    count: (s, what) => count(s, what), at: (s, what) => home(s).places.reduce((n, p) => n + (isOne(p, what) ? p.work : 0), 0), has: (s, tech) => +!!s.tech.done[tech], good: (s, g) => Math.floor(home(s).goods[g] || 0), room: (s, g) => cap(s, home(s), g), net: (s, g) => rates(s, home(s))[g]?.net || 0,
    people: s => home(s).people, homes: s => homes(s, home(s)), spirits: s => home(s).spirits, season: s => season(s), land: s => s.world?.home, snow: s => +snows(home(s)), tally: (s, k) => Math.floor(s.tally[k] || 0), flag: (s, f) => +!!s.flags[f]
};
// An answer that needs the peoples: nothing before they are there.
export const real = (name, fn) => { questions[name] = (s, ...a) => s.affairs ? fn(s, ...a) : 0; };
const bound = new WeakMap();
export function ask(s) { let q = bound.get(s); if (!q) bound.set(s, q = new Proxy({}, { get: (_, k) => { const f = questions[k]; if (!f) throw new Error(`No such question: ${String(k)}`); return (...a) => f(s, ...a); } })); return q; }
