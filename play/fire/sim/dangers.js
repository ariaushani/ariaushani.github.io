// Dangers that can be seen coming (data/dangers.js): told a few minutes ahead, with three things that help. Two of them are enough. What goes wrong costs something, and the player chooses what.
//   s.danger   { id, from, at, wants: [[index of the need, how much], …], … } while one is on its way
//   s.dangers  { next: the earliest time for another, seen: { id: when } }
import { BUILDS } from '../data/index.js';
import { here } from './words.js';
import { deals } from './trade.js';
import { DANGERS, used } from '../data/dangers.js';
import { SEASON, act, can, command, everySecond, kept, news, remember, sum, touch } from './core.js';
import { acts, apply, fits, happen, inTrial, tell, turning } from './story.js';
import { assign, build, buildTime, crews, free, home, most, neighbours, shut, sites, slots, working } from './town.js';
import { choices, wait } from './research.js';
import { bestOf, wayTo } from './advice.js';
import { ways } from './war.js';
import { habits, keepers } from './bot.js';
import { ask, questions } from './ask.js';
import { pick, roll, weighted } from './rng.js';
import { inRing, spared } from './homelands.js';

const LEAD = 150, SHORT = 95, LONG = 190, REST = 200, book = s => s.dangers ||= { next: s.t + 75, seen: {} };
questions.smoky = s => home(s).places.filter(p => working(p) && build(p).line === 'home' && neighbours(home(s), p).some(n => n.feel < 0)).length;
questions.wetfields = s => home(s).places.filter(p => working(p) && build(p).line === 'farm' && neighbours(home(s), p).some(n => n.water)).length;
questions.jobs = (s, line) => home(s).places.reduce((n, p) => n + (working(p) && build(p).line === line ? slots(s, p) : 0), 0);
// The building that raises safety most and could stand within a minute or so: { by, show }.
questions.shield = kept(s => ways(s).find(w => BUILDS[w.show.build]?.time <= 60) || null);
questions.idle = s => free(home(s));
questions.most = s => most(s, home(s));
// Those who left their work to stand guard: T.guard { n, since }. It takes them a while to be ready, and they come back when it is over.
export const GUARD = 60; questions.guard = s => { const g = home(s).guard; return g ? Math.floor(g.n * Math.min(1, (s.t - g.since) / GUARD)) : 0; };
const posts = s => s.danger && needs(s).find(n => n.show?.guard), away = (s, guard) => { const T = home(s); T.guard = guard; assign(s, T); };
command('guard', { can: s => posts(s) ? [] : [{ text: 'Nobody has to stand guard now.' }], act: s => { const n = posts(s).want, on = !home(s).guard; away(s, on ? { n, since: s.t } : null); news(s, { type: 'after', text: on ? `${n} people leave their work, until it is over.` : 'They go back to work.', tells: [] }); } });
// What helps, and how far it is: [{ text, have, want, done, good, show }].
const has = (n, s, q, d) => n.good ? q.good(n.good) : n.tech ? q.has(n.tech) : n.have(s, q, d), seeAt = (n, s, q) => n.good ? { good: n.good } : n.tech ? { tech: n.tech } : typeof n.show === 'function' ? n.show(s, q) : n.show;
export const needs = (s, d = s.danger) => { const q = ask(s); return d.wants.map(([i, want]) => { const n = DANGERS[d.id].needs[i], have = has(n, s, q, d); return { text: here(s, n.text(want, d)), have: Math.min(want, Math.max(0, have)), want, done: have >= want, good: n.good, show: seeAt(n, s, q) }; }); };
// Two of three things are enough; for some, one.
export const enough = s => 2 + sum(s, 'enough'), readyFor = (s, all = needs(s)) => DANGERS[s.danger.id].enough?.(s, ask(s), s.danger) ? enough(s) : Math.min(enough(s), all.filter(n => n.done).length);
// Whoever has a night watch out for the next one is ready whatever comes; it is told all the same.
const least = s => Math.max(1, enough(s));
// When it would strike if it were told now, or null when its season is too near or too far.
const strikes = (s, D) => { if (D.season === undefined) return s.t + (D.lead || (s.age === 1 ? 100 : LEAD)); let t = Math.ceil((s.t + SHORT) / SEASON) * SEASON; while (t / SEASON % 4 !== D.season) t += SEASON; return t - s.t <= (s.age === 1 ? 150 : LONG) ? t + 8 : null; };
// Only what can be done in time: an idea that takes longer than the danger is no help.
const timely = (s, n, d) => !n.tech || s.tech.now === n.tech || choices(s).includes(n.tech) && wait(s, n.tech) < (d.at - s.t) * .8;
// And only what this people can have: no building, or line of buildings, that is shut to it.
const theirs = (s, { show: w }) => !(w?.build && shut(s, w.build)) && !(w?.line && Object.values(BUILDS).every(b => b.line !== w.line || b.wild || b.age > s.age || shut(s, b.id)));
// And only what can stand in time, with the stores, the builders and the ground there are.
const inTime = (s, want, have, w, d) => {
    if (w?.tab === 'trade') return !!deals(s, { n: 1 })[0]?.ok; if (!w?.build && !w?.line) return true; const T = home(s), kind = w.build || bestOf(s, w.line); if (!kind || shut(s, kind)) return false; const time = s.t + buildTime(s, kind) * Math.ceil((w.build ? want - have : 1) / crews(s));
    const why = can(s, wayTo(s, T, kind).cmd).why; return why.every(x => x.wait) && time + why.reduce((n, x) => Math.max(n, x.wait), 0) < d.from + (d.at - d.from) * .85;
};
// Where too little would be left to do, what is there already is asked for once more, and a quarter on top of it: goods, as far as they fit into the stores, and homes.
const harder = (s, q, D, all) => { const n = D.only ? 0 : 4 - least(s) - all.filter(x => !x[2]).length; let left = n; return n <= 0 ? all : all.map(x => { const N = D.needs[x[0]], have = q[N.good ? 'good' : 'homes'](N.good), want = Math.ceil(N.good ? have * 1.25 + 4 : have + 2); if (!x[2] || left <= 0 || !(N.good ? want <= q.room(N.good) * .92 : N.show?.line === 'home' && N.text(1).includes('omes for'))) return x; left--; return [x[0], want, false]; }); };
const wants = (s, D, d) => { const q = ask(s), all = harder(s, q, D, D.needs.map((n, i) => [n, i]).filter(([n]) => (!n.if || n.if(s, q)) && theirs(s, n) && timely(s, n, d)).map(([n, i]) => { const want = n.want(s, q, d); return [i, want, has(n, s, q, d) >= want]; })).filter(([i, want, done]) => done || D.only || inTime(s, want, has(D.needs[i], s, q, d), seeAt(D.needs[i], s, q), d)); return [...all.filter(n => !n[2]), ...all.filter(n => n[2])].sort((a, b) => !!D.needs[b[0]].must - !!D.needs[a[0]].must).slice(0, 3).sort((a, b) => a[0] - b[0]).map(([i, want]) => [i, want]); };
const canCome = (s, id) => { const D = DANGERS[id]; return D.age === s.age && !D.only && !(s.t - book(s).seen[id] < 1300) && fits(s, D) && strikes(s, D) !== null; };
// Tells one. Whatever is ready already is fine, but at least one thing must be left to do, or there is nothing to see coming.
export function threaten(s, id, data = {}) { const D = DANGERS[id], d = { id, from: s.t, at: strikes(s, D), ...data }; d.wants = wants(s, D, d); if (d.wants.length < 3) return false; if (!D.only && needs(s, d).filter(n => n.done).length >= least(s)) return false; s.danger = d; book(s).seen[id] = s.t; news(s, { type: 'danger' }); touch(s); return true; }
// A danger that ends in its own way: endings.army = (s, d, n, ready) => …, and what else happens when one is over: fn(s, D, held)
export const endings = {}, aftermath = [];
everySecond(46, s => {
    if (s.over) return; const d = s.danger, b = book(s);
    if (d) {
        if (s.t < d.at || s.story.event) return; const all = needs(s), n = readyFor(s, all), ready = n >= enough(s), how = ready ? 'held' : 'hurt'; d.kept = all.filter(x => x.done && x.good).map(x => [x.good, x.want]); s.danger = null; if (home(s).guard) away(s, null); b.next = s.t + REST + Math.round(roll(s) * 90); touch(s); s.tally.dangers = (s.tally.dangers || 0) + 1; if (ready) s.tally.held = (s.tally.held || 0) + 1; const D = here(s, DANGERS[d.id]); for (const f of aftermath) f(s, { ...D, id: d.id }, ready); if (endings[d.id]) return endings[d.id](s, d, n, ready);
        remember(s, `${D[how].title}. We were ${ready ? '' : 'not '}ready.`, D.icon); if (!ready) return happen(s, 'danger_hurt', { ...d, k: n ? 1 : 2 });
        const { title, text, does } = D.held; apply(s, [...does, ...used(d)]); return news(s, { type: 'held', icon: D.icon, title, text, tells: tell(s, does), cost: tell(s, used(d)) });
    }
    if (s.t % 5 || s.t < b.next || s.story.event || inTrial(s)) return; const first = s.age === 1 && !b.seen.wolves && s.t < SEASON * 4;
    const list = (first ? ['wolves'] : Object.keys(DANGERS)).filter(id => canCome(s, id)); if (!list.length) return; const id = weighted(s, list, id => b.seen[id] === undefined ? 1 : .12); if (!threaten(s, id)) b.next = s.t + 20;
});
turning.push(s => { s.danger = null; home(s).guard = null; book(s).next = s.t + 260; });

