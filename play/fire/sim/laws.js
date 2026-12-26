// Laws: one of each topic at a time, as many as the people have learned to keep. Changing one unsettles people for a season.
import { LAWS } from '../data/index.js';
import { SEASON, command, lasting, remember, source, sum } from './core.js';
import { questions } from './ask.js';
export const room = s => Math.max(0, Math.round(sum(s, 'laws')));
export const inForce = s => Object.values(s.laws);
command('law', { can: (s, c) => { const L = LAWS[c.law], topic = L?.topic; if (!L || L.age > s.age) return [{ text: 'That belongs to a later age.' }]; if (s.laws[topic] === c.law) return [{ text: 'That is the law already.' }]; if (!room(s)) return [{ text: 'Nobody decides for everyone yet.', show: { tech: 'council' } }]; return s.laws[topic] || Object.keys(s.laws).length < room(s) ? [] : [{ text: `You can keep ${room(s)} ${room(s) === 1 ? 'law' : 'laws'} for now. End one first.` }]; }, act: (s, c) => { const L = LAWS[c.law], old = s.laws[L.topic]; s.laws[L.topic] = c.law; if (old) lasting(s, 'spirits', -5, SEASON, 'The law has changed'); for (const k in L.lean || {}) s.lean[k] = (s.lean[k] || 0) + L.lean[k]; remember(s, `A law was made: ${L.name}.`, 'law'); } });
command('endlaw', { can: (s, c) => s.laws[c.topic] ? [] : [{ text: 'There is no such law.' }], act: (s, c) => { delete s.laws[c.topic]; lasting(s, 'spirits', -3, SEASON, 'A law was ended'); } });
source(s => inForce(s).flatMap(id => LAWS[id].does.map(([key, by]) => ({ key, by, why: LAWS[id].name }))));
questions.laws = s => Object.keys(s.laws).length;
