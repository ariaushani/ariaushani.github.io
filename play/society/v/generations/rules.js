// Generations: you are somebody, and then you are their child. A life burns down like a candle; what one ruler learns, promises and breaks, the next one has.
import { CRISES, YEARS, WHEN, change, ease, mark, note, roll, tag, year } from '../../core/society.js';
import { person } from '../../core/people.js';
import * as T from './tales.js';
const { NATURES, SKILLS, NAMES, POST, PAID } = T, IDS = ['economy', 'military', 'people', 'belief'], NAT = Object.keys(NATURES);

const PACE = .62, FLOOR = .18, GAIN = 1.08, COST = 1.25, WEAR = 1.92, BASE = .58, EASE = .8, LIFE = 2, REST = 6;   // LIFE: years of one's own that a year for others takes. REST: years between two of them
const ENDS = [28, 58.8, 87.6, 117.6, 146.6, 176, 209.2], HERE = WHEN.map(([, y, lead]) => y + lead);   // when a life ends if nothing shortens it; between them the crises fall on the young, the old and the heir
const WAYTAG = { give: 'share', force: 'force', wait: 'gentle', ask: 'gentle', truth: 'honest', hide: 'hide', work: 'build', trust: 'open', refuse: 'shut' };
const FROMRUIN = { economy: 'count', military: 'guard', people: 'heal', belief: 'song', trust: 'river', fairness: 'lane', freedom: 'road' };

/* ---------- people ---------- */

const age = (s, o) => Math.max(0, Math.floor(s.y - o.born)), one = (s, list) => list[Math.floor(roll(s) * list.length)], cap = t => t[0].toUpperCase() + t.slice(1), grown = (s, o) => age(s, o) >= 15;
function soul(s, { sex, born, role, like, nat, can = [] }) { const x = s.x, p = person(() => roll(s), { sex, age: 1, role, not: x.names }); x.names.push(p.name); return { id: x.ids++, n: p.name, sex: p.sex, seed: p.seed, born, nat: nat || one(s, NAT), can, love: 1, ...(like ? { like } : {}) }; }
// Faces: a child looks like both parents, and a little like the grandparents. No deeper, so that a saved game stays small.
const gene = p => p && { seed: p.seed, ...(p.like ? { like: p.like.map(o => typeof o === 'object' ? o.seed : o) } : {}) };
const kids = s => s.x.kids, eldest = s => kids(s).slice().sort((a, b) => a.born - b.born)[0], find = (s, id) => id === undefined ? null : [s.x.you, s.x.mate, s.x.kin, ...s.x.kids].find(p => p?.id === id) || null;
const full = p => p.ep ? `${p.n} ${p.ep}` : p.n, knows = p => p.can.length ? p.can.map(k => SKILLS[k].name).join(' and ') : 'has learned nothing yet';
const dead = p => Object.assign(p, { gone: true });

/* ---------- words in braces ---------- */

const PRO = { f: { he: 'she', him: 'her', his: 'her', himself: 'herself', sib: 'sister', ma: 'mother', child: 'daughter' }, m: { he: 'he', him: 'him', his: 'his', himself: 'himself', sib: 'brother', ma: 'father', child: 'son' } };
function fill(s, t, c = {}) {
    const x = s.x, all = { a: c.a, b: c.b, x: c.x, kin: x.kin, mate: x.mate, ma: x.past.length && !x.past.at(-1).other ? x.past.at(-1) : null, me: x.you, reg: x.reg, ...c.as }, sub = c.sub || null;
    return t.replace(/\{(He|His|Him)\}|\{([a-z]+)(?:\.([A-Za-z]+))?\}/g, (_, big, who, what) => {
        if (big) return sub ? cap(PRO[sub.sex][big.toLowerCase()]) : big; if (what === undefined && PRO.f[who] && who !== 'ma') return sub ? PRO[sub.sex][who] : 'they';
        if (who === 'y') return String(c.y ?? year(s)); if (who === 'age') return String(age(s, x.you)); if (who === 'yourself') return 'yourself'; if (who === 'post') return POST[c.post] || 'work'; if (who === 'old') return x.old?.n || 'nobody'; if (who === 'passed') return cap(x.passed || 'somebody'); if (who === 'found') return x.found || 'The child'; if (who === 'lore') return x.kin?.can[0] ? SKILLS[x.kin.can[0]].short : 'patience'; if (who === 'why') return c.why || '';
        const p = all[who]; if (!p) return who === 'ma' ? what === 'ma' ? 'mother' : 'the old ruler' : 'somebody'; if (!what) return p.n; if (what === 'age') return String(p.age ?? age(s, p)); if (what === 'y') return String(p.y ?? year(s)); const low = what.toLowerCase(), w = PRO[p.sex]?.[low]; return w ? low === what ? w : cap(w) : p.n;
    });
}

/* ---------- a new ruler, and the plan of a life ---------- */

