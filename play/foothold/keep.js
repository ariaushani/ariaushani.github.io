// The war you left, kept in the browser. There is room for one.
import { load, save } from './sim.js';

const KEY = 'foothold-war', VERSION = 1;       // a new number whenever old wars can no longer be played on

// `more` is whatever else is needed to go on: the rivals' thoughts, the view, the groups. True if it is safely kept.
export function keep(state, more) {
    const put = s => { try { localStorage.setItem(KEY, `${JSON.stringify({ v: VERSION, t: s.t, more })}\n${save(s)}`); return true; } catch { return false; } };
    // When the browser has no room left, do without most of the curves for the last page. If that is still too much, what was kept before stays.
    const thin = p => ({ ...p, history: p.history.filter((_, i, all) => i % 8 === 0 || i === all.length - 1) });
    return put(state) || put({ ...state, players: state.players.map(thin) });
}
// {t}, or null: is there a war to go back to, and how far along is it? Without unpacking all of it. What can't be read is thrown away.
export function waiting() { return read(({ t }) => ({ t })); }
// {t, more, state}, or null.
export function kept() { return read(({ t, more }, war) => ({ t, more, state: load(war()) })); }
function read(use) {
    try {
        const text = localStorage.getItem(KEY);
        if (!text) return null;
        const cut = text.indexOf('\n'), head = JSON.parse(text.slice(0, cut));
        if (head.v !== VERSION) throw new Error('An older war.');
        return use(head, () => text.slice(cut + 1));
    } catch { forget(); return null; }
}
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } }
