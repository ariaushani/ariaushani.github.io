// One people beside us through the first two ages: it grows as we grow, races us for the great works, and remembers. What it says and asks is in data/rival.js.
//   s.rival   { id, people: as many as they are, in our own workers, luck: how good this year is for them, race: { from, need } while both build a great work, won: { age: 'us' | 'them' } }
import { BUILDS, CHAPTERS, EVENTS, OPENS, TECHS } from '../data/index.js';
import { RIVAL, events as TALES, stands } from '../data/rival.js';
import { YEAR, clamp, everySecond, news, remember, touch } from './core.js';
import { acts, fits, happen, inTrial, turning } from './story.js';
import { ask, questions, real } from './ask.js';
import { costOf, count, home, homes, join, leave, open } from './town.js';
import { choices, path } from './research.js';
import { meet, personOf, remind, safeWith } from './peoples.js';
import { norm, safety } from './war.js';
import { aftermath, endings, threaten } from './dangers.js';
import { roll } from './rng.js';

// Who it is: the people that settled nearest to us. A saved game from before there was a rival gets one here.
export function rival(s) { if (!s.rival) { const p = s.peoples[0]; if (!p) return null; s.rival = { id: p.id, people: Math.max(7, home(s).people * .95), luck: 1, race: null, won: {} }; } const p = personOf(s, s.rival.id); return p?.alive ? p : null; }
// What the page shows: who, how many (counted as our own are at the top of the page), and how far the great works are. Null before anyone has seen their smoke, and after the second age.
export function standings(s) { const r = s.rival, p = r && RIVAL[s.age] ? rival(s) : null; if (!p || !s.story.seen.r_smoke && !p.met) return null; return { p, cold: r.cold > 0, theirs: Math.round(r.people), ours: home(s).people, race: r.race ? { theirs: clamp((s.t - r.race.from) / r.race.need, 0, .99), ours: ourWork(s) } : null, won: r.won[s.age] || r.won[s.age - 1] }; }
const greats = s => Object.keys(BUILDS).filter(id => BUILDS[id].line === 'wonder' && BUILDS[id].age === s.age);
// How far our own great work is: knowing how, having what it takes, building it.
function ourWork(s) {
    const T = home(s); let best = 0; for (const id of greats(s)) { const p = T.places.find(p => p.kind === id), tech = OPENS[id]?.[0]; if (p) { best = Math.max(best, p.built >= 1 ? 1 : .55 + .45 * p.built); continue; } if (!open(s, id)) { const way = tech ? path(s, tech).length : 1; best = Math.max(best, .25 / (1 + way)); continue; } const c = Object.entries(costOf(s, id)); best = Math.max(best, .25 + .3 * c.reduce((n, [g, v]) => n + Math.min(1, (T.goods[g] || 0) / v), 0) / Math.max(1, c.length)); } return best;
}

/* ---------- what an answer can do to them ---------- */

acts.rival = { do: (s, e) => { const p = rival(s); if (p) remind(s, p, e.by, e.why); }, says: (s, e) => `${e.by > 0 ? '+' : '−'}${Math.abs(e.by)} trust with the ${rival(s)?.name || 'others'}` };
acts.theirs = { do: (s, e) => { if (s.rival) s.rival.people = Math.max(4, s.rival.people + e.by); } };
acts.meetrival = { do: s => { const p = rival(s); if (p) meet(s, p); } };
acts.race = { do: (s, e) => { if (!s.rival) return; s.rival.race = { from: s.t, need: Math.round(RIVAL[s.age].race * s.pace * (.9 + roll(s) * .25) * (1 + (e.slow || 0))) }; touch(s); } };

/* ---------- how they grow ---------- */