const GAP = 5.6;
function plan(s, first = 'first') {
    const x = s.x, from = s.y; x.from = from; if (from > 207) { x.end = x.end0 = 999; x.beats = []; return; }
    let end = ENDS.find(e => e - from >= 21) ?? 999; if (end < 999 && end - from > 37) end = from + 30; x.end = x.end0 = end; if (end === 999) end = 208;   // whoever begins late lives to see the end
    const young = age(s, x.you) < 16, at = [], near = HERE.filter(y => y > from - 1 && y < end); let t = from + (young ? 17.5 - age(s, x.you) : 3.4);
    while (t < end - 2.4) { const f = near.find(y => Math.abs(y - t) < 2.7); if (f) { t = f + 3.2; continue; } at.push(t); t += GAP; }
    const odd = x.gen % 2, more = x.gen === 1 ? 'heart' : 'due', order = [[], ['wedding'], ['wedding', 'lesson'], odd || x.oath ? ['wedding', more, 'lesson'] : ['wedding', 'lesson', 'old'], ['wedding', more, 'lesson', 'old'], ['wedding', more, 'lesson', odd ? 'heart' : 'lesson', 'old'], ['wedding', more, 'lesson', 'heart', 'lesson', 'old']][Math.min(6, at.length)];
    x.beats = [{ y: from + .7, k: first }, ...at.map((y, i) => ({ y, k: order[i] || 'heart' }))];
}
function begin(s) {
    const x = s.x; x.you = soul(s, { born: s.y - 21, role: 'ruler' }); x.kin = soul(s, { born: s.y - 19, role: 'worker', nat: one(s, NAT.filter(n => n !== x.you.nat)), can: ['guard'] }); x.kin.sex = x.you.sex === 'f' ? 'm' : x.kin.sex; x.kin.like = x.you.like = [1 + Math.floor(roll(s) * 1e9), 1 + Math.floor(roll(s) * 1e9)]; x.kin.role = 'home'; x.kin.love = 0; x.you.can = [one(s, ['river', 'lane', 'song'])]; plan(s);
}
// The heir takes the staff.
function follow(s, heir) {
    const x = s.x, old = x.you, rest = kids(s).filter(k => k !== heir && !k.lane).sort((a, b) => a.love - b.love), par = { n: old.n, ep: old.ep, w: x.ep?.w, sex: old.sex, seed: old.seed, like: old.like, nat: old.nat, from: Math.floor(x.from) + 1, to: year(s), age: age(s, old), line: x.line, own: heir.found ? 'found' : heir.lane ? 'chosen' : 'child' };
    x.past.push(par); const keys = x.kin?.role === 'post' && !x.kept0 ? `Old ${x.kin.n} gives back the keys to ${POST[x.kin.post]}, all of them but one.` : null; if (keys) x.kept0 = 1;
    const h = x.ep ? NAMES[x.ep.w][x.ep.i] : NAMES.none[0]; x.held = x.ep ? x.ep.w : null;
    x.kids = []; x.mate = null; x.tie = null; x.passed = null; x.births = []; x.ways = {}; x.ep = null; x.said = 0; x.did = {}; x.grow = false; x.deed = -9; x.gen++; x.you = heir; heir.love = 0; x.kin = null; x.reg = null; heir.parent = old.id;
    if (rest.length) { const k = rest[0]; k.role = age(s, k) < 15 ? 'child' : 'home'; x.kin = k; if (rest[1]) note(s, `${rest[1].n} marries far up the river, and sends dried fish every year.`, 'person'); }
    if (h) { change(s, parse(s, h[3]), `what ${par.n} left behind`); if (h[4]) tag(s, h[4], .8); note(s, fill(s, h[2], { as: { ma: par } }), 'people', { tone: 'warn' }); }
    if (keys) note(s, keys, 'person'); if (x.oath) x.oath.due = true; plan(s, age(s, heir) < 15 ? 'small' : 'first'); if (age(s, heir) < 15) x.reg = x.down ? { n: old.n, sex: old.sex, seed: old.seed, like: old.like, born: old.born } : { n: 'The captain', sex: 'm', seed: 4711 + s.seed, born: s.y - 48, role: 'military' };
}
function born(s) {
    const x = s.x, b = x.births.findIndex(b => b.y <= s.y); if (b < 0) return; x.births.splice(b, 1); if (!x.mate || kids(s).length > 2) return; const taken = kids(s).map(k => k.nat), r = roll(s), nat = r < .12 && !taken.includes(x.you.nat) ? x.you.nat : r < .4 && !taken.includes(x.mate.nat) && x.mate.nat !== x.you.nat ? x.mate.nat : one(s, NAT.filter(n => !taken.includes(n) && n !== x.you.nat));
    const k = soul(s, { born: s.y, role: 'ruler', nat, like: [gene(x.you), gene(x.mate)] }); x.kids.push(k); note(s, fill(s, lineOf(s, `born:${nat}`, NATURES[nat].born), { x: k }), 'person', { tone: 'good' }); s.news.push({ type: 'see', at: 'court', kind: 'cheer' });
}
// The next line of a list that has not been said yet.
function lineOf(s, key, list) { const n = s.x.lines[key] ??= Math.floor(roll(s) * list.length); s.x.lines[key]++; return list[n % list.length]; }

/* ---------- the name the people give ---------- */

const topWay = x => Object.keys(x.ways).sort((a, b) => x.ways[b] - x.ways[a])[0];
function naming(s, last) {
    const x = s.x, w = topWay(x); if (last && !x.ep) { const k = w && x.ways[w] >= 1 ? w : 'none'; x.ep = { w: k, i: pickName(s, k) }; x.you.ep = NAMES[k][x.ep.i][0]; return; }
    if (!w || x.said < 3 || x.ways[w] < 2) return; if (!x.ep) { x.ep = { w, i: pickName(s, w) }; x.you.ep = NAMES[w][x.ep.i][0]; note(s, `In the lanes they have begun to call you ${full(x.you)}.`, 'star', { tone: 'good' }); }
    else if (x.ep.w !== w && x.ways[w] >= x.ways[x.ep.w] + 2) { const was = x.you.ep; x.ep = { w, i: pickName(s, w) }; x.you.ep = NAMES[w][x.ep.i][0]; note(s, `Nobody says ${was} any more. They say ${full(x.you)}.`, 'star'); }
}
function pickName(s, w) { const u = s.x.namesUsed[w] ??= []; const free = NAMES[w].map((_, i) => i).filter(i => !u.includes(i)), i = free.length ? free[0] : u.length % NAMES[w].length; u.push(i); return i; }

/* ---------- cards ---------- */

const pair = s => { const k = kids(s).filter(k => !grown(s, k) && age(s, k) >= 4).sort((a, b) => a.can.length - b.can.length || a.born - b.born); return k; };
function deal(s, kind) {
    const x = s.x, c = { x, kin: x.kin && !['gone', 'dead', 'child'].includes(x.kin.role) ? x.kin : null, mate: x.mate, kids: kids(s), a: null, fell: x.past.at(-1)?.own === 'fell' }, young = pair(s), any = kids(s)[0]; c.a = young[0] ? { ...young[0], age: age(s, young[0]) } : any ? { ...any, age: age(s, any) } : null;
    const from = (deck, more = () => true) => { let l = Object.keys(deck).filter(k => (!deck[k].if || deck[k].if(c)) && more(deck[k])); const f = l.filter(k => !x.used[k]); if (f.length) l = f; else return null; return one(s, l); };
    if (kind === 'due') { if (x.oath?.due) return { kind: 'oath', key: x.oath.id }; const held = x.past.at(-1) && Object.keys(T.GRUDGES).find(k => T.GRUDGES[k].of === x.held && !x.used[k]), key = x.past.length ? held || from(T.GRUDGES, g => !g.of) : null; return key ? { kind: 'grudge', key } : deal(s, 'heart'); }
    if (kind === 'lesson') { if (!young.length) return deal(s, 'heart'); const two = young.length > 1 && young.every(k => !k.can.length), key = from(T.LESSONS, l => !!l.pair === two || !!l.pair && young.length > 1 && !x.did.pair) ; if (!key) return deal(s, 'heart'); const L = T.LESSONS[key]; if (L.pair) x.did.pair = 1; return { kind, key, a: young[0].id, b: young[1]?.id }; }
    if (kind === 'heart') { const key = from(T.HEART); return key ? { kind, key, a: c.a?.id } : null; }
    if (kind === 'old') { const key = from(T.OLD); return key ? { kind, key, a: any?.id } : deal(s, 'heart'); }
    if (kind === 'first') { const own = x.gen === 1 ? 'begin' : null, spec = Object.keys(T.FIRST).filter(k => c.kin && !x.used[k] && /nat ===/.test(String(T.FIRST[k].if)) && T.FIRST[k].if(c)); return { kind, key: own || (spec.length && roll(s) < .6 ? spec[0] : from(T.FIRST, f => f.if && !f.child && !f.ruin)) }; }
    if (kind === 'small') return { kind: 'first', key: x.used.small ? 'small2' : 'small' }; if (kind === 'ruins') return { kind: 'first', key: 'ruins' };
    if (kind === 'wedding') {
        if (x.mate) return deal(s, 'heart'); const free = T.WEDDING.map((_, i) => i).filter(i => !x.used[`w${i}`] && (i !== 4 || x.past.length && x.past.at(-1).own !== 'fell')), i = one(s, free.length ? free : [0]), out = Math.floor(roll(s) * 4); x.used[`w${i}`] = 1;
        const cands = IDS.filter((_, i) => i !== out).map(d => { const l = T.SUITORS[d].map((_, i) => i).filter(i => !x.used[`${d}${i}`]); return [d, one(s, l.length ? l : [0])]; }); if (x.fam === 2 && !x.joined && x.old) cands[1] = ['belief', 'old']; for (const c of cands) c.push(1 + Math.floor(roll(s) * 2e9)); return { kind, key: i, cands };
    }
    return null;
}
function ask(s, q) { if (!q || q.key == null) return; const x = s.x; q.id = `${q.kind}${++x.n}`; x.used[q.key] = 1; x.q = q; s.news.push({ type: 'asked', kind: q.kind }); }

