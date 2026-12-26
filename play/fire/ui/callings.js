// What a people is, on the page: the evening it chooses its calling, the block "What you are" on the page of goals, and the page of a mark that a bad year has left.
import { BUILDS } from '../data/index.js';
import { CALLINGS } from '../data/callings.js';
import { MARKS } from '../data/marks.js';
import { KINS, WAYS } from '../data/ways.js';
import { answers } from '../sim/story.js';
import { calling, marks, mendCost, nextVow, vows } from '../sim/callings.js';
import { fading, gives, held } from '../sim/ways.js';
import { called, plain, signs } from './plain.js';
import { add, attr, block, button, deed, icon, listed, lower, make, picture, price, refill, show, text, uid } from './dom.js';

export const effects = (does, age) => signs(does.map(([k, by]) => plain(k, by, age)), age);
// What they will never have, by the names of today: only what the first two ages would have offered.
const nevers = id => { const all = CALLINGS[id].shut.map(k => BUILDS[k]).filter(B => !(B.from || []).some(f => CALLINGS[id].shut.includes(f))); return listed([...new Set(all.map(B => called(B.id, 2).replace(/^the /, '')))], 'or'); };

/* ---------- the evening of the choice ---------- */

// Five peoples to be, one at a time: a finger on a sign shows another.
export function callingScene(app, stage, e, act, later) {
    const s = app.s, ids = Object.keys(CALLINGS), all = answers(s), kin = Object.keys(held(s)).map(id => WAYS[id]?.kin)[0]; let at = ids.includes(kin) ? kin : ids[0];
    stage('event calling', e.title, (d, h, close) => {
        const tabs = make('div', 'cl-tabs'), card = make('div', 'cl-card'), go = button('btn', '', () => { close(); act(all[ids.indexOf(at)].i); }), box = uid('calling'); card.id = box; tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', e.title); card.setAttribute('role', 'tabpanel');
        const by = Object.fromEntries(ids.map(id => { const b = button('cl-tab', [icon(CALLINGS[id].icon), make('span', '', CALLINGS[id].short)], () => pick(id)); b.setAttribute('role', 'tab'); attr(b, 'aria-controls', box); return [id, b]; }));
        const pick = id => {
            at = id; const C = CALLINGS[id]; for (const i of ids) { attr(by[i], 'aria-selected', String(i === id)); attr(by[i], 'tabindex', i === id ? '0' : '-1'); } attr(card, 'aria-label', C.name); text(go, `We are the ${lower(C.name)}`);
            card.replaceChildren(make('div', 'cl-head', ...C.own.map((k, i) => make('span', 'cl-own', picture(k, i ? 56 : 84), make('small', '', BUILDS[k].name, i ? ', later' : '')))), make('p', 'cl-rule', C.rule), effects(C.does.slice(0, 3), 1), make('p', 'cl-never', make('b', '', 'Never: '), nevers(id), '.'), make('details', '', make('summary', '', 'And also'), effects(C.does.slice(3), 1)));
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
        if (C) { refill(head, s.calling, () => [icon(C.icon), make('b', 'big', C.name)]); text(rule, C.rule); refill(does, `${s.calling}${s.age}`, () => effects(C.does.map(([k, by]) => [k, fading(s, by)]), s.age)); show(never, s.age < 3); refill(never, s.calling, () => [make('b', '', 'Never: '), `${nevers(s.calling)}.`]); }
        refill(ul, JSON.stringify([V.map(v => v.id), W, M.map(p => [p.mark, p.kind]), s.age]), () => [
            ...V.map(v => row('fire', v.label, v.title, v.does.map(([k, by]) => [k, fading(s, by)]), s.age)), ...W.map(([id, n]) => row(KINS[WAYS[id].kin].icon, `${WAYS[id].name}${n > 1 ? ` ×${n}` : ''}`, WAYS[id].says, gives(id).map(([k, by]) => [k, fading(s, by) * n]), s.age)),
            ...M.map(p => p.kind === 'memorial' ? row('check', MARKS[p.mark].name, MARKS[p.mark].then, MARKS[p.mark].gift, s.age) : row('warn', MARKS[p.mark].name, MARKS[p.mark].says, MARKS[p.mark].does, s.age))]);
        const next = nextVow(s); show(when, next); text(when, 'At the next spring fire there is something to decide.');
    } };
}

/* ---------- a mark on the map ---------- */

// What stands on the page of a place that is a mark: what it does, and how to make it good.
export function markPage(app, box, p) {
    const M = MARKS[p.mark], s = app.s; if (p.kind === 'memorial') { box.append(make('p', '', M.then), block('What it taught you', effects(M.gift, s.age))); return { refresh() {} }; }
    const cost = price(app), go = deed(app, { label: M.label, command: () => ({ do: 'mend', place: p.id }) }); box.append(make('p', '', M.says), block('As long as it is there', effects(M.does, s.age)), block('Make it good', cost.el, go.el, make('p', 'muted', 'And then, for good:'), effects(M.gift, s.age)));
    return { refresh() { cost.refresh(mendCost(p)); go.refresh(); } };
}
