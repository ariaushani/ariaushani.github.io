// A newcomer who does only what the game itself suggests: the goals, "how to" and the advice. If this player gets stuck, a person would too.
import { BUILDS, OPENS, TECHS } from '../data/index.js';
import { act, can } from './core.js';
import { answers, goals, traditions } from './story.js';
import { advice, bestOf, howTo } from './advice.js';
import { choices, cost, known, path } from './research.js';
import { build, crews, home, newest, place, sites, slots } from './town.js';
import { LAWS } from '../data/index.js';
import { room } from './laws.js';
import { roll } from './rng.js';
export const habits = [];       // other parts of the game teach the newcomer their buttons: fn(s, goal) → true if something was done
export function play(s, mind = { slow: 6 }) {
    if (s.t % mind.slow) return; const T = home(s);
    if (s.story.event) { const ok = answers(s).filter(a => a.ok); if (ok.length) act(s, { do: 'answer', pick: ok[Math.floor(roll(s) * ok.length)].i }); return; }
    const todo = goals(s).filter(g => !g.done); if (s.story.chapter >= 1 && s.age === 1 && !T.steward) act(s, { do: 'steward', on: true, all: true });
    s.wants = {}; const need = kind => { for (const [g, n] of Object.entries(BUILDS[kind]?.cost || {})) s.wants[g] = Math.max(s.wants[g] || 0, n * 1.1); }; for (const g of todo) { if (g.show?.build) need(g.show.build); if (g.show?.good) s.wants[g.show.good] = g.want; }
    for (const g of todo) { const h = howTo(s, g); if (h.learn && s.tech.now !== h.learn && !s.tech.queue.includes(h.learn)) act(s, { do: 'learn', tech: h.learn, after: !!s.tech.now }); if (g.show?.kind && !T.steward) for (const p of T.places) if ((p.kind === g.show.kind || build(p).line === g.show.kind) && slots(s, p)) { const n = Math.min(slots(s, p), g.want - g.have + p.work); if (n > p.work && act(s, { do: 'work', place: p.id, n }).ok) break; } if (g.show?.kind && T.steward) for (const p of T.places) if (p.kind === g.show.kind && p.work < Math.min(slots(s, p), g.want)) { act(s, { do: 'work', place: p.id, n: Math.min(slots(s, p), g.want) }); } for (const f of habits) f(s, g); }
    if (!s.tech.now) { const A = todo.map(g => howTo(s, g).learn).filter(Boolean)[0], keys = needKeys(s), c = choices(s).filter(i => TECHS[i].age === s.age).sort((a, b) => cost(s, a) - cost(s, b))[0] || choices(s)[0], id = A || c || keys[0]; if (id) act(s, { do: 'learn', tech: id }); }
    if (s.flags.laws && Object.keys(s.laws).length < room(s)) for (const id in LAWS) if (LAWS[id].age <= s.age && !s.laws[LAWS[id].topic] && act(s, { do: 'law', law: id }).ok) break;
    if (sites(T).length < crews(s)) { let did = false; for (const g of todo) { const h = howTo(s, g), k = h.show?.build || h.show?.upgrade; if (!h.act || !k) continue; const from = BUILDS[k].from && T.places.find(p => BUILDS[k].from.includes(p.kind) && !p.next); if (g.show.upgrade && from ? act(s, { do: 'upgrade', place: from.id, to: k }).ok : act(s, { do: 'build', kind: k }).ok) { did = true; break; } }
        if (!did) for (const a of advice(s)) { if (a.clash && a.level > 1 || a.do?.clash && a.id !== 'homes') continue; const k = a.do?.show?.build, up = a.do?.show?.place; if (k && a.do.ok && act(s, { do: 'build', kind: k }).ok) break; if (up && place(T, up) && a.id.startsWith('up.') && act(s, { do: 'upgrade', place: up, to: newest(s, place(T, up).kind) }).ok) break; if (a.id === 'homes' && !a.do.ok) { need(bestOf(s, 'home')); break; } } }
    if (can(s, { do: 'turn', tradition: 'x' }).ok) act(s, { do: 'turn', tradition: traditions(s)[Math.floor(roll(s) * Math.max(1, traditions(s).length))]?.id });
}
const needKeys = s => Object.keys(TECHS).filter(i => TECHS[i].age === s.age && !known(s, i) && path(s, i).length === 1); void OPENS;