// 'people+6 @post-4' as numbers. @post and @tie are where the brother or sister sits and whom one has married; if that is what the other half names already, the other half moves on, so that nothing is ever free.
function parse(s, by, c = {}) {
    const o = {}, all = [...String(by || '').matchAll(/(@?\w+)([+-]\d+)/g)].map(m => [m[1], +m[2]]).sort((a, b) => b[0].startsWith('@') - a[0].startsWith('@'));
    for (const [k, v] of all) { let d = k === '@post' ? c.post || s.x.kin?.post || 'military' : k === '@tie' ? s.x.tie || 'economy' : k; if (d in o) d = ['military', 'economy', 'belief', 'people'].find(k => !(k in o)); o[d] = v; } return o;
}
const postOf = s => { const k = s.x.kin; if (!k) return 'military'; if (k.role === 'post') return k.post; return k.can[0] ? SKILLS[k.can[0]].d : 'military'; };
const cast = (s, w, key) => typeof w !== 'string' ? { name: w[2], sex: w[0] === 'x' ? 'f' : w[0], role: w[1], seed: [...`${s.seed}${key}`].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 7) >>> 1, age: /Old|old|nurse|widow|Widow/.test(w[2]) ? 68 : /girl/.test(w[2]) ? 9 : /young/i.test(w[2]) ? 22 : 45 } : null;
const seen = (s, p, role) => ({ name: p.n, sex: p.sex, seed: p.seed, like: p.like, age: age(s, p), role: role || p.role2 || (p === s.x.kin && p.role === 'post' ? p.post : p === s.x.mate ? p.craft : p.role === 'military' ? 'military' : 'ruler') });
// Everything on the table: the text, and for each answer what it does.
function table(s, q) {
    const x = s.x, c = { a: find(s, q.a), b: find(s, q.b), post: postOf(s), y: q.y }; let D, picks, text, who = null, sub = null;
    if (q.kind === 'wedding') { const f = x.you.sex === 'm'; text = T.WEDDING[q.key]; picks = q.cands.map(([d, i, seed]) => { const S = i === 'old' ? T.JOINED : T.SUITORS[d][i]; return { label: fill(s, S[f ? 0 : 1]), hint: S[2], way: null, by: `${d}+10 ${S[3]}-6`, after: S[4], wed: { d, seed, label: fill(s, S[f ? 0 : 1]), old: i === 'old' }, face: { seed, sex: f ? 'f' : 'm', age: Math.max(18, age(s, x.you) - 1), role: d, ...(i === 'old' && x.old ? { like: [gene(x.old)] } : {}) } }; }); }
    else if (q.kind === 'heir') { text = T.HANDOVER[q.key]; const cands = q.cands.map(id => find(s, id)).filter(Boolean); c.a = cands[0]; c.b = cands[1] || { n: 'the dog', sex: 'm' }; if (s.crisis?.phase === 'told') text = `${T.STORMLINE[s.crisis.id]} Who comes after you?`; picks = cands.map(k => ({ label: k.n, hint: `${age(s, k) < 15 ? `only ${age(s, k)}, ` : k.lane ? 'from the lanes, ' : k.found ? 'the found one, ' : ''}${NATURES[k.nat].name}, ${k.can.slice(0, 2).map(q => SKILLS[q].name).join(', ') || 'has learned nothing'}`, heir: k.id, by: '', way: null, face: { ...seen(s, k, 'ruler') } })); who = seen(s, x.you, 'ruler'); }
    else if (q.kind === 'pass') { const k = find(s, q.heir); who = { ...seen(s, x.you, 'ruler'), gone: true }; text = q.text; picks = [{ label: `Be ${k.n}`, hint: `${age(s, k)}, ${NATURES[k.nat].name}, ${k.can.slice(0, 2).map(q => SKILLS[q].name).join(', ') || 'and nothing learned'}`, be: k.id, by: '', way: null, face: { ...seen(s, k, 'ruler') } }]; }
    else {
        D = q.kind === 'storm' ? q.back ? T.BACK[q.key] : T.STORMS[q.key] : { first: T.FIRST, lesson: T.LESSONS, oath: T.OATHS, grudge: T.GRUDGES, heart: T.HEART, old: T.OLD }[q.kind][q.key]; text = D.text; picks = D.picks.slice();
        if (q.kind === 'storm' && !q.back) {
            const lone = q.key === 'fever' ? !c.a : q.key === 'thief' ? !x.mate : q.key === 'highriver' ? !c.a : false; if (lone) { text = D.alone; if (q.key === 'fever') picks = [{ ...picks[0], hint: 'hard, and it works', after: 'They knock from inside for nine nights. Then a door opens, and another.', can: null, love: null }, picks[2]]; }
            const sk = D.not.find(k => x.you.can.includes(k)), kin = x.kin, has = p => p?.can.some(k => D.not.includes(k)); let best = null;
            if (sk) best = { ...D.skill[sk], sure: true }; else if (x.elder && has(x.elder)) best = { ...T.HELP.elder, as: x.elder }; else if (kin?.role === 'post' && (has(kin) || kin.post === D.d)) best = kin.love >= 0 ? T.HELP.post : T.HELP.sour; else if (kin?.role === 'gone' && kin.love > 0 && ['lowriver', 'highriver', 'fire', 'thief'].includes(q.key)) best = T.HELP.ship; else if (x.mate && x.tie === D.d) best = T.HELP.mate;
            if (best) picks = [...picks.slice(0, 2), best]; if (!sk) text += ` ${SKILLS[D.not[0]].not}`;
        }
        who = D.who === 'reg' ? x.reg : D.who === 'kin' ? x.kin : D.who === 'mate' ? x.mate : D.who === 'a' ? c.a : D.who === 'b' ? c.b : null; sub = q.kind === 'lesson' || q.kind === 'heart' && D.who === 'a' || q.key === 'fever' || q.key === 'grove' ? c.a : who; if (q.kind === 'storm' && x.kin && (q.back || picks.some(p => [T.HELP.post, T.HELP.sour, T.HELP.ship].includes(p))) && q.key !== 'fever') sub = x.kin; who = who ? who === x.reg && !x.reg.id ? { name: who.n, sex: who.sex, seed: who.seed, age: age(s, who), role: who.role || 'ruler' } : seen(s, who) : cast(s, D.who, q.key);
        if (q.key === 'passed') { who.sex = x.you.sex === 'm' ? 'f' : 'm'; who.name = fill(s, who.name, c); }
    }
    c.sub = sub; const nat = NATURES[x.you.nat]; let open = picks.length;
    const out = picks.map((p, i) => {
        const kin = [T.HELP.post, T.HELP.sour, T.HELP.ship].includes(p) ? x.kin : null, cc = p.as ? { ...c, as: { ma: p.as } } : kin ? { ...c, sub: kin } : c, by = parse(s, p.by, c), up = p.way && (nat.light.includes(p.way) || x.held === p.way), low = p.way && nat.dear.includes(p.way) && !p.sure; let off = null; if (p.way && nat.shut === p.way && !p.sure && open > 2) { off = nat.why; open--; }
        for (const k in by) by[k] = Math.round(by[k] * (by[k] > 0 ? GAIN * (up ? 1.2 : low ? .8 : 1) : COST * (up ? .7 : low ? 1.4 : 1))) || 0;
        return { ...p, id: 'abc'[i], label: cap(fill(s, p.label, cc)), hint: fill(s, p.hint, cc), as: p.as, sub: kin, by, off, feel: off ? null : up ? nat.light.includes(p.way) ? 'easy for you' : `as ${x.past.at(-1)?.n} did` : low ? 'hard for you' : null };
    });
    return { id: q.id, kind: q.kind, key: q.key, topic: D?.t, who, title: null, text: fill(s, text, c), picks: out, c };
}
// Asked many times a second, worked out once.
const seenBefore = new WeakMap(), now = s => { const q = s.x.q; if (!q) return null; const m = seenBefore.get(s); if (m?.q === q && m.id === q.id) return m.t; const t = table(s, q); seenBefore.set(s, { q, id: q.id, t }); return t; };
const signs = by => Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v > 0 ? '+' : '-'}${k}`), saidOf = by => Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${{ economy: 'Economy', military: 'Military', people: 'People', belief: 'Belief' }[k]} ${v > 0 ? 'better' : 'worse'}`).join(', ');

