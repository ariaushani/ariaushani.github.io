// One gate for everything that asks, in the first two ages: a window that stops the time comes at most once a minute, a small question at most every 25 seconds, and none while a window waits.
//   s.story.line     what waits its turn: { id, data, t }. The weightiest comes first, and what no longer fits is left out
//   s.story.last     { event, aside }: when the last window and the last small question were answered
//   s.story.patient  true: small questions have no time limit (a setting of the player)
// What an event may say about it: small: true | 2 (small up to that age) · note: true | fn(s, data) (one answer: told, not asked) · now: true (never waits) · not: [ids] (never in the same game as these)
import { EVENTS } from '../data/index.js';
import { news } from './core.js';
import { answers, apply, fits, inTrial, showing, tell } from './story.js';

export const WINDOW = 60, SMALL = 25, gated = s => s.age <= 2, little = (s, E) => E.small === true || s.age <= E.small, noteOnly = (s, E, data) => E.note === true || !!E.note?.(s, data);
// The first night, the calling, what a danger has just done, a fight that has begun, and the great trials with everything in them.
const NOW = new Set(['firstnight', 'calling', 'danger_hurt', 'r2_gate', 'r2_away', 'longwinter', 'collapse', 'wa_attack', 'wa_battle', 'wa_won', 'wa_last']), atOnce = (s, E) => E.now || NOW.has(E.id) || /^(lw|co)_/.test(E.id) || E.only && inTrial(s) && !little(s, E) && !/^(vow$|(r|r2|pe|wa)_)/.test(E.id);
const since = (s, what) => s.t - (s.story.last?.[what] ?? -1e9);
// May it be asked this second?
export function free(s, E) {
    const q = s.story; if (q.event) return false; if (atOnce(s, E)) return true;
    if (little(s, E)) return !q.aside && since(s, 'event') >= SMALL && since(s, 'aside') >= SMALL && !q.line.some(l => EVENTS[l.id] && !little(s, EVENTS[l.id]));
    return since(s, 'event') >= WINDOW && !inTrial(s) && !(s.danger?.at - s.t < 40);
}
// True when it has to wait: then it stands in the line.
export function waits(s, E, data) { if (!gated(s) || noteOnly(s, E, data) || free(s, E)) return false; if (!s.story.line.some(l => l.id === E.id && l.data?.vow === data.vow)) s.story.line.push({ id: E.id, data, t: s.t }); return true; }
const weight = (s, l) => { const E = EVENTS[l.id]; return atOnce(s, E) ? 5 : l.id === 'vow' ? 4 : !little(s, E) ? 3 : /^pe_/.test(l.id) ? 1 : 2; }, fighting = (s, id) => !!s.affairs?.wars.some(w => (w.a === 'us' || w.b === 'us') && (w.a === id || w.b === id));
const holds = (s, l) => {
    const E = EVENTS[l.id], d = l.data || {}; if (!E) return false; if (l.id === 'vow') return !s.vows[d.vow]; if (l.id === 'calling') return !s.calling; if (E.age && E.age !== s.age && !E.ages) return false; /* asked too late: that was two hundred years ago */ if (atOnce(s, E)) return true;
    return /^pe_/.test(l.id) ? s.t - (l.t ?? s.t) < 120 && s.peoples.some(p => p.id === d.id) && !fighting(s, d.id) : /^wa_/.test(l.id) ? !d.id || fighting(s, d.id) : fits(s, E);
};
// What comes out of the line now, or nothing.
export function nextUp(s) {
    const q = s.story; if (!gated(s) || q.event || !q.line.length) return null; q.line = q.line.filter(l => holds(s, l)); const all = q.line.slice().sort((a, b) => weight(s, b) - weight(s, a));
    for (const l of all) { q.line = all.filter(x => x !== l); if (free(s, EVENTS[l.id])) return l; } q.line = all; return null;
}
// What a people has asked in every way there is, ours settle by themselves. It stands in the log.
export function byThemselves(s, id, data) {
    const e = showing(s, { id, data }), a = answers(s, { id, data }).filter(a => a.ok && a.chance === undefined).map(a => [a.tells.filter(t => t.good === false).length, a]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!a) return;
    const p = e.picks[a.i], does = typeof p.does === 'function' ? p.does(s, data) : p.does; apply(s, does); s.story.seen[id] = s.t; news(s, { type: 'passed', icon: e.icon, people: data.id, text: `The ${data.name} again: ${e.title.replace(/["?.]/g, '').toLowerCase()}. Your people decided: ${a.label.toLowerCase()}.`, tells: tell(s, does) });
}
