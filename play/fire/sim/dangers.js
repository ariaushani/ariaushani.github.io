// Dangers that can be seen coming (data/dangers.js): told a few minutes ahead, with three things that help. Two of them are enough. What goes wrong costs something, and the player chooses what.
//   s.danger   { id, from, at, wants: [[index of the need, how much], …], … } while one is on its way
//   s.dangers  { next: the earliest time for another, seen: { id: when } }
import { BUILDS, CHAPTERS } from '../data/index.js';
import { DANGERS } from '../data/dangers.js';
import { SEASON, act, everySecond, news, remember, touch } from './core.js';
import { acts, happen, turning } from './story.js';
import { build, count, home, limit, neighbours, open, slots, working } from './town.js';
import { choices, wait } from './research.js';
import { advisers, bestOf } from './advice.js';
import { habits } from './bot.js';
import { ask, questions } from './ask.js';
import { roll, weighted } from './rng.js';

const LEAD = 170, SHORT = 95, LONG = 235, REST = 200, book = s => s.dangers ||= { next: s.t + 75, seen: {} };
questions.smoky = s => home(s).places.filter(p => working(p) && build(p).line === 'home' && neighbours(home(s), p).some(n => n.feel < 0)).length;
questions.wetfields = s => home(s).places.filter(p => working(p) && build(p).line === 'farm' && neighbours(home(s), p).some(n => n.name === 'water')).length;
questions.jobs = (s, line) => home(s).places.reduce((n, p) => n + (working(p) && build(p).line === line ? slots(s, p) : 0), 0);
// The best building for safety that could stand within a minute or so.
questions.shield = s => Object.values(BUILDS).filter(B => B.guard && B.time <= 60 && open(s, B.id) && count(s, B.id) < limit(s, B.id)).sort((a, b) => b.guard - a.guard)[0] || null;
questions.idle = s => home(s).people - home(s).places.reduce((n, p) => n + p.work, 0);
// What helps, and how far it is: [{ text, have, want, done, show }].
export const needs = (s, d = s.danger) => d.wants.map(([i, want]) => { const n = DANGERS[d.id].needs[i], have = n.have(s, ask(s), d); return { text: n.text(want, d), have: Math.min(want, Math.max(0, have)), want, done: have >= want, show: typeof n.show === 'function' ? n.show(s, ask(s)) : n.show }; });
export const ENOUGH = 2, readyFor = s => Math.min(ENOUGH, needs(s).filter(n => n.done).length);
// When it would strike if it were told now, or null when its season is too near or too far.
const strikes = (s, D) => { if (D.season === undefined) return s.t + (D.lead || LEAD); let t = Math.ceil((s.t + SHORT) / SEASON) * SEASON; while (t / SEASON % 4 !== D.season) t += SEASON; return t - s.t <= LONG ? t + 8 : null; };
// Only what can be done in time: an idea that takes longer than the danger is no help.
const timely = (s, n, d) => !n.show?.tech || s.tech.now === n.show.tech || choices(s).includes(n.show.tech) && wait(s, n.show.tech) < (d.at - s.t) * .8;
const wants = (s, D, d) => { const q = ask(s), all = D.needs.map((n, i) => [n, i]).filter(([n]) => (!n.if || n.if(s, q)) && timely(s, n, d)).map(([n, i]) => { const want = n.want(s, q, d); return [i, want, n.have(s, q, d) >= want]; }); return [...all.filter(n => !n[2]), ...all.filter(n => n[2])].slice(0, 3).sort((a, b) => a[0] - b[0]).map(([i, want]) => [i, want]); };
const trialNow = s => !!s.hold || !!CHAPTERS[s.age]?.[s.story.chapter]?.trial, fits = (s, id) => { const D = DANGERS[id], c = s.story.chapter, b = book(s); return !(s.t - b.seen[id] < 1300) && !D.only && D.age === s.age && (!D.chapter || c >= D.chapter[0] && c <= D.chapter[1]) && (!D.when || D.when(s, ask(s))) && strikes(s, D) !== null; };
// Tells one. Whatever is ready already is fine, but at least one thing must be left to do, or there is nothing to see coming.
export function threaten(s, id, data = {}) { const D = DANGERS[id], d = { id, from: s.t, at: strikes(s, D) ?? s.t + LEAD, ...data }; d.wants = wants(s, D, d); if (d.wants.length < 3) return false; if (!D.only && needs(s, d).filter(n => n.done).length >= ENOUGH) return false; s.danger = d; book(s).seen[id] = s.t; news(s, { type: 'danger', danger: id }); happen(s, 'danger_comes', { ...d }); touch(s); return true; }
// A danger that ends in its own way: endings.army = (s, d, ready) => …, and what else happens when one is over: fn(s, D, held)
export const endings = {}, aftermath = [];
everySecond(46, s => {
    if (!(s.age in { 1: 1, 2: 1 }) || s.over) return; const d = s.danger, b = book(s);
    if (d) {
        if (s.t < d.at || s.story.event) return; const n = readyFor(s); d.kept = needs(s).filter(x => x.done && x.show?.good).map(x => [x.show.good, x.want]); s.danger = null; b.next = s.t + REST + Math.round(roll(s) * 90); touch(s); if (endings[d.id]) return endings[d.id](s, d, n);
        const D = DANGERS[d.id]; s.tally[n >= ENOUGH ? 'held' : 'hurt'] = (s.tally[n >= ENOUGH ? 'held' : 'hurt'] || 0) + 1; remember(s, n >= ENOUGH ? D.held.title + '. We were ready.' : `${D.hurt.title}. We were not ready.`, D.icon); for (const f of aftermath) f(s, D, n >= ENOUGH); return happen(s, n >= ENOUGH ? 'danger_held' : 'danger_hurt', { ...d, k: n ? 1 : 2 });
    }
    if (s.t % 5 || s.t < b.next || s.story.event || trialNow(s)) return; const first = s.age === 1 && !b.seen.wolves && s.t < SEASON * 4;
    const all = first ? ['wolves'] : Object.keys(DANGERS); const list = all.filter(id => fits(s, id)); if (!list.length) return; const id = weighted(s, list, id => b.seen[id] === undefined ? 1 : .12 * Math.min(1, (s.t - b.seen[id]) / 1400)); if (!threaten(s, id)) b.next = s.t + 20;
});
turning.push(s => { s.danger = null; book(s).next = s.t + 260; });