/* ---------- answers ---------- */

const learn = (o, k) => { if (o && k && !o.can.includes(k)) o.can.push(k); };
function answer(s, id) {
    const x = s.x, q = x.q, t = now(s), p = t.picks.find(p => p.id === id && !p.off); if (!p) return null; const c = t.c, y = year(s), me = x.you;
    if (p.heir !== undefined) return handing(s, p.heir); if (p.be !== undefined) return become(s, p.be);
    x.q = null; for (const k in p.by) if (p.by[k] < 0) x.hurt.push({ k, y, n: me.n, l: p.label, v: -p.by[k] }); else x.help[k] = y; if (x.hurt.length > 60) x.hurt.splice(0, 20); change(s, p.by, p.wed ? `marrying ${p.label.toLowerCase()} in year ${y}` : `${t.topic} in year ${y}`);
    const tags = [...(p.way && WAYTAG[p.way] ? [[WAYTAG[p.way], .7]] : []), ...(p.tags ? p.tags.split(' ').map(t => [t, 1]) : [])]; for (const [t, n] of tags) tag(s, t, n);
    if (p.way) { x.ways[p.way] = (x.ways[p.way] || 0) + 1; x.said++; } if (p.ease) { ease(s, p.sure ? p.ease + BASE * .6 : p.as ? p.ease : p.ease * EASE); if (s.crisis) x.met = { id: s.crisis.id, n: me.n, l: p.label, ease: p.ease }; }
    const f = { ...c, y, why: whyTold(s) }; if (p.wed) { x.mate = soul(s, { sex: me.sex === 'f' ? 'm' : 'f', born: me.born + 2 - Math.floor(roll(s) * 5), role: p.wed.d }); x.mate.craft = p.wed.d; x.mate.seed = p.wed.seed; if (p.face.like) x.mate.like = p.face.like; x.tie = p.wed.d; x.births = [{ y: s.y + 1.4 }, { y: s.y + 4.1 }]; x.fest = s.y + 2.5; const o = t.picks.filter(o => o !== p && !o.wed.old); x.passed = o[Math.floor(roll(s) * o.length)]?.wed.label || null; if (p.wed.old) x.joined = true; }
    if (p.found) { const k = soul(s, { born: s.y - 1, role: 'worker', can: [] }); k.found = true; x.kids.push(k); x.found = k.n; }
    let after = (p.wed ? `You marry ${x.mate.n}, who is ${NATURES[x.mate.nat].name}. ` : '') + fill(s, p.after, { ...f, ...(p.sub ? { sub: p.sub } : {}), ...(p.wed ? { sub: x.mate } : {}), ...(p.as ? { as: { ma: p.as } } : {}) }); s.book.push({ y, text: `“${p.label}” ${after}` });
    if (p.can) for (const m of p.can.matchAll(/([ab]):(\w+)/g)) learn(find(s, c[m[1]]?.id), m[2]); if (p.love) for (let i = 0; i < p.love.length; i += 2) { const o = p.love[i] === 'kin' ? x.kin : find(s, c[p.love[i]]?.id); if (o) o.love += p.love[i + 1]; }
    if (p.lore && x.kin) learn(me, x.kin.can.find(k => !me.can.includes(k)) || 'river'); if (p.life) x.end -= p.life * 1.5; if (p.grow) x.grow = true;
    if (p.kin && x.kin) { const [r, d] = p.kin.split(':'); if (r === 'dead') { note(s, `${x.kin.n} is buried in the harbour, at night. You carry the lamp.`, 'sad'); x.kin = null; } else { x.kin.role = r; x.kin.post = r === 'post' ? d || c.post : null; x.kin.y = y; if (r === 'gone' && x.kin.love < 0) x.foes++; } }
    if (p.oath) x.oath = { id: p.oath, by: me.n, y, due: false }; if (q.kind === 'oath') { x.oath = null; if (p.word > 0) x.kept++; if (p.word < 0) x.broken++; }
    if (p.mark) mark(s, p.mark[0], p.mark[1], fill(s, p.mark[2], { ...f, y })); if (p.echo) x.echo.push({ y: s.y + p.echo[0], text: fill(s, p.echo[1], f), by: p.echo[2], why: `what ${me.n} did in year ${y}` }); if (p.see) { const [at, kind] = p.see.split(' '); s.news.push({ type: 'see', at: at === '@post' ? { economy: 'stores', military: 'watch', people: 'houses', belief: 'temple' }[c.post] : at === '@tie' ? { economy: 'market', military: 'watch', people: 'houses', belief: 'temple' }[x.tie] || 'market' : at, kind }); }
    naming(s); return after;
}
// Who comes after you: chosen, but not yet begun.
function handing(s, id) {
    const x = s.x, heir = find(s, id), me = x.you, down = x.q.down, old = age(s, me); naming(s, true); const h = NAMES[x.ep.w][x.ep.i]; x.line = fill(s, h[1], { sub: me });
    for (const k of kids(s)) if (k !== heir && !k.lane && age(s, k) > 9) { k.love -= heir.can.length > k.can.length ? 2 : 3; note(s, fill(s, lineOf(s, k.love >= 0 ? 'good' : 'bad', T.PASSED[k.love >= 0 ? 'good' : 'bad']), { x: k }), 'person'); }
    const text = down ? fill(s, lineOf(s, 'down', T.STEPDOWN), { x: me, sub: me }) : fill(s, old < 45 ? lineOf(s, 'young', T.DEATHYOUNG) : lineOf(s, 'death', T.DEATHS), { sub: me });
    x.down = !!down; ask(s, { kind: 'pass', key: `pass${x.gen}`, heir: id, text: down ? text : `${me.n} dies at ${old}. ${text} On the stone: “${x.line}”`, scene: down ? text : `${text}`, line: down ? null : x.line, down }); s.news.push({ type: 'pass' }); return null;
}
const grave = (s, p, line) => mark(s, `grave${s.x.graves = (s.x.graves || 0) + 1}`, ['memorial', 'stone', 'graves', 'shrine'][s.x.graves % 4], `${full(p)}. ${line}`);
function become(s, id) {
    const x = s.x, heir = find(s, id), me = x.you, down = x.q.down, line = x.line; x.q = null; if (x.elder) { grave(s, x.elder, x.elder.line); x.elder = null; } if (down) x.elder = { ...me, line, until: s.y + 8 }; else grave(s, me, line);
    if (heir.lane || heir.found) x.chosen = true; follow(s, heir); return null;
}
// Who stands ready: the grown children, or else the small ones. If there is only one, somebody from the lanes as well, so that there is a choice.
function heirs(s) {
    const x = s.x; let l = kids(s).filter(k => age(s, k) >= 15); if (!l.length) l = kids(s).slice(); if (l.length > 1) return l.slice(0, 3); const k = soul(s, { born: s.y - 19, role: 'worker', nat: one(s, NAT.filter(n => n !== l[0]?.nat)), can: [one(s, Object.keys(SKILLS).filter(q => !l[0]?.can.includes(q)))] }); k.lane = true; x.kids.push(k); note(s, l.length ? `${k.n} has carried your lamp for three years. Some say: why not ${PRO[k.sex].him}?` : `You have no child. ${k.n} from the lanes has carried your lamp for three years.`, 'person'); return [...l, k];
}
function endOf(s, down) { const x = s.x, free = T.HANDOVER.map((_, i) => i).filter(i => !x.used[`h${i}`] && (i !== 1 || heirsCount(s) > 1)), i = one(s, free.length ? free : [0]); x.used[`h${i}`] = 1; ask(s, { kind: 'heir', key: i, cands: heirs(s).map(k => k.id), down }); }
const heirsCount = s => kids(s).filter(k => age(s, k) >= 15).length;

