// A closer look: what a button does and where a number comes from, on hover, focus, or a long press.
//
// const note = createNote({ root, ui, mine });   mine() is the player's country in the state, or null
//   note.explain(element, () => what)            what: null, or { title, key, value, says, ins, outs, res, cost, days, stats, list, why, good }
//     ins, outs: [{ why, n }], what comes and goes a day     cost: { money, steel … }     stats: [[icon, number, name]]
//   note.price(cost, days)                       a row of what something costs, with what you lack marked
import { RES } from './data.js';
import { clamp } from './globe.js';
import { amount, button, days as lasts, goods, make, mark, show, signed, style } from './dom.js';
import { icon } from './icons.js';

export function createNote({ root, ui, mine }) {
    const box = make('div', 'glass note'); box.id = 'note'; box.setAttribute('role', 'tooltip'); box.hidden = true; root.append(box);
    const about = new WeakMap(); let asked = null, askAt = 0, as = '', pressed = 0, swallow = false, restX = -1, restY = -1;

    const owner = e => { for (; e && e !== root; e = e.parentElement) if (about.has(e)) return e; return null; };
    const quiet = () => { asked?.removeAttribute('aria-describedby'); asked = null; as = ''; show(box, false); clearTimeout(askAt); };
    const ask = (e, wait) => {
        clearTimeout(askAt); if (!e) { quiet(); return; } if (e === asked) return;
        const go = () => { if (asked) asked.removeAttribute('aria-describedby'); asked = e; as = ''; tell(); }; if (wait && !asked) askAt = setTimeout(go, wait); else go();
    };
    // Buttons change under a resting pointer, and browsers call that a visit too. Only a pointer that has moved is asking.
    root.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || (e.clientX === restX && e.clientY === restY)) return; restX = e.clientX; restY = e.clientY; ask(owner(e.target), 180); });
    root.addEventListener('pointermove', e => { restX = e.clientX; restY = e.clientY; }, { passive: true });
    root.addEventListener('pointerleave', quiet);
    root.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) ask(owner(e.target)); });
    root.addEventListener('focusout', quiet);
    root.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse') return; swallow = false; const on = owner(e.target); if (on !== asked) quiet(); clearTimeout(pressed);
        if (on) pressed = setTimeout(() => { swallow = true; ask(on); navigator.vibrate?.(8); }, 380);
    });
    for (const end of ['pointerup', 'pointercancel']) root.addEventListener(end, () => clearTimeout(pressed));
    root.addEventListener('scroll', () => { clearTimeout(pressed); quiet(); }, true);
    root.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
    // The press that opened a note is not also a press of the button.
    root.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);

    const price = (cost, days) => {
        const row = make('span', 'price'), have = mine()?.stock || {};
        for (const r of RES) if (cost?.[r]) {
            const short = cost[r] - (have[r] || 0) > 1e-6, one = make('span', short ? 'short' : '', icon(r), amount(r, cost[r]));
            one.title = `${goods(r)}${short ? `, you have ${amount(r, have[r] || 0)}` : ''}`; one.append(make('span', 'vh', ` ${goods(r)}${short ? `, too little in store` : ''} `)); row.append(one);
        }
        if (days) row.append(make('span', 'soft', icon('clock'), lasts(days)));
        return row;
    };
    const flows = (list, res, sign) => list.filter(l => Math.abs(l.n) > 1e-4).map(l => make('li', sign > 0 ? 'in' : 'out', make('span', '', l.why), make('b', '', signed(res, sign * Math.abs(l.n)))));

    // The note is made again only when what it says changes, such as when a price can suddenly be paid.
    const tell = () => {
        if (!asked) return;
        const say = asked.isConnected && asked.offsetParent !== null ? about.get(asked)() : null; if (!say) { quiet(); return; }
        const now = JSON.stringify(say);
        if (now !== as) {
            as = now; const { title, key, value, says, ins = [], outs = [], res, cost, days, stats = [], list = [], why, good } = say, parts = [make('p', 'name', make('b', '', title), key && !ui.touch ? make('kbd', '', key) : null, value ? make('span', '', value) : null)];
            if (says) parts.push(make('p', '', says));
            if (cost || days) parts.push(make('p', '', price(cost, days)));
            if (stats.length) parts.push(make('ul', 'stats', ...stats.map(([sign, v, name]) => make('li', '', icon(sign), make('b', '', v), ` ${name}`))));
            if (ins.length || outs.length) parts.push(make('ul', 'flows', ...flows(ins, res, 1), ...flows(outs, res, -1)));
            for (const l of list) if (l) parts.push(make('p', 'soft', l));
            if (why) parts.push(make('p', 'ill', why));
            if (good) parts.push(make('p', 'well', good));
            box.replaceChildren(...parts);
        }
        show(box, true); asked.setAttribute('aria-describedby', 'note'); place();
    };
    // Beside what it is about: above the things at the bottom, below the things at the top, next to a list at the side, and never off the edge.
    const place = () => {
        const host = asked.closest('[data-notes="side"]'), a = (host || asked).getBoundingClientRect(), b = asked.getBoundingClientRect(), s = root.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight; let x, y;
        if (host && a.right - s.left + w + 16 < s.width) { x = a.right - s.left + 8; y = b.top - s.top; }
        else { const up = b.top - s.top + b.height / 2 > s.height * .55; x = b.left - s.left + (b.width - w) / 2; y = up ? b.top - s.top - h - 8 : b.bottom - s.top + 8; }
        style(box, 'left', `${Math.round(clamp(x, 8, Math.max(8, s.width - w - 8)))}px`); style(box, 'top', `${Math.round(clamp(y, 8, Math.max(8, s.height - h - 8)))}px`);
    };

    return {
        price, quiet, tell, get open() { return !box.hidden; },
        explain(e, what) { about.set(e, what); return e; },
        // For things that do nothing but explain themselves: a press opens the note and closes it again.
        asks(e, what) { about.set(e, what); e.addEventListener('click', () => { if (asked === e && e.classList.contains('asked')) { mark(e, 'asked', false); quiet(); } else { ask(e); mark(e, 'asked', true); } }); return e; },
        // A small button with an i, for words that need more room than they have.
        hint(name, what) { const b = button('hint', `About ${name}`, icon('info')); about.set(b, what); b.onclick = () => { asked === b ? quiet() : ask(b); }; return b; }
    };
}
