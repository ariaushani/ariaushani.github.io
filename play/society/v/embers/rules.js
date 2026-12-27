// Embers: a few embers, four hearths, never enough. How high a hearth burns IS how its part of society is doing (s.d). Everything in running time.
import { BLOWS, change, ease, fall, mark, note, roll, tag, year } from '../../core/society.js';
import { CRISES } from '../../core/words.js';
import { person } from '../../core/people.js';
import { AGAIN, BESIDE, BURN, CALLS, DROWNED, ERA, HEARTHS, ORDER, PULLS, TAUGHT, UNHEARD, UNMET, WAYS, WHISPERS, WISHES } from './words.js';

// The nature of each hearth: seconds until it has warmed up (up) and cooled down (down).
export const NATURE = { economy: { up: 46, down: 230 }, military: { up: 17, down: 110 }, people: { up: 26, down: 145 }, belief: { up: 30, down: 165 } };
// heat: what one ember gives, by era; need: what a larger society uses up; pull: how hard a weak hearth pulls on others.
export const TUNE = { heat: [.84, .68, .58], need: [5, 11, 18], pull: .3, from: 40, wood: .02, every: [19, 14, 10], wait: 16, cost: [12, 17, 24], last: 10, scar: 10, bare: [1, .74, .54] };
const ACROSS = 7, NEXT = 5, HAND = 4, WAY = .2, ASH = 28, PATIENCE = 78, KEPT = 42, BORROW = 20, OFFER = 30;
// What can be burnt is something else in the second life.
export const burning = (s, k) => s.falls ? { ...BURN[k], ...AGAIN[k] } : BURN[k];
const near = (a, b) => BESIDE.some(p => p.includes(a) && p.includes(b));

/* ---------- reading the state: also for the page ---------- */

export const at = (s, k) => s.x.e.filter(e => e.at === k);
export const count = (s, k) => at(s, k).length;
export const hand = s => at(s, 'hand').sort((a, b) => b.h - a.h);
export const coming = (s, k) => s.x.e.filter(e => e.at === 'run' && e.to === k).length;
export const size = e => e.h > .62 ? 2 : e.h > .24 ? 1 : 0;       // large, middle, small: a small one does not survive a way
export const level = v => v < 14 ? 0 : v < 32 ? 1 : v < 56 ? 2 : v < 78 ? 3 : 4;
export const FLAME = ['almost out', 'low', 'steady', 'bright', 'high'];
export const ways = s => { const c = s.crisis; if (!c) return []; return WAYS[c.id].filter(w => !(w.needs && s.x.burnt[w.needs])).map(w => ({ ...w, ...needs(s, c.id, w) })); };
// Old decisions make some ways cheaper and others dearer. why: which, in words.
function needs(s, id, w) {
    const X = s.x, y = k => X.did[k]?.y, was = (k, i) => X.did[k]?.id === i; let n = w.n, why = '';
    if (id === 'fever' && w.id === 'nurse' && was('lowriver', 'open')) { n--; why = `They shared bread in year ${y('lowriver')}, now they share the nursing.`; }
    if (id === 'thief' && w.id === 'aloud' && X.got.school) { n--; why = `Children who learnt to count in year ${X.got.school} noticed it first.`; }
    if (id === 'raiders' && w.id === 'wall') { if (X.burnt.gate) { n++; why = `You burnt the gate in year ${X.burnt.gate}.`; } if (was('strangers', 'in')) { n--; why += `${why ? ' ' : ''}Those you took in year ${y('strangers')} know these boats.`; } }
    if (id === 'raiders' && w.id === 'pay' && was('strangers', 'shut')) { n++; why = `Among them are some you left outside in year ${y('strangers')}.`; }
    if (id === 'strike' && w.id === 'pay' && X.burnt.promise) { n++; why = `They remember the promise you burnt in year ${X.burnt.promise}.`; }
    if (id === 'strike' && w.id === 'eat' && was('fever', 'lock')) { n++; why = `They have not forgotten the locked houses of year ${y('fever')}.`; }
    if (id === 'fire' && w.id === 'chain') { if (X.burnt.trees) { n++; why = `No shade since year ${X.burnt.trees}. The roofs are like straw.`; } if (X.got.well) { n--; why += `${why ? ' ' : ''}The well of year ${X.got.well} is close.`; } }
    return { n: Math.max(1, n), why };
}
export const wish = s => { const w = s.x.wish; return w ? { ...WISHES.find(o => o.id === w.id), ...w } : null; };
export const burnable = s => ORDER.length && Object.keys(BURN).filter(k => !s.x.burnt[k]);
const fill = (s, t) => t.replace(/\{y:(\w+)\}/g, (_, k) => s.x.did[k]?.y ?? s.x.years[k] ?? '').replace(/\{(\w+)\}/g, (_, k) => s.x.who[k] || k);
export const words = (s, t) => fill(s, t);
export const burnLabel = (s, k) => fill(s, burning(s, k).label);
export const paired = s => BESIDE.filter(([a, b]) => linked(s, a, b));
const linked = (s, a, b) => count(s, a) && count(s, b) && (Math.abs(s.d[a] - s.d[b]) <= 8 && Math.min(s.d[a], s.d[b]) >= 26 || s.x.keep.table && near(a, b) && a !== 'military' && b !== 'military' && a !== 'belief' && b !== 'belief');
export const warms = s => count(s, 'belief') > 0 && s.d.belief >= 50 && !s.x.burnt.promise;      // the temple lends to its two neighbours