/* ---------- a year of one's own life ---------- */

const TEACH = { economy: ['river', 'count'], military: ['guard', 'road'], people: ['heal', 'lane'], belief: ['song'] };
// What one would learn there: what helps against that which is coming, if there is anything.
const lesson = (s, d) => { const x = s.x, c = s.crisis && T.STORMS[s.crisis.id].not, l = TEACH[d].filter(k => !x.you.can.includes(k)); return x.did[d] ? null : l.find(k => c?.includes(k)) || l[0] || null; };
const gives = (s, k) => s.x.you.can.find(o => !k.can.includes(o)) || null;
function deeds(s) {
    const x = s.x, y = s.y; if (x.q || s.ruin || s.over || ['first', 'small', 'ruins'].includes(x.beats[0]?.k) || y > 206 || age(s, x.you) < 15 || y - (x.deed ?? -9) < REST || x.end - y < 3) return []; const out = IDS.map(d => { const k = lesson(s, d); return { id: `year:${d}`, label: T.YEARSPENT[d][0], hint: k ? `you learn ${SKILLS[k].short}, ${s.crisis?.phase === 'told' && T.STORMS[s.crisis.id].not.includes(k) ? 'before it is needed' : 'the rest waits'}` : 'you help, the rest waits', domain: d, learn: k }; });
    for (const k of kids(s)) if (age(s, k) >= 5) { const g = age(s, k) < 18 && gives(s, k); out.push({ id: `year:${k.id}`, label: `Two years with ${k.n}`, hint: g ? `${PRO[k.sex].he} learns ${SKILLS[g].short} from you` : `${PRO[k.sex].he} will remember it`, who: k.id, learn: g || null }); }
    if (x.kin && ['home', 'post'].includes(x.kin.role)) out.push({ id: `year:${x.kin.id}`, label: `Two years with ${x.kin.n}`, hint: x.kin.love < 0 ? 'to mend what is broken' : 'nobody knows you longer', who: x.kin.id });
    if (age(s, x.you) >= 38 && heirsCount(s)) out.push({ id: 'down', label: 'Hand over early', hint: 'you stay, and can be asked' }); return out;
}
function deed(s, id) {
    const x = s.x, o = deeds(s).find(d => d.id === id); if (!o) return null; if (id === 'down') { endOf(s, true); return null; } x.deed = s.y; x.deeds++; x.end -= LIFE; x.spent = (x.spent || 0) + LIFE; const what = id.slice(5);
    if (IDS.includes(what)) { const n = x.did[what] || 0, by = { [what]: [8, 4, 2][Math.min(2, n)] }; for (const d of IDS) if (d !== what) by[d] = -1; change(s, by); x.help[what] = year(s); if (o.learn) learn(x.you, o.learn); x.did[what] = n + 1; x.ways.work = (x.ways.work || 0) + .25; s.news.push({ type: 'see', at: { economy: 'fields', military: 'watch', people: 'houses', belief: 'temple' }[what], kind: 'cheer', me: true }); const line = lineOf(s, `spent:${what}`, T.YEARSPENT[what][1]); return o.learn ? `${line} You have learned ${SKILLS[o.learn].short}.` : line; }
    const p = find(s, +what); change(s, { economy: -1, military: -1 }); p.love += 2; s.news.push({ type: 'see', at: 'boats', kind: 'cheer', me: true }); if (p === x.kin) return fill(s, lineOf(s, 'withkin', T.WITHKIN), { x: p }); if (o.learn) learn(p, o.learn); const line = fill(s, lineOf(s, 'withchild', T.WITHCHILD), { x: p }); return o.learn ? `${line} ${PRO[p.sex].he === 'she' ? 'She' : 'He'} has learned ${SKILLS[o.learn].short}.` : line;
}

