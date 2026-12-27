// The sign over the people across the river: their name for whoever looks there, and after a tap one line on how they stand to us, with the way to their page. When their smoke is first seen, and when they are first met, the picture goes over to them for a moment.
import { standings } from '../sim/rival.js';
import { mood } from '../sim/peoples.js';
import { button, count, make, show, text } from './dom.js';

const AT = { rival: true }; export const GONE = 'Nobody lives there now. The hearth is cold.';
export function acrossSign(app, box) {
    const name = make('b'), line = make('small'), go = button('btn quiet small', 'Their page', () => { open = 0; app.shell.close(); app.go({ tab: 'rival' }); }), el = make('div', 'label across', make('span', '', name, line), go); go.tabIndex = -1; el.hidden = true; box.append(el); el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('click', e => { if (!go.contains(e.target)) tap(); });
    let open = 0, looks = false, tick = 0; const calm = () => app.playing && app.picture === 'town' && !app.townId && !app.shell.panel && !app.shell.placing && !app.shell.busy && !app.s.story.event;
    // Who they are, how many, and what they think of us. Nobody has a name before their smoke is seen.
    function says(s) { const r = standings(s), p = r?.p, gone = !p && s.affairs?.gone?.find(g => g.id === s.rival?.id); return !p && !gone ? null : [`The ${(p || gone).name}`, gone || s.rival.cold > 0 ? GONE : !p.met ? 'Only their smoke can be seen from here.' : `${count(r.theirs, 'person', 'people')}. ${mood(p.opinion).says}`, !!p]; }
    function tap() { const t = says(app.s); if (!t) return; if (app.shell.panel) app.shell.close(); open = 9; tick = 0; app.view.focus?.(AT); app.shell.say(t.slice(0, 2).join('. ')); }
    // Each of the two moments once in a game, and only while nothing else is going on.
    function first(s, v) { const p = standings(s)?.p, now = !p ? 0 : p.met ? 2 : 1; if (!(now > (s.ui.across || 0)) || app.still || !calm()) return; if (s.rival.cold > 0) { s.ui.across = 2; return; } if (v.visit(true)) { s.ui.across = now; app.shell.say(says(s)[0]); } }
    document.getElementById('scene').addEventListener('pointerup', () => app.views.town?.visit?.(false)); // before the tap itself is looked at
    function frame(dt) {
        const v = app.view, s = app.s; if (!v?.visit || !calm()) { if (!el.hidden) show(el, false); if (!app.playing) open = 0; return; } open = Math.max(0, open - dt); if ((tick -= dt) <= 0) { tick = .3; first(s, v); const q = v.where(AT), i = app.shell.inset || {}, w = app.w - (i.right || 0) - (i.left || 0), h = app.h - (i.bottom || 0) - (i.top || 0); looks = q.on && Math.hypot(q.x - (i.left || 0) - w / 2, q.y - (i.top || 0) - h / 2) < Math.min(w, h) * .42; if (open || looks) { const t = says(s); if (!t) { open = 0; looks = false; } else { text(name, t[0]); text(line, t[1]); show(line, open > 0); show(go, open > 0 && t[2]); } } }
        if (!open && !looks) { if (!el.hidden) show(el, false); return; } const q = v.where(AT); if (!q.on) { show(el, false); return; } show(el, true); const i = app.shell.inset || {}, half = el.offsetWidth / 2 + 6, x = Math.min(app.w - (i.right || 0) - half, Math.max((i.left || 0) + half, q.x)), y = Math.min(app.h - (i.bottom || 0) - 12, Math.max((i.top || 0) + el.offsetHeight + 8, q.y)); el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    }
    return { tap, frame };
}
