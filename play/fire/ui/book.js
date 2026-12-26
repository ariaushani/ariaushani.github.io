// The people's own history book: what happened, in their words, and beside it what the rest of the world did.
import { AGES } from '../data/index.js';
import { SEASON, SEASONS, YEAR } from '../sim/core.js';
import { headcount, home } from '../sim/town.js';
import { block, count, each, fact, facts, icon, make, num, panel, show, switcher, text } from './dom.js';
const world = await import('../sim/peoples.js').then(m => m.history, () => null);
const when = t => `Year ${Math.floor(t / YEAR) + 1}, ${SEASONS[Math.floor(t / SEASON) % 4].toLowerCase()}`;

panel('book', {
    title: s => `The book of ${s.name}`, icon: 'book', says: 'What your people will remember.', size: 'page',
    open(box, app) {
        let mode = 'us', first = false; const F = { years: fact('Since the first fire'), people: fact('People'), ideas: fact('Ideas learned'), winters: fact('Winters without hunger') }, pages = make('div', 'bk'), none = make('p', 'muted', 'Nothing is written here yet.');
        const sw = switcher([['us', 'Our people'], ['world', 'The world']], m => { mode = m; draw(); }, 'Whose history'), order = switcher([['new', 'Newest first'], ['old', 'From the start']], m => { first = m === 'old'; draw(); box.scrollTop = 0; }, 'Order'); box.append(make('div', 'row bk-top', world ? sw.el : null, order.el), facts(F.years, F.people, F.ideas, F.winters), pages, none);
        const chapter = c => { const ol = make('ol', 'bk-lines'), el = block('', make('h3', '', AGES[c.age - 1].name, ' ', make('span', 'muted', AGES[c.age - 1].era)), ol); return { el, ol }; }, line = e => make('li', '', icon(e.icon || 'star'), make('span', '', make('small', 'muted', when(e.t)), make('span', '', e.text)));
        function draw() { const s = app.s, turned = s.story.turned || {}, ageAt = t => { let a = 1; for (const k in turned) if (turned[k] <= t && +k > a) a = +k; return a; }, all = mode === 'world' ? (world?.(s, { n: 200 }) || []).map(e => ({ ...e, age: ageAt(e.t) }))  : s.book.filter(e => e.text), list = [...all].sort((a, b) => first ? a.t - b.t : b.t - a.t), by = new Map(); for (const e of list) { if (!by.has(e.age)) by.set(e.age, []); by.get(e.age).push(e); }
            each(pages, [...by].map(([age, lines]) => ({ age, lines })), c => c.age, chapter, (row, c) => each(row.ol, c.lines, e => `${e.t}${e.text}`, line)); show(none, !list.length); }
        return { refresh(s) { F.years.set(count(Math.floor(s.t / YEAR), 'year')); { const here = home(s).people, all = headcount(s); F.people.set(all > here ? `${num(here)}, standing for ${num(all)}` : num(here)); } F.ideas.set(num(Object.keys(s.tech.done).length)); F.winters.set(num(s.tally.winters || 0)); draw(); } }; void text;
    }
});
