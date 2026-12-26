// One people beside us through the first two ages: it grows as we grow, races us for the great works, and remembers. What it says and asks is in data/rival.js.
//   s.rival   { id, people: as many as they are, in our own workers, luck: how good this year is for them, race: { from, need } while both build a great work, won: { age: 'us' | 'them' } }
import { BUILDS, CHAPTERS, PEOPLE, TECHS } from '../data/index.js';
import { YEAR, clamp, everySecond, news, remember, season, touch } from './core.js';
import { acts, happen, turning } from './story.js';
import { ask, real } from './ask.js';
import { build, costOf, count, home, open } from './town.js';
import { choices, known, path } from './research.js';
import { meet, personOf, remind, tune } from './peoples.js';
import { norm, safety } from './war.js';
import { aftermath, endings, threaten } from './dangers.js';
import { roll } from './rng.js';

const LAST = 2, RATE = [0, 20 / 3000, 24 / 4000], RACE = [0, 620, 900];     // people a second when all is even, and how long their great work takes
// Who it is: the people that settled nearest to us. A saved game from before there was a rival gets one here.
export function rival(s) { if (!s.rival) { const p = s.peoples[0]; if (!p) return null; s.rival = { id: p.id, people: Math.max(7, home(s).people * .95), luck: 1, race: null, won: {} }; } const p = personOf(s, s.rival.id); return p?.alive ? p : null; }
// What the page shows: who, how many, and how far the great works are. Null before anyone has seen their smoke, and after the second age.
export function standings(s) { const r = s.rival, p = s.age <= LAST && r && (s.story.seen.r_smoke || p0(s)) ? rival(s) : null; if (!p) return null; const k = PEOPLE[s.age - 1]; return { p, theirs: Math.round(r.people) * k, ours: home(s).people * k, race: r.race ? { theirs: clamp((s.t - r.race.from) / r.race.need, 0, .99), ours: ourWork(s) } : null, won: r.won }; }
const p0 = s => personOf(s, s.rival.id)?.met;
const greats = s => Object.keys(BUILDS).filter(id => BUILDS[id].line === 'wonder' && BUILDS[id].age === s.age);
// How far our own great work is: knowing how, having what it takes, building it.
export function ourWork(s) {
    const T = home(s); let best = 0; for (const id of greats(s)) { const p = T.places.find(p => p.kind === id), tech = Object.keys(TECHS).find(t => TECHS[t].opens?.includes(id)); if (p) { best = Math.max(best, p.built >= 1 ? 1 : .55 + .45 * p.built); continue; } if (!open(s, id)) { const way = tech ? path(s, tech).length : 1; best = Math.max(best, .25 / (1 + way)); continue; } const c = Object.entries(costOf(s, id)); best = Math.max(best, .25 + .3 * c.reduce((n, [g, v]) => n + Math.min(1, (T.goods[g] || 0) / v), 0) / Math.max(1, c.length)); } return best;
}

/* ---------- what an answer can do to them ---------- */

acts.rival = { do: (s, e) => { const p = rival(s); if (p) { remind(s, p, e.by, e.why); tune(s, p); } }, says: (s, e) => `${e.by > 0 ? '+' : '−'}${Math.abs(e.by)} trust with the ${rival(s)?.name || 'others'}` };
acts.theirs = { do: (s, e) => { if (s.rival) s.rival.people = Math.max(4, s.rival.people + e.by); }, says: () => '' };
acts.meetrival = { do: s => { const p = rival(s); if (p) meet(s, p); }, says: () => '' };
acts.race = { do: (s, e) => { if (!s.rival) return; s.rival.race = { from: s.t, need: Math.round(RACE[s.age] * s.pace * (.9 + roll(s) * .25) * (1 + (e.slow || 0))) }; touch(s); }, says: () => '' };
acts.raceover = { do: s => { if (s.rival) s.rival.race = null; }, says: () => '' };

/* ---------- how they grow ---------- */

