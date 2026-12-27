// What an idea, a law or a tradition does, in words a person would use: plain('make@berries', .25) → { text: '+25% from berry bushes', good: true }.
// And what an idea would change in the player's own town today, worked out on a copy of the game.
import { BUILDS, GOODS, LEANINGS, TECHS, goodsOf } from '../data/index.js';
import { KINS } from '../data/ways.js';
import { sum, touch } from '../sim/core.js';
import { KEYNAMES, keyName } from '../sim/story.js';
import { cap, crews, homes, ideas, rates, spirits } from '../sim/town.js';
import { attr, button, count, each, icon, listed, lower, make, num, reasons, refill, share, show, signed, text } from './dom.js';

const many = n => /(s|people|wheat|sheep)$/i.test(n) ? n : /(ch|sh|x)$/.test(n) ? `${n}es` : /[^aeou]y$/.test(n) ? `${n.slice(0, -1)}ies` : `${n}s`;
// The names of what a line or a kind stands for now: 'farm' → 'gardens and wheat fields'.
export function called(what, age = 8) { const one = b => b.unique ? `the ${lower(b.name)}` : lower(many(b.name)); if (BUILDS[what]) return one(BUILDS[what]); const all = Object.values(BUILDS).filter(b => b.line === what && b.age <= age && !b.wonder); if (what === 'wonder') return 'wonders'; const near = all.filter(b => b.age === age || b.wild), from = near.length ? near : all.length ? all : Object.values(BUILDS).filter(b => b.line === what && !b.wonder).slice(0, 1); return from.length ? listed([...new Set(from.map(one))].slice(0, 3)) : what; }
const pts = (one, more = `${one}s`) => by => `${signed(by)} ${Math.abs(by) === 1 ? one : more}`, pc = words => by => `${share(by)} ${words}`;
// Written for the sign in front: '+15% wood', '−25% wood for winter fires'. The second value is true when less of it is better.
const SAYS = {
    ideas: [pc('ideas')], grow: [by => `${share(by)} growth: new people come ${by > 0 ? 'sooner' : 'later'}`], eat: [pc('food eaten'), 1], cold: [pc('wood for winter fires'), 1], winterfood: [pc('food from the land in winter')], store: [pc('room in your stores')], cost: [pc('cost of every building'), 1], buildtime: [pc('building time'), 1],
    crews: [pts('building crew')], homes: [by => `Room for ${Math.abs(by)} ${by > 0 ? 'more' : 'fewer'} in every home`], gathers: [by => `Your town can bring ${Math.abs(by)} ${by > 0 ? 'more' : 'fewer'} people together`], 'use.power': [pc('power needed'), 1], power: [pc('power')], upkeep: [pc('coin for the upkeep of buildings'), 1],
    spirits: [by => `${signed(by)} spirits`], health: [by => `${signed(by)} health`], guard: [by => `${signed(by)} safety`], carriers: [pts('group of traders', 'groups of traders')], ships: [pts('trading ship')], trains: [pts('goods train')], planes: [pts('cargo plane')], reach: [by => `Traders and scouts go ${count(Math.abs(by), 'land')} ${by > 0 ? 'further' : 'less far'}`], load: [pc('goods on every trade route')], risk: [pc('lost to robbers'), 1],
    trust: [pc('trust gained with other peoples')], envoys: [pts('envoy')], influence: [pc('influence')], spread: [pc('ideas picked up from others')], 'limit@provinces': [by => `You can hold ${count(Math.abs(by), 'more land', 'more lands')}`], loyalty: [by => `${signed(by)} loyalty in all your lands`], works: [pc('sent home by your lands')], scouts: [pts('scout')], scoutspeed: [pc('speed of scouts')],
    strength: [pc('strength in battle')], armies: [pts('army', 'armies')], soldiers: [by => `Room for ${count(Math.abs(by), 'more unit')} of soldiers`], unrest: [pc('unrest'), 1], launchcost: [pc('cost of a launch'), 1], missionrisk: [pc('danger on missions'), 1], cargo: [pc('cargo for each flight')], laws: [by => by === 1 ? 'You can keep one more law' : `You can keep ${by} more laws`]
};
// What an idea gives, in a few words.
export const gives = (T, age) => T.gives || (T.does || []).slice(0, 2).map(([k, v]) => plain(k, v, age).text).join(', ');
export function plain(key, by, age = 8) {
    const own = SAYS[key]; if (own) return { text: own[0](by), good: by > 0 === !own[1] }; const [a, b] = key.split(/[.@]/), dot = key.includes('.'), g = dot && GOODS[b] && lower(GOODS[b].name);
    if (a === 'make') return { text: `${share(by)} ${g || `from ${called(b, age)}`}`, good: by > 0 }; if (a === 'store') return { text: `${share(by)} room for ${g || b}`, good: by > 0 }; if (a === 'idea') return { text: `${share(by)} cost of ${b} ideas`, good: by < 0 }; if (a === 'cost') return { text: `${share(by)} cost of ${called(b, age)}`, good: by < 0 };
    if (a === 'talk') return { text: `${by < 0 ? '−' : '+'}${+Math.abs(by).toFixed(2)} ideas from everyone who ${KINS[b].learns.who}`, good: by > 0 };
    if (a === 'slots') return { text: `Room for ${count(Math.abs(by), 'more person', 'more people')} at ${called(b, age)}`, good: by > 0 }; if (a === 'homes') return { text: `Room for ${Math.abs(by)} more in ${called(b, age)}`, good: by > 0 }; if (a === 'limit') return { text: `You can have ${Math.abs(by)} more ${called(b, age)}`, good: by > 0 }; if (a === 'use') return { text: `${share(by)} used up by ${called(b, age)}`, good: by < 0 };
    return { text: `${Math.abs(by) < 1.01 ? share(by) : signed(by)} ${KEYNAMES[key] || keyName(key)}`, good: by > 0 };
}
// One line of what an event does; the rules' own names of things are put in plain words.
export const told = (t, age) => t.key ? plain(t.key, t.by, age).text + t.span : t.text;
// A list of such lines. What is good has a tick, what is bad a point that hangs down (fire.css): the colour only repeats it, and a reader says it.
export const unseen = good => good === true ? make('span', 'vh', 'Good: ') : good === false ? make('span', 'vh', 'Bad: ') : null;
export const sign = (good, words) => make('li', good === true ? 'good' : good === false ? 'bad' : '', unseen(good), words);
export const signs = (all, age) => all.length ? make('ul', 'tells', ...all.map(t => sign(t.good, told(t, age)))) : null;
export const leaning = lean => Object.entries(lean || {}).map(([k, n]) => ({ k, n, name: LEANINGS[k].name, says: LEANINGS[k].says }));

