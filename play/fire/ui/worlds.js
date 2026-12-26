// More than one town: a row of names over the advice, one tap from town to town. Which town is on the screen is main.js's matter: app.visit(id).
import * as S from '../sim/space.js';
import { attr, button, each, make, mark, num, show, text } from './dom.js';

// { el, refresh(s) } for the shell
export function townRow(app) {
    const row = make('div', 'chips wl-row'), says = make('p', 'wl-says'), el = make('nav', 'wl', row, says); el.setAttribute('aria-label', 'Your towns'); el.hidden = true;
    return { el, refresh(s) {
        const all = s.towns.filter(T => !T.id || T.body !== 'earth'), T = app.town; show(el, all.length > 1 && app.picture === 'town'); mark(el.parentNode, 'abroad', !el.hidden && !!T.id); if (el.hidden) return;
        each(row, all, T => T.id, T => ({ el: button('chip', '', () => { if (app.townId !== T.id) app.visit(T.id); }) }), (r, T) => { text(r.el, T.name); attr(r.el, 'aria-pressed', String(T.id === app.townId)); mark(r.el, 'bad', !!(T.id && T.halt && S.shortOf(s, T)?.bad)); });
        show(says, !!T.id); if (T.id) { const a = S.air(s, T), w = S.watts(s, T), x = S.shortOf(s, T); text(says, x ? x.why : `Air for ${num(Math.floor(a.give))}, ${num(Math.ceil(a.ask))} breathe it. Power ${num(Math.floor(w.give))}, ${num(Math.ceil(w.ask))} in use.`); mark(says, 'bad', !!x?.bad); }
    } };
}
