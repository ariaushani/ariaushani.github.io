// Ideas: one is worked on at a time, others wait in a row behind it. Doing a thing makes the idea of it easier (an insight), and so does knowing people who have it already.
import { AGES, BUILDS, OPENS, TECHS, nowGoods } from '../data/index.js';
import { CALLINGS, binds } from '../data/callings.js';
import { SEASON, command, everySecond, kept, news, remember, source, span, sum, touch } from './core.js';
import { ideas, shut } from './town.js';
import { ask } from './ask.js';

export const INSIGHT = .3, SPREAD = .08;
export const known = (s, id) => !!s.tech.done[id];
// What this people will never learn as long as its calling binds. Nothing waits for it: what it needs itself is asked for in its place.
export const closed = (s, id) => binds(s) && !!CALLINGS[s.calling]?.ideas.includes(id);
export const needsOf = (s, id) => { const N = TECHS[id].needs, gone = n => closed(s, n) && !known(s, n); return N.some(gone) ? [...new Set(N.flatMap(n => gone(n) ? needsOf(s, n) : n))] : N; };
export const ready = (s, id) => needsOf(s, id).every(n => known(s, n));
// One of a pair of ways: taking one closes the other for good.
export const barred = (s, id) => { const x = TECHS[id].not; return x && known(s, x) ? x : null; };
// Why an idea is out of reach for good, or nothing.
export const never = (s, id) => closed(s, id) ? `Not for the ${CALLINGS[s.calling].name.toLowerCase()}` : barred(s, id) ? `You chose ${TECHS[barred(s, id)].name} instead` : '';
// What can still be learned some day: not known, and not shut out.
export const possible = (s, id) => TECHS[id].age <= s.age && !known(s, id) && !never(s, id);
// The idea that would open a building, and what an idea would open for this people.
export const opener = (s, kind) => (OPENS[kind] || []).find(i => possible(s, i)), openings = (s, id) => (TECHS[id].opens || []).filter(k => !BUILDS[k] || !shut(s, k));
export const spread = kept((s, id) => Math.min(.32, s.peoples.filter(p => p.met && p.techs?.[id] && p.opinion > -30).length * SPREAD * (1 + sum(s, 'spread'))));
export const cost = kept((s, id) => { const T = TECHS[id]; return Math.max(1, T.cost * (AGES[T.age - 1].idea || 1) * s.pace * (1 - (s.tech.insight[id] ? INSIGHT : 0)) * (1 - spread(s, id)) * Math.max(.4, 1 + sum(s, `idea@${T.branch}`)) * (T.age < s.age ? .6 ** (s.age - T.age) : 1)); });
// What an idea uses besides thought, in the goods of today: what cost books yesterday costs coin once nobody counts books any more.
const SLOW = .4; export const extras = (s, id) => nowGoods(TECHS[id].also, s.age);
export const left = (s, id) => Math.max(0, cost(s, id) - (s.tech.got[id] || 0));
// Seconds until it is known; what was thought while nobody had chosen anything counts.
export const wait = (s, id) => { const r = ideas(s).net * (s.tech.short && s.tech.now === id ? SLOW : 1); return r > 0 ? Math.max(0, left(s, id) - (s.tech.spare || 0)) / r * SEASON : Infinity; };
// The way to a far-off idea: everything still missing before it, nearest first.
export function path(s, id) { const out = [], go = i => { if (known(s, i) || out.includes(i)) return; for (const n of needsOf(s, i)) go(n); out.push(i); }; go(id); return out; }
export const choices = s => Object.keys(TECHS).filter(id => possible(s, id) && ready(s, id));

