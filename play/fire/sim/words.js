// What is told in this land, and at this time.
//   here(s, x)       any content (a text, a danger, an event with its answers) as it is told where this people lives: without snow where none falls (data/nosnow.js)
//   longAgo(s, l, x) what an answer has brought, when many lifetimes have passed since it was given (data/longago.js)
import { NOSNOW } from '../data/nosnow.js';
import { ALONE, LONGAGO, MOMENTS } from '../data/longago.js';

const LIST = Object.entries(NOSNOW), SIGN = ['dry', 'rain'], made = [new WeakMap(), new WeakMap()], DRY = { hot: 0, desert: 0, wet: 1 };
export const inWords = (climate, text) => { const w = DRY[climate]; if (w !== undefined) for (const [a, b] of LIST) if (text.includes(a)) text = text.replace(a, Array.isArray(b) ? b[w] : b); return text; };
const other = (x, climate) => typeof x === 'string' ? inWords(climate, x) : typeof x === 'function' ? (...a) => other(x(...a), climate) : Array.isArray(x) ? x.map(y => other(y, climate)) : x && Object.getPrototypeOf(x) === Object.prototype ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, k === 'icon' && y === 'winter' ? SIGN[DRY[climate]] : other(y, climate)])) : x;
export function here(s, x) {
    const climate = s.towns[0]?.site?.climate, w = DRY[climate]; if (w === undefined || s.age > 2 || !x) return x; if (typeof x !== 'object') return other(x, climate);
    let y = made[w].get(x); if (!y) made[w].set(x, y = other(x, climate)); return y;
}

/* ---------- two hundred years later ---------- */

// Nobody who gave an answer, made a bet or was promised something is still there. What they began is.
export const grownOld = (s, from) => { if (from > 2) return; s.story.later = s.story.later.filter(l => l.pick !== undefined || !MOMENTS.includes(l.id)); for (const l of s.story.later) if (l.pick !== undefined) l.old = from; };
export function longAgo(s, l, x) {
    if (!l.old) return x; const own = LONGAGO[x.text], does = own ? x.does : x.does.filter(e => !e.people);
    return { ...x, does, text: own || (ALONE.test(x.text) ? x.text.replace(ALONE, 'Your grandparents ') : `Your grandparents used to say: "${x.text}"`) };
}