/* ---------- why it broke ---------- */

function why(s) {
    const x = s.x, y = year(s), low = s.why && s.why !== 'two' ? [s.why] : IDS.slice().sort((a, b) => s.d[a] - s.d[b]).slice(0, 2), out = [];
    for (const k of low) { const h = x.hurt.filter(h => h.k === k && y - h.y < 70).sort((a, b) => b.v - a.v || b.y - a.y)[0]; if (h) out.push(`${h.n} said “${h.l}” in year ${h.y}, and ${PAID[k]} paid for it.`); const last = x.help[k]; if (!last) out.push(`In all these years nobody did anything for ${PAID[k]}.`); else if (y - last > 14) out.push(`Nobody did anything for ${PAID[k]} after year ${last}.`); }
    if (s.last && !s.last.well && out.length < 3) out.push(`${CRISES[s.last.id].name}: that did the rest.`); return [...new Set(out)].slice(0, 3);
}
const whyTold = s => { const h = s.x.blame; return h ? `"I said “${h.l}”, in year ${h.y}. I would not say it again."` : '"I waited for somebody to say something. Do not wait."'; };

/* ---------- time ---------- */

function after(s) {
    const x = s.x, L = s.last; if (!L || x.seen === L.id) return; x.seen = L.id; const m = x.met; if (L.id === 'highriver') { const n = L.well ? 1 : .6; change(s, { economy: Math.round(20 * n), people: Math.round(12 * n), military: Math.round(8 * n), belief: Math.round(14 * n) }); note(s, 'The river goes back, and leaves black mud. Nothing has ever grown like this.', 'food', { tone: 'good' }); } if (L.well && m?.id === L.id) { x.met = null; return; } x.met = null; if (L.well) return;
    const say = (key, p) => note(s, fill(s, lineOf(s, `lost:${key}`, T.LOST[key]), { x: p, sub: p }), 'sad', { tone: 'bad' }), k = kids(s), kin = x.kin && ['home', 'post'].includes(x.kin.role) ? x.kin : null;
    if (L.id === 'raiders' && k.length > 1) { const p = k.at(-1); say('taken', p); x.kids = k.filter(o => o !== p); x.echo.push({ y: s.y + 15, text: `Somebody with ${p.n}'s eyes stands at the gate, and speaks badly. The boats had taken ${PRO[p.sex].him} in year ${year(s)}.`, by: 'people+7' }); } else if (['fever', 'highriver', 'lowriver'].includes(L.id) && x.mate && k.length) { say('mate', x.mate); x.mate = null; x.tie = null; x.births = []; } else if (['fire', 'raiders', 'lowriver', 'fever', 'highriver'].includes(L.id) && kin) { say('kin', kin); x.kin = null; }
}
function tick(s) {
    const x = s.x; if (s.ruin || s.over) return; const dy = PACE, you = x.you; s.looks.festival = x.fest > s.y; s.looks.quiet = x.q?.kind === 'pass';
    // Who sits where: what one has learned, whom one has married and who holds an office keeps that part of society going.
    const on = (k, v) => { if (k) s.d[k] = Math.min(100, Math.max(0, s.d[k] + v * dy)); }; for (const d of new Set(you.can.map(k => SKILLS[k].d))) on(d, .035); on(x.tie, .05); if (x.kin?.role === 'post') { on(x.kin.post, x.kin.love >= 0 ? .06 : .03); if (x.kin.love < 0) on('belief', -.03); }
    // A child in the chair weakens everything; those who begin again among ruins know better what they are doing.
    if (age(s, you) < 15) for (const d of IDS) on(d, -.1); const help = [0, .03, .14][s.era] + (x.fam > 1 ? .06 : 0); for (const d of IDS) on(d, help + (s.d[d] < 22 ? FLOOR : 0)); born(s); after(s);
    if (s.y > 206) s.low = {};     // so late nothing breaks any more
    for (const k of kids(s)) if (!k.can.length && age(s, k) >= 14 && !k.found) { const own = TEACH[x.tie || 'people'][k.id % TEACH[x.tie || 'people'].length]; learn(k, own); note(s, `Nobody has taught ${k.n} anything. ${k.sex === 'f' ? 'She' : 'He'} has learned ${SKILLS[own].short} by watching ${x.mate ? x.mate.n : 'the lanes'}.`, 'person'); }
    if (x.elder && s.y >= x.elder.until) { note(s, `${x.elder.n} has died at the window, with a view of the boats.`, 'sad'); grave(s, x.elder, x.elder.line); x.elder = null; }
    const e = x.echo.findIndex(e => e.y <= s.y); if (e >= 0 && !x.q) { const [E] = x.echo.splice(e, 1), by = parse(s, E.by), bad = Object.values(by).some(v => v < 0); change(s, by, E.why); note(s, E.text, bad ? 'warn' : 'star', { tone: bad ? 'bad' : 'good' }); }
    if (x.q) return; if (s.y >= x.end) return endOf(s); const b = x.beats[0]; if (b && s.y >= b.y) { x.beats.shift(); ask(s, deal(s, b.k)); }
}
function struck(s, c) {
    const x = s.x, kin = x.kin, back = T.BACK[c.id] && kin?.role === 'gone' && kin.love < 0; x.beats = x.beats.map(b => b.y > s.y && b.y < s.y + 3 ? { ...b, y: s.y + 3 } : b); const near = kids(s).filter(k => age(s, k) >= 3 && age(s, k) < 16).at(-1) || (c.id === 'highriver' ? kids(s)[0] : null); ease(s, -BASE); ask(s, { kind: 'storm', key: c.id, back: !!back, a: near?.id });
}

