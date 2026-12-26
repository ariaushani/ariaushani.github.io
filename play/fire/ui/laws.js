// Laws, and what kind of people this is: what they lean towards, and what they are known for.
import { AGES, LAWS, LEANINGS, TECHS, TRADITIONS } from '../data/index.js';
import { known, learnTime, path } from '../sim/research.js';
import { inForce, room } from '../sim/laws.js';
import { block, button, count, deed, each, icon, lower, make, mark, meter, panel, refill, show, switcher, text } from './dom.js';
import { inYourTown, plain } from './plain.js';

const effects = (does, age) => does.map(([k, v]) => { const p = plain(k, v, age); return make('li', p.good ? 'good' : 'bad', p.text); });
// The ideas that give room for one more law, nearest first.
const roomier = s => Object.values(TECHS).filter(t => t.age <= s.age && !known(s, t.id) && t.does?.some(([k, v]) => k === 'laws' && v > 0)).sort((a, b) => path(s, a.id).length - path(s, b.id).length)[0];

panel('laws', {
    title: 'Laws', icon: 'laws', says: 'Every law helps in one way and costs in another.',
    open(box, app) {
        const say = make('p', 'lead'), more = make('p', 'la-more'), topics = make('div'), laws = make('div', '', say, more, topics), us = make('div', 'la-us'), sw = switcher([['laws', 'Laws'], ['us', 'Our people']], m => { show(laws, m === 'laws'); show(us, m === 'us'); }, 'Laws or our people'); box.append(sw.el, laws, us); show(us, false);
        const law = id => {
            const L = LAWS[id], today = make('ul', 'tr-today'), now = make('div', 'la-now', make('small', 'muted', 'In your town today'), today), is = make('span', 'tag', 'The law'), make1 = deed(app, { label: () => app.s.laws[L.topic] && app.s.laws[L.topic] !== id ? 'Change to this' : 'Make it the law', command: () => ({ do: 'law', law: id }), cls: 'btn quiet small', quietly: true, name: () => `Make it the law: ${L.name}`, then: () => app.tell(`The law now: ${lower(L.name)}.`, { icon: 'laws' }) }), end = deed(app, { label: 'End it', command: () => ({ do: 'endlaw', topic: L.topic }), cls: 'btn quiet small', quietly: true, name: () => `End the law: ${L.name}` });
            const fx = make('ul', 'la-does'), el = make('li', 'la-law', make('div', 'la-head', make('b', '', L.name), is), make('p', 'la-says', L.says), fx, now, make('div', 'row', make1.el, end.el)); let seen = 0;
            return { el, refresh() { const s = app.s, on = s.laws[L.topic] === id; mark(el, 'on', on); refill(fx, s.age, () => effects(L.does, s.age)); show(is, on); show(make1.el, !on); show(end.el, on); make1.refresh(); end.refresh(); if (Date.now() - seen > 4000) { seen = Date.now(); const all = on ? [] : inYourTown(s, d => { d.laws[L.topic] = id; }); refill(today, all, () => all.map(a => make('li', a.good ? 'good' : 'bad', a.text))); show(now, all.length); } } };
        };
        const topic = t => { const ul = make('ul', 'la-laws'), el = block(t.name, ul); return { el, ul }; };
        // What the people lean towards, as four lines, and what they became known for in each age.
        const lean = Object.entries(LEANINGS).map(([id, L]) => { const bar = meter(`Leaning towards ${L.name}`), end = make('span', 'muted'), el = make('li', 'item', icon(id === 'trade' ? 'trade' : id), make('span', 'words', make('span', '', make('b', '', L.name), end), make('small', '', L.says), bar.el)); return { id, el, bar, end }; }), fame = make('ul', 'la-laws'), fames = block('Known for', fame), none = make('p', 'muted');
        us.append(block('What your people lean towards', make('p', 'muted', 'Your answers, ideas and laws push them one way or another. None of the four is wrong. The strongest ones decide what your people can become known for when an age ends.'), make('ul', 'list', lean.map(l => l.el))), fames); fames.append(none);
        let order = null; return { refresh(s) {
            const n = room(s), have = inForce(s).length, idea = roomier(s), t = idea && learnTime(s, idea.id); text(say, !n ? 'Nobody decides for everyone yet.' : have >= n ? n === 1 ? 'You keep one law, and that is all for now.' : `You keep ${n} laws, and that is all for now.` : `You keep ${have} of ${count(n, 'law')}.`); refill(more, `${n}.${have}.${idea?.id}.${t}`, () => [n && have >= n ? 'To make another, end one first. ' : n ? 'There is room for one more. ' : '', have ? 'Changing a law costs 5 spirits for a season. ' : '', idea ? [`${n ? 'Room for one more comes with ' : 'It begins with '}`, button('link', idea.name, () => app.go({ tech: idea.id })), '.'] : null]);
            const by = new Map(); for (const id in LAWS) if (LAWS[id].age <= s.age) { if (!by.has(LAWS[id].topic)) by.set(LAWS[id].topic, []); by.get(LAWS[id].topic).push(id); } // With room for one more, what is still open comes first; the order stays as it was when the page was opened.
            order ||= [...by.keys()].sort((x, y) => have < n ? !!s.laws[x] - !!s.laws[y] : 0); each(topics, [...by].map(([name, ids]) => ({ name, ids })).sort((x, y) => (order.indexOf(x.name) + 1 || 99) - (order.indexOf(y.name) + 1 || 99)), t => t.name, topic, (row, t) => each(row.ul, t.ids, i => i, law));
            const most = Math.max(1, ...Object.values(s.lean)); for (const l of lean) { const v = s.lean[l.id] || 0; l.bar.set(v / most); text(l.end, v === most && v > 0 ? ', the strongest' : ''); }
            refill(fame, [s.traditions, s.age], () => s.traditions.map(id => TRADITIONS.find(t => t.id === id)).filter(Boolean).map(t => make('li', 'la-law', make('div', 'la-head', make('b', '', t.name), make('span', 'tag', AGES[t.age - 1].name)), make('p', 'la-says', t.says), make('ul', 'la-does', effects(t.does, s.age))))); show(none, true); text(none, s.traditions.length ? '' : 'Nothing yet. When this age ends, you choose what your people are remembered for.');
        } };
    }
});