// The same day with something changed and without it: inYourTown(s, day => learn(day, 'pots')) → [{ text, good }]. Jobs stay as they are, and the player's own game is not touched.
export function inYourTown(s, change) {
    try {
        const a = copy(s), b = copy(s); a.rev = 1; b.rev = 1; for (const d of [a, b]) d.story.event = null; change(b); touch(b); const A = a.towns[0], B = b.towns[0], out = [], ra = rates(a, A), rb = rates(b, B), add = (d, words, least = .05, bad) => { if (Math.abs(d) >= least) out.push({ text: `${signed(d)} ${words}`, good: d > 0 === !bad }); };
        for (const g of goodsOf(s.age)) add(rb[g].net - ra[g].net, `${lower(GOODS[g].name)} a season`); add(ideas(b).net - ideas(a).net, 'ideas a season'); add(spirits(b, B) - spirits(a, A), 'spirits', 1); add(homes(b, B) - homes(a, A), 'places to live', 1); add(crews(b) - crews(a), 'building crews', 1); const stores = goodsOf(s.age).map(g => [g, cap(b, B, g) - cap(a, A, g)]).filter(([, d]) => d); if (stores.length > 1 && stores.every(([, d]) => d === stores[0][1])) add(stores[0][1], 'room for each good', 1); else for (const [g, d] of stores) add(d, `room for ${lower(GOODS[g].name)}`, 1); add(sum(b, 'guard') - sum(a, 'guard'), 'safety', 1); return out;
    } catch { return []; }
}
const copy = s => JSON.parse(JSON.stringify({ ...s, news: [], book: [] })); void num; void TECHS;

/* ---------- where a number comes from ---------- */

// "Why 3, and what adds more": a line that opens. const o = origins(app, 'Scouts', signed); page.append(o.el); o.refresh({ value, sources: [{ by, why, show }], more: [{ text, by, show, ok, note }] })
export function origins(app, name, as = signed) {
    const head = make('summary', '', name), from = make('ul', 'reasons'), rows = steps(app, as), title = make('p', 'muted', 'What adds more'), none = make('p', 'muted'), el = make('details', 'origins', head, from, title, rows.el, none);
    return { el, refresh({ sources = [], more: add }, words) { add ||= []; if (words) text(head, words); reasons(from, sources, as); show(from, sources.length); rows.refresh(add); show(title, add.length); text(none, 'Nothing yet.'); show(none, !add.length && !sources.length); } };
}
// Things to do, each with what it adds and the way there: refresh([{ text, by, show, ok, note | why }]).
export function steps(app, as = signed) {
    const el = make('ul', 'or-more'), row = m => { let now = m; const says = make('span'), note = make('small'), n = make('b'), b = button('', [make('span', 'words', says, note), n, icon('back')], () => app.go(now.show)); return { el: make('li', '', b), refresh(m) { now = m; text(says, m.text); text(n, as(m.by)); const no = m.ok ? '' : m.note || m.why?.[0]?.text || ''; text(note, no); show(note, no); attr(b, 'disabled', !m.show); } }; };
    return { el, refresh(all) { each(el, all, m => m.text, row); show(el, all.length); } };
}
// What is given, a season: icons and numbers. goods: { food: 12 }, ideas: 2, keys: extra texts.
export const income = (goods, ideas = 0, extra = [], as = signed) => { const el = make('ul', 'income'); refill(el, 1, () => [...Object.entries(goods || {}).filter(([, n]) => Math.abs(n) >= .05).sort((a, b) => b[1] - a[1]).map(([g, n]) => make('li', '', icon(g), make('span', '', `${as(n)} ${lower(GOODS[g].name)}`))), ideas >= .05 ? make('li', '', icon('idea'), make('span', '', `${as(ideas)} ideas`)) : null, ...extra.map(t => make('li', '', make('span', '', t)))]); return el; };
