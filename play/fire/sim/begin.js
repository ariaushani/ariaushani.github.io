// What a people does in the first minutes after it has said what it is (data/begin.js), and the great hunt, which only the spear people know.
//   s.begin   { t: when, ch: in which chapter, place: what was half built, free: the next building burns for nothing, watch: 'on' when the next danger finds them ready, 'after' when the one after it does, boat: when the first one is back, harvest: when the first one came in }; games from before have none
//   s.hunt    { out: { how, n, from, at } while they are away, last: when the last one ended }; those who are away are counted in `away` of the town
import { GOODS, nowGoods } from '../data/index.js';
import { BEGIN, HUNTS } from '../data/begin.js';
import { YEAR, act, clamp, command, everySecond, kept, listed, news, plural, remember, source, span, touch } from './core.js';
import { acts, apply, happen, tell, turning } from './story.js';
import { assign, build, count, home, leave, siteFor, sites, usable } from './town.js';
import { learn } from './research.js';
import { bestOf, guides, howTo } from './advice.js';
import { begun, canRush, rushCost } from './callings.js';
import { aftermath, enough, readyFor } from './dangers.js';
import { questions } from './ask.js';
import { waysTo } from './trade.js';
import { habits } from './bot.js';
import { roll } from './rng.js';
import { here } from './words.js';

begun.push(s => {
    const B = BEGIN[s.calling], T = home(s), b = s.begin = { t: s.t, ch: s.story.chapter }; if (B.knows) learn(s, B.knows); if (s.calling === 'fire') b.free = true; if (s.calling === 'river' && s.rival) s.rival.next = s.t + 150; /* the boat meets them first */
    const at = B.site && !T.places.some(p => p.kind === B.site) && siteFor(s, T, B.site); if (!at) return; const p = { id: T.nextId++, kind: B.site, x: at.x, z: at.z, turn: 0, work: 0, want: !T.steward && B.crew || null, built: B.built, fed: 1, paid: {} }; T.places.unshift(p); b.place = p.id; news(s, { type: 'start', place: p.id, town: T.id });
});
everySecond(49, s => {
    const h = s.hunt?.out; if (h && s.t >= h.at) back(s, h); const b = s.begin; if (!b || s.age > 1 || s.over || s.story.event) return; const B = BEGIN[s.calling];
    if (B.asks && !b.asked && s.t - b.t >= 3 && !s.story.aside) { b.asked = true; if (!s.hunt) happen(s, B.asks); }
    if (s.calling === 'river' && !s.flags.b_boat) { if (!b.boat) { if (count(s, 'harbour')) b.boat = s.t + 20; } else if (s.t >= b.boat) happen(s, 'b_river'); }
});
// The first harvest is never a small one: told instead of the rule of the field people (sim/callings.js), once.
everySecond(47, s => { if (s.calling !== 'field' || s.t % YEAR !== 180 || !s.begin || s.flags.b_harvest || s.age > 1 || !questions.at(s, 'farm')) return; s.begin.harvest = s.t; happen(s, 'b_field'); });
questions.swap = kept(s => +!!(s.flags.trade && s.peoples.some(p => p.met && waysTo(s, p.id).some(w => w.ok))));

/* ---------- the night watch ---------- */

// One that is on its way and met already does not count.
acts.watch = { do: s => { if (s.begin) s.begin.watch = s.danger && readyFor(s) >= enough(s) ? 'after' : 'on'; }, says: () => 'Ready for the next danger, whatever it is' };
source(s => s.begin?.watch === 'on' ? [{ key: 'enough', by: -1, why: 'The night watch' }] : []);
aftermath.push(s => { if (s.begin?.watch) { s.begin.watch = s.begin.watch === 'after' ? 'on' : null; touch(s); } });

/* ---------- the great hunt ---------- */