/* ---------- what is broken ---------- */

const breakable = (s, homes) => home(s).places.filter(p => working(p) && !p.next && !p.hidden && !build(p).wild && !['hearth', 'wonder', 'vein'].includes(build(p).line) && (!homes || build(p).line === 'home')), chosen = (s, e) => { const list = breakable(s, e.homes); return list.length ? list : e.homes ? breakable(s) : []; };
// One building or more is damaged: it stands still until the builders have mended it, which costs nothing but time.
acts.broken = { do(s, e) { for (let n = e.n || 1; n > 0; n--) { const list = chosen(s, e); if (!list.length) return; const p = list[Math.floor(roll(s) * list.length)]; p.built = .4; p.broken = true; p.work = 0; } touch(s); }, says: (s, e) => { const n = Math.min(e.n || 1, chosen(s, e).length); return n ? `${n === 1 ? 'One building has' : `${n} buildings have`} to be mended` : ''; } };

/* ---------- advice ---------- */

advisers.push((s, T, add) => { const d = s.danger; if (!d) return; const open = needs(s).filter(n => !n.done), left = d.at - s.t; if (readyFor(s) < ENOUGH && left < 70 && open.length) add(1, 'danger', `${DANGERS[d.id].name}: soon, and you are not ready.`, { why: `${open[0].text}.`, do: { label: 'Show me', show: open[0].show } }); });
// The newcomer who does what the page says goes through what helps, one after the other.
habits.push(s => {
    const d = s.danger; if (!d) return false; for (const { show, done, want } of needs(s)) { if (done || !show) continue; if (show.tech) { if (s.tech.now !== show.tech && !s.tech.queue.includes(show.tech) && act(s, { do: 'learn', tech: show.tech }).ok) return true; } else if (show.good) s.wants[show.good] = Math.max(s.wants[show.good] || 0, want); else { const kind = show.build || show.line && bestOf(s, show.line); if (kind && !home(s).places.some(p => p.built < 1 && p.kind === kind) && act(s, { do: 'build', kind }).ok) return true; } } return false;
});