/* ---------- moving ---------- */

const ember = (s, h = 1, old = false) => ({ i: s.x.n++, at: 'hand', h, old });
function time(s, a, b) { return Math.max(2, Math.round((a === 'hand' || b === 'hand' ? HAND : a === 'wish' || b === 'wish' ? NEXT : near(a, b) ? NEXT : ACROSS) * (s.x.keep.market ? .5 : 1))); }
function send(s, e, to) { const from = e.at; Object.assign(e, { at: 'run', from, to, all: Math.max(1, Math.round(time(s, from, to) * (e.old ? .5 : 1))) }); e.left = e.all; s.x.moves++; s.news.push({ type: 'run', i: e.i, from, to, seconds: e.all }); }
const free = (s, k) => at(s, k).filter(e => !e.lock).sort((a, b) => b.h - a.h)[0];
const goal = k => k === 'wish' ? null : HEARTHS[k].the;
const said = (s, group, k) => { const L = k ? WHISPERS[group][k] : WHISPERS[group], key = group + (k || ''), used = s.x.said[key] ||= []; const left = L.map((_, i) => i).filter(i => !used.includes(i)); if (!left.length) return null; const i = left[Math.floor(roll(s) * left.length)]; used.push(i); return L[i]; };
const whisper = (s, group, k, icon, tone) => { const t = said(s, group, k); if (t) { note(s, t, icon || (k ? HEARTHS[k].icon : 'fire'), { tone }); s.x.quiet = 9; } return t; };