// The herd is wary for a while after a hunt, and then it brings home less.
const party = s => clamp(Math.round(home(s).people / 4), 2, 6), wary = s => s.hunt?.last === undefined ? 1 : clamp((s.t - s.hunt.last) / (YEAR * .75), .4, 1);
export const brings = (s, how, n = party(s), k = wary(s)) => nowGoods({ hides: Math.round(HUNTS[how].hides * n * k), food: Math.round(HUNTS[how].food * n * k) }, s.age);
export const hunting = s => { const h = s.hunt?.out; return h ? `${plural(h.n, 'hunter')} out, back in ${span(h.at - s.t)}.` : wary(s) < .99 ? 'The herd is still wary. It brings less for now.' : `${plural(party(s), 'hunter')} would go.`; };
command('hunt', {
    can: (s, c) => s.calling !== 'spear' || s.age > 2 || !HUNTS[c.how] ? [{ text: 'Only the spear people go on great hunts.' }] : s.hunt?.out ? [{ text: hunting(s) }] : [],
    act: (s, c) => {
        const T = home(s), H = HUNTS[c.how], n = party(s); s.hunt = { ...s.hunt, out: { how: c.how, n, k: wary(s), from: s.t, at: s.t + H.time } }; T.away = n; assign(s, T); news(s, { type: 'hunt', out: true, n, icon: 'hides', text: `${plural(n, 'hunter')} ${n === 1 ? 'has' : 'have'} gone after the herd.` });
        if (s.tally.hunts && !s.story.seen.c_spear && s.age === 1 && !s.story.later.some(l => l.id === 'c_spear' && l.pick === undefined)) s.story.later.push({ at: s.t + Math.round(H.time * .5), id: 'c_spear', data: {} }); // far out, the white deer
    }
});
const words = got => listed(Object.entries(got).map(([g, n]) => `${n} ${GOODS[g].name.toLowerCase()}`));
acts.hunt = { do: (s, e) => { act(s, { do: 'hunt', how: e.how }); }, says: (s, e) => `${plural(party(s), 'hunter')} away for ${span(HUNTS[e.how].time)}, for ${words(brings(s, e.how))}` };
function back(s, h) {
    const T = home(s), H = HUNTS[h.how], well = roll(s) < H.chance, all = well ? H.well : H.badly, text = here(s, all[(s.tally.hunts || 0) % all.length]), first = !s.tally.hunts, got = brings(s, h.how, h.n, h.k * (well ? 1 : .4)), stood = [{ key: 'guard', by: 4, why: 'What we stood up to' }, { key: 'strength', by: .04, why: 'What we stood up to' }], does = [...Object.entries(got).map(([good, add]) => ({ good, add })), ...(first ? stood : [])];
    s.hunt = { last: s.t }; T.away = 0; news(s, { type: 'hunt', n: h.n }); s.tally.hunts = (s.tally.hunts || 0) + 1; s.tally.hunted = (s.tally.hunted || 0) + Object.values(got)[0]; apply(s, does); assign(s, T); if (!well) leave(s, T, 1, 'Lost on the great hunt');
    if (first) remember(s, `The first great hunt. ${text}`, 'hides'); news(s, { type: 'echo', now: true, icon: 'hides', title: well ? 'Back from the great hunt' : 'They came back early', text, tells: tell(s, does) });
}
// Whoever is out when the age turns has long come home.
turning.push(s => { const h = s.hunt?.out; if (!h) return; s.hunt = {}; home(s).away = 0; apply(s, Object.entries(brings(s, h.how, h.n, h.k)).map(([good, add]) => ({ good, add }))); });

/* ---------- the way there ---------- */

// The goals of the first minutes: what comes next, and where to look for it.
const herd = s => home(s).places.find(p => !p.hidden && build(p).line === 'hunt' && usable(s, p));
guides.push((s, g) => {
    const T = home(s), b = s.begin || {}, look = kind => ({ place: T.places.find(p => p.kind === kind)?.id }), wait = (text, n, show) => ({ text, wait: n, show });
    if (g.id === 'b_boat') { if (b.boat) return wait('The boat is out.', Math.max(1, b.boat - s.t), look('canoes')); return T.places.some(p => p.kind === 'canoes') ? wait(g.why, 1, look('canoes')) : howTo(s, { ...g, id: '', show: { build: 'canoes' } }); }
    if (g.id === 'b_burn' || g.id === 'burn4' || g.id === 'burn8') { const p = sites(T).find(p => canRush(s, p)); return p ? { text: b.free ? 'It stands at once, and costs nothing this time.' : 'Burn wood for it, and it stands at once.', wait: 0, show: { place: p.id }, cmd: { do: 'rush', place: p.id }, act: true, people: true } : { ...howTo(s, { ...g, id: '', show: { build: bestOf(s, 'home') } }), learn: undefined }; }
    if (g.first && g.id === 'trade1') return wait(g.why, 1, { tab: 'trade' });
    if (g.id === 'b_harvest') { if (!count(s, 'farm')) return howTo(s, { ...g, id: '', show: { build: 'garden' } }); return wait(g.why, (420 - s.t % YEAR) % YEAR + 1, look('garden')); }
    if (g.id === 'b_watch') return { text: g.why, wait: 0, show: { aside: true } };
    if (g.id === 'b_hunt' || g.id === 'greathunt') { const h = s.hunt?.out, p = herd(s), show = !h && s.story.aside?.id === 'b_spear' ? { aside: true } : p ? { place: p.id } : { line: 'hunt' }; return h ? wait(hunting(s), h.at - s.t, show) : { text: g.id === 'b_hunt' ? g.why : hunting(s), wait: 0, show, ...(show.aside ? {} : { cmd: { do: 'hunt', how: roomy(s) ? 'slow' : 'fast' }, act: true, people: true }) }; }
});
const roomy = s => home(s).people < 24;
// The newcomer burns wood for what is being built when there is plenty of it.
habits.push(s => { if (s.calling !== 'fire' || s.age > 2) return false; const T = home(s), p = sites(T).find(p => canRush(s, p)), room = p && rushCost(s, p).wood; return !!p && T.goods.wood > (s.wants?.wood || 0) + room * 1.6 && act(s, { do: 'rush', place: p.id }).ok; });