aftermath.push((s, D, ready) => { const r = s.rival, p = r && rival(s); if (!p || !standings(s) || D.only || roll(s) < .35) return; const n = 1 + (roll(s) < .4 ? 1 : 0); r.people = Math.max(4, r.people - n); if (ready) news(s, { type: 'tale', icon: 'peoples', text: `${D.name[0].toUpperCase()}${D.name.slice(1)} did not spare the ${p.name} either: ${n * PEOPLE[s.age - 1]} fewer.`, long: true }); });
// What they ask for, in the order of the story. Each once; when(s, q) says if it fits now.
const gapOk = s => Math.abs(s.rival.people - home(s).people) < 5, TOLD = {
    1: [['r_wager', 2, 4, s => gapOk(s)], ['r_ground', 2, 3, (s, q) => q.at('hunt') > 0], ['r_hungry', 2, 5, s => season(s) === 3 && home(s).goods.food > 15], ['r_teach', 2, 5, s => !!lesson(s)], ['r_child', 3, 5, () => true]],
    2: [['r2_copper', 1, 3, (s, q) => q.count('coppermine') > 0], ['r2_border', 1, 4, (s, q) => q.count('farm') > 2], ['r2_scribe', 3, 5, (s, q) => q.count('scribes') > 0]]
};
// Something they know and we could learn next.
const lesson = s => choices(s).filter(id => TECHS[id].age === s.age && !TECHS[id].not && s.tech.now !== id).sort((a, b) => TECHS[a].cost - TECHS[b].cost)[1];
everySecond(47, s => {
    if (s.age > LAST || s.over) return; const p = rival(s), r = s.rival; if (!p) return; const T = home(s), q = ask(s), seen = s.story.seen, c = s.story.chapter, trial = CHAPTERS[s.age][c]?.trial;
    if (s.t % YEAR === 0) r.luck = .7 + roll(s) * .6; r.people += RATE[s.age] / s.pace * r.luck * clamp(1 + (T.people - r.people) * .16, .3, 4); if (s.t % 3) return;
    if (r.race) { if (count(s, 'wonder') && greats(s).some(id => count(s, id))) { r.won[s.age] = 'us'; return over(s, 'won'); } if (s.t - r.race.from >= r.race.need && !trial) { r.won[s.age] = 'them'; return over(s, 'lost'); } }
    if (s.story.event || s.story.line.length || s.hold || trial || s.danger && s.danger.at - s.t < 25 || s.t < (r.next || 0)) return; const tell = (id, data) => { r.next = s.t + 150; happen(s, id, data); };
    if (s.age === 1 && !seen.r_smoke && !p.met) return s.t >= YEAR + 40 && c < 2 ? tell('r_smoke') : undefined; if (s.age === 2 && !seen.r2_name) return s.t - s.story.turned[2] > 100 ? tell('r2_name') : undefined; if (!p.met) return;
    if (s.age === 2 && c >= 2 && c < 5 && !s.danger && !seen.r2_gate && !seen.r2_away && angry(s, p) && threatenArmy(s, p)) return void (r.next = s.t + 260);
    if (roll(s) > .04) return; for (const [id, from, to, when] of TOLD[s.age]) if (!seen[id] && c >= from && c <= to && when(s, q)) return tell(id, id === 'r_teach' ? { tech: lesson(s), name: TECHS[lesson(s)].name } : {});
});
const over = (s, how) => { const id = `r${s.age > 1 ? s.age : ''}_race_${how}`; s.rival.race = null; remember(s, how === 'won' ? `We finished our great work before the ${rival(s).name}.` : `The ${rival(s).name} finished their great work before us.`, how === 'won' ? 'star' : 'sad'); happen(s, id); };
turning.push(s => { if (s.rival) { s.rival.race = null; s.rival.next = s.t + 100; s.rival.people = clamp(s.rival.people, home(s).people - 4, home(s).people + 4); } });

/* ---------- the army at the gate ---------- */

real('trustof', (s, id) => Math.round(personOf(s, id)?.opinion || 0));
const angry = (s, p) => p.opinion < 8 && !p.treaties.alliance && !p.treaties.peace && s.t - s.story.turned[2] > 700;
function threatenArmy(s, p) { const worst = [...p.memory].filter(m => m.by < 0).sort((a, b) => a.by - b.by)[0], size = clamp(.7 + p.character.might * .06, .7, .95), power = Math.max(Math.round(safety(s).now * 1.1 + 4), Math.round(norm(s) * size)); return threaten(s, 'army', { name: p.name, ruler: p.ruler.name, power, size, why: worst ? `"${worst.why}": that is what they shout.` : 'They want what is in your stores.' }); }
endings.army = (s, d, n) => { const p = rival(s); if (!p) return; happen(s, n >= 2 || safety(s).now >= d.power * 1.15 ? 'r2_away' : 'r2_gate', { ...d, k: n ? 1 : 2, size: d.size * (n ? .95 : 1.1) }); };
void build; void known;