aftermath.push((s, D, ready) => { const r = s.rival, p = r && rival(s); if (!p || r.cold > 0 || D.only || !standings(s) || roll(s) < .35) return; const n = 1 + (roll(s) < .4 ? 1 : 0); r.people = Math.max(4, r.people - n); if (ready) news(s, { type: 'tale', icon: 'peoples', text: `${D.name[0].toUpperCase()}${D.name.slice(1)} did not spare the ${p.name} either: ${n} fewer.`, long: true }); });
// Something they know and we could learn next.
questions.lesson = s => { const id = choices(s).filter(id => TECHS[id].age === s.age && !TECHS[id].not && s.tech.now !== id).sort((a, b) => TECHS[a].cost - TECHS[b].cost)[1]; return id ? { tech: id, name: TECHS[id].name } : null; };
everySecond(47, s => {
    const R = RIVAL[s.age]; if (!R || s.over) return; const p = rival(s), r = s.rival; if (!p) return; if (r.cold > 0) { r.race = null; return; } /* nobody lives there any more */ const T = home(s), seen = s.story.seen, c = s.story.chapter, trial = inTrial(s);
    if (s.t % YEAR === 0) r.luck = .7 + roll(s) * .6; r.people += R.grows / s.pace * r.luck; if (s.t % 3) return;
    // Nobody evens it out: every other year those who wander about go to whoever is clearly bigger.
    if (s.t % (YEAR * 2) === 0 && standings(s)) { const by = T.people / r.people; if (by > 1.3 && homes(s, T) > T.people) { r.people--; join(s, T, 1, `{a}, from the ${p.name}, would rather live with you.`); } else if (by < .77 && T.people > 12) { r.people++; leave(s, T, 1, `Gone to live with the ${p.name}.`); } }
    if (r.race) { if (count(s, 'wonder') && greats(s).some(id => count(s, id))) { r.won[s.age] = 'us'; return over(s, 'won'); } if (s.t - r.race.from >= r.race.need && !trial) { r.won[s.age] = 'them'; return over(s, 'lost'); } }
    // Ours stood before anybody spoke of a race: then they only come to look.
    if (!r.race && !r.won[s.age] && !trial && p.met && c >= RIVAL[s.age].from && c < CHAPTERS[s.age].length && !s.story.event && !seen[RIVAL[s.age].tells] && stands(s)) { r.won[s.age] = 'us'; return over(s, 'won'); }
    if (s.story.event || s.story.line.length || trial || s.danger && s.danger.at - s.t < 25 || s.t < (r.next || 0)) return; const tell = (id, data) => { r.next = s.t + 150; happen(s, id, data); };
    if (s.age === 1 && !seen.r_smoke && !p.met) return s.t >= YEAR + 40 && c < 2 ? tell('r_smoke') : undefined; if (s.age === 2 && !seen.r2_name) return s.t - s.story.turned[2] > 100 ? tell('r2_name') : undefined; if (!p.met) return;
    if (s.age === 2 && c >= 2 && c < 5 && !s.danger && !seen.r2_gate && !seen.r2_away && angry(s, p) && threatenArmy(s, p)) return void (r.next = s.t + 260);
    if (roll(s) > .04) return; const id = Object.keys(TALES).find(id => EVENTS[id].age === s.age && fits(s, EVENTS[id])); if (id) tell(id, EVENTS[id].data?.(s, ask(s)));
});
const over = (s, how) => { s.rival.race = null; remember(s, how === 'won' ? `We finished our great work before the ${rival(s).name}.` : `The ${rival(s).name} finished their great work before us.`, how === 'won' ? 'star' : 'sad'); happen(s, RIVAL[s.age][how]); };
turning.push(s => { if (s.rival) { s.rival.race = null; s.rival.next = s.t + 100; } });

/* ---------- the army at the gate ---------- */

real('trustof', (s, id) => Math.round(personOf(s, id)?.opinion || 0));
const angry = (s, p) => p.opinion < 8 && !safeWith(p) && s.t - s.story.turned[2] > 700;
// They have seen our walls, and bring as many as that takes, if they have so many. That number is told, asked for and fought. Where it is not enough, they only come to look.
function threatenArmy(s, p) { const worst = [...p.memory].filter(m => m.by < 0).sort((a, b) => a.by - b.by)[0], size = clamp(.7 + p.character.might * .06, .7, .95), all = norm(s) * size * 2.1 * clamp(s.rival.people / home(s).people, .85, 1.25), power = Math.round(clamp(safety(s).now * 1.1 + 4, norm(s) * size, all)); if (safety(s).now >= power * 1.15) { happen(s, 'r2_away', { by: p.id, name: p.name }); return true; } return threaten(s, 'army', { by: p.id, name: p.name, ruler: p.ruler.name, power, size, why: worst ? `"${worst.why}": that is what they shout.` : 'They want what is in your stores.' }); }
endings.army = (s, d, n, ready) => { const p = rival(s); if (!p) return; happen(s, ready ? 'r2_away' : 'r2_gate', { ...d, k: n ? 1 : 2, size: d.size * (n ? .95 : 1.1) }); };
