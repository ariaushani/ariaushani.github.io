// Promises. A few laws are cut into stones. They work by themselves, for good and for bad, and differently in a village, a town and a city.
// Life tests them: keep the word, or make one exception. The third crack breaks a stone.
import { CRISES, DOMAINS, ERAS } from '../../core/words.js';
import { change, clamp, ease, mark, note, roll, tag, year } from '../../core/society.js';
import { IDS, LAWS } from './laws.js';
import { AFTER, DAM, ENDS, FIRST, INSTEAD, PAIRS, WAYS, WHY } from './fates.js';

const D = Object.keys(DOMAINS), FULL = { e: 'economy', m: 'military', p: 'people', b: 'belief', t: 'trust', f: 'fairness', o: 'freedom', n: 'nature' }, read = {};
export const by = t => read[t] ||= Object.fromEntries([...(t || '').matchAll(/([a-z])(-?[\d.]+)/g)].map(([, k, v]) => [FULL[k], +v]));
export const icons = b => Object.keys(b).filter(k => D.includes(k)).sort((a, c) => b[c] - b[a]).map(k => (b[k] > 0 ? '+' : '-') + k);
const CUT = ['The first blow is the loudest.', 'The stonecutter does not look up. He has asked his question.', 'Children collect the chips.', 'Somebody reads along, letter by letter.', 'It is heavier than it looks, he says.', 'The old stones have company.', 'He is out of breath. He is not so young any more.', 'The hammer can be heard as far as the river.'];
const LOOK = { open: 'post', share: 'table', strong: 'weights', house: 'pillar', temple: 'shrine', truth: 'tablets', arms: 'shield', debt: 'jar', sick: 'well', old: 'statue', trees: 'tree', rest: 'circle', blood: 'hero', dead: 'memorial', write: 'hands', night: 'obelisk', market: 'oven', bare: 'boat' };
const DUE = [0, 11, 41, 71, 99, 141, 163], GOOD = 1.08, BAD = .76, OWN = .08, FIRM = .14, CRACK = .25;
export const bare = t => t.replace(/\.$/, ''), said = id => `“${bare(LAWS[id].text)}”`;
export const up = s => s.x.stones.filter(o => !o.down), stone = (s, id) => s.x.stones.find(o => o.id === id && !o.down);
const has = (s, id) => !!stone(s, id), power = (s, o) => (1 + FIRM * o.firm - CRACK * o.crack) * (s.y < s.x.doubt ? .45 : 1);
const seeded = (s, k) => { let h = Math.imul(s.seed * 31 + k, 2654435761); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
const mix = (s, list, k) => list.map((v, i) => [seeded(s, k * 97 + i), v]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
// What a law does just now, in plain sight: the domains it feeds and those it drains.
export const works = (s, id) => by(LAWS[id].works[s.era]);
const sum = (id, era) => { const w = by(LAWS[id].works[era]); return D.reduce((n, d) => n + (w[d] || 0), 0); };
export const level = v => v >= 72 ? 4 : v >= 52 ? 3 : v >= 34 ? 2 : v >= 18 ? 1 : 0, LEVEL = ['is breaking', 'is weak', 'holds', 'is well', 'thrives'];
export const state = o => o.crack ? ['', 'one crack', 'two cracks'][o.crack] : o.firm > 2 ? 'people build their lives on it' : o.firm ? 'believed' : 'new';

/* ---------- questions ---------- */

const answer = (id, a, more) => ({ id, label: a[0], hint: a[1], by: by(a[2]), icons: icons(by(a[2])), ...more });
const testOf = q => q.kind === 'again' ? LAWS[q.law].again : LAWS[q.law].tests[q.era][q.i];
const ways = q => [...WAYS[q.crisis], DAM], HELPS = w => w > .7 ? 'helps a lot' : w > .47 ? 'helps' : 'helps a little';
function question(s) {
    const q = s.x.q; if (!q) return null; const key = `${q.kind}:${q.n}`;
    if (q.kind === 'cut') return { id: key, kind: 'cut', title: 'A new stone', text: q.text, still: true, picks: q.laws.map(id => ({ id: `cut:${id}`, law: id, label: LAWS[id].text, hint: LAWS[id].gist, icons: icons(works(s, id)) })) };
    if (q.kind === 'pair') { const p = PAIRS.find(p => p.id === q.pair); return { id: key, kind: 'pair', laws: [p.a, p.b], title: `${said(p.a)} and ${said(p.b)}`, who: who(p.who), text: p.text, still: true, picks: [answer('both', p.both, { does: 'keep', holds: [p.a, p.b] }), answer('first', p.bendA, { does: 'bend', cracks: [p.a], holds: [p.b] }), answer('second', p.bendB, { does: 'bend', cracks: [p.b], holds: [p.a] })] }; }
    if (q.kind === 'crisis') { const all = ways(q); return { id: key, kind: 'crisis', crisis: q.crisis, title: CRISES[q.crisis].name, laws: [], text: CRISES[q.crisis].here, still: true, picks: q.ways.map(i => { const w = all[i], c = w.dam ? up(s).map(o => o.id) : (w.cracks || []).filter(id => has(s, id)), h = (w.keeps || []).filter(id => has(s, id)); return { id: `way:${i}`, label: w.label, hint: w.hint, by: by(w.by), icons: icons(by(w.by)), does: w.dam ? 'dam' : c.length ? 'bend' : h.length ? 'keep' : 'free', cracks: w.dam ? [] : c, holds: h, helps: help(s, w) }; }) }; }
    const t = testOf(q), last = stone(s, q.law)?.ex.at(-1); return { id: key, kind: q.kind, laws: [q.law], title: said(q.law), who: who(t.who), text: t.text, since: q.kind === 'again' && last ? `Year ${last.y}: ${last.label.toLowerCase()}` : null, still: true, picks: [answer('keep', t.keep, { does: 'keep', holds: [q.law] }), answer('bend', t.bend, { does: 'bend', cracks: [q.law] }), ...(t.other ? [answer('other', t.other, { does: 'free' })] : [])] };
}
const help = (s, w) => { let e = w.ease; if (w.needs) { const o = stone(s, w.needs); if (o) e *= (1 + .08 * o.firm - .12 * o.crack) * (s.y < s.x.doubt ? .7 : 1); } return clamp(e, 0, 1); };
export function who(t) { const [, sex, age, role, name] = /^([fm])(\d+) (\w+) (\w+)$/.exec(t); let h = 7; for (const c of name) h = h * 31 + c.charCodeAt(0) >>> 0; return { name, sex, age: +age, role, seed: 1 + h % 2147483646 }; }
// The same question, in words only.
const VERB = { keep: 'Keep the word', bend: 'One exception', free: 'Another way', dam: 'The last way' };
function words(s) { const a = question(s); if (!a) return null; return { ...a, picks: a.picks.map(p => ({ ...p, hint: [p.does && VERB[p.does], p.hint.replace(/\.$/, ''), p.helps !== undefined && HELPS(p.helps), p.cracks?.length && a.kind !== 'test' && a.kind !== 'again' && `cracks ${p.cracks.map(said).join(' and ')}`, p.holds?.length && a.kind === 'crisis' && `keeps ${p.holds.map(said).join(' and ')}`].filter(Boolean).join('. ') })) }; }

function ask(s, q) { s.x.q = { ...q, n: ++s.x.n }; s.x.quiet = 0; }
function cutting(s) {
    const x = s.x, free = IDS.filter(id => !x.had.includes(id) && id !== x.blame), era = s.era; let text, laws;
    if (x.instead) { text = INSTEAD; laws = mix(s, free.filter(id => LAWS[id].tests[era].length), x.n).slice(0, 3); x.instead = false; }
    else if (x.second > 0) { text = AFTER[2 - x.second]; laws = mix(s, free.filter(id => LAWS[id].tests[era].length), 51 + x.n).slice(0, 3); x.second--; }
    else if (!x.stones.length) [text, laws] = FIRST[Math.floor(seeded(s, 3) * FIRST.length)];
    else { const all = mix(s, WHY[era], 7 + era).filter(w => !x.why.includes(w[0])).map(w => [w, w[2].filter(id => free.includes(id))]).sort((a, b) => Math.min(3, b[1].length) - Math.min(3, a[1].length)); if (!all.length || all[0][1].length < 2) { text = INSTEAD; laws = free.slice(0, 3); } else { x.why.push(all[0][0][0]); text = all[0][0][1]; laws = all[0][1]; if (laws.length < 3) laws = [...laws, ...mix(s, free.filter(id => !laws.includes(id) && LAWS[id].tests[era].length), 11 + x.n)].slice(0, 3); } }
    if (!laws.length) return false; ask(s, { kind: 'cut', text, laws }); return true;
}
function test(s) {
    const x = s.x, list = [], era = s.era, old = o => s.y - o.y >= (x.stones.length < 2 ? 2 : 5);
    for (const o of up(s)) { if (!old(o)) continue; const w = o.id === x.last ? .25 : 1; LAWS[o.id].tests[era].forEach((t, i) => { if (!x.used.includes(`${o.id}${era}${i}`)) list.push([w * (1.2 + (i ? 0 : .4)), { kind: 'test', law: o.id, era, i }, `${o.id}${era}${i}`]); }); if (o.crack && !x.used.includes(`${o.id}+`)) list.push([w * 1.6, { kind: 'again', law: o.id }, `${o.id}+`]); }
    for (const p of PAIRS) if (has(s, p.a) && has(s, p.b) && old(stone(s, p.a)) && old(stone(s, p.b)) && !x.used.includes(p.id)) list.push([1.5, { kind: 'pair', pair: p.id }, p.id]);
    if (!list.length) return false; let r = roll(s) * list.reduce((n, q) => n + q[0], 0); const hit = list.find(q => (r -= q[0]) <= 0) || list[0]; x.used.push(hit[2]); x.last = hit[1].law || null; ask(s, hit[1]); return true;
}
function crisis(s, c) {
    const all = WAYS[c.id], free = w => !(w.cracks || []).some(id => has(s, id)), order = mix(s, all.map((w, i) => i), 40 + c.id.length), own = order.filter(i => all[i].needs && has(s, all[i].needs)).sort((a, b) => help(s, all[b]) - help(s, all[a]) + ((free(all[b]) ? .2 : 0) - (free(all[a]) ? .2 : 0))), any = order.filter(i => !all[i].needs).sort((a, b) => free(all[b]) - free(all[a]));
    const dam = c.id === 'highriver' && up(s).length >= 4, list = own.slice(0, dam ? 1 : 2); for (const i of any) if (list.length < (dam ? 2 : 3)) list.push(i); if (dam) list.push(all.length); if (!list.some(i => i === all.length || free(all[i]))) { const f = any.find(i => free(all[i])); if (f !== undefined && !list.includes(f)) list[list.length - 1] = f; }
    ask(s, { kind: 'crisis', crisis: c.id, ways: list });
}

/* ---------- what happens to a stone ---------- */

const lately = (s, o, t) => { o.lately.unshift(t); o.lately.length = Math.min(3, o.lately.length); }, told = (o, d) => { o.told = d; };
function cut(s, id, more = {}) { const x = s.x, had = x.stones.length; x.stones.push({ id, y: s.y, crack: 0, firm: 0, kept: 0, bent: 0, ex: [], lately: [], ...more }); x.had.push(id); x.cut = { id, left: 5 }; s.news.push({ type: 'cut', id, first: !had }); while (x.stones.length > 8) { const i = x.stones.findIndex(o => o.down); if (i < 0) break; x.stones.splice(i, 1); } }
function keep(s, id, label) { const o = stone(s, id); if (!o) return; o.kept++; s.x.kept++; o.firm = Math.min(4, o.firm + (s.falls ? 2 : 1)); lately(s, o, `Kept in year ${year(s)}: ${label.toLowerCase()}.`); s.news.push({ type: 'kept', id }); if (o.firm >= 2 && !o.built) { o.built = true; s.x.later.push({ y: s.y + 4, built: id }); } }
function bend(s, id, label) { const o = stone(s, id); if (!o) return; o.bent++; s.x.bent++; o.crack++; o.ex.push({ y: year(s), label }); lately(s, o, `An exception in year ${year(s)}: ${label.toLowerCase()}.`); s.news.push({ type: 'crack', id, crack: o.crack }); if (o.crack >= 3) shatter(s, o); }
function shatter(s, o) { o.down = 'bent'; o.crack = 3; s.x.doubt = s.y + 14; s.x.fell++; const why = `three exceptions to ${said(o.id)}`; change(s, { belief: -5, trust: -10 }, why); note(s, `The stone breaks: ${said(o.id)} For a while nobody believes in stones.`, 'sad', { tone: 'bad', broke: o.id }); s.news.push({ type: 'broken', id: o.id }); }
// Most troubles cost bread, so bread is counted a little more gently.
const give = (s, b, why) => { const o = {}; for (const k in b) o[k] = Math.round(b[k] * (k === 'economy' ? b[k] < 0 ? .75 : 1.1 : 1) * 10) / 10; change(s, o, why); };

const COST = { swear: s => ({ economy: -3 - s.x.swears, military: -2 }), mend: () => ({ economy: -4, military: -4 }), break: (s, o) => ({ belief: -5 - 2 * o.firm, people: -2 * o.firm, trust: -14 }) };
// What the player may start by himself: to swear on a stone again, to fill a crack, or to break a stone in front of everybody.
export function deeds(s, id) {
    const x = s.x, o = stone(s, id); if (!o) return []; const L = [], rest = Math.ceil(x.swore + 9 - s.y);
    if (o.firm < 4) L.push({ id: `swear:${id}`, label: 'Swear it again', hint: s.crisis?.phase === 'told' && speaks(s).includes(id) ? 'It will help more very soon.' : 'The law grows stronger. A feast.', icons: ['-economy', '-military'], off: rest > 0 ? `They have just sworn. In ${rest} ${rest === 1 ? 'year' : 'years'} again.` : null, domain: LAWS[id].domain });
    if (o.crack) L.push({ id: `mend:${id}`, label: 'Fill a crack', hint: 'One crack less. Copper from spears.', icons: ['-economy', '-military'], off: o.mended === s.era ? 'It was filled in this era. Copper needs time.' : null, domain: LAWS[id].domain });
    L.push({ id: `break:${id}`, label: 'Break it in public', hint: 'The place is free. Trust falls.', icons: ['-belief', ...(o.firm ? ['-people'] : [])], off: x.broke === s.era ? 'One stone was broken in this era already.' : null }); return L;
}
function deed(s, what, id) {
    const x = s.x, o = stone(s, id), d = deeds(s, id).find(d => d.id === `${what}:${id}`); if (!d || d.off) return false; const y = year(s);
    if (what === 'swear') { change(s, { ...COST.swear(s), belief: 3 }, `the oath of year ${y}`); tag(s, 'kept', .7); x.swears++; x.swore = s.y; x.feast = 9; o.firm = Math.min(4, o.firm + 1); lately(s, o, `Sworn again in year ${y}.`); s.news.push({ type: 'sworn', id }); return ['They laid their hands on it, one after the other. Then they ate.', 'Children who were not born then have sworn it now, too.', 'Somebody knew the words before you had said them.', 'It took all day, and nobody went home early.'][(x.swears - 1) % 4]; }
    if (what === 'mend') { change(s, COST.mend(s), `the copper of year ${y}`); o.crack--; o.mended = s.era; o.seams = (o.seams || 0) + 1; lately(s, o, `A crack was filled in year ${y}.`); s.news.push({ type: 'mended', id }); return ['The copper shines in the crack. One sees where it was.', 'The smith worked slowly. Everybody read the words while waiting.', 'It holds. Children run a finger along the seam.'][x.mends++ % 3]; }
    change(s, COST.break(s, o), `breaking ${said(id)}`); o.down = 'broken'; o.crack = 3; x.broke = s.era; x.doubt = Math.max(x.doubt, s.y + 5); x.instead = true; x.wait = 9; x.fell++; s.news.push({ type: 'broken', id, open: true }); return o.firm > 1 ? 'You struck it three times. Some of those who had built on it are packing.' : 'You struck it three times, in front of everybody. Nobody clapped, and nobody hid.';
}

/* ---------- one second ---------- */

function run(s) {
    const x = s.x, dy = s.y - (x.y ?? 0); x.y = s.y; if (dy <= 0) return;
    for (const o of up(s)) { const w = works(s, o.id), k = power(s, o), why = `the law ${said(o.id)}`; for (const d in w) { const v = w[d], n = v > 0 ? v * dy * GOOD * k * (d in s.d && s.d[d] > 70 ? .55 : 1) : v * dy * BAD * (1 - .12 * o.crack); if (d in s.d) { s.d[d] = clamp(s.d[d] + n); if (n < 0) { const T = (s.toll ||= {})[d] ||= {}; T[why] = (T[why] || 0) - n; } } else s.m[d] = clamp(s.m[d] + n * .8); } }
    s.d.economy = clamp(s.d.economy + OWN * dy);          // the fields grow by themselves
    if (x.cut && --x.cut.left <= 0) x.cut = null; if (x.feast > 0) x.feast--;
}
// Now and then one sees what a law has done: once well and once badly in every era.
function does(s) {
    const x = s.x, list = up(s).filter(o => s.y - o.y > 2).map(o => { const w = works(s, o.id), sum = D.reduce((n, d) => n + (w[d] || 0), 0), first = sum >= 0 ? 0 : 1, i = [first, 1 - first].find(i => !x.used.includes(LAWS[o.id].does[s.era][i])); return i === undefined ? null : { o, i, at: o.told || 0 }; }).filter(Boolean).sort((a, b) => a.at - b.at); if (!list.length) return false;
    const { o, i } = list[0], text = LAWS[o.id].does[s.era][i]; o.told = s.t; x.used.push(text); lately(s, o, text); note(s, text, i ? 'sad' : 'check', { does: o.id, good: !i }); return true;
}
function comes(s) {
    const x = s.x, i = x.later.findIndex(l => l.y <= s.y); if (i < 0) return false; const [l] = x.later.splice(i, 1);
    if (l.turn) { const o = stone(s, l.turn); if (!o) return false; const text = `The stone has not changed. The ${ERAS[s.era].toLowerCase()} has. ${said(o.id)} takes more than it gives now.`; note(s, text, 'warn', { does: o.id, good: false, tone: 'warn' }); lately(s, o, `In the ${ERAS[s.era].toLowerCase()} it takes more than it gives.`); s.news.push({ type: 'turned', id: o.id }); return true; }
    if (l.built) { const o = stone(s, l.built); if (!o) return false; const [text, b, m] = LAWS[l.built].built; give(s, by(b)); note(s, text, 'heart', { does: l.built, good: true, tone: 'good' }); mark(s, `law-${l.built}`, LOOK[l.built], `${m}.`); lately(s, o, text); return true; }
    const b = by(l.by), sum = Object.values(b).reduce((n, v) => n + v, 0); give(s, b, `“${l.label}” in year ${l.from}`); note(s, `${l.text} (Year ${l.from}: ${l.label.toLowerCase()}.)`, sum > 0 ? 'heart' : 'sad', { tone: sum > 0 ? 'good' : 'warn', echo: { y: l.from, label: l.label, text: l.text, law: l.law, good: sum > 0 }, face: l.who }); const o = l.law && stone(s, l.law); if (o) lately(s, o, l.text); return true;
}

/* ---------- the version ---------- */

const V = {
    id: 'promises', name: 'Promises', line: 'You decide seven times. You live with it for two hundred years.',
    how: ['Cut a law in stone, and it works by itself for ever.', 'Then life tests it. Every exception leaves a crack.'],
    pace: .43, wear: .78,
    start(s) { s.x = { stones: [], had: [], q: null, n: 0, wait: 1, due: 0, used: [], why: [], later: [], doubt: -1, swore: -9, swears: 0, mends: 0, broke: -1, kept: 0, bent: 0, fell: 0, second: 0, quiet: 0, y: 0, last: null, cut: null, era: 0 }; dress(s); },
    tick(s) {
        const x = s.x; run(s); if (s.era !== x.era) { x.era = s.era; const heavy = up(s).filter(o => sum(o.id, s.era) < 0 && sum(o.id, s.era - 1) >= 0).sort((a, b) => sum(a.id, s.era) - sum(b.id, s.era)).slice(0, 2); heavy.forEach((o, i) => x.later.unshift({ y: s.y + 1.5 + i * 5, turn: o.id })); } x.wait--; x.quiet++; if (s.y >= 210) return dress(s); const c = s.crisis;
        if (!x.q) {
            // Shortly before a crisis strikes, and while it is there, it has the stage for itself.
            const soon = c && (c.phase === 'here' || c.at - s.y < 1.6);
            if (!soon && x.wait <= 0) {
                const cutNow = (x.instead || x.second > 0 || x.due < DUE.length && s.y >= DUE[x.due]) && (s.y >= x.doubt || !up(s).length && s.y > x.doubt - 8);
                if (cutNow) { const plain = !x.instead && !x.second; if (cutting(s) && plain) x.due++; }
                else if (comes(s)) x.wait = 5;
                else if (!test(s)) { if (!(x.quiet % 7) && does(s)) x.wait = 5; else x.wait = 2; }
            } else if (x.quiet > 0 && x.quiet % 7 === 0 && x.wait > 2) comes(s) || does(s);
        }
        dress(s);
    },
    struck(s, c) { crisis(s, c); },
    asks: words, question, moves(s) { const a = words(s); if (a) return a.picks.map(p => ({ id: p.id, label: p.label, hint: p.hint, domain: p.icons.filter(i => i[0] === '+').map(i => i.slice(1))[0] })); return up(s).flatMap(o => deeds(s, o.id).filter(d => !d.off).map(d => ({ id: d.id, label: `${d.label}: ${said(o.id)}`, hint: `${d.hint.replace(/\.$/, '')}. Costs ${d.icons.map(i => DOMAINS[i.slice(1)].name).join(' and ')}`, domain: d.domain }))); },
    act(s, id) {
        const x = s.x, q = x.q; if (!q) { const [what, law] = id.split(':'); const r = deed(s, what, law); dress(s); return r; } const a = question(s), p = a.picks.find(p => p.id === id); if (!p) return false; x.q = null; x.quiet = 0; x.wait = [13, 12, 11][s.era] - Math.floor(roll(s) * 3); const y = year(s); let text;
        if (q.kind === 'cut') { cut(s, p.law); x.wait = x.stones.length < 2 ? 12 : 15; text = CUT[(x.stones.length - 1) % CUT.length]; dress(s); return text; }
        if (q.kind === 'crisis') { const w = ways(q)[+id.slice(4)]; ease(s, help(s, w)); give(s, p.by, `“${w.label}” in year ${y}`); for (const l of p.holds) keep(s, l, w.label); for (const l of p.cracks) bend(s, l, w.label); if (w.dam) { for (const o of up(s)) o.down = 'dam'; x.dam = true; tag(s, 'broken', .5); } if (s.crisis) s.crisis.until = Math.min(s.crisis.until, s.y + 3.4); x.wait = 14; text = w.said; dress(s); return text; }
        const src = q.kind === 'pair' ? PAIRS.find(p => p.id === q.pair) : testOf(q), o = q.kind === 'pair' ? { both: src.both, first: src.bendA, second: src.bendB }[id] : src[id]; give(s, p.by, `“${o[0]}” in year ${y}`);
        if (p.does === 'keep') { tag(s, 'kept', .8); if (q.kind !== 'pair') keep(s, q.law, o[0]); else for (const l of p.holds) { const st = stone(s, l); if (st) { st.kept++; lately(s, st, `Kept in year ${y}: ${o[0].toLowerCase()}.`); s.news.push({ type: 'kept', id: l }); } } if (q.kind === 'pair') x.kept++; } else if (p.does === 'bend') { tag(s, 'broken', .55); for (const l of p.cracks) bend(s, l, o[0]); if (q.kind === 'pair') for (const l of p.holds) keep(s, l, o[0]); } else tag(s, 'gentle', .5);
        if (o[4]) x.later.push({ y: s.y + o[4][0], text: o[4][1], by: o[4][2], from: y, label: o[0], law: q.law || null, who: src.who }); dress(s); return o[3];
    },
    // Nobody answers: somebody else does, and thinks of himself.
    skip(s) {
        const q = s.x.q; if (!q) return; const a = question(s); s.x.q = null; s.x.wait = 14; const y = year(s);
        if (q.kind === 'cut') { const id = ['strong', 'debt', 'temple', 'night', 'blood'].find(i => q.laws.includes(i)) || q.laws[0]; cut(s, id, { crack: 1 }); note(s, `You said nothing. The strongest family has cut ${said(id)}`, 'sad'); }
        else if (q.kind === 'crisis') { change(s, { trust: -6 }, `silence in year ${y}`); ease(s, -.1); note(s, 'Everybody waited for a word from you. There was none.', 'sad'); }
        else { for (const l of a.laws.slice(0, 1)) bend(s, l, 'nobody answered'); change(s, { trust: -5, belief: -3 }, `silence in year ${y}`); note(s, 'You said nothing, and so everybody did what suited him.', 'sad'); } dress(s);
    },
    tells(s) {
        const x = s.x, c = s.crisis, L = [D.map(d => `${DOMAINS[d].name} ${LEVEL[level(s.d[d])]}`).join('. ') + '.'], all = up(s);
        for (const o of all) { const w = icons(works(s, o.id)), good = w.filter(i => i[0] === '+').map(i => DOMAINS[i.slice(1)].name), bad = w.filter(i => i[0] === '-').map(i => DOMAINS[i.slice(1)].name); L.push(`Stone of year ${Math.floor(o.y) + 1}: ${said(o.id)} (${state(o)}). Now it helps ${good.join(' and ') || 'nobody'}${bad.length ? `, and drains ${bad.join(' and ')}` : ''}.${o.lately[0] ? ` Last: ${o.lately[0]}` : ''}`); }
        const down = x.stones.filter(o => o.down); if (down.length) L.push(`Broken stones by the fire: ${down.map(o => said(o.id)).join(', ')}.`); if (s.y < x.doubt) L.push('A stone has broken. For a while nobody quite believes the others, and no new one is cut.');
        if (c?.phase === 'told') { const sp = speaks(s); L.push(`${CRISES[c.id].name}: in about ${Math.ceil(c.at - s.y)} years.${sp.length ? ` Stones that will matter then (sworn again, they help more): ${sp.map(said).join(', ')}.` : ' No stone says anything about it.'}`); }
        if (x.q?.kind === 'cut') for (const id of x.q.laws) L.push(`The stonecutter asks about ${said(id)}: ${LAWS[id].ask}`);
        if (x.cut) L.push(`Everybody watches the stonecutter. He is cutting ${said(x.cut.id)}`); else if (!c && x.due < DUE.length && s.y >= x.doubt) { const n = Math.ceil(DUE[x.due] - s.y); if (n > 0) L.push(`The next stone will be cut in about ${n} years.`); } return L;
    },
    careful, favour,
    memories(s) { const best = up(s).slice().sort((a, b) => b.firm - b.crack - a.firm + a.crack).slice(0, 2); s.x.blame = up(s).map(o => [o.id, (s.led || []).findIndex(t => t.includes(said(o.id)))]).filter(q => q[1] >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] || null; return best.filter(o => o.id !== s.x.blame).map(o => ({ id: `law:${o.id}`, label: bare(LAWS[o.id].text), text: 'The stone is black, and whole. They have carried it out.' })); },
    again(s, id) {
        const x = s.x, law = id.startsWith('law:') ? id.slice(4) : null; for (const o of x.stones) if (!o.down && o.id !== law) { o.down = 'fallen'; o.crack = 3; } const o = law && stone(s, law); if (o) { o.crack = 0; o.firm = Math.max(2, o.firm); o.y = s.y; o.built = true; lately(s, o, 'It came out of the fire whole.'); }
        x.had = x.had.filter(i => i === law || i === x.blame || x.stones.some(o => o.id === i && (o.down === 'bent' || o.down === 'broken'))); x.q = null; x.later = []; x.doubt = -1; x.dam = x.instead = false; x.second = 2; x.wait = 2; x.swore = s.y - 9; x.swears = 0; x.broke = -1; x.y = s.y; while (x.due < DUE.length && DUE[x.due] < s.y + 14) x.due++; note(s, 'They have seen what a broken word does. A kept one counts double now.', 'heart', { tone: 'good' }); dress(s);
    },
    ending(s, how) {
        const x = s.x, all = up(s), top = all.slice().sort((a, b) => b.firm - b.crack - a.firm + a.crack || a.y - b.y)[0], count = `They kept their word ${x.kept} times, and bent it ${x.bent} times.`, known = [s.memory && how === 'stands' ? `They still know it: ${s.memory.label.toLowerCase()}.` : null, count, top ? `The stone that stands longest says ${said(top.id)}.` : null].filter(Boolean);
        if (how !== 'stands') return { known: [top ? `One stone still stands: ${said(top.id)}.` : 'No stone was left standing.', count] };
        const own = x.dam ? ['dam', ENDS.dam] : s.falls ? top && top.firm >= 3 && !top.crack && D.every(d => s.d[d] >= 25) ? ['second', ENDS.second] : null : all.length >= 5 && !x.bent ? ['whole', ENDS.whole] : x.fell >= 3 ? ['rubble', ENDS.rubble] : x.bent >= 10 ? ['bent', ENDS.bent] : top && top.firm >= 3 && !top.crack ? [`law-${top.id}`, LAWS[top.id].end] : null;
        return own ? { id: own[0], title: own[1][0], text: own[1][1], known } : { known };
    }
};
// The stones that have something to say about what is coming.
export const speaks = s => { const c = s.crisis; if (!c) return []; const ids = new Set(); for (const w of WAYS[c.id]) { if (w.needs && has(s, w.needs)) ids.add(w.needs); for (const id of w.keeps || []) if (has(s, id)) ids.add(id); } return [...ids]; };
function dress(s) { const x = s.x, L = s.looks; L.stones = x.stones.filter(o => o.down !== 'dam').map(o => ({ text: LAWS[o.id].text, crack: o.crack })); L.festival = x.feast > 0 || undefined; const arms = stone(s, 'arms'); L.wall = arms && !arms.crack && (s.era || arms.firm > 1) ? Math.min(2, s.era + 1) : undefined; L.quiet = has(s, 'night') || undefined; L.crowd = x.cut ? 'court' : has(s, 'open') && s.era === 2 ? 'gate' : undefined; for (const k in L) if (L[k] === undefined) delete L[k]; }

/* ---------- simple players: they know only what the page shows ---------- */

const NEED = [4, 2.6, 1.5, .9, .4], need = (s, d) => NEED[level(s.d[d])];
const net = (s, id) => { const w = works(s, id); return D.reduce((n, d) => n + (w[d] || 0) * need(s, d), 0); };
function worth(s, p, a) { let v = 0; for (const i of p.icons || []) { const d = i.slice(1); v += (i[0] === '+' ? 1 : -1.15) * need(s, d) * 5; } if (p.law) return net(s, p.law) * 30; for (const id of p.holds || []) { const o = stone(s, id); if (o && a.kind !== 'pair') v += Math.max(0, net(s, id)) * 9 + 2.5; } for (const id of p.cracks || []) { const o = stone(s, id); v -= Math.max(-1, net(s, id) * 16) + 3 + (o.crack >= 2 ? 16 : 0); } if (p.helps !== undefined) v += p.helps * 34; if (p.does === 'dam') v -= s.d.economy + s.d.people < 90 ? 8 : 40; return v; }
function careful(s) {
    const a = question(s); if (a) return a.picks.slice().sort((p, q) => worth(s, q, a) - worth(s, p, a))[0].id; const x = s.x, all = up(s), lots = level(s.d.economy) >= 3; if (s.warn.some(w => w.level > 1)) return null;
    const cracked = all.find(o => o.crack && net(s, o.id) > .12 && o.mended !== s.era); if (cracked && lots && s.d.economy > 45 && level(s.d.military) >= 2) return `mend:${cracked.id}`;
    const bad = all.find(o => net(s, o.id) < -.28); if (bad && x.broke !== s.era && level(s.d.belief) >= 3 && s.m.trust > 45 && s.y < 185 && s.y >= x.doubt) return `break:${bad.id}`;
    const good = all.filter(o => o.firm < 4 && net(s, o.id) > .15).sort((p, q) => net(s, q.id) - net(s, p.id))[0]; if (good && lots && x.swears < 6 && s.y >= x.swore + 9 && (s.crisis?.phase === 'told' || level(s.d.economy) > 3)) return `swear:${good.id}`; return null;
}
function favour(s, d) {
    const a = question(s); if (!a) { const o = up(s).find(o => LAWS[o.id].domain === d && o.firm < 4 && s.y >= s.x.swore + 9); return o && s.d.economy > 40 ? `swear:${o.id}` : null; }
    const v = p => { if (p.law) return (works(s, p.law)[d] || 0) * 20; let n = (p.by[d] || 0); for (const id of p.cracks || []) n -= (works(s, id)[d] || 0) * 12; for (const id of p.holds || []) n += (works(s, id)[d] || 0) * 6; return n + (p.helps || 0) * .5; }; return a.picks.slice().sort((p, q) => v(q) - v(p))[0].id;
}
export default V;