/* ---------- what is broken ---------- */

const breakable = (s, homes) => home(s).places.filter(p => working(p) && !p.next && !p.hidden && !build(p).wild && !['hearth', 'wonder', 'vein'].includes(build(p).line) && (!homes || build(p).line === 'home')), chosen = (s, e) => { if (s.flags.unbroken) return []; const list = breakable(s, e.homes); return list.length ? list : e.homes ? breakable(s) : []; };
// One building or more is damaged: it stands still until the builders have mended it, which costs nothing but time.
acts.broken = { do(s, e) { for (let n = e.n || 1; n > 0; n--) { const list = chosen(s, e); if (!list.length) return; const p = pick(s, list); if (inRing(s, p)) { spared(s, p); continue; } p.built = .4; p.broken = true; p.work = 0; } touch(s); }, says: (s, e) => { const all = chosen(s, e), n = Math.min(e.n || 1, all.length); if (all.some(p => inRing(s, p))) return all.every(p => inRing(s, p)) ? '' : `${n === 1 ? 'One building breaks' : `${n} buildings break`}, unless the ring of posts holds`; return n ? `${n === 1 ? 'One building has' : `${n} buildings have`} to be mended` : ''; } };

// The newcomer who does what the page says goes through what helps, one after the other.
habits.push(s => {
    const d = s.danger; if (!d) return false; for (const { good, show, done, want } of needs(s)) { if (done || !show) continue; if (show.guard) { if (!home(s).guard && d.at - s.t < 80 && act(s, { do: 'guard' }).ok) return true; } else if (show.tech) { if (s.tech.now !== show.tech && !s.tech.queue.includes(show.tech) && act(s, { do: 'learn', tech: show.tech }).ok) return true; } else if (good) s.wants[good] = Math.max(s.wants[good] || 0, want); else { const kind = show.build || show.line && bestOf(s, show.line); if (kind && !sites(home(s)).some(p => (p.next || p).kind === kind) && act(s, wayTo(s, home(s), kind).cmd).ok) return true; } } return false;
});
keepers.push(s => { const all = s.danger ? needs(s) : [], keep = {}; if (all.filter(n => n.done && !n.good).length < enough(s)) for (const n of all) if (n.good) keep[n.good] = n.want; return keep; });
