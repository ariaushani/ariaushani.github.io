// What the simple players and the people who play by text have in common.
import { fresh, remember, step, YEARS } from '../core/society.js';
export const load = async id => (await import(`../v/${id}/rules.js`)).default;
export const IDS = ['embers', 'council', 'body', 'mirror', 'promises', 'storm', 'generations', 'voices', 'song'];
// Everything that can be done now, the choice of what survivors remember included.
export const moves = (V, s) => s.over ? [] : s.ruin ? s.ruin.picks.map(p => ({ id: `remember:${p.id}`, label: p.label })) : V.moves(s) || [];
export function act(V, s, id) { if (id.startsWith('remember:')) return remember(V, s, id.slice(9)) ? 'They remember it.' : 'That cannot be remembered.'; return V.act(s, id); }
export const still = (V, s) => !!(s.over || s.ruin || V.asks(s)?.still);
export const words = t => String(t || '').split(/\s+/).filter(Boolean).length;
// How long a person looks at a question: reading at 200 words a minute, and a moment to decide.
export const reading = a => a ? words([a.title, a.text, ...(a.picks || []).flatMap(p => [p.label, p.hint])].join(' ')) / 3.3 + 2 : 0;
export { fresh, step, YEARS };
