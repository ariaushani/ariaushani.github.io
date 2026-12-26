// Ideas: one is worked on at a time, others wait in a row behind it. Doing a thing makes the idea of it easier (an insight), and so does knowing people who have it already.
import { AGES, TECHS, nowGoods } from '../data/index.js';
import { SEASON, command, everySecond, kept, news, remember, source, span, sum, touch } from './core.js';
import { ideas } from './town.js';
import { ask } from './ask.js';

export const INSIGHT = .3, SPREAD = .08;
export const known = (s, id) => !!s.tech.done[id];
export const ready = (s, id) => TECHS[id].needs.every(n => known(s, n));
// One of a pair of ways: taking one closes the other for good.
export const barred = (s, id) => { const x = TECHS[id].not; return x && known(s, x) ? x : null; };
export const spread = kept((s, id) => Math.min(.32, s.peoples.filter(p => p.met && p.techs?.[id] && p.opinion > -30).length * SPREAD * (1 + sum(s, 'spread'))));
export const cost = kept((s, id) => { const T = TECHS[id]; return Math.max(1, T.cost * (AGES[T.age - 1].idea || 1) * s.pace * (1 - (s.tech.insight[id] ? INSIGHT : 0)) * (1 - spread(s, id)) * Math.max(.4, 1 + sum(s, `idea@${T.branch}`)) * (T.age < s.age ? .6 ** (s.age - T.age) : 1)); });
// What an idea uses besides thought, in the goods of today: what cost books yesterday costs coin once nobody counts books any more.
const SLOW = .4; export const extras = (s, id) => nowGoods(TECHS[id].also, s.age);
export const left = (s, id) => Math.max(0, cost(s, id) - (s.tech.got[id] || 0));
// Seconds until it is known; what was thought while nobody had chosen anything counts.
export const wait = (s, id) => { const r = ideas(s).net * (s.tech.short && s.tech.now === id ? SLOW : 1); return r > 0 ? Math.max(0, left(s, id) - (s.tech.spare || 0)) / r * SEASON : Infinity; };
// The way to a far-off idea: everything still missing before it, nearest first.
export function path(s, id) { const out = [], go = i => { if (known(s, i) || out.includes(i)) return; for (const n of TECHS[i].needs) go(n); out.push(i); }; go(id); return out; }
export const canLearn = (s, id) => TECHS[id].age <= s.age && !known(s, id) && !barred(s, id);
export const choices = s => Object.keys(TECHS).filter(id => canLearn(s, id) && ready(s, id));

const blocked = (s, id) => { const T = TECHS[id]; if (known(s, id)) return [{ text: 'Your people know this.' }]; const x = barred(s, id); if (x) return [{ text: `You chose ${TECHS[x].name} instead.`, show: { tech: x } }]; if (T.age > s.age) return [{ text: 'That belongs to a later age.' }]; const far = path(s, id).find(i => TECHS[i].age > s.age || barred(s, i)); return far && far !== id ? [{ text: `It needs ${TECHS[far].name}, which is closed to you.`, show: { tech: far } }] : []; };
command('learn', { can: (s, c) => blocked(s, c.tech), act: (s, c) => { const way = path(s, c.tech); if (c.after) s.tech.queue.push(...way.filter(i => !s.tech.queue.includes(i) && i !== s.tech.now)); else { const rest = s.tech.queue.filter(i => !way.includes(i)); if (s.tech.now && !way.includes(s.tech.now)) rest.unshift(s.tech.now); s.tech.queue = [...way, ...(c.only ? [] : rest)]; s.tech.now = null; } next(s); } });
command('unlearn', { can: (s, c) => s.tech.queue.includes(c.tech) || s.tech.now === c.tech ? [] : [{ text: 'It is not waiting.' }], act: (s, c) => { const gone = new Set([c.tech]); for (let more = true; more;) { more = false; for (const i of [s.tech.now, ...s.tech.queue]) if (i && !gone.has(i) && TECHS[i].needs.some(n => gone.has(n))) { gone.add(i); more = true; } } s.tech.queue = s.tech.queue.filter(i => !gone.has(i)); if (gone.has(s.tech.now)) s.tech.now = null; next(s); } });
function next(s) { while (!s.tech.now && s.tech.queue.length) { const i = s.tech.queue.shift(); if (canLearn(s, i) && ready(s, i)) s.tech.now = i; } touch(s); }

// Some ideas use goods as well (books, later), a little at a time. Without them people think on, only slower: nothing ever stands still for want of a book.
everySecond(30, s => {
    s.tech.queue.length && !s.tech.now && next(s); const id = s.tech.now, rate = ideas(s).net / SEASON; if (!id) { s.tech.spare = Math.min((s.tech.spare || 0) + rate, ideas(s).net * 3); return; }
    let gain = rate + (s.tech.spare || 0); s.tech.spare = 0; const full = cost(s, id), store = s.towns[0].goods, also = Object.entries(extras(s, id)); s.tech.short = also.find(([g, n]) => (store[g] || 0) < n * gain / full)?.[0] || null;
    if (s.tech.short) gain *= SLOW; else for (const [g, n] of also) store[g] -= n * gain / full;
    s.tech.got[id] = (s.tech.got[id] || 0) + gain; if (s.tech.got[id] >= full) learn(s, id);
});
everySecond(31, s => { if (s.t % 4) return; for (const id in TECHS) { const T = TECHS[id]; if (T.age !== s.age || !T.insight || s.tech.insight[id] || known(s, id)) continue; if (T.insight.is(s, ask(s))) { s.tech.insight[id] = s.t; news(s, { type: 'insight', tech: id }); touch(s); } } });
export function learn(s, id, how) {
    if (known(s, id)) return; const T = TECHS[id]; s.tech.done[id] = s.t; delete s.tech.got[id]; if (s.tech.now === id) s.tech.now = null; s.tech.queue = s.tech.queue.filter(i => i !== id); for (const k of T.opens || []) s.open[k] = true; for (const f of T.flags || []) s.flags[f] = true; if (T.shows) for (const p of s.towns[0].places) if (p.kind === T.shows) p.hidden = 0;
    news(s, { type: 'learned', tech: id, how }); if (T.big) remember(s, T.big, 'idea'); touch(s); next(s);
}
source(s => Object.keys(s.tech.done).flatMap(id => (TECHS[id]?.does || []).map(([key, by]) => ({ key, by, why: TECHS[id].name }))));
export const insightLeft = (s, id) => { const I = TECHS[id].insight; return I && !s.tech.insight[id] ? { text: I.text, saves: Math.round(INSIGHT * 100) } : null; };
export const learnTime = (s, id) => { const w = wait(s, id); return w === Infinity ? null : span(w); };
