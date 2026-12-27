// What a people is, on the page: the evening it chooses its calling, the block "What you are" on the page of goals, and the page of a mark that a bad year has left.
import { BUILDS, GOODS } from '../data/index.js';
import { CALLINGS, LAST, binds } from '../data/callings.js';
import { BEGIN, HUNTS } from '../data/begin.js';
import { MARKS } from '../data/marks.js';
import { KINS, WAYS } from '../data/ways.js';
import { answers } from '../sim/story.js';
import { calling, marks, mendCost, nextVow, vows } from '../sim/callings.js';
import { here } from '../sim/words.js';
import { brings, hunting } from '../sim/begin.js';
import { fading, gives, held, topKin } from '../sim/ways.js';
import { called, plain, signs } from './plain.js';
import { add, attr, block, button, deed, icon, listed, lower, make, picture, price, refill, show, text, uid } from './dom.js';

const effects = (does, age) => signs(does.map(([k, by]) => plain(k, by, age)), age);
// What they will never have, by the names of today: only what the first two ages would have offered.
const nevers = id => { const all = CALLINGS[id].shut.map(k => BUILDS[k]).filter(B => !(B.from || []).some(f => CALLINGS[id].shut.includes(f))); return listed([...new Set(all.map(B => called(B.id, LAST).replace(/^the (.*[^s])$/, '$1s').replace(/^the /, '')))], 'or'); };

// What a calling does, by the names of what this people can really build: first what counts now, then what has to wait for the next age.
const doesOf = (id, all, age) => { const now = [], later = [], can = B => !CALLINGS[id].shut.includes(B.id) && (!B.own || B.own === id); for (const [k, by] of all) { const [a, b] = k.split('@'), line = Object.values(BUILDS).filter(B => B.line === b && B.age <= LAST), mine = line.filter(can); if (age > LAST || !line.length || mine.some(B => B.age <= age)) now.push(plain(k, by, age)); else later.push(plain(mine.length && mine.length < line.length ? `${a}@${mine[0].id}` : k, by, LAST)); } return signs([...now, ...later], age); };

/* ---------- the evening of the choice ---------- */

// Five peoples to be, one at a time: a finger on a sign shows another.
export function callingScene(app, stage, e, act, later) {
    const s = app.s, ids = Object.keys(CALLINGS), all = answers(s); let at = topKin(s) || ids[0];
    stage('event calling', e.title, (d, h, close) => {
        const tabs = make('div', 'cl-tabs'), card = make('div', 'cl-card'), go = button('btn', '', () => { close(); act(all[ids.indexOf(at)].i); }), box = uid('calling'); card.id = box; tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', e.title); card.setAttribute('role', 'tabpanel');
        const by = Object.fromEntries(ids.map(id => { const b = button('cl-tab', [icon(CALLINGS[id].icon), make('span', '', CALLINGS[id].short)], () => pick(id)); b.setAttribute('role', 'tab'); attr(b, 'aria-controls', box); return [id, b]; }));
        const pick = id => {
            at = id; const C = CALLINGS[id]; for (const i of ids) { attr(by[i], 'aria-selected', String(i === id)); attr(by[i], 'tabindex', i === id ? '0' : '-1'); } attr(card, 'aria-label', C.name); text(go, `We are the ${lower(C.name)}`);
            card.replaceChildren(make('div', 'cl-head', ...[...new Set([BEGIN[id].site || C.own[0], ...C.own])].map((k, i) => make('span', 'cl-own', picture(k, i ? 56 : 84), make('small', '', BUILDS[k].name, k === BEGIN[id].site ? ', at once' : BUILDS[k].age > 1 ? ', later' : '')))), make('p', 'cl-rule', C.rule), doesOf(id, C.does.slice(0, 3), 1), make('p', 'cl-never', make('b', '', 'Never: '), nevers(id), '.'), make('details', '', make('summary', '', 'And also'), doesOf(id, C.does.slice(3), 1)));
        };
        tabs.append(...ids.map(id => by[id])); tabs.addEventListener('keydown', k => { const n = { ArrowRight: 1, ArrowLeft: -1 }[k.key]; if (!n) return; k.preventDefault(); pick(ids[(ids.indexOf(at) + n + ids.length) % ids.length]); by[at].focus(); }); pick(at);
        add(d, h, make('p', 'says', e.text), tabs, card, go, button('link', 'Look round the town first', () => { close(); later(); }));
    }, { esc: close => { close(); later(); }, aside: () => later(true) });
}

