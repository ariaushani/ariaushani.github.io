// More than one town: a row of names over the advice, one tap from town to town; and the news of far towns do not mix with those of the town on the screen.
import { BUILDS } from '../data/index.js';
import * as S from '../sim/space.js';
import { fits } from '../sim/town.js';
import { WORLDS } from '../data/bodies.js';
import { button, each, make, mark, attr, num, show, text } from './dom.js';

// Go to that town, and open the building page there if one is named.
export function visit(app, T, build) { app.townId = T.id; app.close(); app.shell.refresh(true); Promise.resolve(app.look('town', true)).then(() => { app.shell.measure?.(); setTimeout(() => { if (app.townId === T.id) app.view?.focus?.(T.id ? { kind: T.places.some(p => p.kind === 'greatdome') ? 'greatdome' : 'hub' } : { fire: true }); }, 60); }); if (build) app.open('build', { build }); else if (T.id) app.shell.say?.(`${T.name}, ${WORLDS[T.body].at}`); }

function hang(app) {
    const row = make('div', 'chips wl-row'), says = make('p', 'wl-says'), bar = make('nav', 'wl', row, says), shell = app.shell; bar.setAttribute('aria-label', 'Your towns'); bar.hidden = true;
    const draw = () => {
        const s = app.s, guide = document.getElementById('guide'); if (!s || !guide) return; if (s.towns[app.townId] === undefined) app.townId = 0; if (bar.parentNode !== guide) guide.prepend(bar); const all = s.towns.filter(T => !T.id || T.body !== 'earth'); show(bar, all.length > 1 && app.picture === 'town'); mark(guide, 'abroad', !bar.hidden && !!app.townId); if (bar.hidden) return;
        each(row, all, T => T.id, T => { const b = button('chip', '', () => { if (app.townId !== T.id) visit(app, s.towns[T.id]); }); return { el: b }; }, (r, T) => { text(r.el, T.name); attr(r.el, 'aria-pressed', String(T.id === app.townId)); mark(r.el, 'bad', !!(T.id && T.halt && S.shortOf(s, T)?.bad)); });
        const T = app.town; show(says, !!T.id); if (T.id) { const a = S.air(s, T), w = S.watts(s, T), x = S.shortOf(s, T); text(says, x ? x.why : `Air for ${num(Math.floor(a.give))}, ${num(Math.ceil(a.ask))} breathe it. Power ${num(Math.floor(w.give))}, ${num(Math.ceil(w.ask))} in use.`); mark(says, 'bad', !!x?.bad); }
    };
    const before = shell.refresh; shell.refresh = (...a) => { const r = before(...a); try { draw(); } catch (e) { console.error(e); } return r; };
    // Something that can only be built or found at home: back to Earth first.
    const go = shell.go; shell.go = to => { const k = to?.build || to?.kind || to?.upgrade; if (app.townId && to && !to.world && (to.line || k && BUILDS[k] && !fits(BUILDS[k], app.town))) { app.townId = 0; app.look('town', true); } return go(to); };
    // What happens in a town that is not on the screen is told only if it matters there.
    const tell = shell.news, QUIET = new Set(['person', 'built', 'start', 'gone', 'hunger', 'cold', 'full', 'lost']); shell.news = all => tell(all.filter(n => !(n.town !== undefined && n.town !== app.townId && QUIET.has(n.type) && !(n.town === 0 && ['hunger', 'cold', 'lost'].includes(n.type)))));
}
(function wait(n = 0) { const app = globalThis.fire; if (app?.shell?.refresh && app.shell.news) hang(app); else if (n < 200) setTimeout(() => wait(n + 1), 100); })();