const V = {
    id: 'embers', name: 'Embers', line: 'A few embers. Every hearth wants one.', how: ['Carry your embers to the four fires of the town.', 'There are never enough.'], pace: .206, wear: .35,

    start(s) {
        const r = () => roll(s), not = [], who = {}; for (const w of WISHES) { const p = person(r, { sex: w.sex, role: w.role, not }); not.push(p.name); who[w.id] = p.name; } for (const [k, o] of [['house', { sex: 'f' }], ['house2', { sex: 'f' }], ['scribe', { sex: 'm', role: 'scribe' }]]) { const p = person(r, { ...o, not }); not.push(p.name); who[k] = p.name; }
        s.x = { n: 0, e: [], who, said: {}, did: {}, years: {}, got: {}, gone: {}, burnt: {}, keep: {}, lost: [], cr: null, wish: null, ask: null, later: [], quiet: 6, lone: 0, took: 0, pull: 26, call: null, last: null, answered: 0, unheard: 0, hot: {}, cold: {}, was: {}, pairs: 0, moves: 0, orders: 0, outs: 0, bare: 0, out: {}, told: {}, since: {}, taught: {}, memo: null };
        for (let i = 0; i < 5; i++) s.x.e.push(ember(s)); Object.assign(s.d, { economy: 46, military: 26, people: 40, belief: 34 });
    },

    /* ---------- one second ---------- */

    tick(s) {
        const X = s.x, c = s.crisis; if (s.ruin || s.over) return; if (X.quiet > 0) X.quiet--;
        // Embers: on the way they burn down, at rest they grow again.
        for (const e of X.e) {
            if (e.lock && --e.lock <= 0) delete e.lock;
            if (e.at === 'ash') { if (--e.left <= 0) { e.at = 'hand'; e.h = .55; note(s, 'The ember glows again.', 'fire'); } continue; }
            if (e.at !== 'run') { const eats = e.at === 'people' && c?.phase === 'here' && !X.keep.garden && !e.old; e.h = Math.min(1, Math.max(.05, e.h + (eats ? -.013 : e.at === 'hand' ? .014 : .006))); continue; }
            if (!e.old && X.memo !== 'carry') e.h -= WAY / e.all; if (e.h <= 0) { if (X.keep.names) e.h = .05; else { Object.assign(e, { at: 'ash', left: ASH, h: 0 }); X.outs++; s.news.push({ type: 'out', i: e.i, to: e.to }); note(s, said(s, 'out') || 'An ember went out on the way.', 'fire', { tone: 'warn' }); continue; } }
            if (--e.left <= 0) { e.at = e.to; e.h = Math.max(.05, e.h); if (e.at === 'wish' && !X.wish) { e.at = 'hand'; } else s.news.push({ type: 'came', i: e.i, to: e.at }); }
        }
        // Hearths: each one by its own nature.
        const pairs = paired(s), lends = warms(s), wood = TUNE.bare[X.bare];       // bare hills: every fire burns lower
        for (const k of ORDER) {
            const E = at(s, k), n = E.length, N = NATURE[k], heat = E.reduce((t, e) => t + .6 + .4 * e.h, 0), pair = pairs.some(p => p.includes(k)), lent = lends && near(k, 'belief') && k !== 'belief';
            let to = n ? 100 * (1 - Math.exp(-TUNE.heat[s.era] * wood * heat)) + (pair ? 4 : 0) + (lent ? 5 : 0) - (k === 'people' && X.burnt.house ? TUNE.scar : 0) - (k === 'military' && X.burnt.gate ? TUNE.scar : 0) - TUNE.need[s.era] : -25;
            const quick = c?.phase === 'here' && k === 'people' ? 1.8 : 1, down = N.down * (k === 'economy' && X.burnt.trees ? .6 : 1) * (pair ? 1.6 : 1) * (lent ? 1.3 : 1) * (k === 'military' && X.keep.horn ? 2 : 1) * (X.memo === k ? 2 : 1);
            const v = s.d[k], now = Math.min(100, Math.max(0, v + (to - v) / (to > v ? N.up / quick * (v < 14 ? 2.4 : 1) : down))); s.d[k] = now;
            // What a fall is told to have come from: a hearth that was left without an ember, and since when.
            if (!n) X.since[k] ??= year(s); else if (now > 40) { if (s.toll?.[k]) for (const w in s.toll[k]) if (w.includes('left dark')) delete s.toll[k][w]; delete X.since[k]; } if (now < v && !n) { const T = (s.toll ||= {})[k] ||= {}, w = `${HEARTHS[k].the} left dark in year ${X.since[k]}`; T[w] = (T[w] || 0) + v - now; }
            X.hot[k] = n >= 3 ? (X.hot[k] || 0) + 1 : Math.max(0, Math.min(8, X.hot[k] || 0) - 1); X.cold[k] = (X.cold[k] || 0) + (s.d[k] < 32 ? 1 : 0);
        }
        // A fire that is almost out for years is the end of them. One is told in time.
        const dy = V.pace; for (const k of ORDER) { X.out[k] = s.d[k] < 14 ? (X.out[k] || 0) + dy : Math.max(0, (X.out[k] || 0) - dy * 2); if (X.out[k] >= 3 && !X.told[k]) { X.told[k] = true; if (whisper(s, 'last', k, 'warn', 'warn')) X.quiet = 9; } if (!X.out[k]) delete X.told[k]; if (X.out[k] >= TUNE.last) return fall(V, s, k); }
        // Three embers are too many for any hearth, and every hearth has its own way of showing it.
        const hot = k => X.hot[k] > 7 && count(s, k) >= 3;
        if (hot('military') && X.memo !== 'freedom') { s.m.freedom = Math.max(0, s.m.freedom - .3); X.orders++; } if (hot('economy')) s.m.fairness = Math.max(0, s.m.fairness - .3); if (hot('people')) { s.m.nature = Math.max(0, s.m.nature - .22); s.pop += .2 + s.pop * .001; } if (hot('belief')) s.d.economy = Math.max(0, s.d.economy - .16);
        for (const k of ORDER) if (X.hot[k] === 10 || X.hot[k] > 40 && X.hot[k] % 45 === 0) whisper(s, 'hot', k, null, 'warn');
        // More than five embers at work eat the wood of the hills; what rests in the hand eats nothing. Bare hills make every fire burn lower.
        const more = Math.max(0, X.e.filter(e => ORDER.includes(e.at)).length - 5); if (more) s.m.nature = Math.max(0, s.m.nature - TUNE.wood * more); const bare = s.m.nature < 14 ? 2 : s.m.nature < 30 ? 1 : 0; if (bare > X.bare && !X.said[`bare${bare}`]) { X.said[`bare${bare}`] = [1]; note(s, WHISPERS.bare[bare - 1], 'tree', { tone: 'warn' }); X.quiet = 9; } X.bare = bare;
        // Long calm warmth is felt, too.
        if (s.d.belief > 60 && count(s, 'belief') < 3) s.m.trust = Math.min(100, s.m.trust + .02); if (s.d.military > 55 && count(s, 'military') === 1) s.m.freedom = Math.min(100, s.m.freedom + .02); if (Math.max(...ORDER.map(k => s.d[k])) - Math.min(...ORDER.map(k => s.d[k])) < 22) s.m.fairness = Math.min(100, s.m.fairness + .03);
        this.temple(s); this.crisis(s); this.calls(s); this.wishes(s); this.whispers(s, pairs);
        for (const l of X.later) if (s.y >= l.y && !l.done) { l.done = true; note(s, fill(s, l.text), 'eye'); if (l.by) change(s, l.by, `what was done in year ${l.from}`); X.quiet = 9; } X.later = X.later.filter(l => !l.done);
        if (s.era > (X.era || 0)) { X.era = s.era; X.ask = `era${s.era}`; X.years[X.ask] = year(s); }
        s.looks.festival = hot('belief') || undefined; s.looks.quiet = s.looks.shut = hot('military') || undefined; s.looks.wall = hot('military') ? 2 : s.d.military > 64 ? 1 : undefined; s.looks.crowd = c?.phase === 'here' && c.id === 'strike' ? 'court' : undefined;
    },

    // A temple that is left in the dark too long fetches an ember by itself, and keeps it for a while.
    temple(s) {
        const X = s.x; if (X.keep.circle || X.memo === 'trust' || count(s, 'belief') + coming(s, 'belief')) { X.lone = 0; return; } const long = X.burnt.promise ? PATIENCE * .6 : PATIENCE; X.lone++; if (X.lone === Math.round(long * .6)) whisper(s, 'asks', null, 'spirit', 'warn'); if (X.lone < long) return;
        const from = hand(s).length ? 'hand' : ORDER.filter(k => free(s, k)).sort((a, b) => count(s, b) - count(s, a) || s.d[b] - s.d[a])[0], e = from && free(s, from); if (!e) return; send(s, e, 'belief'); e.lock = KEPT; X.moves--; X.took++; X.lone = 0; note(s, said(s, 'takes') || 'Again they have fetched an ember for the temple.', 'spirit', { tone: 'warn' }); X.quiet = 9;
    },

    /* ---------- crises: whoever has the embers there decides ---------- */

    crisis(s) {
        const X = s.x, c = s.crisis; if (!c) { if (X.cr && !X.did[X.cr.id]) this.unmet(s, X.cr.id); X.cr = null; return; } if (X.cr?.id !== c.id) X.cr = { id: c.id, full: {}, way: null, held: {} }; const R = X.cr, multi = c.id === 'highriver', W = ways(s);
        for (const w of W) if (count(s, w.at) >= w.n) R.full[w.id] ??= s.t; else delete R.full[w.id]; if (c.phase !== 'here') return;
        const choose = w => { R.held[w.id] = 0; if (!multi) R.way = w.id; ease(s, w.ease * .45); for (const t in w.tags) tag(s, t, w.tags[t]); if (Object.keys(w.by).length) change(s, w.by, `"${w.label}" in year ${year(s)}`); if (w.pop) s.pop += w.pop; note(s, fill(s, w.did), HEARTHS[w.at].icon, { tone: 'good' }); s.news.push({ type: 'way', id: w.id, at: w.at, crisis: c.id }); X.quiet = 9; X.did[c.id] = { id: multi ? 'held' : w.id, y: year(s), n: (X.did[c.id]?.n || 0) + 1 }; if (w.later) X.later.push({ from: year(s), y: s.y + w.later[0], text: w.later[1], by: w.later[2] }); if (w.look) mark(s, w.look[0], w.look[1], fill(s, w.look[2])); };
        if (!R.way || multi) { const done = W.filter(w => R.full[w.id] !== undefined && R.held[w.id] === undefined).sort((a, b) => R.full[a.id] - R.full[b.id]); if (multi) done.forEach(choose); else if (done[0]) choose(done[0]); }
        for (const w of W) if (R.held[w.id] !== undefined && R.held[w.id] < 20 && count(s, w.at) >= w.n) { R.held[w.id]++; ease(s, w.ease * .55 / 20); }
    },
    // Nobody sent an ember: the fires it struck are kicked apart.
    unmet(s, id) { const X = s.x, two = Object.entries(BLOWS[id].hurts).sort((a, b) => b[1] - a[1]).slice(0, 2).map(h => h[0]); X.did[id] = { id: 'none', y: year(s) }; note(s, UNMET[id], 'sad', { tone: 'warn' }); change(s, Object.fromEntries(two.map(k => [k, -12])), `no word from you in year ${year(s)}`); tag(s, 'hide', .5); const e = free(s, two[0]); if (e) { Object.assign(e, { at: 'ash', left: ASH, h: 0 }); s.news.push({ type: 'out', i: e.i, to: two[0] }); } X.quiet = 9; },
    // A hearth calls for one ember more. Often the cause lies in another hearth, that burns too low.
    calls(s) {
        const X = s.x, C = X.call, c = s.crisis;
        if (C) { if (count(s, C.k) >= C.n) { X.call = null; X.answered++; s.d[C.k] = Math.min(100, s.d[C.k] + 3); tag(s, 'gentle', .25); s.news.push({ type: 'answered', at: C.k }); } else if (--C.left <= 0) { X.call = null; X.unheard++; change(s, { [C.k]: -C.cost }, `an unanswered call in year ${year(s)}`); tag(s, 'gentle', -.35); s.news.push({ type: 'unheard', at: C.k }); const used = X.said[`un${C.k}`] ||= [], L = UNHEARD[C.k]; if (used.length < L.length) { note(s, L[used.length], HEARTHS[C.k].icon, { tone: 'warn' }); used.push(used.length); X.quiet = 7; } } return; }
        if (--X.pull > 0) return; if (c && (c.phase === 'here' || c.at - s.y < 3)) { X.pull = 4; return; }
        const low = ORDER.slice().sort((a, b) => s.d[a] - s.d[b])[0], v = s.d[low]; let k, list, key, from = null; X.pull = TUNE.every[s.era] + Math.floor(roll(s) * 9);
        if (v < TUNE.from) { const [to, ...L] = PULLS[low][Math.floor(roll(s) * 2)]; k = to; list = L; key = `pull${low}${to}`; from = low; } if (!list || (X.said[key] || []).length >= list.length) { const O = ORDER.filter(o => count(s, o) < 3 && o !== X.last); k = O[Math.floor(roll(s) * O.length)] || 'people'; list = CALLS[k]; key = `call${k}`; from = null; }
        if (count(s, k) >= 3) return; const used = X.said[key] ||= []; if (used.length >= list.length) return; let i = Math.floor(roll(s) * list.length); while (used.includes(i)) i = (i + 1) % list.length; used.push(i); X.last = k;
        X.call = { k, from, text: list[i], n: count(s, k) + 1, left: TUNE.wait, cost: Math.round(TUNE.cost[s.era] + (from ? (TUNE.from - v) * TUNE.pull : 0)) }; note(s, list[i], HEARTHS[k].icon, { tone: 'warn' }); s.news.push({ type: 'call', at: k, from }); X.quiet = 9;
    },
    // What earlier years have to say, at the moment when it strikes.
    struck(s, c) {
        const X = s.x, G = X.got, y = k => X.did[k]?.y, was = (k, i) => X.did[k]?.id === i, help = (by, t) => { ease(s, by); note(s, t, by > 0 ? 'check' : 'warn', { tone: by > 0 ? 'good' : 'warn' }); };
        if (c.id === 'lowriver' && G.well) help(.2, `The well of ${X.who.well} still has water.`); if (c.id === 'raiders' && G.pier) help(-.15, `They steer by the light on your pier, from year ${G.pier}.`); if (c.id === 'raiders' && was('strangers', 'shut')) help(-.12, `Some of them sat at your gate in year ${y('strangers')}.`);
        if (c.id === 'strike' && G.names) help(.15, `${X.who.names} has cut the names of dead builders too. They know it.`); if (c.id === 'strike' && was('thief', 'fill')) help(-.15, `"Pay us in grain," they say. "Without sand."`); if (c.id === 'fire' && G.kiln) help(-.15, `It began behind the kiln of ${X.who.kiln}.`);
        if (c.id === 'highriver') { if (G.dyke) help(.3, `The dyke of ${X.who.dyke} takes the first wave.`); if (G.lamp) help(.12, `They find the way uphill by the late lamp.`); if (X.burnt.trees) help(-.15, `Where the old trees stood, the bank slides away.`); if (was('thief', 'fill')) help(-.1, 'You warned them. They thought of the sand, and stayed in bed.');
            for (const k of ORDER) { const E = at(s, k); if (E.length === 1) { Object.assign(E[0], { at: 'ash', left: ASH, h: 0 }); delete E[0].lock; s.news.push({ type: 'out', i: E[0].i, to: k }); note(s, DROWNED[k], HEARTHS[k].icon, { tone: 'warn' }); } } }
    },

    /* ---------- somebody would like to borrow one ---------- */

    wishes(s) {
        const X = s.x, w = X.wish; if (!w) { const n = WISHES.find(o => s.y >= o.y && s.y < o.y + 7 && !X.got[o.id] && !X.gone[o.id]); if (n) { X.wish = { id: n.id, left: OFFER, work: 0 }; note(s, n.ask.replace(/\{n\}/g, X.who[n.id]), 'person'); s.news.push({ type: 'wish', id: n.id }); X.quiet = 7; } return; }
        const W = WISHES.find(o => o.id === w.id), t = x => x.replace(/\{n\}/g, X.who[w.id]); if (count(s, 'wish')) { if (++w.work < BORROW) return; X.got[w.id] = year(s); X.wish = null; note(s, t(W.done), 'person', { tone: 'good' }); mark(s, W.id, W.mark[0], t(W.mark[1])); if (W.by) change(s, W.by, W.label); for (const k in W.tags) tag(s, k, W.tags[k]); s.news.push({ type: 'built', id: w.id, at: W.at }); for (const e of at(s, 'wish')) { e.at = 'wish'; send(s, e, 'hand'); X.moves--; } X.quiet = 8; return; }
        if (!coming(s, 'wish') && --w.left <= 0) { X.gone[w.id] = year(s); X.wish = null; note(s, t(W.gone), 'person'); X.quiet = 8; }
    },

    whispers(s, pairs) {
        const X = s.x; for (const k of ORDER) { const l = level(s.d[k]), was = X.was[k] ?? 2; if (l === was) continue; const group = l < was ? l === 0 ? 'dark' : l === 1 ? 'cool' : null : l === 4 ? 'high' : null; if (group && X.quiet && group !== 'dark') continue; X.was[k] = l; if (group) whisper(s, group, k, null, group === 'high' ? 'good' : 'warn'); }
        const teach = (k, is) => { if (is && !X.quiet && !X.taught[k]) { X.taught[k] = true; note(s, TAUGHT[k], HEARTHS[k].icon); X.quiet = 9; } }; if (s.t > 25) { teach('economy', !count(s, 'economy') && s.d.economy > 40 && s.x.trend?.economy < 0); teach('military', !count(s, 'military') && s.d.military > 24 && s.x.trend?.military < 0); teach('belief', warms(s)); teach('people', s.crisis?.phase === 'here' && count(s, 'people')); }
        if (pairs.length && !X.quiet && !X.pairs) { X.pairs = 1; whisper(s, 'pair', null, 'fire', 'good'); }
        if (X.lost.length && !X.quiet && s.y > X.lost[0].y) { note(s, fill(s, X.lost.shift().text), 'eye'); X.quiet = 9; }
        if (s.t === 5 && !X.moves) note(s, 'The fires are burning down. Somebody has to bring them an ember.', 'fire');
    },

    /* ---------- what one can do ---------- */

    asks(s) { const id = s.x.ask; if (!id || s.ruin || s.over) return null; const E = ERA[+id.at(-1)]; return { id, title: E.title, text: E.text, still: true, picks: Object.entries(E.picks).map(([k, p]) => ({ id: `keep:${k}`, label: p.label, hint: p.hint })) }; },
    skip(s) { if (!s.x.ask) return; const E = ERA[+s.x.ask.at(-1)]; for (const p of Object.values(E.picks)) s.x.lost.push({ y: s.y + 12, text: p.lost }); s.x.ask = null; tag(s, 'broken', .5); note(s, 'Nobody chose. Everything old went into the fire.', 'fire'); },
    moves(s) {
        const q = this.asks(s); if (q) return q.picks; if (s.ruin || s.over) return []; const X = s.x, out = [], w = wish(s), name = k => k === 'wish' ? `${X.who[w.id]} (${w.label.toLowerCase()})` : goal(k);
        const H = hand(s).length; if (H) { for (const k of ORDER) out.push({ id: `send:${k}`, label: `Send an ember to ${goal(k)}`, domain: k }); if (w) out.push({ id: 'send:wish', label: `Lend an ember to ${name('wish')}` }); }
        for (const k of [...ORDER, 'wish']) if (free(s, k) && (k !== 'wish' || w)) { if (!H) for (const j of [...ORDER, 'wish']) if (j !== k && (j !== 'wish' || w)) out.push({ id: `move:${k}:${j}`, label: `Carry an ember from ${name(k)} to ${name(j)}`, domain: ORDER.includes(j) ? j : undefined }); out.push({ id: `back:${k}`, label: `Call an ember back from ${name(k)}` }); }
        for (const k of burnable(s)) out.push({ id: `burn:${k}`, label: `${burnLabel(s, k)}, for one more ember`, hint: `${BURN[k].hint}, for good` }); return out;
    },
    act(s, id) {
        const X = s.x, [what, a, b] = id.split(':');
        if (what === 'keep') { const E = ERA[+(X.ask || '0').at(-1)], p = E?.picks[a]; if (!p) return; X.keep[a] = year(s); for (const k in E.picks) if (k !== a) X.lost.push({ y: s.y + 9 + X.lost.length * 6, text: E.picks[k].lost }); const cost = { table: { fairness: -5 }, horn: { military: -5 }, circle: { belief: -6 }, names: { trust: -5 }, market: { economy: -5 }, garden: { people: -5 } }, by = {}; for (const k in E.picks) if (k !== a) for (const d in cost[k]) by[d] = cost[k][d]; change(s, by, `what was burnt in year ${year(s)}`); for (const e of X.e) if (e.at !== 'ash') e.h = 1; for (const t in p.tags) tag(s, t, p.tags[t]); mark(s, `keep-${a}`, ...p.mark); X.ask = null; note(s, p.did, 'fire', { tone: 'good' }); return; }
        if (what === 'burn') { const B = BURN[a] && burning(s, a); if (!B || X.burnt[a]) return; X.burnt[a] = year(s); X.years[a] = X.burnt[a]; for (const t in B.tags) tag(s, t, B.tags[t]); change(s, B.by, { house: 'the burnt house', trees: 'the burnt trees', gate: 'the burnt gate', promise: 'the burnt promise' }[a]); X.e.push(ember(s)); X.later.push({ from: year(s), y: s.y + B.later[0], text: B.later[1], by: B.later[2] }); mark(s, `burnt-${a}${s.falls || ''}`, B.mark[0], fill(s, B.mark[1])); note(s, fill(s, B.did), 'fire', { tone: 'warn' }); s.news.push({ type: 'burnt', id: a }); X.quiet = 9; return; }
        const from = what === 'send' ? 'hand' : a, to = what === 'send' ? a : what === 'back' ? 'hand' : b; if (from === to || (to !== 'hand' && !HEARTHS[to] && !(to === 'wish' && X.wish))) return; const e = free(s, from); if (!e) return from === 'hand' ? 'No ember is free.' : 'There is no ember there that one could take.'; send(s, e, to); return;
    },

    /* ---------- what one sees ---------- */

    tells(s) {
        const X = s.x, out = [], N = ['no ember', 'one ember', 'two embers', 'three embers', 'four embers', 'five embers', 'six embers', 'seven embers', 'eight embers', 'nine embers', 'ten embers'], S = ['small', 'middle', 'large'], kinds = E => { const small = E.filter(e => size(e) === 0).length; return small ? `, ${small === E.length ? E.length > 1 ? 'all small' : 'a small one' : `${small} of them small`}` : ''; };
        for (const k of ORDER) { const E = at(s, k), up = s.x.trend?.[k] ?? 0, H = HEARTHS[k]; out.push(`The ${H.name} burns ${FLAME[level(s.d[k])]}, with ${N[E.length]}${kinds(E)}${E.some(e => e.lock) ? ' (the temple will not give it back yet)' : ''}. ${up > .02 ? 'It is growing.' : up < -.02 ? 'It is cooling.' : 'It holds.'}${E.length >= 3 ? { military: ' Too hot: the guards give orders, and doors shut.', economy: ' Too hot: a few get rich.', people: ' Too hot: the town grows, and the trees go.', belief: ' Too hot: they feast, and nobody works.' }[k] : ''}`); }
        const H = hand(s), R = X.e.filter(e => e.at === 'run'), A = X.e.filter(e => e.at === 'ash'); out.push(`In your hand: ${N[H.length]}${kinds(H)}. ${H.some(e => size(e) === 0) ? 'A small one would go out on the way.' : ''}`.trim()); if (R.length) out.push(`On the way: ${R.map(e => `one to ${e.to === 'hand' ? 'you' : e.to === 'wish' ? X.who[X.wish?.id] || 'you' : goal(e.to)}`).join(', ')}.`); if (A.length) out.push(`${A.length === 1 ? 'One ember has' : `${A.length} embers have`} gone out, and will glow again after a while.`);
        const P = paired(s); if (P.length) out.push(`Neighbours at the same height keep each other warm: ${P.map(([a, b]) => `${HEARTHS[a].name} and ${HEARTHS[b].name}`).join(', ')}.`); if (warms(s)) out.push('The temple warms the granary and the guard post beside it.'); if (X.lone > PATIENCE * .5) out.push('The temple has been dark for long. Soon they will fetch an ember themselves.');
        const c = s.crisis; if (c) { const R = X.cr || { full: {}, held: {} }, W = ways(s); if (R.way) { const w = W.find(w => w.id === R.way); if (w) out.push(`${CRISES[c.id].name}: you chose "${w.label}". ${count(s, w.at) >= w.n ? 'Leave the embers there until it is over.' : `It needs ${N[w.n]} at ${goal(w.at)} until it is over.`}`); } else { out.push(`${CRISES[c.id].name}${c.phase === 'told' ? `, in ${Math.ceil(c.at - s.y)} years` : ', now'}. ${c.id === 'highriver' ? 'Every fire with two embers stands, a fire with only one is put out:' : 'Where the embers are decides how you meet it:'}`); for (const w of W) out.push(`  ${w.label}: ${N[w.n]} at ${goal(w.at)}. ${w.hint}.${w.why ? ` ${w.why}` : ''}${R.held[w.id] !== undefined ? ' (held)' : R.full[w.id] !== undefined ? ' (ready)' : ''}`); } }
        for (const k of ORDER) if (X.out[k] >= 2) out.push(`${HEARTHS[k].the[0].toUpperCase()}${HEARTHS[k].the.slice(1)} has been almost out for ${Math.round(X.out[k])} years. After ${TUNE.last} years the town falls.`);
        if (X.call) out.push(`${HEARTHS[X.call.k].the[0].toUpperCase()}${HEARTHS[X.call.k].the.slice(1)} calls for one ember more, soon: ${X.call.text}`);
        const w = wish(s); if (w) out.push(`${w.ask.replace(/\{n\}/g, X.who[w.id])} ${count(s, 'wish') ? 'Your ember is there, and comes back when it is done.' : 'It would take one ember for a while.'}`);
        const K = Object.keys(X.keep), B = Object.keys(X.burnt); if (X.memo) out.push(`They remember: ${s.memory?.label.toLowerCase()}.`); if (K.length) out.push(`Kept: ${K.map(k => ERA.find(E => E?.picks[k]).picks[k]).map(p => `${p.label.toLowerCase()} (${p.hint.toLowerCase()})`).join(', ')}.`); if (B.length) out.push(`Burnt for good: ${B.map(k => ({ house: `the house of ${X.who[s.falls ? 'house2' : 'house']}`, trees: 'the old trees', gate: 'the gate', promise: 'the promise' }[k])).join(', ')}.`); return out;
    },

    /* ---------- simple players ---------- */

    // Looks only at flames, embers and what is announced, and makes one move every twelve seconds, like somebody who also reads and looks at the town.
    careful(s) {
        const q = this.asks(s); if (q) return q.picks[(s.seed + s.era) % 3].id; if (s.ruin || s.over || s.t % 12) return null; const X = s.x, c = s.crisis, total = X.e.filter(e => e.at !== 'ash').length, want = { economy: 0, military: 0, people: 0, belief: 0, wish: 0 }, low = () => ORDER.slice().sort((a, b) => s.d[a] + want[a] * 26 - s.d[b] - want[b] * 26); let left = X.bare && Math.min(...ORDER.map(k => s.d[k])) > 34 && !(c?.phase === 'here') ? Math.min(total, 5) : total;
        const soon = c && (c.phase === 'here' || c.at - s.y < 4.6), R = X.cr; let hold = null;
        if (soon) { const W = ways(s); if (c.id === 'highriver') { for (const k of low()) if (left >= 2 && (c.phase !== 'here' || R?.held[W.find(w => w.at === k)?.id] !== undefined || c.until - s.y > 2)) { want[k] = 2; left -= 2; } } else { const w = R?.way ? W.find(w => w.id === R.way) : W.filter(w => w.n <= total - 1).sort((a, b) => a.n - b.n || (b.ease - a.ease) || (s.seed + a.id.length) % 3 - (s.seed + b.id.length) % 3)[0]; if (w && (!R?.way || R.held[w.id] < 20)) { hold = w.at; want[w.at] = w.n; left -= w.n; } } }
        const C = X.call; if (C && !want[C.k] && C.left > 6 && left >= C.n && (s.d[C.k] < 72)) { want[C.k] = C.n; left -= C.n; hold ||= C.k; }
        const worst = Math.min(...ORDER.map(k => s.d[k])); if (X.wish && !soon && worst > 36 && left > 4) { want.wish = 1; left--; } else if (count(s, 'wish') && worst > 20) { want.wish = 1; left--; }
        for (const k of low()) if (left > 0 && !want[k]) { want[k] = 1; left--; } for (let n = 0; left > 0 && n < 9; n++) { const k = low().find(k => want[k] < 2); if (!k) break; want[k]++; left--; }
        const have = k => count(s, k) + coming(s, k), need = [...ORDER, 'wish'].filter(k => have(k) < want[k] && (k !== 'wish' || X.wish)).sort((a, b) => (b === hold) - (a === hold) || (s.d[a] ?? 50) - (s.d[b] ?? 50));
        if (worst < 38 && !hand(s).length && total < [6, 7, 8][s.era] && s.t > 60) { const k = burnable(s).sort((a, b) => (a.length * 7 + s.seed) % 5 - (b.length * 7 + s.seed) % 5)[0]; if (k && !X.wait) { X.wait = 0; return `burn:${k}`; } }
        if (X.bare && !soon && worst > 34 && total - hand(s).length > 5) { const k = low().reverse().find(k => free(s, k)); if (k) return `back:${k}`; }        // bare hills: let some rest
        for (const k of need) { const urgent = k === hold || soon && c.id === 'highriver' || s.d[k] < 30, h = hand(s)[0]; if (h && (size(h) || !hand(s).length)) return `send:${k}`; const from = ORDER.filter(j => j !== k && have(j) > want[j] && free(s, j) && size(free(s, j))).sort((a, b) => s.d[b] - s.d[a])[0]; if (from && (urgent || (s.d[from] ?? 0) - (s.d[k] ?? 60) > 13)) return `move:${from}:${k}`; }
        return null;
    },
    favour(s, d) { const q = this.asks(s); if (q) return `keep:${{ era1: { economy: 'table', people: 'table', military: 'horn', belief: 'circle' }, era2: { economy: 'market', people: 'garden', military: 'names', belief: 'names' } }[q.id][d]}`; if (s.ruin || s.over) return null; if (hand(s).length) return `send:${d}`; const k = ORDER.find(k => k !== d && free(s, k)); if (k) return `move:${k}:${d}`; const b = burnable(s)[0]; return s.t > 90 && b ? `burn:${b}` : null; },

    /* ---------- the fall, the second life, the end ---------- */

    memories: s => s.x.moves >= 12 ? [{ id: 'carry', label: 'How to carry fire', text: 'Embers no longer burn down on the way.' }] : [],
    // Among the ruins: the burnt beams give a sixth ember at once, and one ember is the old one from before. It never burns down, and runs twice as fast.
    again(s, id) {
        const X = s.x; if (X.wish) X.gone[X.wish.id] = year(s); X.memo = id; X.e = []; for (let i = 0; i < 6; i++) X.e.push(ember(s, 1, i === 0)); Object.assign(X, { burnt: {}, keep: {}, cr: null, wish: null, call: null, pull: 20, ask: null, lone: 0, out: {}, told: {}, since: {}, bare: 0, hot: {}, was: {}, lost: [], later: [], quiet: 8, era: s.era }); note(s, 'One ember is still from the old fire. It will not go out.', 'fire', { tone: 'good' });
    },
    ending(s, how) {
        const X = s.x, burnt = Object.keys(X.burnt).length, dark = ORDER.find(k => X.cold[k] > s.t * .42); if (how !== 'stands' || s.falls) return null;
        if (burnt === 4) return { id: 'nothing', title: 'Nothing left to burn', text: 'It is warm here, and very bright. One can see right through to the river.' };
        if (s.m.freedom < 35 && X.orders > 120) return null;
        if (!burnt && Object.keys(X.got).length >= 3) return { id: 'five', title: 'Five embers', text: 'They never had more than five, and never burnt anything for a sixth.' };
        if (dark) return { id: 'dark', title: 'Three fires and a dark corner', text: { economy: 'They stand, and they are thin. Nobody asks for seconds.', military: 'They stand, and nobody quite knows who guards them.', people: 'They stand, and there are few children on the stairs.', belief: 'They stand, side by side, like people waiting for a boat.' }[dark] };
        if (X.outs >= 9) return { id: 'runners', title: 'The town that never stood still', text: 'Somebody is always running with a light. Most of them arrive.' }; return null;
    }
};
// How fast each flame rises or falls, for the eye and for the words.
const tick = V.tick; V.tick = function (s) { const was = s.x.d || { ...s.d }; tick.call(this, s); const T = s.x.trend ||= {}; for (const k of ORDER) T[k] = (T[k] ?? 0) * .6 + (s.d[k] - was[k]) * .4; s.x.d = { ...s.d }; };
export default V;
