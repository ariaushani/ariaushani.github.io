// A great fire: what fills a store is burned, eaten and shared out in one night, on purpose. It brings the great work that is being built further, or else, once for each, the idea that everyone is thinking about.
import { BUILDS, GOODS, TECHS, goodsOf } from '../data/index.js';
import { act, command, lower, news, remember, touch } from './core.js';
import { build, cap, home, sites } from './town.js';
import { cost, left } from './research.js';
import { inTrial } from './story.js';
import { advisers, clashes } from './advice.js';
import { habits } from './bot.js';
import { needs } from './dangers.js';

const FULL = .95, PART = .75, IDEA = .25, WORK = .15;
// What it would take and what it would bring now: { good, n, work | tech, by, gives }, or why not: { why }.
export function greatFire(s) {
    const T = home(s), work = sites(T).find(p => build(p.next || p).wonder), tech = s.tech.now, of = g => (T.goods[g] || 0) / Math.max(1, cap(s, T, g));
    const good = goodsOf(s.age).filter(g => (work || !['stone', 'bricks', 'bronze'].includes(g)) && of(g) >= FULL).sort((a, b) => of(b) - of(a) || cap(s, T, b) - cap(s, T, a))[0];
    if (!work && !tech) return { why: 'Nobody is thinking about an idea just now.' }; if (!work && s.tech.lit === tech) return { why: `Everyone has said what they know about ${TECHS[tech].name}. The next idea can have a fire of its own.` }; if (!good) return { why: work ? 'One of your stores has to be nearly full first.' : 'Your store of food, wood or hides has to be nearly full first.' };
    const n = Math.round(cap(s, T, good) * PART); if (work) return { good, n, work, by: WORK, gives: `${build(work.next || work).name}: ${Math.round(WORK * 100)}% further` };
    const by = Math.min(left(s, tech), cost(s, tech) * IDEA); return { good, n, tech, by, gives: `${TECHS[tech].name}: +${Math.ceil(by)} ideas` };
}
command('greatfire', {
    can: s => { if (s.age > 2) return [{ text: 'That was long ago.' }]; const f = greatFire(s); return f.why ? [{ text: f.why }] : []; },
    act: s => {
        const f = greatFire(s), T = home(s); T.goods[f.good] -= f.n; if (f.work) { const p = f.work, k = p.next || p, at = p.next ? 'done' : 'built'; k[at] = Math.min(.999, k[at] + f.by); } else { s.tech.got[f.tech] = (s.tech.got[f.tech] || 0) + f.by; s.tech.lit = f.tech; }
        s.tally.fires = (s.tally.fires || 0) + 1; if (s.tally.fires === 1) remember(s, 'The first great fire was seen from three valleys.', 'fire'); touch(s); news(s, { type: 'greatfire', good: f.good }); news(s, { type: 'after', text: f.work ? 'The whole town pulls, and sings, until the sun is up.' : 'Nobody sleeps. By morning somebody has understood something.', tells: [{ text: `−${f.n} ${lower(GOODS[f.good].name)}`, good: false }, { text: f.gives, good: true }] });
    }
});
// It is worth a word when nothing else needs that good: no danger, no trial, nothing that is being saved for.
const spare = s => { if (s.age > 2 || inTrial(s) && s.age === 1) return null; const f = greatFire(s); return f.why || clashes(s, { [f.good]: f.n }) || s.danger && needs(s).some(n => n.good === f.good) ? null : f; };
const hearth = s => home(s).places.find(p => BUILDS[p.kind].line === 'hearth');
advisers.push((s, T, add) => { const f = s.t > 300 && spare(s); if (f) add(2, 'greatfire', `Your store of ${lower(GOODS[f.good].name)} is full. A great fire?`, { why: `It takes ${f.n}. ${f.gives}.`, do: { label: 'Show me', show: { place: hearth(s).id, fire: true } } }); });
habits.push(s => { const f = spare(s); return !!f && (!!f.work || f.by > 2) && act(s, { do: 'greatfire' }).ok; });
