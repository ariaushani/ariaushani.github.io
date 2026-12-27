// The two hundred years between the first age and the second: the homes of the camp have become houses, and a few more people live in them. What stands at the water, and what only one people or one land builds, stays as it is.
//   T.grew   { id of the place: what it was }: the picture shows it once (view/scenes.js), and the page about the new age counts them. Games from before have none
import { news } from './core.js';
import { turning } from './story.js';
import { count, home, homes, most } from './town.js';

const INTO = { shelter: 'mudhouse', tent: 'mudhouse', longhouse: 'courtyard' }, MORE = 3;
turning.push((s, from) => {
    const T = home(s); delete T.grew; if (from !== 1) return; const old = T.places.filter(p => INTO[p.kind]); if (!old.length) return; T.grew = {};
    for (const p of old) { T.grew[p.id] = p.kind; p.kind = INTO[p.kind]; p.built = 1; delete p.next; delete p.broken; } s.rev++; s.tally.oldhouses = count(s, 'mudhouse');
    const n = Math.max(0, Math.min(MORE, homes(s, T) - T.people, most(s, T) - T.people)), k = old.length; T.people += n; T.born = (T.born || 0) + n;
    news(s, { type: 'after', text: `Two hundred years: ${k > 1 ? `${k} old homes are houses` : 'the old home is a house'} now${n ? `, and ${n} more ${n > 1 ? 'people live' : 'person lives'} here` : ''}.`, tells: [] });
});
