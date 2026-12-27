// The Living Body: twelve places joined by paths. Trouble grows where it is left alone, and with three marks it runs over to the neighbours. Three hands a day; time stands still until the day is let go.
import { YEARS, change, ease, mark, note, roll, tag, year } from '../../core/society.js';
import { person } from '../../core/people.js';
import { DOM, ENTRY, HELPER, ORDER, START, TIMES, alive, cap, goes, helper, joined, key, near, night } from './board.js';
import * as W from './words.js';

const RUN = 5, FALLS = 2, PACE = 1.2, DAY = RUN * PACE;           // seconds a day runs, the second at which night falls, years a second
const ROLE = { fields: 'worker', stores: 'scribe', market: 'trader', wells: 'worker', houses: 'midwife', healers: 'healer', gate: 'guard', watch: 'captain', boats: 'worker', temple: 'priest', school: 'scribe', court: 'steward' };
const MANY = new Set(['fields', 'stores', 'wells', 'houses', 'healers', 'boats']), WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const big = t => t.replace(/(^|[.:?] )([a-z])/g, (m, a, b) => a + (a === ': ' ? b : b.toUpperCase()));
export const the = p => W.PLACE[p], list = all => all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`, number = n => WORDS[n] ?? `${n}`;
const fill = (t, o = {}) => { let many = false, got = false; const put = t.replace(/\{(\w+)\}|\[([^|\]]*)\|([^\]]*)\]/g, (m, k, one, more) => { if (k) { const v = o[k]; if (v in W.PLACE) { if (!got) many = MANY.has(v); got = true; return the(v); } return v ?? ''; } return many ? more : one; }); return big(put); };
// One of these lines, never the same twice as long as there are others.
function line(s, id, all, o) { const used = s.x.used[id] ||= []; if (used.length >= all.length) used.splice(0, used.length - 1); const free = all.map((_, i) => i).filter(i => !used.includes(i)), i = free[Math.floor(roll(s) * free.length)] ?? 0; used.push(i); return fill(all[i], o); }

/* ---------- the day ---------- */

const keeper = (s, p) => person(() => roll(s), { role: ROLE[p], sex: p === 'houses' ? 'f' : undefined, not: Object.values(s.x.who).map(w => w.name) });
export const due = s => !!s.x.w && !!s.crisis && (s.crisis.phase === 'here' || s.crisis.at <= s.y + FALLS * PACE - 1e-6);
export const days = s => { if (!s.crisis || !s.x.w) return 0; let n = 0; while (s.crisis.phase === 'told' && s.crisis.at > s.y + n * DAY + FALLS * PACE - 1e-6 && n < 9) n++; return n; };
export const ahead = s => night(s.x, { era: s.era, strikes: due(s) });
function sicken(s, p, k, text, why) { s.x.say[p] = text; s.x.since[p] = year(s); s.x.why[p] = why || `${W.KIND[k]} at ${the(p)} in year ${year(s)}`; }
// The second sentence about a place that has got worse: a new one for each step.
function worsen(s) { const x = s.x; for (const p of ORDER) { const n = -x.v[p]; if (n < 2 || !x.k[p]) delete x.more[p]; else if (x.more[p]?.n !== n || x.more[p].k !== x.k[p]) x.more[p] = { n, k: x.k[p], t: line(s, `w${x.k[p]}${n}`, W.WORSE[x.k[p]][n - 2]) }; } }

// How many marks a new trouble has: more of them as the town grows.
const heavy = s => { const r = roll(s), [two, three] = [[.8, .3], [.85, .4], [.9, .45]][s.era]; return r < three ? 3 : r < two ? 2 : 1; };
function dawn(s, first) {
    const x = s.x; if (!first) x.r++; x.touched = []; x.back = []; x.did = []; x.hands = 3 + (x.laws.includes('all') ? 1 : 0) + (x.extra || 0) - (x.laws.includes('rest') && x.r % 3 === 0 ? 1 : 0);
    if (!first) { const f = [-3.6, -1.9, -.75, .1, .95, 1.6], by = {}, more = { economy: 1.42, military: .8, people: 1.15, belief: .85 }; for (const p of ORDER) { const d = DOM[p], v = f[(alive(x, p) ? x.v[p] : -1) + 3]; if (v < 0) { change(s, { [d]: v }, alive(x, p) ? x.why[p] : `${the(p)} in ruins`); s.news.pop(); } else by[d] = (by[d] || 0) + v * more[d] * (100 - s.d[d]) / 45; } change(s, by); s.news.pop(); }
    // What the morning brings: debts and thanks from earlier days, and something new. It is there before the day begins, and there is a day to do something about it.
    x.fresh = []; const comes = (p, k, n, text, old, why) => { const held = n > 0 && x.v[p] >= n; if (n < 0) { x.v[p] = Math.min(Math.max(cap(x), x.v[p]), x.v[p] - n); if (x.v[p] >= 0) { delete x.k[p]; delete x.say[p]; } } else { if (x.v[p] >= 0 && !held) { x.k[p] = k; sicken(s, p, k, text, why); } x.v[p] = Math.max(-3, x.v[p] - n); } x.fresh.push({ p, k, n, text, old, held }); };
    for (const e of x.echo.filter(e => e.r <= x.r)) for (const [p, k, n] of e.hits) if (alive(x, p)) comes(p, k, n, e.text, 1, e.why); x.echo = x.echo.filter(e => e.r > x.r);
    // A path that stays shut makes strangers of neighbours: every fourth day the end that has fewer ways left is angry about it.
    for (const k in x.shutAt) if (x.paths[k] === 0 && x.r > x.shutAt[k].r && (x.r - x.shutAt[k].r) % 4 === 0) { const [a, b] = k.split(' '), at = near(x, a).length <= near(x, b).length ? a : b, from = at === a ? b : a, y = x.shutAt[k].y; if (alive(x, a) && alive(x, b)) comes(at, 'anger', 1, line(s, 'apart', W.APART, { from, at, y }), 1, `the way shut in year ${y}`); }
    x.acc += [1.65, 1.9, 2.2][s.era] - (x.w?.at ? .4 : 0); for (; x.acc >= 1; x.acc--) { const free = ORDER.filter(p => alive(x, p) && !x.last.includes(p) && !x.fresh.some(c => c.p === p) && x.v[p] > -2); if (!free.length) break; const p = free[Math.floor(roll(s) * free.length)], K = Object.keys(W.TROUBLE[p]), left = K.filter(k => (x.used[p + k] || []).length < W.TROUBLE[p][k].length), k = (left.length ? left : K)[Math.floor(roll(s) * (left.length || K.length))]; x.last.push(p); if (x.last.length > 3) x.last.shift(); comes(p, k, heavy(s), line(s, p + k, W.TROUBLE[p][k])); }
    const old = x.fresh.find(c => c.old); if (old) x.said = old.text; worsen(s);
    if (!first && x.r % 3 === 1 && x.r < 35) x.plant = offer(s);
}

/* ---------- what is planted every third day ---------- */

function offer(s) {
    const x = s.x, all = []; for (const k in W.PATHS) if (!(k in x.paths) && !x.offered.includes(k)) all.push({ t: 'path', id: k, ask: fill(W.PATHS[k][0], { n: x.who[W.PATHS[k][3]].name }), label: W.PATHS[k][1], hint: W.PATHS[k][2], who: W.PATHS[k][3] });
    for (const p in W.DEEP) if (alive(x, p) && !x.deep.includes(p) && !x.offered.includes(p)) all.push({ t: 'deep', id: p, ask: fill(W.DEEP[p][0], { n: x.who[p].name }), label: W.DEEP[p][1], hint: W.DEEP[p][2], who: p });
    if (x.laws.length < 3) for (const l in W.LAWS) if (!x.laws.includes(l) && !x.offered.includes(l) && !W.LAWS[l].not.some(n => x.laws.includes(n))) all.push({ t: 'law', id: l, ask: fill(W.LAWS[l].ask, { n: x.who.court.name }), label: W.LAWS[l].label, hint: W.LAWS[l].hint, who: 'court' });
    const take = types => { const L = all.filter(o => types.includes(o.t)); if (!L.length) return null; const o = L[Math.floor(roll(s) * L.length)]; all.splice(all.indexOf(o), 1); return o; }, law = Math.floor(x.r / 3) % 2 === 0, a = take(law ? ['law'] : ['deep']) || take(['deep', 'law', 'path']), b = a && (all.some(o => o.t !== a.t) ? take(['path', 'deep', 'law'].filter(t => t !== a.t)) : take(['path', 'deep', 'law'])); if (!a || !b) return null; x.offered.push(a.id, b.id); if (x.offered.length > 16) x.offered.splice(0, 4); return [a, b];
}
function plant(s, i) {
    const x = s.x, o = x.plant[i], no = x.plant[1 - i]; x.plant = null; x.new = { t: o.t, id: o.id };
    if (o.t === 'path') { x.paths[o.id] = 1; const [a, b] = o.id.split(' '); note(s, `A new path joins ${the(a)} and ${the(b)}.`, 'road'); tag(s, 'open', .5); if (!x.miles) { x.miles = 1; mark(s, 'mile', 'post', 'A milestone, one mile from nowhere'); } return line(s, 'pathed', W.PLANTED.path); }
    if (o.t === 'deep') { const D = W.DEEP[o.id]; x.deep.push(o.id); x.v[o.id] = Math.min(cap(x), x.v[o.id] + 1); if (x.v[o.id] >= 0) delete x.k[o.id]; mark(s, `deep-${o.id}`, D[3], D[4]); tag(s, ['wells', 'gate', 'boats', 'temple', 'court'].includes(o.id) ? 'build' : 'fell', .6); return `${big(the(o.id))} will hold longer now. What is left alone there does not grow.`; }
    x.laws.push(o.id); s.looks.stones = x.laws.map(l => ({ text: W.LAWS[l].stone, crack: 0 })); if (o.id === 'open') for (const k in x.paths) x.paths[k] = 1; if (o.id === 'all') x.hands++; tag(s, { all: 'share', narrow: 'shut', open: 'open', table: 'share', sticks: 'force', vigil: 'gentle', rest: 'gentle' }[o.id], 1.2); note(s, `A law is cut into stone: ${W.LAWS[o.id].stone}.`, 'laws'); return W.LAWS[o.id].now;
}

/* ---------- what a hand can do ---------- */

const worth = (x, p) => (x.v[p] < 0 && helper(x, p)?.is === 'ok' ? 2 : 1) + (x.boost ? 1 : 0), marks = n => `${number(n)} mark${n === 1 ? '' : 's'}`;
const guards = x => !x.laws.includes('table') && (x.laws.includes('sticks') || alive(x, 'watch') && x.v.watch >= 0);
const calmed = x => near(x, 'temple').filter(p => x.v[p] < 0).sort((a, b) => x.v[a] - x.v[b]).slice(0, 2);
// Everything that can be done with one place, for the page and for the moves.
export function deeds(s, p) {
    const x = s.x, out = [], v = x.v[p], k = x.k[p], add = (id, label, hint, more = {}) => out.push({ id, label, hint, place: p, domain: DOM[p], ...more }); if (x.hands < 1 || x.plant || x.left) return out;
    if (!alive(x, p)) { add(`raise:${p}`, 'Raise it again', x.ruin[p] > 1 ? 'two hands, and it stands' : 'one more hand, and it stands', { sort: 'build' }); return out; }
    if (v < 0) {
        const h = helper(x, p), n = worth(x, p), good = h.is === 'ok', gone = Math.min(n, -v), why = { busy: `${the(h.h).slice(4)} need${MANY.has(h.h) ? '' : 's'} help`, away: `${the(h.h).slice(4)} too far`, self: 'they need help themselves', gone: `${the(h.h).slice(4)} in ruins` }[h.is];
        add(`soothe:${p}`, W.SOOTHE[k][good ? 0 : 1], good || n > 1 ? `${marks(gone)} go${gone === 1 ? 'es' : ''}` : `one mark, ${why}`, { sort: 'soothe', n });
        if (guards(x) && p !== 'watch') add(`force:${p}`, W.FORCE[k], 'all marks go, not forgotten', { sort: 'force', n: -v });
    } else if (v < 1) add(`soothe:${p}`, W.BUILD[p][0], `stronger, ${W.BUILD[p][1]}`, { sort: 'build', n: worth(x, p) });
    if (v < 1) for (const o of near(x, p).filter(o => x.v[o] > 0 && !(v < 0 && helper(x, p)?.h === o))) add(`help:${o}:${p}`, `${big(the(o))} help${MANY.has(o) ? '' : 's'}`, x.laws.includes('table') ? `${v < 0 ? marks(Math.min(2, -v)) : 'stronger'}, it costs nothing` : `${v < 0 ? marks(Math.min(2, -v)) : 'stronger'}, ${the(o)} tire${MANY.has(o) ? '' : 's'}`, { sort: 'help', from: o, n: 2 });
    if (p === 'temple' && v > 0 && calmed(x).length) add('sing', 'Sing in two streets', 'two neighbours calm, the temple tires', { sort: 'sing' });
    if (p === 'school' && v > 0 && !x.boost && x.hands > 1) add('teach', 'Teach them how', 'next two hands count one more', { sort: 'teach' });
    if (x.w?.at === p && s.crisis?.phase === 'here') add('deal', W.DEAL[x.w.id].label, W.DEAL[x.w.id].hint, { sort: 'deal' });
    return out;
}
export function ways(s, p) { const x = s.x; if (x.hands < 1 || x.plant || x.left) return []; return joined(x, p).filter(o => !o.open || !x.laws.includes('open')).map(o => ({ id: `${o.open ? 'shut' : 'open'}:${o.k.replace(' ', '-')}`, label: `${o.open ? 'Shut' : 'Open'}: ${the(o.to)}`, hint: o.open ? p === 'gate' || o.to === 'gate' ? 'nothing passes, market gets angry' : 'nothing passes, no bread' : 'help and trouble can pass', to: o.to, open: o.open, k: o.k, place: p, domain: DOM[p], sort: 'way' })); }

// What a deed changes on the board. No words and no chance, so that a careful player can think it through beforehand.
export function put(x, id) {
    const [w, a, b] = id.split(':'), up = (p, n) => { x.v[p] = Math.max(x.v[p], Math.min(1, x.v[p] + n)); if (x.v[p] >= 0) delete x.k[p]; if (!x.touched.includes(p)) x.touched.push(p); };
    if (w === 'soothe') { up(a, x.v[a] < 0 ? Math.min(-x.v[a], worth(x, a)) : worth(x, a)); if (x.boost) x.boost--; } else if (w === 'force') up(a, -x.v[a]); else if (w === 'help') { if (!x.laws.includes('table')) x.v[a]--; up(b, 2); } else if (w === 'sing') { for (const p of calmed(x)) up(p, 1); x.v.temple--; } else if (w === 'teach') { x.boost = 2; x.v.school--; }
    else if (w === 'shut') x.paths[a.replace('-', ' ')] = 0; else if (w === 'open') x.paths[a.replace('-', ' ')] = 1; else if (w === 'raise') { if (!--x.ruin[a]) { delete x.ruin[a]; x.v[a] = 0; } } else if (w === 'deal') { for (const [p, k, n] of W.DEAL[x.w.id].hit || []) if (alive(x, p)) { if (x.v[p] >= 0 && x.v[p] - n < 0) x.k[p] = k; x.v[p] = Math.max(-3, x.v[p] - n); } x.w = null; }
    x.hands--;
}
const SOFT = { hunger: ['share', .5], sick: ['gentle', .5], fear: ['gentle', .4], anger: ['honest', .5], doubt: ['honest', .5], broken: ['build', .5] };
function hand(s, id) {
    const x = s.x, [w, a, b] = id.split(':'), before = { v: { ...x.v }, k: { ...x.k } }, back = JSON.stringify({ x: { ...x, back: [] }, m: s.m, rng: s.rng, looks: s.looks, eased: s.crisis?.eased, pop: s.pop, marks: s.marks.length }), w0 = x.w; let said;
    put(x, id); x.back.push(back); x.did.push({ id, from: w === 'help' ? a : null, at: w === 'help' ? b : a, k: before.k[w === 'help' ? b : a] });
    if (w === 'soothe') { const k = before.k[a]; if (k) { tag(s, ...SOFT[k]); said = line(s, `done${k}`, W.DONE[k], { at: a }); } else { tag(s, W.BUILD[a][2], .5); said = x.used[`b${a}`] ? line(s, 'built', W.BUILT, { at: a }) : W.BUILD[a][3]; (x.used[`b${a}`] ||= []).push(0); } }
    else if (w === 'force') { x.nForce++; tag(s, 'force', .8); x.echo.push({ r: x.r + (x.laws.includes('sticks') ? 5 : 3), hits: [[a, 'anger', x.laws.includes('sticks') ? 3 : 2]], text: line(s, 'remember', W.REMEMBER, { y: year(s) }), why: `the sticks of year ${year(s)}` }); said = line(s, 'forced', W.FORCED, { at: a }); if (x.nForce === 4) mark(s, 'sticks', 'pillar', 'The post where the sticks used to hang'); }
    else if (w === 'help') { x.nHelp++; tag(s, 'share', .5); if (before.v[b] < -1 && !x.echo.some(e => e.hits[0][0] === a && e.hits[0][2] < 0)) x.echo.push({ r: x.r + 4, hits: [[a, 'thanks', -1]], text: line(s, 'thanks', W.THANKS, { from: b, y: year(s) }) }); said = line(s, 'helped', W.HELPED, { from: a, at: b }); if (x.nHelp === 8) mark(s, 'hands', 'hands', 'The wall of hands, one for each who came to help'); }
    else if (w === 'sing') { x.nSing++; tag(s, 'gentle', .6); said = line(s, 'sung', W.SUNG); } else if (w === 'teach') { said = line(s, 'taught', W.TAUGHT); tag(s, 'share', .3); }
    else if (w === 'shut' || w === 'open') { const [p, q] = a.split('-'); if (w === 'shut') { x.nShut++; tag(s, 'shut', .8); x.shutAt[key(p, q)] = { y: year(s), r: x.r }; } else tag(s, 'open', .6); said = line(s, w, w === 'shut' ? W.SHUT : W.OPENED, { from: p, at: q }); }
    else if (w === 'raise') { said = x.ruin[a] ? line(s, 'raised', W.RAISED, { at: a }) : line(s, 'stands', W.STANDS, { at: a }); }
    else if (w === 'deal') { const D = W.DEAL[w0.id], y = year(s); x.nDeal++; for (const t in D.tags) tag(s, t, D.tags[t]); for (const [p, k, n] of D.hit || []) if (alive(x, p) && before.v[p] >= 0 && x.v[p] < 0) sicken(s, p, k, line(s, `hit${w0.id}`, W.WANDER[w0.id].hits), fill(D.cause, { y }).replace(/^./, c => c.toLowerCase())); if (D.back) x.echo.push({ r: x.r + D.rounds, hits: D.back, text: fill(D.later, { y }), why: fill(D.cause, { y }).replace(/^./, c => c.toLowerCase()) }); if (D.gift) x.echo.push({ r: x.r + D.rounds, hits: D.gift.map(p => [p, 'thanks', -1]), text: fill(D.later, { y }) }); if (D.pop) s.pop *= D.pop; ease(s, .4); said = D.said; if (w0.id === 'strangers') mark(s, 'three', 'olive', 'A tree from far away, planted by three hundred'); }
    return said;
}

/* ---------- the night ---------- */

function nightfall(s) {
    const x = s.x, N = night(x, { era: s.era, strikes: x.strikes }), was = { ...x.v }, w = x.w, of = t => N.ev.filter(e => e.t === t);
    for (const e of N.ev) if (e.at && was[e.at] >= 0 && N.v[e.at] < 0 && N.hits[e.at]?.e === e) sicken(s, e.at, e.k, e.t === 'spill' ? line(s, `sp${e.k}`, W.SPILLED[e.k], { from: e.from }) : e.t === 'walk' ? line(s, `hit${w.id}`, W.WANDER[w.id].hits) : e.t === 'cut' ? line(s, `cut${e.what}`, W.CUT[e.what], { at: e.at }) : line(s, 'gateshut', W.GATESHUT), e.t === 'spill' ? `what ran over from ${the(e.from)}` : e.t === 'walk' ? `${W.WANDER[w.id].name.toLowerCase()} at ${the(e.at)}` : e.t === 'cut' ? `the shut paths round ${the(e.at)}` : e.t === 'gate' ? 'the shut gate' : null);
    x.v = N.v; x.k = N.k; for (const p of ORDER) if (x.v[p] >= 0) { delete x.say[p]; delete x.since[p]; }
    let end = null; if (w && x.strikes) {
        const on = of('walk'); w.left--; if (on.length) { for (const e of on) { w.been.push(e.at); w.held[e.at] = e.held; } w.at = on[0].at; } else w.left = 0;
        if (w.left < 1) { const got = w.been.map(p => w.held[p] ? 1 : x.v[p] >= 0 ? .8 : x.v[p] === -1 ? .4 : 0), rest = on.length ? 0 : TIMES[w.id] - w.been.length; for (let i = 0; i < rest; i++) got.push(1); end = got.reduce((a, b) => a + b, 0) / Math.max(1, got.length); ease(s, end * 1.05 - .1); x.w = null; x.ended = w.id; if (end >= .75) crowned(s, w.id); }
    }
    // The loudest thing of the night is what is told of it.
    const spill = of('spill'), lost = [], by = {}; for (const e of spill) (by[e.from] ||= []).push(e); const worst = Object.keys(by)[0], walk = of('walk'), cut = of('cut')[0], well = of('well').filter(e => was[e.at] < x.v[e.at]);
    for (const p of ORDER) {
        x.bad[p] = x.v[p] <= -3 && alive(x, p) ? (x.bad[p] || 0) + 1 : 0; x.alone[p] = x.v[p] <= -2 && !x.touched.includes(p) ? (x.alone[p] || 0) + 1 : 0;
        if (x.bad[p] === 1) x.blame = { p, y: year(s), n: 1 }; else if (x.blame?.p === p && x.bad[p]) x.blame.n = x.bad[p];
        if (x.bad[p] === 3) { const n = x.who[p]; x.who[p] = keeper(s, p); x.lost.push({ p, name: n.name, y: year(s) }); lost.push(line(s, 'gone', W.GONE, { n: n.name, role: W.KEEPER[p], at: p, m: x.who[p].name })); if (x.lost.length === 1) mark(s, 'lost', 'memorial', `${n.name}, ${W.KEEPER[p]}, who stayed at ${the(p)}`); else if (x.lost.length === 5) mark(s, 'graves', 'graves', 'Five graves in a row, with names'); }
        if (x.alone[p] === 3) { tag(s, 'favour', 1); x.told = line(s, 'alone', W.ALONE, { at: p }); }
    }
    x.said = lost[0] || (walk.length ? walk.every(e => e.held) ? line(s, `held${w.id}`, W.WANDER[w.id].held, { at: walk[0].at }) : walk[0].from ? line(s, `went${w.id}`, W.WANDER[w.id].went, { from: walk[0].from, at: walk[0].at }) : `${W.WANDER[w.id].name} ${['strangers', 'raiders'].includes(w.id) ? 'are' : 'is'} at ${the(walk[0].at)}. ${x.say[walk[0].at] || ''}`.trim() : of('off').length ? fill(W.WANDER[w.id].off, { from: w.at || ENTRY[w.id] }) : null)
        || (worst ? by[worst].every(e => e.held) ? line(s, 'heldspill', W.HELD, { from: worst, at: by[worst][0].at }) : line(s, 'spilt', W.SPILT, { from: worst, all: list(by[worst].filter(e => !e.held).map(e => the(e.at))) }) : null) || x.told || (cut ? line(s, `cut2${cut.what}`, W.CUT[cut.what], { at: cut.at }) : null) || (well.length && x.r % 2 ? line(s, 'grew', W.GREW, { at: well[Math.floor(roll(s) * well.length)].at }) : line(s, 'calm', W.CALM)); x.told = null;
    for (const t of lost) s.book.push({ y: year(s), text: t }); s.book.push({ y: year(s), text: x.said }); s.news.push({ type: 'night', ev: N.ev.map(e => ({ t: e.t, at: e.at, from: e.from, k: e.k, n: e.n, held: e.held, what: e.what })), was });
    const mad = ORDER.filter(p => x.k[p] === 'anger' && x.v[p] < -1).sort((a, b) => x.v[a] - x.v[b])[0]; if (mad) s.looks.crowd = mad; else delete s.looks.crowd; s.looks.gone = ORDER.filter(p => !alive(x, p) || x.bad[p] > 1); s.looks.festival = ORDER.every(p => !alive(x, p) || x.v[p] >= 0) && x.v.temple > 0;
}
const CROWN = { lowriver: ['jar', 'A water jar, never quite empty'], strangers: ['bell', 'A bell for whoever arrives at night'], fever: ['tree', 'The tree they planted when the fever left'], thief: ['law', 'The day of the true count, in stone'], raiders: ['shield', 'Forty oars that somebody left behind'], strike: ['white', 'A builder in white stone, sitting down'], fire: ['stone', 'A black stone in the middle of a green lane'], highriver: ['obelisk', 'The mark of the highest water'] };
const crowned = (s, id) => mark(s, `met-${id}`, ...CROWN[id]);

/* ---------- the version ---------- */

const V = {
    id: 'body', name: 'The Living Body', line: 'What hurts in one place wanders.', pace: PACE, wear: 1, how: ['You have three hands a day.', 'Trouble left alone grows, and with three marks it runs over to the neighbours.'],
    start(s) {
        const x = s.x = { r: 1, left: 0, hands: 3, v: {}, k: {}, say: {}, more: {}, since: {}, why: {}, paths: {}, ruin: {}, deep: [], laws: [], who: {}, touched: [], fresh: [], echo: [], last: [], acc: .2, boost: 0, back: [], did: [], used: {}, w: null, bad: {}, alone: {}, lost: [], shutAt: {}, offered: [], plant: null, said: 'Two children are sick at the wells.', nForce: 0, nHelp: 0, nShut: 0, nDeal: 0, nSing: 0, seen: null, strikes: false };
        for (const p of ORDER) { x.v[p] = 0; x.who[p] = keeper(s, p); } for (const k of START) x.paths[k] = 1; x.v.wells = -2; x.k.wells = 'sick'; x.say.wells = W.TROUBLE.wells.sick[0]; x.used.wellssick = [0]; x.since.wells = 1;
        const p = ['gate', 'market', 'school'][Math.floor(roll(s) * 3)], k = { gate: 'fear', market: 'anger', school: 'doubt' }[p]; x.v[p] = -1; x.k[p] = k; x.say[p] = line(s, p + k, W.TROUBLE[p][k]); x.since[p] = 1; x.last = ['wells', p]; for (const q of ['temple', 'stores', 'houses']) x.v[q] = 1; x.acc = -2; dawn(s, true); x.acc = 0;
    },
    tick(s) {
        const x = s.x; if (s.ruin || s.over) return; if (s.crisis && x.seen !== s.crisis.id) { x.seen = s.crisis.id; x.w = { id: s.crisis.id, at: null, been: [], held: {}, left: TIMES[s.crisis.id] }; }
        if (x.era !== s.era) { if (s.era) { for (const p of ORDER) x.who[p] = keeper(s, p); note(s, 'Those who once began are old. Their children do the work now.', 'people'); } x.era = s.era; }
        if (x.left > 0) { x.left--; if (x.left === RUN - FALLS) nightfall(s); if (!x.left && s.y < YEARS - .5) dawn(s); }
    },
    holds: s => !!s.x.w,
    asks(s) {
        const x = s.x; if (s.over || s.ruin || x.left || s.y >= YEARS - .5) return null;
        if (x.plant) return { id: `p${x.r}`, still: true, plant: true, face: x.who[x.plant[0].who], text: `${x.plant[0].ask} ${x.plant[1].ask}`, picks: x.plant.map((o, i) => ({ id: `plant:${i}`, label: o.label, hint: o.hint })) };
        const bad = urgent(s).slice(0, 3).map(p => deeds(s, p)[0]).filter(Boolean); return { id: `d${x.r}`, still: true, day: true, text: `${x.said} ${outlook(s)}`, picks: [...bad.map(d => ({ id: d.id, label: `${d.label}: ${the(d.place)}`, hint: s.x.say[d.place] || d.hint })), { id: 'pass', label: 'Let the day pass' }] };
    },
    moves(s) {
        const a = V.asks(s), x = s.x; if (!a) return []; if (a.plant) return a.picks.map((p, i) => ({ ...p, domain: DOM[x.plant[i].id] || 'belief' }));
        const out = []; for (const p of [...ORDER].sort((a, b) => x.v[a] - x.v[b])) for (const d of deeds(s, p)) out.push({ id: d.id, label: `${big(the(p))}: ${d.label.toLowerCase().replace(/^the /, 'the ')}`, hint: d.hint, domain: d.domain });
        const seen = new Set(); for (const p of ORDER) for (const o of ways(s, p)) if (!seen.has(o.k)) { seen.add(o.k); out.push({ id: o.id, label: `${o.open ? 'Shut' : 'Open'} the way between ${the(p)} and ${the(o.to)}`, hint: o.hint, domain: o.domain }); }
        if (x.back.length) out.push({ id: 'undo', label: 'Take the last hand back' }); out.push({ id: 'pass', label: 'Let the day pass', hint: x.hands ? `${number(x.hands)} hand${x.hands > 1 ? 's' : ''} left` : 'no hand left' }); return out;
    },
    act(s, id) {
        const x = s.x; if (!V.asks(s)) return; if (id.startsWith('plant:')) return x.plant ? plant(s, +id.slice(6) ? 1 : 0) : undefined; if (x.plant) return;
        if (id === 'pass') { x.strikes = due(s); x.left = RUN; x.back = []; x.new = null; return; }
        if (id === 'undo') { const b = x.back.pop(); if (!b) return; const o = JSON.parse(b), back = x.back; s.x = o.x; s.x.back = back; s.m = o.m; s.rng = o.rng; s.looks = o.looks; s.pop = o.pop; s.marks.length = o.marks; if (s.crisis) s.crisis.eased = o.eased; return 'As if nobody had moved.'; }
        if (x.hands < 1 || !V.moves(s).some(m => m.id === id)) return; return hand(s, id);
    },
    skip(s) { V.act(s, s.x.plant ? 'plant:1' : 'pass'); },
    tells(s) {
        const x = s.x, out = [], N = ahead(s), tags = p => ({ '2': 'very strong', '1': 'strong', '0': 'all right' })[x.v[p]] || `${marks(-x.v[p])} of ${W.KIND[x.k[p]]}`, wait = x.left || x.plant; if (x.left) return ['The day goes by.'];
        out.push(`Day ${x.r}. Hands left: ${x.hands}.${x.boost ? ` The next ${x.boost > 1 ? 'two count' : 'one counts'} one more.` : ''}`);
        for (const p of urgent(s)) out.push(`${big(the(p))}: ${tags(p)}. ${x.say[p] || ''} ${worse(s, p)}${x.v[p] === -3 && near(x, p).length ? ` Tonight it runs over to ${list(N.ev.filter(e => e.t === 'spill' && e.from === p).map(e => the(e.at)))}.` : N.v[p] < x.v[p] ? ` Tonight: ${marks(-N.v[p])}.` : ''}`.replace(/ +/g, ' ').trim());
        for (const n of [2, 1, 0]) { const L = ORDER.filter(p => alive(x, p) && x.v[p] === n); if (L.length) out.push(`${big(tags(L[0]))}: ${L.map(p => the(p).slice(4)).join(', ')}.`); } const R = ORDER.filter(p => !alive(x, p)); if (R.length) out.push(`In ruins: ${R.map(p => the(p).slice(4)).join(', ')}.`);
        for (const c of x.fresh) out.push(c.n < 0 ? `This morning help came to ${the(c.p)}. ${c.text}` : c.held ? `This morning at ${the(c.p)}: ${c.text} They were strong enough.` : `New this morning: ${W.KIND[c.k]} at ${the(c.p)}.`);
        if (x.w) { const n = days(s), to = goes(x); out.push(`${W.WANDER[x.w.id].name}: ${x.w.at ? `now at ${the(x.w.at)}. Tonight: ${to.length ? `on to ${list(to.map(the))}` : 'it finds no way on'}.` : `${n ? `in ${number(n + 1)} nights` : 'tonight'} at ${list(to.map(the))}.`} ${W.WANDER[x.w.id].way}`); }
        for (const e of N.ev.filter(e => e.t === 'gate')) if (e.t === 'gate') out.push('The gate is shut on one side: the market gets one mark of anger tonight.'); const cut = N.ev.filter(e => e.t === 'cut'); if (cut.length) out.push(`Cut off from bread or water, one mark tonight: ${list(cut.map(e => the(e.at)))}.`);
        out.push(`Paths: ${ORDER.map(p => `${the(p).slice(4)} to ${joined(x, p).filter(o => ORDER.indexOf(o.to) > ORDER.indexOf(p)).map(o => the(o.to).slice(4) + (o.open ? '' : ' (shut)')).join(', ')}`).filter(t => !t.endsWith('to ')).join('; ')}.`); if (x.deep.length) out.push(`Hold longer: ${x.deep.map(p => the(p).slice(4)).join(', ')}.`); for (const l of x.laws) out.push(`Law: ${W.LAWS[l].stone}. ${W.LAWS[l].now}`); return wait ? out.slice(0, 1) : out;
    },
    careful(s) {
        const x = s.x, a = V.asks(s); if (!a) return null; if (a.plant) { const f = o => o.t === 'deep' ? 3 + (s.d[DOM[o.id]] < 45 ? 1 : 0) : o.t === 'law' ? { all: 3.5, narrow: 3.2, open: 2.5, table: 4, sticks: 1, vigil: 3.2, rest: 2.2 }[o.id] : 2.8; return f(x.plant[0]) >= f(x.plant[1]) ? 'plant:0' : 'plant:1'; } if (!x.hands) return 'pass';
        // Where it hurts most: three marks first, then where the crisis goes tonight, then the others. There, what takes the most marks; a neighbour only when it can spare it, sticks only when nothing else is enough.
        const w = x.w, on = w?.at && due(s) && goes(x).length === 1 && !['thief', 'raiders'].includes(w.id) ? near(x, w.at).filter(p => !w.been.includes(p)) : []; if (on.length === 1 && x.v[on[0]] < 1 && ways(s, w.at).length && !x.did.some(d => d.id.startsWith('open'))) return `shut:${key(w.at, on[0]).replace(' ', '-')}`;
        const to = due(s) ? goes(x) : [], N = ahead(s), need = p => (x.v[p] === -3 ? 60 : 0) + (to.includes(p) ? 25 - x.v[p] * 6 : 0) - x.v[p] * 10 + (x.v[p] < 0 && !x.touched.includes(p) ? 6 : 0) + (N.v[p] < 0 ? 4 : 0) + (45 - s.d[DOM[p]]) / 9, order = ORDER.filter(p => x.v[p] < 0 || to.includes(p) && x.v[p] < 1).sort((a, b) => need(b) - need(a));
        for (const p of order) { const L = deeds(s, p).filter(d => d.sort === 'soothe' || d.sort === 'build' || d.sort === 'help' && (x.v[d.from] > 1 || x.v[p] < -1 && !to.includes(d.from))), f = d => Math.min(d.n || 1, Math.max(1, -x.v[p])) * 2 - (d.sort === 'help' ? .5 : 0), best = L.sort((a, b) => f(b) - f(a))[0]; if (best) return best.id; if (!alive(x, p)) continue; }
        const shut = Object.keys(x.paths).find(k => !x.paths[k]); if (shut && !x.w?.at) return `open:${shut.replace(' ', '-')}`; const ruin = ORDER.find(p => !alive(x, p)); if (ruin) return `raise:${ruin}`; const weak = ORDER.filter(p => alive(x, p) && x.v[p] < 1).sort((a, b) => x.v[a] - x.v[b] || s.d[DOM[a]] - s.d[DOM[b]])[0]; return weak ? `soothe:${weak}` : 'pass';
    },
    favour(s, d) {
        const x = s.x, a = V.asks(s); if (!a) return null; if (a.plant) return DOM[x.plant[1].id] === d ? 'plant:1' : 'plant:0'; const mine = V.moves(s).filter(m => m.domain === d && /^(soothe|raise)/.test(m.id)); return mine[0]?.id || 'pass';
    },
    // A fall is explained: where it began, and how long nobody went there.
    memories(s) { const x = s.x, b = x.blame; if (b && b.n > 1) note(s, line(s, 'blame', W.BLAME, { at: b.p, y: b.y, n: number(b.n) }), 'sad'); return x.laws.length ? [{ id: 'law', label: W.LAWS[x.laws.at(-1)].stone, text: 'One of them still knows the stone by heart.' }] : []; },
    again(s, id) {
        const x = s.x, down = ORDER.filter(p => !['stores', 'wells'].includes(p)).sort((a, b) => x.v[a] - x.v[b]).slice(0, 3), law = id === 'law' ? x.laws.at(-1) : null; x.left = 0; x.w = null; x.echo = []; x.fresh = []; x.touched = []; x.back = []; x.k = {}; x.say = {}; x.more = {}; x.since = {}; x.why = {}; x.bad = {}; x.alone = {}; x.plant = null; x.boost = 0; x.blame = null; x.laws = law ? [law] : []; x.extra = 1; x.paths = {}; x.ruin = {}; x.last = []; x.acc = -1.7; x.offered = []; x.shutAt = {}; x.second = x.r;
        s.looks = law ? { stones: [{ text: W.LAWS[law].stone, crack: 1 }] } : {}; for (const k of START) x.paths[k] = 1; for (const p of ORDER) { x.v[p] = DOM[p] === id ? 1 : 0; x.who[p] = keeper(s, p); } for (const p of down) { x.ruin[p] = 2; x.v[p] = 0; } s.looks.gone = down.slice(); x.said = `${big(list(down.map(the)))} lie in ruins, and four hands are ready.`; note(s, 'They are few, so everybody helps: four hands a day from now on.', 'people'); dawn(s); x.plant = null;
    },
    ending(s, how) {
        if (how !== 'stands') return null; const x = s.x, shut = Object.values(x.paths).filter(v => !v).length, open = Object.values(x.paths).length - shut, id = x.nForce >= 8 ? 'sticks' : x.nDeal >= 4 ? 'deals' : shut >= 3 ? 'doors' : s.falls ? null : x.nSing >= 8 ? 'choir' : x.nHelp >= 48 ? 'owe' : open >= 19 && ORDER.every(p => x.v[p] >= 0) ? 'one' : null; return id && { id: `body-${id}`, title: W.OVER[id][0], text: W.OVER[id][1] };
    }
};
export default V;

export const urgent = s => ORDER.filter(p => alive(s.x, p) && s.x.v[p] < 0).sort((a, b) => s.x.v[a] - s.x.v[b] || ORDER.indexOf(a) - ORDER.indexOf(b));
export const worse = (s, p) => s.x.v[p] < -1 && s.x.more[p]?.t || '';
export function outlook(s) {
    const x = s.x, N = ahead(s), walk = N.ev.filter(e => e.t === 'walk'), over = urgent(s).filter(p => x.v[p] === -3 && near(x, p).length);
    if (x.w && !due(s)) return over.length ? `Tonight it runs over from ${over.length > 2 ? `${number(over.length)} places` : list(over.map(the))}.` : fill(W.WANDER[x.w.id].comes, { at: goes(x)[0] }); if (walk.length) return x.w.at ? `Tonight ${W.WANDER[x.w.id].name.replace(/^The/, 'the')} ${/strangers|raiders/.test(x.w.id) ? 'go' : 'goes'} on to ${list(walk.map(e => the(e.at)))}.` : fill(W.WANDER[x.w.id].first, { at: walk[0].at }); if (x.w) return `${W.WANDER[x.w.id].name} find${/strangers|raiders/.test(x.w.id) ? '' : 's'} no way on tonight.`;
    if (over.length) return `Tonight it runs over from ${over.length > 2 ? `${number(over.length)} places` : list(over.map(the))}.`; const n = urgent(s).length; return n ? `${big(number(n))} place${n > 1 ? 's need' : ' needs'} somebody.` : ORDER.some(p => alive(x, p) && x.v[p] < 1) ? 'Nobody needs you today. A good day to build.' : 'Nobody needs you today, and nothing is missing.';
}
export { goes, HELPER, DOM, ORDER, night, near, joined, alive, helper, cap };