const blocked = (s, id) => { const T = TECHS[id]; if (known(s, id)) return [{ text: 'Your people know this.' }]; const no = never(s, id), x = barred(s, id); if (no) return [{ text: `${no}.`, show: x ? { tech: x } : undefined }]; if (T.age > s.age) return [{ text: 'That belongs to a later age.' }]; const far = path(s, id).find(i => TECHS[i].age > s.age || never(s, i)); return far && far !== id ? [{ text: `It needs ${TECHS[far].name}, which is closed to you.`, show: { tech: far } }] : []; };
command('learn', { can: (s, c) => blocked(s, c.tech), act: (s, c) => { const way = path(s, c.tech); if (c.after) s.tech.queue.push(...way.filter(i => !s.tech.queue.includes(i) && i !== s.tech.now)); else { const rest = s.tech.queue.filter(i => !way.includes(i)); if (s.tech.now && !way.includes(s.tech.now)) rest.unshift(s.tech.now); s.tech.queue = [...way, ...(c.only ? [] : rest)]; s.tech.now = null; } next(s); } });
command('unlearn', { can: (s, c) => s.tech.queue.includes(c.tech) || s.tech.now === c.tech ? [] : [{ text: 'It is not waiting.' }], act: (s, c) => { const gone = new Set([c.tech]); for (let more = true; more;) { more = false; for (const i of [s.tech.now, ...s.tech.queue]) if (i && !gone.has(i) && needsOf(s, i).some(n => gone.has(n))) { gone.add(i); more = true; } } s.tech.queue = s.tech.queue.filter(i => !gone.has(i)); if (gone.has(s.tech.now)) s.tech.now = null; next(s); } });
export function next(s) { while (!s.tech.now && s.tech.queue.length) { const i = s.tech.queue.shift(); if (possible(s, i) && ready(s, i)) s.tech.now = i; } touch(s); }

// Some ideas use goods as well (books, later), a little at a time. Without them people think on, only slower: nothing ever stands still for want of a book.
everySecond(30, s => {
    s.tech.queue.length && !s.tech.now && next(s); const id = s.tech.now, rate = ideas(s).net / SEASON; if (!id) { const have = s.tech.spare || 0; s.tech.spare = Math.max(have, Math.min(have + rate, ideas(s).net * 3)); return; }
    const full = cost(s, id), all = rate + (s.tech.spare || 0); let gain = Math.min(all, Math.max(0, full - (s.tech.got[id] || 0))); s.tech.spare = all - gain; const store = s.towns[0].goods, also = Object.entries(extras(s, id)); s.tech.short = also.find(([g, n]) => (store[g] || 0) < n * gain / full)?.[0] || null;
    if (s.tech.short) gain *= SLOW; else for (const [g, n] of also) store[g] -= n * gain / full;
    s.tech.got[id] = (s.tech.got[id] || 0) + gain; if (s.tech.got[id] >= full) learn(s, id);
});
everySecond(31, s => { if (s.t % 4) return; for (const id in TECHS) { const T = TECHS[id]; if (T.age !== s.age || !T.insight || s.tech.insight[id] || !possible(s, id)) continue; if (T.insight.is(s, ask(s))) { s.tech.insight[id] = s.t; news(s, { type: 'insight', tech: id }); touch(s); } } });
export function learn(s, id, how) {
    if (known(s, id)) return; const T = TECHS[id]; s.tech.done[id] = s.t; delete s.tech.got[id]; if (s.tech.now === id) s.tech.now = null; s.tech.queue = s.tech.queue.filter(i => i !== id); for (const k of T.opens || []) s.open[k] = true; for (const f of T.flags || []) s.flags[f] = true; if (T.shows) for (const p of s.towns[0].places) if (p.kind === T.shows) p.hidden = 0;
    news(s, { type: 'learned', tech: id, how }); if (T.big) remember(s, T.knows?.(s) || T.big, 'idea'); touch(s); next(s);
}
source(s => Object.keys(s.tech.done).flatMap(id => (TECHS[id]?.does || []).map(([key, by]) => ({ key, by, why: TECHS[id].name }))));
export const learnTime = (s, id) => { const w = wait(s, id); return w === Infinity ? null : span(w); };