// Three rulers with the same way of doing things: that is what the house is called.
const HOUSES = {
    give: ['The house without a door', 'One could always eat there. Now and then the family could not.'], force: ['The house with the fist', 'It has held everything together, and nobody has ever loosened the grip.'], work: ['The house that was up first', 'Whoever wants to know who built all this should look at their hands.'],
    trust: ['The house that let go', 'They ruled by not standing in the way. It is harder than it looks.'], ask: ['The house that listened', 'They knew every name in the lanes. That was the whole secret.'], truth: ['The house of plain words', 'One did not always like to hear it. One could always rely on it.'], hide: ['The house of curtains', 'It is still standing. Why, only the family knows.'],
    keep: ['The house on its word', 'They kept what they had promised, even when nobody remembered it.'], bend: ['The house of reeds', 'They bent in every wind. The straight ones are lying in the river.'], refuse: ['The house with eleven keys', 'Everything is still there. Everybody has counted it.'], risk: ['The house that jumped', 'It could have ended at any time. It never did.'], wait: ['The house that had time', 'They were never the first. They are still here.']
};

/* ---------- the version ---------- */

const need = v => v < 32 ? 3.2 : v < 50 ? 1.7 : v < 72 ? 1 : .45;     // what one sees of the town: it fails, it holds, it thrives
const V = {
    id: 'generations', name: 'Generations', line: 'You are somebody, and then you are their child.', pace: PACE, wear: WEAR,
    how: ['You are one ruler with one life. Raise a child who can follow you, and then be that child.'],
    start(s) { s.x = { ids: 1, n: 0, names: [], namesUsed: {}, lines: {}, used: {}, kids: [], births: [], past: [], ways: {}, said: 0, did: {}, beats: [], echo: [], hurt: [], help: {}, gen: 1, fam: 1, kept: 0, broken: 0, foes: 0, deeds: 0, fest: 0, q: null }; begin(s); },
    tick, struck, holds: s => s.x.q?.kind === 'storm',
    asks(s) { const t = now(s); if (!t || s.over || s.ruin) return null; return { id: t.id, kind: t.kind, who: t.who, text: t.text, still: true, picks: t.picks.map(p => ({ id: p.id, label: p.label, hint: p.off || p.hint, icons: p.off ? [] : [...signs(p.by), ...(p.feel ? [/hard/.test(p.feel) ? 'hard' : 'easy'] : [])], ...(p.face ? { face: p.face } : {}), ...(p.off ? { off: p.off } : {}) })), ...(t.kind === 'pass' ? { pass: s.x.q } : {}) }; },
    moves(s) { const t = now(s); if (t) return t.picks.filter(p => !p.off).map(p => ({ id: p.id, label: p.label, hint: [p.hint, saidOf(p.by), p.feel].filter(Boolean).join('; '), domain: Object.keys(p.by).sort((a, b) => p.by[b] - p.by[a])[0] })); return deeds(s).map(d => ({ ...d, hint: d.id === 'down' ? d.hint : `${d.hint}; costs two years of your life` })); },
    act(s, id) { return s.x.q ? answer(s, id) : deed(s, id); },
    // Nobody answers: somebody else decides, and badly.
    skip(s) { const x = s.x, q = x.q, t = now(s); if (!t) return; if (q.kind === 'heir') return void handing(s, t.picks.at(-1).heir); if (q.kind === 'pass') return void become(s, t.picks[0].be); x.q = null; const y = year(s), a = IDS[Math.floor(roll(s) * 4)]; const by = {}; for (const k of IDS) by[k] = k === a ? -8 : -4; change(s, by, `silence in year ${y}`); for (const k in by) x.hurt.push({ k, y, n: x.you.n, l: '…', v: -by[k] }); if (q.kind === 'oath') { x.oath = null; x.broken++; tag(s, 'broken'); } tag(s, 'hide', .7); ease(s, -.2); note(s, `You say nothing. Somebody decides, and ${PAID[a]} pay for it.`, 'sad'); },
    tells(s) {
        const x = s.x, me = x.you, left = Math.max(0, Math.round(x.end - s.y)), out = [`You are ${full(me)}, ${age(s, me)}, ${NATURES[me.nat].name}. You ${me.can.map(k => SKILLS[k].name.replace('knows', 'know')).join(', ') || 'have learned nothing yet'}. ${x.end > 900 ? '' : `You have about ${left} years to live.`}`];
        if (x.mate) out.push(`Married to ${x.mate.n} (${{ economy: 'the market', military: 'the guard', people: 'the lanes', belief: 'the temple' }[x.tie]} is with you).`); for (const k of kids(s)) out.push(`Your child ${k.n}, ${age(s, k)}, ${NATURES[k.nat].name}: ${knows(k)}${k.love < 0 ? ', and is angry with you' : k.love > 2 ? ', and loves you' : ''}.`);
        if (x.kin && x.kin.role !== 'dead') out.push(`${cap(x.kin.role === 'gone' ? 'far away' : 'near you')}: ${x.kin.n}, ${x.kin.id === x.old?.id ? 'who ruled before the fall' : `your ${PRO[x.kin.sex].sib}`}, ${x.kin.role === 'post' ? `holds ${POST[x.kin.post]}` : x.kin.role === 'gone' ? 'gone since year ' + x.kin.y : 'without an office'}, ${x.kin.love < 0 ? 'bitter' : 'fond of you'}.`); if (x.elder) out.push(`${x.elder.n}, who ruled before you, sits at the window and can still be asked.`); if (x.oath) out.push(`${x.oath.due ? 'Still owed' : 'Promised'} by ${x.oath.by} in year ${x.oath.y}: ${fill(s, T.OATHS[x.oath.id].short, { as: { ma: x.oath.due ? x.past.at(-1) : { n: x.oath.by, sex: 'f' } } })}.`);
        out.push(IDS.map(k => `${cap(PAID[k])} ${s.d[k] > 71 ? 'thrive' : s.d[k] > 49 ? 'do well' : s.d[k] > 31 ? 'just about hold' : 'are failing'}`).join('. ').replace('The guard thrive', 'The guard thrives').replace('The guard do ', 'The guard does ').replace('The guard just about hold', 'The guard just about holds').replace('The guard are', 'The guard is') + '.'); const t = now(s); for (const p of t?.picks || []) if (p.off) out.push(`Closed to you: “${p.label}”. ${p.off}`); return out;
    },
    memories(s) { const x = s.x; s.x.blame = x.hurt.filter(h => h.k === s.why || s.why === 'two').sort((a, b) => b.v - a.v || b.y - a.y).find(h => h.n === x.you.n) || null; x.why = why(s); for (const t of x.why) note(s, t, 'sad', { tone: 'warn' }); return []; },
    // Somebody else among the survivors begins. The one you were is still there, and sits outside the fire.
    again(s, id) {
        const x = s.x, old = x.you; if (x.ep) old.ep = NAMES[x.ep.w][x.ep.i][0]; x.past.push({ n: old.n, ep: old.ep, sex: old.sex, seed: old.seed, like: old.like, nat: old.nat, from: Math.floor(x.from) + 1, to: year(s), age: age(s, old), line: 'It fell while they watched.', own: 'fell' });
        const kin = { ...old, role: 'old', love: 0, y: year(s) }; Object.assign(x, { q: null, kids: [], births: [], mate: null, tie: null, passed: null, ways: {}, ep: null, said: 0, did: {}, oath: null, held: null, elder: null, reg: null, old: kin, fam: 2, gen: x.gen + 1, deed: -9 }); x.you = soul(s, { born: s.y - 24, role: 'ruler', can: [FROMRUIN[id] || 'river'] }); x.kin = kin; plan(s, 'ruins'); note(s, `You are ${x.you.n} now. You were the first who stood up.`, 'fire', { tone: 'good' });
    },
    ending(s, how) {
        s.marks.sort((a, b) => /^grave/.test(b.id) - /^grave/.test(a.id)); const x = s.x, n = x.past.length + 1, first = x.past[0] || x.you, line = [`${x.fam > 1 ? 'Two families' : `${n} rulers`}, from ${full(first)} to ${full(x.you)}.`], by = (id, title, text) => ({ id, title, text }); x.house = [...x.past, { n: x.you.n, ep: x.you.ep, sex: x.you.sex, seed: x.you.seed, like: x.you.like, nat: x.you.nat, from: Math.floor(x.from) + 1, to: null, age: age(s, x.you) }];
        if (how === 'fallen') { x.why = why(s); return { known: [...line, ...x.why].slice(0, 4) }; } if (x.kept || x.broken) line.push(x.broken ? `${x.kept} promises kept, ${x.broken} broken.`.replace(/^1 promises/, '1 promise').replace(/^0 promises kept/, 'No promise kept') : `Every promise kept: ${x.kept}.`); if (x.memory) line.push(''); const spent = x.past.filter(p => p.own !== 'fell').length ? x.past.reduce((a, p) => a + p.age, 0) / x.past.length : 60;
        const ways = {}; for (const w of [...x.past.map(p => p.w), x.ep?.w]) if (w) ways[w] = (ways[w] || 0) + 1; const same = Object.keys(ways).filter(w => ways[w] >= 3).sort((a, b) => ways[b] - ways[a])[0]; const own = s.falls && x.joined ? by('twohouses', 'Two houses, one table', 'The family that fell and the family that rose eat from one bowl. They still argue about the salt.') : !s.falls && x.past.some(p => p.own === 'found') ? by('basket', 'The child from the jars', 'Somebody laid a baby among the jars. The whole house comes from there, and says so.') : x.kept >= 3 && !x.broken ? by('goodword', 'The house that paid', 'Every promise was kept, some of them by grandchildren. It was never cheap.') : x.broken >= 3 || x.broken === 2 && !x.kept ? by('shortword', 'The house of short words', 'They are still ruling. Whoever deals with them brings a witness.') : x.foes >= 2 ? by('empty', 'The empty chairs', 'They kept the high seat, and lost everybody who had sat beside it.') : !s.falls && spent < 44 ? by('candles', 'Short candles', 'None of them grew old. They gave their years to the town, and it has kept them.') : HOUSES[same] ? by(`house:${same}`, ...HOUSES[same]) : null;
        return { ...(own || {}), known: line.slice(0, 3) };
    },
    /* ---------- simple players ---------- */
    careful(s) {
        const x = s.x, t = now(s), W = Object.fromEntries(IDS.map(k => [k, need(s.d[k])]));
        if (t) { const c = s.crisis, open = t.picks.filter(p => !p.off); if (t.kind === 'heir') return open.map(p => { const k = find(s, p.heir), want = c ? T.STORMS[c.id].not : []; return [p.id, (age(s, k) >= 15 ? 5 : 0) + k.can.length * 2 + (k.can.some(o => want.includes(o)) ? 4 : 0) + k.love * .3]; }).sort((a, b) => b[1] - a[1])[0][0]; if (t.kind === 'pass') return 'a';
            return open.map(p => { let v = 0; for (const k in p.by) v += Math.sign(p.by[k]) * W[k] * (p.by[k] > 0 ? 1 : .75); if (p.sure) v += 3; else if (p.as || /leave it to|write to|ask/i.test(p.label) && t.kind === 'storm') v += 1.4; if (p.feel === 'easy for you') v += .3; if (p.feel === 'hard for you') v -= .4; if (p.way === 'hide' || p.tags?.includes('broken')) v -= .5; if (p.can) v += .5; if (p.oath) v += .4; if (p.word > 0) v += 1.5; if (p.way === 'force') v -= .6; if (p.love) v += Math.sign(p.love[1]) * .7; if (p.mark) v += .4; return [p.id, v]; }).sort((a, b) => b[1] - a[1])[0][0]; }
        const D = deeds(s); if (!D.length) return null; const spare = kids(s).length ? x.end - LIFE - Math.max(s.y, eldest(s).born + 16) : -1, c = s.crisis?.phase === 'told' && s.crisis.at < x.end - LIFE ? T.STORMS[s.crisis.id].not : null; if (spare < 1) return null;
        if (c && !x.you.can.some(k => c.includes(k))) { const d = D.find(d => IDS.includes(d.domain) && c.includes(d.learn)); if (d) return d.id; } const low = IDS.slice().sort((a, b) => s.d[a] - s.d[b])[0]; if (s.d[low] < 32) return `year:${low}`; const k = D.find(d => d.who && d.learn && kids(s).some(k => k.id === d.who && k.can.length < 2)); return k && spare > 6 ? k.id : null;
    },
    favour(s, d) { const t = now(s); if (!t) return deeds(s).find(o => o.id === `year:${d}`)?.id || null; const open = t.picks.filter(p => !p.off); return open.slice().sort((a, b) => (b.by[d] || 0) - (a.by[d] || 0))[0].id; },
    // for the page
    age, full, deeds, seen, gene, NATURES, SKILLS, POST, REST, LIFE, owed: s => s.x.oath && `${s.x.oath.due ? 'Still owed' : 'Promised'}, year ${s.x.oath.y}: ${fill(s, T.OATHS[s.x.oath.id].short, { as: { ma: s.x.oath.due ? s.x.past.at(-1) : s.x.you } })}.`
};
export default V;
