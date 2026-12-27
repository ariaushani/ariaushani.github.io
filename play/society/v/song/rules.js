// The Song of Seven: what a society knows and does is a song of seven verses, in three couplets and a last line. The player only says what is forgotten.
import { CRISES, change, clamp, ease, mark, note, pick, roll, tag } from '../../core/society.js';
import { NAMES, person } from '../../core/people.js';
import { AGES, BACK, BLANK, CITY, FIRST, HARMS, JOIN, SECOND, TOWN, TWINS, V as VERSES, VILLAGE } from './verses.js';

const G = .05, FEEL = .085, TOP = 82, EASE = .18, GAP = [15, 19], DOM = ['economy', 'military', 'people', 'belief'];
const Name = { economy: 'Economy', military: 'Military', people: 'People', belief: 'Belief', trust: 'Trust', fairness: 'Fairness', freedom: 'Freedom', nature: 'Nature' };
export const PLACES = 7, verse = id => VERSES[id];
const low = t => t[0].toLowerCase() + t.slice(1), said = v => `"${v}"`, sum = a => a.reduce((n, v) => n + v, 0);

/* ---------- what one can see of a verse ---------- */

// An entry of the song: { ids: [one, or two sung as one], since, old, proved, root }.
export const of = e => e.ids.map(verse), key = e => e.ids.join('+');
export const line = e => e.ids.length > 1 ? `${verse(e.ids[0]).short}, and ${low(verse(e.ids[1]).short)}.` : verse(e.ids[0]).line;
export const short = e => verse(e.ids[0]).short, sign = e => verse(e.ids[0]).sign, spotOf = e => verse(e.ids[0]).spot;
export const age = (s, e) => Math.max(0, Math.floor(s.y - e.since + (e.old || 0)));
export const beside = i => i === 6 ? -1 : i % 2 ? i - 1 : i + 1;
export const rhymes = (song, i, e = song[i]) => { const o = song[beside(i)]; return !!(e && o && sign(e) === sign(o)); };
export const hollow = (s, e) => of(e).every(v => AGES[v.ages][s.era] < .5);
export const helps = (e, c) => !!c && of(e).some(v => v.helps.includes(c.id || c)), harms = (e, c) => !!c && of(e).some(v => v.harms.includes(c.id || c));
export const loud = (s, e) => s.x.loud?.key === key(e) && s.y < s.x.loud.until, tired = (s, e) => !loud(s, e) && (e.tired || 0) > s.y;
export const pip = v => v < 9 ? 0 : v < 30 ? 1 : v < 50 ? 2 : v < 70 ? 3 : 4, STATE = ['breaking', 'weak', 'holding', 'well', 'strong'];
export const years = n => n < 2 ? 'new' : n < 25 ? 'young' : n < 60 ? `${n} years old` : `${n} years old`;
// How strong a verse is now: it grows with age and with every crisis it has carried, it rhymes, it fits the place, or it does not.
export function power(s, song, i, e = song[i]) {
    if (!e) return 0; const a = age(s, e); return (.65 + .85 * Math.min(1, a / 100)) * (1 + .14 * Math.min(3, e.proved || 0)) * (rhymes(song, i, e) ? 1.4 : 1) * (loud(s, e) ? 1.8 : tired(s, e) ? .5 : 1) * (e.root ? 1.7 : 1) * (e.ids.length > 1 ? .72 : 1);
}
export function gives(s, song, i, e = song[i]) { const f = power(s, song, i, e), out = {}; if (e) for (const v of of(e)) { const k = f * AGES[v.ages][s.era]; for (const all of [v.d, v.m]) for (const d in all) out[d] = (out[d] || 0) + all[d] * (all[d] > 0 ? k : Math.min(1.2, k)); } return out; }
export function feeds(e) { const all = {}; for (const v of of(e)) for (const o of [v.d, v.m]) for (const k in o) all[k] = (all[k] || 0) + o[k]; return all; }
export const feedsText = e => { const all = Object.entries(feeds(e)), up = all.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v >= 3 ? 'much ' : v < 2 ? 'a little ' : ''}${Name[k]}`), down = all.filter(([, v]) => v < 0).map(([k]) => Name[k]); return `gives ${up.join(', ')}${down.length ? `, costs ${down.join(' and ')}` : ''}`; };

const brief = id => { const f = Object.entries(feeds({ ids: [id] })), up = f.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 2), down = f.filter(([, v]) => v < 0).slice(0, 1); return `${up.map(([k, v], i) => `${v >= 3 && !i ? 'much ' : ''}${Name[k]}`).join(', ')}${down.length ? `, costs ${Name[down[0][0]]}` : ''}`; };

/* ---------- small helpers ---------- */

const has = (s, id) => s.x.song.some(e => e?.ids.includes(id)), where = (s, k) => s.x.song.findIndex(e => e && key(e) === k), free = s => s.x.song.findIndex(e => !e), full = s => s.x.song.filter(Boolean).length;
const WHO = /^(\w+) ([fm])(\d+)$/;
function somebody(s, kind = 'worker') { const m = WHO.exec(kind), p = person(() => roll(s), { role: m ? m[1] : kind, sex: m?.[2], age: m ? +m[3] : undefined, not: s.x.names }); named(s, p.name); return p; }
function named(s, n) { s.x.names.push(n); if (s.x.names.length > 24) s.x.names.shift(); return n; }
function fill(s, text, who) { return text.replace(/\{([fm])\}/g, (_, k) => { if (who?.sex === k) return who.name; const all = NAMES[k].filter(n => !s.x.names.includes(n)); return named(s, pick(s, all)); }); }
const news = (s, type, more) => s.news.push({ type, ...more });
function later(s, y, what) { s.x.later.push({ y: s.y + y, ...what }); }

/* ---------- learning and forgetting ---------- */

function learn(s, i, e) { s.x.song[i] = e; for (const id of e.ids) { s.x.met[id] = 1; s.x.gone = s.x.gone.filter(g => g.id !== id); } if (e.ids.length === 1 && !e.back) later(s, 13 + roll(s) * 9, { type: 'grown', id: e.ids[0] }); news(s, 'learnt', { at: i, key: key(e), spot: spotOf(e) }); return e; }
const lost = (v, y) => `${said(low(v.short))}, let go in year ${y}`;
// What is lost at once, and what will be told years later.
function forget(s, i, why = {}) {
    const e = s.x.song[i]; if (!e) return ''; const a = age(s, e), y = Math.floor(s.y) + 1, r = rhymes(s.x.song, i), out = []; s.x.song[i] = null; if (s.x.loud?.key === key(e)) s.x.loud = null;
    for (const v of of(e)) {
        const live = AGES[v.ages][s.era] >= .5; const again = s.x.said[`l${v.id}`]; s.x.said[`l${v.id}`] = 1; s.x.gone.push({ id: v.id, y, old: a, by: why.by || null, quiet: why.quiet });
        if (v.relief) { change(s, Object.fromEntries(Object.keys(v.m).filter(k => v.m[k] < 0).map(k => [k, 7]))); change(s, { [v.sign]: -3 }, lost(v, y)); later(s, 6 + roll(s) * 6, { type: 'late', id: v.id }); out.push(v.gone); }
        else if (!live) { change(s, { [v.sign]: 2 }); out.push(pick(s, ['Hardly anybody noticed.', 'They had only been moving their lips.', 'It had been a long time since anybody did it.'])); }
        else { change(s, { [v.sign]: -Math.round(2 + 5 * Math.min(1, a / 100) + (e.proved || 0)) }, lost(v, y)); if (!again && (a >= 40 || e.proved || roll(s) < .7)) later(s, 5 + roll(s) * 7, { type: 'late', id: v.id }); out.push(again ? nextOf(s, 'twice', TWICE).replace('*', said(v.short)) : v.gone); }
    }
    if (a >= 90 && !s.x.said.elder) { s.x.said.elder = 1; out.push('The oldest woman went on humming it for a while, alone.'); }
    s.x.let++; news(s, 'lost', { at: i, key: key(e), spot: spotOf(e), short: short(e), line: line(e), age: a, rhymed: r, relief: of(e).every(v => v.relief) }); const old = s.x.gone.filter(g => g.old >= 80).length; if (old >= 4) mark(s, 'blank', 'stone', 'A stone without words, for the verses nobody knows.'); return out[0];
}
// A song that never takes in anything new grows stiff: the first no is free, every further one in a row costs more, until something new is learnt.
const STIFF = ['The young sing something else down at the river.', 'Three of the young have taken their drum, and gone.', 'Nobody under twenty sits at the fire tonight.', 'They know every word, and nobody listens.', 'The fire is full of old people.'];
function stale(s) { const x = s.x, n = x.row = (x.row || 0) + 1; if (n < 2) return ''; const k = Math.min(n - 1, 5); change(s, { people: -1.6 * k, belief: -1.4 * k, economy: -1.2 * k, military: -.8 * k }, 'a song that took in nothing new'); return STIFF[Math.min(n - 2, 4)]; }
const born = (s, id, more = {}) => ({ ids: [id], since: s.y, old: 0, proved: 0, ...more });

/* ---------- what is asked ---------- */

const seen = (s, id) => s.x.met[id] || has(s, id);
function pool(s) { const all = s.era === 0 ? [...SECOND, ...VILLAGE] : s.era === 1 ? [...TOWN, ...TOWN, ...VILLAGE.filter(id => AGES[VERSES[id].ages][1] >= 1)] : [...CITY, ...CITY, ...TOWN]; return all.filter(id => !seen(s, id)); }
// Who comes with what: more often something that is missing, and something against what is coming.
function choose(s, from = pool(s)) {
    if (!from.length) return null; const c = s.crisis?.phase === 'told' ? s.crisis : null, need = DOM.slice().sort((a, b) => s.d[a] - s.d[b])[0], knows = c && s.x.song.some(e => e && helps(e, c));
    if (c && !knows && roll(s) < .8) { const good = from.filter(id => VERSES[id].helps.includes(c.id)); if (good.length) return pick(s, good); }
    const w = from.map(id => (VERSES[id].sign === need ? 1.9 : 1) * (VERSES[id].sign === s.x.lastSign ? .45 : 1)); let t = roll(s) * sum(w); for (let i = 0; i < from.length; i++) if ((t -= w[i]) <= 0) return from[i]; return from[0];
}
function set(s, q) { s.x.n++; s.x.q = { id: `q${s.x.n}`, ...q }; news(s, 'asked', { kind: q.kind }); }
function askNew(s, id, more = {}) { const v = VERSES[id], who = more.who || somebody(s, v.who); s.x.lastSign = v.sign; s.x.met[id] = 1; const twice = !more.text && s.x.said[`b${id}`]; if (!more.text) s.x.said[`b${id}`] = 1; set(s, { kind: 'new', verse: id, old: 0, who, text: fill(s, more.text || (twice ? nextOf(s, 'anew', ANEW) : v.bring), who), ...more.q }); }
function askBack(s, g, text) { const who = somebody(s, 'stranger'); set(s, { kind: 'new', verse: g.id, old: Math.round(g.old * .6), back: g.y, who, text: fill(s, text || nextOf(s, 'back', BACK), who) }); }
function nextOf(s, name, list) { const i = s.x.turn[name] = (s.x.turn[name] ?? Math.floor(roll(s) * list.length)) + 1; return list[i % list.length]; }

const special = {
    join(s) { const all = [0, 2, 4].filter(i => rhymes(s.x.song, i) && [i, i + 1].every(k => s.x.song[k].ids.length === 1 && age(s, s.x.song[k]) >= 24 && !s.x.song[k].root)); if (!all.length || full(s) < 7 || s.y < 30) return false; const i = pick(s, all); set(s, { kind: 'join', at: i, who: somebody(s, 'worker'), text: nextOf(s, 'join', JOIN) }); return true; },
    hollow(s) { if (!s.era) return false; const all = s.x.song.filter(e => e && e.ids.length === 1 && VERSES[e.ids[0]].turn && !s.x.asked[`h${e.ids[0]}`]); if (!all.length) return false; const e = all.sort((a, b) => age(s, b) - age(s, a))[0], v = VERSES[e.ids[0]]; s.x.asked[`h${v.id}`] = 1; set(s, { kind: 'hollow', key: key(e), who: somebody(s, roll(s) < .5 ? 'worker f19' : 'worker m18'), text: v.laugh }); return true; },
    pay(s) { const all = s.x.song.filter(e => e && e.ids.length === 1 && VERSES[e.ids[0]].pay && !s.x.asked[`p${e.ids[0]}`]); if (!all.length || s.y < 14) return false; const e = pick(s, all), v = VERSES[e.ids[0]]; s.x.asked[`p${v.id}`] = 1; set(s, { kind: 'pay', key: key(e), who: somebody(s, `${v.pay[0]} m${40 + Math.floor(roll(s) * 20)}`), text: v.pay[1] }); return true; },
    twin(s) { const from = new Set(pool(s)), all = TWINS.filter(([a, b]) => from.has(a) && from.has(b) && !s.x.said[`t${a}`]); if (!all.length) return false; const [a, b, text] = pick(s, all); s.x.said[`t${a}`] = s.x.said[`b${a}`] = s.x.said[`b${b}`] = 1; set(s, { kind: 'twin', a, b, who: somebody(s, VERSES[a].who), text }); return true; },
    back(s) { const all = s.x.gone.filter(g => s.y - g.y >= 22 && !VERSES[g.id].relief && AGES[VERSES[g.id].ages][s.era] >= .7 && !s.x.asked[`b${g.id}`] && !has(s, g.id)); if (!all.length || s.y < 45) return false; const g = pick(s, all); s.x.asked[`b${g.id}`] = 1; askBack(s, g); return true; }
};
function ask(s) {
    const x = s.x; if (x.soon.length) { const q = x.soon.shift(); if (q.kind === 'back') { const g = x.gone.find(g => g.id === q.id); if (g && !has(s, g.id)) return askBack(s, g, 'It was sung once more, and it helped. Should it stay?'); } else if (q.kind === 'upstream') { if (!has(s, q.id)) return askNew(s, q.id, { who: somebody(s, 'stranger'), text: 'The people upstream sang us theirs. Some of us are still humming it.' }); } else return set(s, q); }
    // After a fall the song grows again: two survivors remember different things, and one place is free.
    if (s.falls && full(s) < 6) { const from = pool(s), a = choose(s, from), b = a && choose(s, from.filter(id => VERSES[id].sign !== VERSES[a].sign)); if (a && b) return set(s, { kind: 'twin', a, b, first: true, who: somebody(s, VERSES[a].who), text: nextOf(s, 'ruin', RUIN) }); }
    if (x.plain >= 2 || x.plain && roll(s) < .62) { const kinds = ['join', 'hollow', 'pay', 'twin', 'back'].filter(k => k !== x.lastKind); while (kinds.length) { const k = kinds.splice(Math.floor(roll(s) * kinds.length), 1)[0]; if (special[k](s)) { x.plain = 0; x.lastKind = k; return; } } }
    x.plain++; const id = choose(s); if (id) return askNew(s, id); if (!special.back(s)) { const g = x.gone.filter(g => !has(s, g.id)); if (g.length) askBack(s, pick(s, g)); }
}
const TWICE = ['* is lost a second time. It went faster than the first.', 'They had found *, and now they have mislaid it again.', '* goes again. The stranger who brought it shakes his head.', 'For a while they knew *, and for a while they were proud of it.'];
const KNOWS = ['Everybody knows what to do.', 'Nobody has to give an order.', 'They sing, and their hands already know.', 'Somebody begins, and all the others join in.', 'The children know it too.', 'There is no need to shout.'];
const LOUD = ['The whole bank sings it:', 'They sing it until they are hoarse:', 'Even the dogs join in:', 'One hears it on the other bank:', 'They sing it at the oars, and at the ovens:', 'Somebody sings it from a roof:', 'It goes from door to door:', 'They sing it to the babies, much too loud:', 'The potter beats time on his pots:', 'Four hundred steps away one can hear it:', 'They sing it twice, because the first time was so good:'];
const ROOM = ['There was room. They sing it the same evening.', 'Nobody had to give anything up for it.', 'It fits, as if the place had been kept for it.', 'They learn it quickly. There was a hole where it goes.'];
const AGAIN = ['They sing it until it is dark:', 'By morning everybody knows it:', 'Somebody hums it over the pot:', 'A child gets it right at the first try:', 'They scratch it into a black wall:', 'It sounds strange, and then it does not:', 'Two sing it, and then seven, and then all:', 'They sing it while they clear the stones:'];
const ANEW = ['One line has come back by itself.', 'A cart driver sang it once too often, and now it is stuck.', 'Three children sing it, and none of them says who taught them.', 'Somebody found it at the bottom of a chest, on a potsherd.', 'It was in the air again this spring.'];
const RUIN = ['Two survivors remember different things.', 'Two people sit at one fire, and each hums something else.', 'A boy and his aunt cannot agree how it went on.', 'Somebody has come back from the hills, singing.', 'The potter remembers one line. His wife remembers another.', 'Two old enemies share a blanket, and remember.'];
const wise = s => sum(s.x.song.filter(Boolean).flatMap(of).map(v => v.wise || 0));
// Of six old people, how many still know it: fewer with every year.
const know = (s, g) => clamp(5 - Math.floor((s.y - g.y) / 28) + Math.min(1, wise(s)), 1, 6);
const lostHelp = (s, c) => s.x.gone.filter(g => VERSES[g.id].helps.includes(c.id)).sort((a, b) => b.y - a.y)[0];
const sentHelp = (s, c) => s.x.sent.filter(g => !has(s, g.id) && VERSES[g.id].helps.includes(c.id)).at(-1);
const N = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'All'];

function struck(s, c) {
    const x = s.x, all = x.song.map((e, i) => ({ e, i })).filter(({ e }) => e && helps(e, c)); let by = 0; x.saved = [];
    for (const { e, i } of all) { by += EASE * clamp(power(s, x.song, i) * (hollow(s, e) ? .4 : 1), .45, 1.9); e.proved = (e.proved || 0) + 1; x.saved.push(short(e)); }
    x.worse = null; if (all.length) { ease(s, Math.min(1, by)); note(s, all.length > 1 ? `${nextOf(s, 'knows', KNOWS)} ${said(short(all[0].e))}, and ${said(low(short(all[1].e)))}.` : `${nextOf(s, 'knows', KNOWS)} ${said(line(all[0].e))}`, 'check'); }
    news(s, 'shine', { keys: all.map(({ e }) => key(e)) }); const bad = x.song.find(e => e && of(e).some(v => HARMS[`${c.id} ${v.id}`])), list = [];
    if (bad) { const v = of(bad).find(v => HARMS[`${c.id} ${v.id}`]); list.push({ kind: 'harm', key: key(bad), v: v.id, crisis: c.id, who: somebody(s, 'worker'), text: HARMS[`${c.id} ${v.id}`][0] }); }
    if (!all.length) { const g = lostHelp(s, c); list.push({ kind: 'recall', crisis: c.id, lost: g?.id || null, was: g?.y, know: g ? know(s, g) : 0, who: somebody(s, g ? 'worker f74' : 'worker'), text: BLANK[c.id] }); }
    if (list.length) { set(s, list.shift()); x.soon.unshift(...list); if (x.soon.length) x.next = 1; }
}
// Why it went as it went, in one line that names the old decision.
function after(s) {
    const L = s.last, x = s.x; if (!L || L.told) return; L.told = 1; x.crises++; const g = lostHelp(s, { id: L.id }), v = x.worse && VERSES[x.worse];
    if (!L.well && v) note(s, `${said(v.short)} made it worse, and they knew it.`, 'sad'); else if (!L.well && g && !x.saved?.length) note(s, `${said(VERSES[g.id].short)} would have helped. You let it go in year ${g.y}.`, 'sad'); else if (!L.well && !x.saved?.length && sentHelp(s, { id: L.id })) { const o = sentHelp(s, { id: L.id }); note(s, `${said(VERSES[o.id].short)} would have helped. You sent it away in year ${o.y}.`, 'sad'); } else if (!L.well && x.saved?.length) note(s, `${said(x.saved[0])} was not strong enough alone.`, 'sad');
    x.saved = []; x.worse = null; x.next = Math.max(x.next, 4);
}

/* ---------- what the player does ---------- */

const done = (s, gap) => { s.x.q = null; s.x.next = s.x.soon.length ? 2 : gap ?? (s.falls && full(s) < 6 ? 5 : GAP[0] + Math.floor(roll(s) * (GAP[1] - GAP[0] + 1))); };
function take(s, id, at, old = 0, back) { s.x.row = 0; const e = learn(s, at, born(s, id, { old, back: !!back })), i = at; if (rhymes(s.x.song, i)) { const o = s.x.song[beside(i)]; note(s, s.x.said.rhyme ? `${said(short(e))} rhymes with ${said(low(short(o)))}.` : `${said(short(e))} and ${said(low(short(o)))} rhyme. Side by side, both are stronger.`, 'spirit'); s.x.said.rhyme = 1; } return e; }
function answer(s, q, id) {
    const x = s.x, song = x.song;
    if (q.kind === 'new') {
        const v = VERSES[q.verse], at = free(s);
        if (id === 'forget:new' || id === 'leave') { x.refused = (x.refused || 0) + 1; const cold = stale(s); if (q.back) x.asked[`b${v.id}`] = 1; done(s); news(s, 'refused', { id: v.id }); x.sent.push({ id: v.id, y: Math.floor(s.y) + 1 }); return cold ? cold : q.back ? `${said(v.short)} went back down the river.` : nextOf(s, 'no', [`${q.who.name} hums it a while longer, and stops.`, `${q.who.name} nods, and sings it at home.`, `Nobody learns it. ${q.who.name} moves on in spring.`, `${q.who.name} had expected that.`, `They clapped politely. It was not learned.`]); }
        if (id === 'take' && at >= 0) { take(s, v.id, at, q.old, q.back); done(s); return nextOf(s, 'room', ROOM); }
        if (!id.startsWith('forget:')) return; const i = where(s, id.slice(7)); if (i < 0) return; const e = song[i], text = forget(s, i, { by: v.short }); take(s, v.id, i, q.old, q.back); done(s); return text;
    }
    if (q.kind === 'twin') {
        const [, w] = id.split(':'); if (id === 'hear:none') { x.met[q.a] = x.met[q.b] = 1; const cold = stale(s); done(s); for (const i of [q.a, q.b]) x.sent.push({ id: i, y: Math.floor(s.y) + 1 }); if (cold) return cold; return nextOf(s, 'neither', ['Both were offended, and for once they agreed.', 'They went home together, and sang both on the way.', 'Neither was learned. It was a quiet evening.']); } if (w !== q.a && w !== q.b) return; const v = VERSES[w], o = VERSES[w === q.a ? q.b : q.a]; x.met[v.id] = 1; if (!q.first) x.met[o.id] = 1; x.q = null;
        const at = free(s); if (at >= 0) { take(s, v.id, at); done(s); return `${nextOf(s, 'again', AGAIN)} ${said(v.line)}`; }
        askNew(s, v.id, { who: w === q.a ? q.who : undefined, q: { chosen: true }, text: `They will sing ${said(low(v.short))}. One must go.` }); return;
    }
    if (q.kind === 'join') { const a = song[q.at], b = song[q.at + 1]; if (id === 'apart' || !a || !b) { done(s); return 'They take a breath in between. It is still two.'; } const e = { ids: [a.ids[0], b.ids[0]], since: Math.max(a.since - a.old, b.since - b.old), old: 0, proved: Math.max(a.proved, b.proved) }; song[q.at] = e; song[q.at + 1] = null; x.joined = (x.joined || 0) + 1; news(s, 'joined', { at: q.at, key: key(e), spot: spotOf(e) }); mark(s, 'two', 'pillar', `Here two verses became one: ${line(e)}`); done(s); return `One line now: ${said(line(e))} There is room for another.`; }
    if (q.kind === 'hollow') {
        const i = where(s, q.key), v = VERSES[q.key], t = VERSES[v.turn]; if (i < 0) { done(s); return; }
        if (id === 'turn') { song[i] = null; x.gone = x.gone.filter(g => g.id !== t.id); learn(s, i, born(s, t.id, { old: 0, from: v.id })); x.turned = (x.turned || 0) + 1; change(s, { belief: -3 }); done(s); return nextOf(s, 'turned', ['The old ones shake their heads, and learn it.', 'It sounds odd for a year, and then as if it had always been so.', 'Two words are new. One old man leaves the choir.', 'The children correct their parents.']); }
        if (id === 'go') { const text = forget(s, i, { quiet: true }); done(s); return text; } change(s, { belief: 5 }); tag(s, 'kept', .6); done(s); return 'They sing it anyway, and hold hands while they do.';
    }
    if (q.kind === 'pay') { const i = where(s, q.key), v = VERSES[q.key]; if (i < 0) { done(s); return; } if (id === 'sell') { const [, , by, out] = v.pay; forget(s, i, { by: 'a price' }); change(s, by); tag(s, 'favour', .8); x.sold = (x.sold || 0) + 1; done(s); return out; } tag(s, 'honest', .8); change(s, Object.fromEntries(Object.keys(v.pay[2]).map(k => [k, -2]))); done(s); return nextOf(s, 'keep', [`${q.who.name} smiles, and will come again.`, `${q.who.name} takes the offer down the river.`, `They sang it a little louder that evening.`, `${q.who.name} had not expected that, and says so.`]); }
    if (q.kind === 'harm') { const T = HARMS[`${q.crisis} ${q.v}`], i = where(s, q.key), e = song[i]; done(s, 6); if (id === 'hold') { ease(s, -.35); tag(s, 'kept'); if (e) e.old += 15; x.worse = q.v; return T[3]; } ease(s, .22); tag(s, 'broken', .6); if (e) { e.since = s.y; e.old = 0; e.proved = 0; } return T[4]; }
    if (q.kind === 'recall') {
        const c = { id: q.crisis }, g = q.lost && VERSES[q.lost]; done(s, 6);
        if (id === 'ask') { change(s, { economy: -3 }); if (roll(s) * 6 < q.know) { ease(s, .6); x.saved = [g.short]; x.soon.push({ kind: 'back', id: g.id }); news(s, 'recalled', { id: g.id }); mark(s, 'elders', 'olive', 'The tree of the old ones, who still knew the words.'); return `${q.who.name} has it: ${said(g.line)}`; } return `${q.who.name} gets as far as the second word.`; }
        if (id === 'learn') { change(s, { economy: -9 }); ease(s, .42); const from = Object.values(VERSES).filter(v => !v.new && !has(s, v.id) && v.helps.includes(c.id) && AGES[v.ages][s.era] >= .75); if (from.length) x.soon.push({ kind: 'upstream', id: pick(s, from).id }); return 'A boat of grain went upstream. A song came back.'; }
        if (id === 'force') { ease(s, .36); tag(s, 'force', 1.4); change(s, { military: 2 }); return 'Somebody shouted, and it worked. He is still shouting.'; }
        ease(s, .14); change(s, { people: -4 }); tag(s, 'gentle'); return 'Everybody helped. Two of them did not come home.';
    }
}
// The two deeds that are always there.
const singable = s => s.x.loud && s.y < s.x.loud.until ? [] : s.x.song.filter(e => e && !tired(s, e));
export const swaps = (s, only) => { const x = s.x, song = x.song, n = l => [0, 2, 4].filter(i => rhymes(l, i)).length, now = n(song), out = []; if (s.y < (x.moved || -99) + 8) return out; for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) { if (!song[i] || !song[j] || only !== undefined && i !== only && j !== only) continue; const l = song.slice(); [l[i], l[j]] = [l[j], l[i]]; if (n(l) > now) out.push([i, j]); } return out; };
function sing(s, k) { const i = where(s, k), e = s.x.song[i]; if (!e || !singable(s).includes(e)) return; s.x.loud = { key: k, until: s.y + 9 }; e.tired = s.y + 27; news(s, 'loud', { key: k, spot: spotOf(e) }); s.x.sung++; return `${nextOf(s, 'loud', LOUD)} ${said(line(e))}`; }
function swap(s, i, j) { const song = s.x.song; if (!swaps(s).some(([a, b]) => a === i && b === j)) return; [song[i], song[j]] = [song[j], song[i]]; for (const e of [song[i], song[j]]) e.old -= Math.min(12, age(s, e)); s.x.moved = s.y; news(s, 'swapped', { a: i, b: j }); const at = rhymes(song, i) ? i : j; return `${said(short(song[at]))} now rhymes with ${said(low(short(song[beside(at)])))}. They must learn the order again.`; }

// A feast for singers: somebody with a verse comes at once, and it costs bread.
export const callable = s => !s.x.q && s.x.next > 4 && s.y >= (s.x.called ?? -99) + 10 && s.y < 204;
function call(s) { if (!callable(s)) return; s.x.called = s.y; s.x.next = 2; s.x.plain = 0; change(s, { economy: -4 }); return nextOf(s, 'call', ['There is bread for whoever can sing. Somebody is already coming.', 'A pot is put on. Singers can smell that from far away.', 'They light a fire at the landing, and wait for a voice.']); }

/* ---------- the questions as they are shown ---------- */

const takes = (s, e, i, c) => { const t = [Name[sign(e)]]; if (hollow(s, e)) t.push('hollow'); else if (age(s, e) >= 60) t.push('old'); if (rhymes(s.x.song, i)) t.push('rhymes'); if (helps(e, c)) t.push('helps now'); return t.join(', '); };
function shown(s) {
    const q = s.x.q; if (!q) return null; const base = { id: q.id, kind: q.kind, who: q.who, text: q.text, still: true, q }, c = s.crisis;
    if (q.kind === 'new') { const v = VERSES[q.verse], at = free(s), t = `${q.text} ${said(v.line)}`; return at >= 0 ? { ...base, text: t, picks: [{ id: 'take', label: 'Learn it', hint: 'there is a free place' }, { id: 'leave', label: 'Let it pass', hint: 'the place stays free' }] } : { ...base, text: t, picks: [...s.x.song.map((e, i) => ({ id: `forget:${key(e)}`, label: short(e), hint: takes(s, e, i, c) })), { id: 'forget:new', label: 'The new one', hint: s.x.row > 0 ? 'The young are tired of always hearing no' : takes(s, born(s, v.id, { old: q.old }), 6, c).replace(', rhymes', '') }] }; }
    if (q.kind === 'twin') return { ...base, picks: [...[q.a, q.b].map(id => ({ id: `hear:${id}`, label: VERSES[id].line, hint: brief(id) })), ...(q.first ? [] : [{ id: 'hear:none', label: 'Neither', hint: 'nothing is forgotten' }])] };
    if (q.kind === 'join') { const [a, b] = [s.x.song[q.at], s.x.song[q.at + 1]]; return { ...base, title: `${short(a)}, and ${low(short(b))}`, picks: [{ id: 'join', label: 'Sing them as one', hint: 'a free place, each weaker' }, { id: 'apart', label: 'Keep them apart', hint: 'both stay strong' }] }; }
    if (q.kind === 'hollow') { const v = VERSES[q.key], t = VERSES[v.turn]; return { ...base, title: v.line, picks: [{ id: 'turn', label: t.line, hint: 'new words, its years start again' }, { id: 'go', label: 'Let it go', hint: 'a free place' }, { id: 'keep', label: 'Sing it anyway', hint: 'Belief gains, the verse fades' }] }; }
    if (q.kind === 'pay') { const v = VERSES[q.key], k = Object.keys(v.pay[2])[0]; return { ...base, title: v.line, picks: [{ id: 'sell', label: 'Take the offer', hint: `much ${Name[k]}, the verse is lost` }, { id: 'refuse', label: 'Keep the verse', hint: `Trust grows, a little less ${Name[k]}` }] }; }
    if (q.kind === 'harm') { const T = HARMS[`${q.crisis} ${q.v}`], v = VERSES[q.v]; return { ...base, title: v.line, picks: [{ id: 'hold', label: T[1], hint: 'harder now, but Trust grows' }, { id: 'break', label: T[2], hint: 'easier now, but Trust falls' }] }; }
    if (q.kind === 'recall') { const g = q.lost && VERSES[q.lost], o = !g && sentHelp(s, { id: q.crisis }); return { ...base, title: g ? 'We used to know how to do this' : o ? 'Somebody once sang us one' : 'Nobody ever knew a verse for this', text: g ? `${q.who.name} hums ${said(low(g.short))}, and stops. It went in year ${q.was}.` : o ? `It was ${said(low(VERSES[o.id].short))}. We sent it away in year ${o.y}.` : q.text, picks: [...(g ? [{ id: 'ask', label: 'Ask the old ones', hint: q.know > 5 ? 'all six of them still know it' : `${N[q.know].toLowerCase()} of six still ${q.know === 1 ? 'knows' : 'know'} it` }] : []), { id: 'learn', label: 'Learn it upstream', hint: 'sure, and costs much Economy' }, ...(g ? [] : [{ id: 'force', label: 'Follow the loudest', hint: 'it helps, and costs Freedom' }]), { id: 'hands', label: 'Do without', hint: 'costs People, helps a little' }] }; }
    return null;
}

/* ---------- a careful player, who sees only what the page shows ---------- */

// It counts like a person: signs, old or not, rhymes or not, hollow or not, and whether it helps against what is coming.
function worth(s, song) {
    const need = [3, 2.4, 1.5, .9, .5], have = {}, c = s.crisis?.phase === 'told' ? s.crisis : null; let v = 0, help = 0;
    song.forEach((e, i) => { if (!e) return; const k = (hollow(s, e) ? .3 : 1) * (age(s, e) >= 60 ? 1.4 : age(s, e) >= 25 ? 1.15 : 1) * (rhymes(song, i, e) ? 1.3 : 1), f = feeds(e); for (const d in f) if (d in s.d) have[d] = (have[d] || 0) + (f[d] > 0 ? (f[d] >= 3 ? 3 : f[d]) * k : f[d]); else v += f[d] < 0 ? (s.warn.some(w => w.id === d) ? -3 : -.8) : s.warn.some(w => w.id === d) ? 2 : .2; if (helps(e, c)) help++; if (harms(e, c)) v -= 4; });
    for (const d of DOM) v += need[pip(s.d[d])] * Math.min(have[d] || 0, 6) - ((have[d] || 0) < 2 ? 5 : 0); return v + Math.min(help, 2) * 4;
}
const without = (s, id, only) => { const q = s.x.q, song = s.x.song.slice(); if (id === 'forget:new') return song; const i = where(s, id.slice(7)); song[i] = born(s, q.verse, { old: q.old }); return song; };
const best = (list, f) => list.map(id => [id, f(id)]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
const placed = (s, id) => { const song = s.x.song.slice(), at = free(s); if (at >= 0) { song[at] = born(s, id); return song; } let top = song, v = -1e9; for (let i = 0; i < 7; i++) { const l = song.slice(); l[i] = born(s, id); const w = worth(s, l); if (w > v) { v = w; top = l; } } return top; };
function careful(s) {
    const a = shown(s), x = s.x; if (!a) {
        const c = s.crisis, can = singable(s); if (c?.phase === 'told' && c.at - s.y < 4) { const e = can.find(e => helps(e, c)); if (e) return `sing:${key(e)}`; } if (c?.phase === 'told' && !x.song.some(e => e && helps(e, c)) && callable(s) && c.at - s.y > 2 && pip(s.d.economy) > 1) return 'call'; const weak = DOM.filter(k => pip(s.d[k]) < 2).sort((p, q) => s.d[p] - s.d[q])[0]; if (weak && !(c && s.crisis.phase === 'told')) { const e = can.filter(e => sign(e) === weak && !hollow(s, e)).sort((p, q) => age(s, q) - age(s, p))[0]; if (e) return `sing:${key(e)}`; }
        const w = swaps(s).map(([i, j]) => { const l = x.song.map(e => e && { ...e }); [l[i], l[j]] = [l[j], l[i]]; for (const k of [i, j]) l[k].old -= Math.min(12, age(s, l[k])); return [`swap:${i}:${j}`, worth(s, l) - worth(s, x.song)]; }).sort((p, q) => q[1] - p[1])[0]; return w && w[1] > 1 ? w[0] : null;
    }
    const q = x.q, ids = a.picks.map(p => p.id); if (q.kind === 'new') return ids[0] === 'take' ? (VERSES[q.verse].relief && worth(s, placed(s, q.verse)) < worth(s, x.song) ? 'leave' : 'take') : best(ids, id => worth(s, without(s, id)));
    if (q.kind === 'twin') return best(ids, id => id === 'hear:none' ? worth(s, x.song) : worth(s, placed(s, id.slice(5)))); if (q.kind === 'join') return 'join'; if (q.kind === 'hollow') return 'turn';
    if (q.kind === 'pay') { const k = Object.keys(VERSES[q.key].pay[2])[0]; return pip(s.d[k]) < 2 && !s.warn.some(w => w.id === 'fairness') ? 'sell' : 'refuse'; } if (q.kind === 'harm') return pip(Math.min(...DOM.map(k => s.d[k]))) < 3 ? 'break' : 'hold';
    return ids.includes('ask') && q.know >= 3 ? 'ask' : pip(s.d.economy) > 1 ? 'learn' : ids.includes('force') ? 'force' : 'hands';
}
function favour(s, d) {
    const a = shown(s), x = s.x, n = song => sum(song.map((_, i) => gives(s, song, i)[d] || 0)); if (!a) { const e = singable(s).filter(e => sign(e) === d)[0]; if (e) return `sing:${key(e)}`; const w = swaps(s).map(([i, j]) => { const l = x.song.slice(); [l[i], l[j]] = [l[j], l[i]]; return [`swap:${i}:${j}`, n(l) - n(x.song)]; }).sort((p, q) => q[1] - p[1])[0]; return w && w[1] > .5 ? w[0] : null; }
    const q = x.q, ids = a.picks.map(p => p.id); if (q.kind === 'new') return ids[0] === 'take' ? (feeds(born(s, q.verse))[d] > 0 ? 'take' : 'leave') : best(ids, id => n(without(s, id))); if (q.kind === 'twin') return best(ids, id => id === 'hear:none' ? .01 : VERSES[id.slice(5)].d[d] || 0); if (q.kind === 'join') return sign(x.song[q.at]) === d ? 'apart' : 'join'; if (q.kind === 'hollow') return VERSES[q.key].sign === d ? 'turn' : 'go';
    if (q.kind === 'pay') return VERSES[q.key].pay[2][d] ? 'sell' : 'refuse'; if (q.kind === 'harm') return d === 'belief' ? 'hold' : 'break'; return ids.includes('ask') ? 'ask' : d === 'military' ? 'force' : d === 'economy' ? 'hands' : 'learn';
}

/* ---------- the version ---------- */

export default {
    id: 'song', name: 'The Song of Seven', line: 'A people can carry only seven things.', pace: .42, wear: 1,
    how: ['What this people knows is a song of seven verses.', 'When an eighth comes, you say which one is forgotten.'],
    start(s) {
        const x = s.x = { song: [], gone: [], met: {}, asked: {}, said: {}, turn: {}, names: [], later: [], soon: [], q: null, n: 0, next: 9, plain: 0, let: 0, sung: 0, crises: 0, loud: null, at: 0, none: {}, sent: [] };
        const two = SECOND.slice(), extra = [two.splice(Math.floor(roll(s) * two.length), 1)[0], two.splice(Math.floor(roll(s) * two.length), 1)[0]], mate = { seed: 'wells', cover: 'watch', guest: 'salt', bowl: 'salt' }, [m, n] = extra.map(id => mate[id]), rest = ['wells', 'watch', 'salt'].filter(id => id !== m);
        // One pair rhymes from the first evening on. Another could, if somebody moved it.
        if (m !== n && rest[0] !== n) rest.reverse(); const order = [m, extra[0], rest[0], 'dead', rest[1], extra[1], 'fish'], ages = { wells: 22, watch: 30, salt: 9, dead: 40, fish: 26, seed: 14, cover: 16, guest: 12, bowl: 18 };
        x.song = order.map(id => ({ ids: [id], since: 0, old: ages[id], proved: 0, first: true })); for (const id of order) { x.met[id] = 1; if (id !== 'fish') later(s, 24 + roll(s) * 40, { type: 'grown', id }); }
    },
    tick(s) {
        const x = s.x, dy = s.y - x.at; x.at = s.y; after(s); for (const [i, e] of x.song.entries()) if (e) { const g = gives(s, x.song, i); for (const k in g) if (k in s.d) s.d[k] = clamp(s.d[k] + g[k] * G * dy * (g[k] > 0 ? clamp((TOP - s.d[k]) / 40, .04, 1.6) : 1)); else s.m[k] = clamp(s.m[k] + g[k] * FEEL * dy * (g[k] > 0 ? (100 - s.m[k]) / 50 : s.m[k] / 50)); }
        // A part of society of which no verse sings wears out, and that is said at the end.
        for (const k of DOM) if (x.song.some(e => e && feeds(e)[k] > 0)) x.none[k] = null; else { const y = x.none[k] ||= Math.floor(s.y) + 1, T = (s.toll ||= {})[k] ||= {}, w = `no verse for ${Name[k]} since year ${y}`; T[w] = (T[w] || 0) + .2 * dy; }
        const L = s.looks; L.wall = has(s, 'wall') ? 2 : ['summer', 'strong', 'list', 'count'].some(id => has(s, id)) ? 1 : 0; L.festival = has(s, 'dance') && (s.y % 24 < 5); L.quiet = has(s, 'quiet') || full(s) < 4; L.dark = full(s) < 3; L.patrol = ['watch', 'spy', 'change'].filter(id => has(s, id)).length + (has(s, 'quiet') ? 2 : 0) || undefined; L.shut = has(s, 'gate') ? undefined : has(s, 'list') || has(s, 'count') || undefined;
        const alive = new Set(x.song.filter(Boolean).flatMap(of).map(v => v.spot)); L.gone = [...new Set(x.gone.filter(g => s.y - g.y < 30).map(g => VERSES[g.id].spot))].filter(p => !alive.has(p));
        for (const e of x.song) if (e) for (const v of of(e)) if (v.mark && age(s, e) >= 85 && !e.back) mark(s, `song-${v.id}`, v.mark[0], v.mark[1]);
        x.quiet = (x.quiet || 0) + 1; if (x.next > 0) x.next--; const due = x.next > 3 && x.quiet > 4 && !(s.crisis?.phase === 'here') && x.later.filter(l => l.y <= s.y).sort((a, b) => (a.type === 'late' ? 0 : 1) - (b.type === 'late' ? 0 : 1) || a.y - b.y)[0];
        if (due) { x.later.splice(x.later.indexOf(due), 1); told(s, due); } if (x.next <= 0 && !x.q && s.y < 207) ask(s);
    },
    struck, holds: s => !!s.x.q || !!s.x.soon.some(q => q.kind === 'recall' || q.kind === 'harm'), asks: shown,
    moves(s) { const a = shown(s); if (a) return a.picks.map(p => ({ id: p.id, label: p.label, hint: p.hint, domain: null })); return [...singable(s).map(e => ({ id: `sing:${key(e)}`, label: `Sing aloud: ${short(e)}`, hint: 'strong for 9 years, then tired for 18', domain: sign(e) })), ...swaps(s).slice(0, 4).map(([i, j]) => { const l = s.x.song.slice(); [l[i], l[j]] = [l[j], l[i]]; const at = rhymes(l, i) && !(rhymes(s.x.song, i)) ? i : j; return { id: `swap:${i}:${j}`, label: `Swap ${low(short(s.x.song[i]))} and ${low(short(s.x.song[j]))}`, hint: `${Name[sign(l[at])]} rhymes, both lose 12 years` }; }), ...(callable(s) ? [{ id: 'call', label: 'Invite singers', hint: 'a new verse now, costs a little Economy' }] : [])]; },
    act(s, id) { const q = s.x.q; s.x.quiet = 0; if (q) { if (!shown(s).picks.some(p => p.id === id)) return; const before = q.id, out = answer(s, q, id); s.x.answered = before; return out; } const [what, a, b] = id.split(':'); return what === 'call' ? call(s) : what === 'sing' ? sing(s, a) : what === 'swap' ? swap(s, +a, +b) : undefined; },
    skip(s) { const q = s.x.q; if (!q) return; if (q.kind !== 'new' && q.kind !== 'twin' && q.kind !== 'join') { const p = shown(s).picks; this.act(s, p.at(-1).id); return; } const all = s.x.song.map((e, i) => [e, i]).filter(([e]) => e).sort((a, b) => age(s, b[0]) - age(s, a[0])); if (all.length) { const [e, i] = all[0]; note(s, `Nobody decided. By spring ${said(short(e))} was gone, and so was the new one.`, 'sad'); forget(s, i, { by: 'nothing' }); } done(s); },
    tells(s) {
        const x = s.x, c = s.crisis, out = [`How things are: ${DOM.map(k => `${Name[k]} ${STATE[pip(s.d[k])]}`).join(', ')}.`, 'The song. One and two, three and four, five and six stand side by side. Two with the same sign, side by side, rhyme and are stronger:'];
        x.song.forEach((e, i) => out.push(e ? `${i + 1}. ${said(line(e))} ${feedsText(e)}. ${age(s, e) < 2 ? 'New' : `${age(s, e)} years old`}${rhymes(x.song, i) ? ', rhymes' : ''}${hollow(s, e) ? ', hollow: hardly anybody does it here any more' : ''}${e.proved ? `, has carried them through ${e.proved === 1 ? 'a bad time' : `${e.proved} bad times`}` : ''}${loud(s, e) ? ', is sung aloud now' : tired(s, e) ? ', tired' : ''}${helps(e, c) ? `. HELPS against: ${low(CRISES[c.id].name)}` : ''}${harms(e, c) ? `. MAKES IT WORSE: ${low(CRISES[c.id].name)}` : ''}` : `${i + 1}. (a free place)`));
        if (c && !x.song.some(e => e && helps(e, c))) out.push(`No verse of yours helps against this: ${low(CRISES[c.id].name)}.`); if (x.q?.kind === 'new') { const v = VERSES[x.q.verse], e = born(s, v.id, { old: x.q.old }), places = x.song.map((o, i) => o && beside(i) >= 0 && x.song[beside(i)] && sign(x.song[beside(i)]) === v.sign ? short(o) : null).filter(Boolean); out.push(`The new verse: ${said(v.line)} ${feedsText(e)}. ${x.q.old ? `It was yours until year ${x.q.back}, and is ${x.q.old} years old. ` : ''}${helps(e, c) ? `HELPS against: ${low(CRISES[c.id].name)}. ` : ''}${harms(e, c) ? `MAKES IT WORSE: ${low(CRISES[c.id].name)}. ` : ''}${places.length ? `It takes the place of what goes. It would rhyme in the place of: ${places.join(', ')}.` : ''}`); }
        return out;
    },
    careful, favour,
    // What survivors can carry with them: one line of their own song.
    memories(s) { const all = s.x.song.map((e, i) => ({ e, i })).filter(({ e }) => e).flatMap(({ e, i }) => e.ids.map(id => ({ id, v: power(s, s.x.song, i) }))).filter(({ id }) => !VERSES[id].relief && AGES[VERSES[id].ages][s.era] >= .5).sort((a, b) => b.v - a.v), out = [], signs = new Set(); for (const o of all) if (!signs.has(VERSES[o.id].sign)) { signs.add(VERSES[o.id].sign); out.push(o); } const worst = s.x.gone.filter(g => g.old >= 20 && VERSES[g.id].sign === s.why).at(-1); if (worst) { s.x.blame = { id: worst.id, y: worst.y }; note(s, `It began in year ${worst.y}, when ${said(low(VERSES[worst.id].short))} was let go.`, 'sad'); } return out.slice(0, 3).map(({ id }) => ({ id: `v-${id}`, label: VERSES[id].short, text: said(VERSES[id].line) })); },
    again(s, id) {
        const x = s.x, was = id.startsWith('v-') ? id.slice(2) : { economy: 'seed', military: 'watch', people: 'salt', belief: 'names', trust: 'guest', fairness: 'bowl', freedom: 'gate' }[id] || 'wells', old = x.song.find(e => e?.ids.includes(was)); for (const e of x.song) if (e) for (const v of e.ids) if (v !== was) x.gone.push({ id: v, y: Math.floor(s.y) + 1, old: age(s, e), by: 'the fall', quiet: true });
        x.song = Array(7).fill(null); x.song[0] = { ids: [was], since: s.y, old: old ? Math.max(40, age(s, old)) : 40, proved: old?.proved || 0, root: true }; x.met = { [was]: 1 }; x.gone = x.gone.filter(g => g.id !== was); x.q = null; x.soon = []; x.later = []; x.sent = []; x.loud = null; x.none = {}; x.next = 4; x.plain = 0; x.fell = s.y; x.called = -99; s.d[VERSES[was].sign] = 60; x.root = was; news(s, 'learnt', { at: 0, key: was, spot: VERSES[was].spot }); note(s, 'Six places are free. For once nothing has to go.', 'spirit');
    },
    ending(s, how) {
        const x = s.x, all = x.song.filter(Boolean), oldest = all.slice().sort((a, b) => age(s, b) - age(s, a))[0], root = all.find(e => e.root), pairs = [0, 2, 4].filter(i => rhymes(x.song, i)).length, dead = all.filter(e => hollow(s, e)).length, hard = all.filter(e => of(e).some(v => v.relief)).length, first = all.filter(e => e.first).length, two = all.filter(e => e.ids.length > 1).length;
        const missed = x.gone.filter(g => !g.quiet && g.old >= 30).sort((a, b) => b.old - a.old)[0], known = [oldest && `The oldest verse: ${said(line(oldest))} ${age(s, oldest)} years.`, missed && `What is missed most: ${said(VERSES[missed.id].line)} It went in year ${missed.y}.`, `${x.let} ${x.let === 1 ? 'verse was' : 'verses were'} let go, and the song goes on.`].filter(Boolean);
        if (how === 'fallen') return all.length <= 3 ? { id: 'gaps', title: 'A song with gaps', text: 'Two shepherds hum it. Neither knows how it goes on.', known: known.slice(0, 2) } : { known: known.slice(0, 2) };
        const E = (id, title, text) => ({ id, title, text, known }); if (s.falls && s.x.fell >= 200) return E('last', 'One line left', `The end of the second hundred years took everything else. Forty people sit on the bank, and sing ${said(line(root || all[0]))}`); if (root) return E('oneline', 'It grew from one line', `Everything else was lost. ${said(line(root))} was enough to begin again.`); if (s.falls) return { known };
        if (first >= 5) return E('same', 'The same song', 'Somebody from the first evening would know almost every line. He would not know the town.'); if (dead >= 2) return E('hollow', 'Beautiful, and long ago', 'They sing it on feast days, with great feeling. Then they go home, and do something else.'); if (hard >= 2) return E('hard', 'A hard song', 'It works. Nobody hums it on the way home.');
        if (two >= 2) return E('breath', 'Nine verses in one breath', 'A people can carry only seven things. They have found a way to cheat.'); if (pairs === 3) return E('rhyme', 'It all rhymes', 'The children learn it in one evening. Theirs will, too.'); if (!first) return E('new', 'Not one old line', 'Nobody noticed when the last verse of the first evening went. They think it was always like this.'); return { known };
    }
};
function told(s, l) {
    const v = VERSES[l.id], g = s.x.gone.find(g => g.id === l.id); s.x.quiet = 0;
    if (l.type === 'late') { if (!g || has(s, l.id)) return; change(s, v.late[1], lost(v, g.y)); note(s, `${fill(s, v.late[0])} ${said(v.short)} went in year ${g.y}.`, 'sad', { tone: 'bad', spot: v.spot }); news(s, 'felt', { spot: v.spot, bad: true }); s.x.lates = (s.x.lates || 0) + 1; return; }
    if (!has(s, l.id) || AGES[v.ages][s.era] < .5) return; if (v.grown[1]) change(s, v.grown[1], v.relief ? `the verse ${said(low(v.short))}` : undefined); note(s, fill(s, v.grown[0]), 'spirit', { tone: v.relief ? 'bad' : 'good', spot: v.spot }); news(s, 'felt', { spot: v.spot, bad: !!v.relief });
}