/* ---------- what you are ---------- */

export function waysBlock() {
    const head = make('div', 'cl-line'), rule = make('p', 'cl-rule'), does = make('div'), never = make('p', 'cl-never'), when = make('p', 'muted'), ul = make('ul', 'opens ways'), el = block('What you are', head, rule, does, never, ul, when), row = (sign, name, says, own, age) => make('li', '', icon(sign), make('span', 'words', make('b', '', name), says && make('small', '', says), effects(own, age)));
    return { el, refresh(s) {
        const C = calling(s), V = vows(s), W = Object.entries(held(s)).filter(([id]) => WAYS[id]), M = marks(s); show(el, C || V.length || W.length || M.length); for (const e of [head, rule, does, never]) show(e, C);
        if (C) { refill(head, s.calling, () => [icon(C.icon), make('b', 'big', C.name)]); text(rule, C.rule); refill(does, `${s.calling}${s.age}`, () => doesOf(s.calling, C.does.map(([k, by]) => [k, fading(s, by)]), s.age)); show(never, binds(s)); refill(never, s.calling, () => [make('b', '', 'Never: '), `${nevers(s.calling)}.`]); }
        refill(ul, JSON.stringify([V.map(v => v.id), W, M.map(p => [p.mark, p.kind]), s.age]), () => [
            ...V.map(v => row('fire', v.label, v.title, v.does.map(([k, by]) => [k, fading(s, by)]), s.age)), ...W.map(([id, n]) => row(KINS[WAYS[id].kin].icon, `${WAYS[id].name}${n > 1 ? ` ×${n}` : ''}`, WAYS[id].says, gives(id).map(([k, by]) => [k, fading(s, by) * n]), s.age)),
            ...M.map(p => p.kind === 'memorial' ? row('check', here(s, MARKS[p.mark]).name, here(s, MARKS[p.mark]).then, MARKS[p.mark].gift, s.age) : row('warn', here(s, MARKS[p.mark]).name, here(s, MARKS[p.mark]).says, MARKS[p.mark].does, s.age))]);
        const next = nextVow(s); show(when, next); text(when, 'At the next spring fire there is something to decide.');
    } };
}

/* ---------- a mark on the map ---------- */

// What stands on the page of a place that is a mark: what it does, and how to make it good.
export function markPage(app, box, p) {
    const s = app.s, M = here(s, MARKS[p.mark]); if (p.kind === 'memorial') { box.append(make('p', '', M.then), block('What it taught you', effects(M.gift, s.age))); return { refresh() {} }; }
    const cost = price(app), go = deed(app, { label: M.label, command: () => ({ do: 'mend', place: p.id }) }); box.append(make('p', '', M.says), block('As long as it is there', effects(M.does, s.age)), block('Make it good', cost.el, go.el, make('p', 'muted', 'And then, for good:'), effects(M.gift, s.age)));
    return { refresh() { cost.refresh(mendCost(app.s, p)); go.refresh(); } };
}

/* ---------- the great hunt ---------- */

// On the page of the herd and of the lodge, for the spear people: the two ways to go, and what they bring.
export function huntBlock(app) {
    const says = make('p', 'muted'), ways = Object.entries(HUNTS).map(([how, H]) => { const cost = make('small', 'muted'), d = deed(app, { label: H.label, command: () => ({ do: 'hunt', how }), cls: how === 'slow' ? 'btn' : 'btn quiet', quietly: true }); return { how, H, d, cost, el: make('div', 'deed', d.el, cost) }; }), el = block('The great hunt', says, ...ways.map(w => w.el));
    return { el, refresh(s) { text(says, hunting(s)); for (const w of ways) { w.d.refresh(); show(w.el, !s.hunt?.out); text(w.cost, `+${Object.entries(brings(s, w.how)).map(([g, n]) => `${n} ${lower(GOODS[g].name)}`).join(', +')}. ${w.H.note}`); } } };
}
