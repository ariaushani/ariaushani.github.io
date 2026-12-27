// A newcomer who does only what the game itself suggests: the goals, "how to" and the advice. If this player gets stuck, a person would too.
import { BUILDS, TECHS } from '../data/index.js';
import { act, can } from './core.js';
import { answers, goals, traditions } from './story.js';
import { advice, bestOf, howTo } from './advice.js';
import { choices, cost } from './research.js';
import { build, costOf, crews, home, newest, place, sites, slots, upgradeCost } from './town.js';
import { LAWS } from '../data/index.js';
import { room } from './laws.js';
import { roll } from './rng.js';
export const habits = [];       // other parts of the game teach the newcomer their buttons: fn(s, goal) → true if something was done
// What must stay in the stores just now, for a danger that is on its way: fn(s) → { good: how much }. Whoever reads what helps does not spend it on something else.
export const keepers = [];
const spends = (s, c) => { const T = home(s), p = c.do === 'upgrade' && place(T, c.place), cost = c.do === 'build' ? costOf(s, c.kind) : p ? upgradeCost(s, p, c.to) : {}; return keepers.some(f => { const keep = f(s); return Object.entries(cost).some(([g, n]) => keep[g] && T.goods[g] - n < keep[g]); }); };
export function play(s, mind = { slow: 6 }) {
    if (s.t % mind.slow) return; const T = home(s);
    if (s.story.event) { const ok = answers(s).filter(a => a.ok); if (ok.length) act(s, { do: 'answer', pick: ok[Math.floor(roll(s) * ok.length)].i }); return; }
    if (s.story.aside && s.t - s.story.aside.t > 20) { const ok = answers(s, s.story.aside).filter(a => a.ok); if (ok.length) act(s, { do: 'answer', pick: ok[Math.floor(roll(s) * ok.length)].i, aside: true }); }
    const todo = goals(s).filter(g => !g.done); if (s.story.chapter >= 1 && s.age === 1 && !T.steward) act(s, { do: 'steward', on: true, all: true });
    s.wants = {}; const need = kind => { for (const [g, n] of BUILDS[kind] ? Object.entries(costOf(s, kind)) : []) s.wants[g] = Math.max(s.wants[g] || 0, n * 1.1); }; for (const g of todo) { if (g.show?.build) need(g.show.build); if (g.show?.good) s.wants[g.show.good] = g.want; }
    for (const g of todo) { const h = howTo(s, g); if (h.learn && s.tech.now !== h.learn && !s.tech.queue.includes(h.learn)) act(s, { do: 'learn', tech: h.learn, after: !!s.tech.now }); if (g.show?.kind && !T.steward) for (const p of T.places) if ((p.kind === g.show.kind || build(p).line === g.show.kind) && slots(s, p)) { const n = Math.min(slots(s, p), g.want - g.have + p.work); if (n > p.work && act(s, { do: 'work', place: p.id, n }).ok) break; } if (g.show?.kind && T.steward) for (const p of T.places) if (p.kind === g.show.kind && p.work < Math.min(slots(s, p), g.want)) { act(s, { do: 'work', place: p.id, n: Math.min(slots(s, p), g.want) }); } for (const f of habits) f(s, g); }
    if (!s.tech.now) { const A = todo.map(g => howTo(s, g).learn).filter(Boolean)[0], c = choices(s).filter(i => TECHS[i].age === s.age).sort((a, b) => cost(s, a) - cost(s, b))[0] || choices(s)[0], one = A || c, two = one && TECHS[one].not, id = two && choices(s).includes(two) && roll(s) < .5 ? two : one; if (id) act(s, { do: 'learn', tech: id }); }
    if (s.flags.laws && Object.keys(s.laws).length < room(s)) for (const id in LAWS) if (LAWS[id].age <= s.age && !s.laws[LAWS[id].topic] && act(s, { do: 'law', law: id }).ok) break;
    if (sites(T).length < crews(s)) { let did = false; for (const g of todo) { const h = howTo(s, g); if ((h.act || h.clear) && h.cmd && !spends(s, h.cmd) && act(s, h.cmd).ok) { did = true; break; } }
        if (!did) for (const a of advice(s)) { if (a.clash && a.level > 1 || a.do?.clash && a.id !== 'homes') continue; const up = a.do?.show?.place; if (a.do?.cmd && spends(s, a.do.cmd)) continue; if (a.do?.cmd && a.do.ok && act(s, a.do.cmd).ok) break; if (up && place(T, up) && a.id.startsWith('up.') && act(s, { do: 'upgrade', place: up, to: newest(s, place(T, up).kind) }).ok) break; if (a.id === 'homes' && !a.do.ok) { need(bestOf(s, 'home')); break; } } }
    if (can(s, { do: 'turn', tradition: 'x' }).ok) act(s, { do: 'turn', tradition: traditions(s)[Math.floor(roll(s) * Math.max(1, traditions(s).length))]?.id });
}
