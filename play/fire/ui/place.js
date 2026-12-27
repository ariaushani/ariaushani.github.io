// The panels about the town itself: a place, a good, the people, their spirits, and who works where (which is also the way to play without the picture).
import { BUILDS, GOODS, TECHS } from '../data/index.js';
import { SEASONS, atSeason, clamp, list, span, sum } from '../sim/core.js';
import { becomes, besideOf, build, buildTime, cap, crews, eaten, feelings, free, growth, homes, ideas, most, newest, open as openKind, output, place, rates, sites, slots, spirits, storesOf, upgradeCost, usable, wants, working, yearFood, winterWood } from '../sim/town.js';
import { moreOf, saveFor } from '../sim/advice.js';
import { known, opener, openings, possible, ready } from '../sim/research.js';
import { opened } from '../sim/story.js';
import { attr, block, button, count, deed, each, fact, facts, goodIcon, icon, listed, lower, make, mark, meter, num, panel, per, picture, price, reasons, share, show, signed, soon, text, toggle, upper } from './dom.js';
import { mood } from './shell.js';
import { huntBlock, markPage } from './callings.js';
import { firePage } from './greatfire.js';
import { plain } from './plain.js';
import { MARKS } from '../data/marks.js';
import { canRush, rushCost } from '../sim/callings.js';
import { here } from '../sim/words.js';
import { folkBlock } from './folk.js';
import { ruleOf } from '../sim/homelands.js';

const LINES = { forage: 'gathering', wood: 'woodcutting', stone: 'stonecutting', hunt: 'hunting', fish: 'fishing', farm: 'farming', kiln: 'kilns', metal: 'mines', herds: 'herding', weave: 'weaving', tools: 'smiths', learn: 'thinking', home: 'homes', market: 'markets', harbour: 'harbours' };
const things = all => listed(all.map(k => LINES[k] || lower(BUILDS[k]?.name) || k)), points = n => signed(Math.round(n * 10) / 10), more = (n, one, many) => `+${count(n, one, many)}`;
const yearly = (s, B) => { if (!B.seasons) return ''; const top = B.seasons.indexOf(Math.max(...B.seasons)), low = B.seasons.indexOf(Math.min(...B.seasons)), k = B.seasons[low]; return `Most ${atSeason(s, top)}, ${k < .2 ? 'almost nothing' : k < .8 ? 'less' : 'a little less'} ${atSeason(s, low)}.`; };
// What a building does, in short lines with numbers: [icon, words]. The same words in the list of things to build, in its own panel and for what it can become.
export function doing(s, kind) {
    const B = BUILDS[kind], out = [], n = B.slots ? Math.max(0, B.slots + Math.round(sum(s, `slots@${kind}`, `slots@${B.line}`))) : 0; const goods = o => Object.entries(o || {}).map(([g, v]) => `${num(v)} ${lower(GOODS[g].name)}`);
    if (B.homes) out.push(['home', `Room for ${count(B.homes + Math.round(sum(s, 'homes', `homes@${kind}`)), 'person', 'people')} to live`]); if (B.gathers) out.push(['fire', `Can bring ${Math.round(B.gathers + sum(s, 'gathers'))} people together`]); if (n) out.push(['people', B.makes ? `${count(n, 'person', 'people')} can work here, each brings about ${listed(goods(B.makes))}${B.uses ? `, out of ${listed(goods(B.uses))},` : ''} a season` : B.power > 0 ? `${count(n, 'person', 'people')} can work here, and it gives ${num(B.power)} power` : B.ideas ? `${count(n, 'person', 'people')} can work here, each adds ${num(B.ideas)} ideas a season` : `${count(n, 'person', 'people')} can work here`]); if (B.seasons) out.push([SEASONS[B.seasons.indexOf(Math.max(...B.seasons))].toLowerCase(), yearly(s, B)]);
    if (B.uses && !(n && B.makes)) out.push([Object.keys(B.uses)[0], `Each of them uses ${listed(goods(B.uses))} a season`]); if (B.gives) for (const g in B.gives) out.push([g, `+${num(B.gives[g])} ${lower(GOODS[g].name)} a season by itself`]); if (B.ideasGiven) out.push(['idea', `+${num(B.ideasGiven)} ideas a season`]); if (B.helps) (B.makes || B.ideas ? out.push.bind(out) : out.unshift.bind(out))(['tools', `${upper(things(B.helps.what))}: ${share(B.helps.by)}${n ? ' while it is staffed' : ''}`]); const by = besideOf(kind), much = r => r.by ? share(r.by) : `${points(r.feel)} spirits`; for (const r of by.own) out.push(['pin', `${much(r)} ${r.by + r.feel > 0 ? 'close' : 'too close'} to ${r.name}`]); for (const what of new Set(by.others.map(much))) out.push(['pin', `${upper(things([...new Set(by.others.filter(r => much(r) === what).map(r => r.line))]))} close to it: ${what}`]);
    const holds = storesOf(s, B); if (typeof holds === 'number') out.push(['store', `Room for ${num(holds)} more of everything`]); else for (const g in holds || {}) out.push(['store', `Room for ${num(holds[g])} more ${lower(GOODS[g].name)}`]); if (B.spirits) out.push(['spirits', `${points(B.spirits)} spirits`]); if (B.health) out.push(['health', `${points(B.health)} health: fewer people fall ill`]); if (B.guard) out.push(['guard', `${points(B.guard)} safety`]); for (const [key, by] of B.does || []) out.push(['star', plain(key, by, s.age).text]);
    if (B.carriers) out.push(['trade', more(B.carriers, 'group of traders', 'groups of traders')]); if (B.ships) out.push(['ships', more(B.ships, 'trading ship')]); if (B.trains) out.push(['train', more(B.trains, 'train')]); if (B.planes) out.push(['plane', more(B.planes, 'cargo plane')]); if (B.reach) out.push(['map', `Traders and scouts go ${count(B.reach, 'land')} further`]); if (B.scouts) out.push(['scout', more(B.scouts, 'scout')]); if (B.scoutspeed) out.push(['scout', `Scouts are ${Math.round(B.scoutspeed * 100)}% quicker`]); if (B.army) out.push(['army', `Room for ${count(B.army, 'more army', 'more armies')}`]); if (B.trust) out.push(['peoples', `${points(B.trust)} trust with everyone you know`]);
    if (B.risk) out.push(['guard', `Robbers and pirates take ${Math.round(Math.abs(B.risk) * 100)}% ${B.risk < 0 ? 'less' : 'more'}`]); if (B.load) out.push(['cart', `Traders carry ${share(B.load)}`]); if (B.power) out.push(['power', B.power > 0 ? `Gives ${num(B.power)} power` : `Needs ${num(-B.power)} power`]); if (B.upkeep) out.push(['coin', `Costs ${num(B.upkeep)} coin a season to keep up`]); if (B.land) out.unshift(...ruleOf(s, kind)); return out;
}
// More homes than the fire, hall or palace can fill bring nobody: say so before one is paid for.
export function crowd(s, T) { const top = most(s, T), hall = T.places.find(p => working(p) && build(p).gathers); return homes(s, T) >= top && hall ? `Nobody would move in now. ${build(hall).name}: it can bring ${top} people together, and there are homes enough for them.` : ''; }
export const doings = all => all.map(([sign, says]) => make('li', '', icon(sign), make('span', '', says)));
const why = r => r.season ? r.why : r.why;

/* ---------- people at work: minus, number, plus ---------- */

// what() → { places: [...], one } the places the buttons are for.
export function hands(app, places) {
    const n = make('b', 'n'), less = button('step', icon('minus'), () => move(-1), 'One person less'), plus = button('step', icon('plus'), () => move(1), 'One person more'), el = make('div', 'hands', less, n, plus);
    const state = () => { const s = app.s, all = places().filter(p => usable(s, p) && slots(s, p)); return { all, work: all.reduce((k, p) => k + p.work, 0), room: all.reduce((k, p) => k + slots(s, p), 0) }; };
    const target = by => { const s = app.s, { all } = state(); return by > 0 ? all.find(p => p.work < slots(s, p)) : all.findLast(p => p.work > 0); };
    function move(by) { const p = target(by); if (!p) { app.tell(by > 0 ? 'There is no more room to work here.' : 'Nobody works here.', { icon: 'people' }); return; } const r = app.act({ do: 'work', place: p.id, n: p.work + by }); if (r.ok) app.shell.say(`${build(p).name}: ${n.textContent}`); }
    return { el, refresh(name) { const { work, room } = state(), up = target(1), down = target(-1); text(n, `${work} of ${room}`); const ok = up && app.can({ do: 'work', place: up.id, n: up.work + 1 }).ok; attr(plus, 'aria-disabled', ok ? null : 'true'); const g = app.shell.goal; mark(plus, 'wanted', ok && !!g && g.have < g.want && !!g.show?.kind && places().some(p => p.kind === g.show.kind || build(p).line === g.show.kind)); attr(less, 'aria-disabled', down ? null : 'true'); attr(plus, 'aria-label', `One person more: ${name}, now ${work} of ${room}`); attr(less, 'aria-label', `One person less: ${name}, now ${work} of ${room}`); } };
}

/* ---------- a place ---------- */

panel('place', {
    title: s => 'Place', icon: 'pin',
    open(box, app, what) {
        let id = what?.place, up = what?.upgrade || null, drawn = null, parts = null; const P = () => place(app.town, id);
        function draw(p) {
            box.replaceChildren(); parts = {}; const s = app.s, B = build(p), T = app.town; drawn = `${p.id}|${p.kind}|${working(p)}|${p.next?.kind || ''}|${usable(s, p)}`; app.head({ title: here(s, MARKS[p.mark])?.name || B.name }); app.view?.mark?.(p.id); app.view?.focus?.({ place: p.id }); if (MARKS[p.mark]) { parts.mark = markPage(app, box, p); return; }
            box.append(make('div', 'intro', picture(p.kind, 64), make('p', '', B.says))); const work = working(p) && usable(s, p) && slots(s, p);
            if (p.built < 1 || p.next) { const m = meter('Building'), t = make('p', ''), to = p.next ? BUILDS[p.next.kind] : null; parts.job = { m, t }; box.append(block(to ? `Becoming: ${lower(to.name)}` : p.broken ? 'Being mended' : 'Being built', t, m.el)); if (canRush(s, p)) { const cost = price(app), d = deed(app, { label: () => app.s.begin?.free ? 'Burn it finished. This once it is free' : 'Burn wood, and finish it now', command: () => ({ do: 'rush', place: id }) }); parts.rush = { cost, d }; box.append(make('div', 'block', cost.el, d.el)); } if (p.built < 1 && !p.broken) box.append(button('link', 'Stop, and get everything back', async () => { const r = app.act({ do: 'remove', place: id }); if (r.ok) app.close(); })); }
            else if (!usable(s, p) && B.needs && !known(s, B.needs)) box.append(block('Nobody can work here yet', make('p', '', `Your people need to know: ${lower(TECHS[B.needs].name)}.`), button('btn quiet small', 'See the idea', () => app.go({ tech: B.needs }))));
            if (work) { const h = hands(app, () => [P()].filter(Boolean)), idle = make('span', 'muted'), gives = make('p', 'big'), next = make('p', 'muted'), who = make('small', 'muted'), back = button('link', 'Let the steward decide', () => app.act({ do: 'work', place: id, n: null })); parts.work = { h, idle, gives, next, who, back }; box.append(block('People here', make('div', 'row wrap', h.el, idle), gives, next, make('div', 'row wrap', who, back))); const ul = make('ul', 'reasons'); parts.why = { ul, el: block('What helps and hinders', ul) }; box.append(parts.why.el); }
            if (B.line === 'hunt' && s.calling === 'spear' && s.age <= 2 && usable(s, p)) { parts.hunt = huntBlock(app); if (/hunt$/.test(app.shell.goal?.id)) box.insertBefore(parts.hunt.el, box.children[1]); else box.append(parts.hunt.el); }
            if (B.line === 'hearth' && s.age < 3 && working(p) && !p.next && T.id === 0) parts.fire = firePage(app, box);
            const facts = doing(s, p.kind).filter(f => f[0] !== 'people'); if (facts.length && !B.wild) box.append(block('What it does', make('ul', 'does', ...doings(facts))));
            if (working(p) && !p.next) for (const to of (all => [...all.now, ...all.later])(becomes(s, T, p))) {
                const N = BUILDS[to]; if (!openKind(s, to)) { const idea = opener(s, to); if (idea) box.append(block(`Later: ${lower(N.name)}`, make('p', 'muted', `Your people can turn it into this once they know: ${lower(TECHS[idea].name)}.`), button('link', 'See the idea', () => app.go({ tech: idea })))); continue; }
                const cost = price(app), d = deed(app, { label: `Turn it into: ${lower(N.name)}`, command: () => ({ do: 'upgrade', place: id, to }) }), el = block(`Can become: ${lower(N.name)}`, make('div', 'intro', picture(to, 56), make('ul', 'does', ...doings(doing(s, to)))), make('p', 'muted', `Takes ${span(buildTime(s, to))}. What stands here now pays for a part of it.`), cost.el, d.el); (parts.ups ||= []).push({ cost, d, to }); box.append(el); if (up === to) { up = null; mark(el, 'lit', true); requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' })); }
            }
            const same = T.places.filter(q => q.kind === p.kind && !q.hidden), row = make('div', 'row wrap'); if (same.length > 1) { const i = same.indexOf(p); row.append(button('btn quiet small', `Next one (${i + 1} of ${same.length})`, () => { id = same[(i + 1) % same.length].id; refresh(app.s); })); }
            if (B.power < 0 && !B.slots) row.append(button('btn quiet small', p.closed ? 'Switch on' : 'Switch off', () => { app.act({ do: 'close', place: id, on: !P().closed }); drawn = null; refresh(app.s); })); if (!B.wild && B.line !== 'hearth' && p.built >= 1) row.append(button('btn quiet small', 'Take it down', async () => { const q = P(); if (q && await app.ask({ title: `Take down: ${lower(build(q).name)}?`, text: 'Half of what it cost comes back to your stores.', yes: 'Take it down', no: 'Keep it' })) { const r = app.act({ do: 'remove', place: id }); if (r.ok) app.close(); } })); if (row.children.length) box.append(block('', row));
        }
        function refresh(s) {
            const p = P(), T = app.town; if (!p) { app.close(); return; } if (drawn !== `${p.id}|${p.kind}|${working(p)}|${p.next?.kind || ''}|${usable(s, p)}`) draw(p); if (parts.mark) return parts.mark.refresh(); const B = build(p);
            parts.fire?.refresh(); if (parts.rush) { parts.rush.cost.refresh(rushCost(s, p)); parts.rush.d.refresh(); } if (parts.job) { const k = p.next ? p.next.done : p.built, all = sites(T), at = all.indexOf(p), many = crews(s); parts.job.m.set(k); text(parts.job.t, at < many ? `Ready ${soon((1 - k) * buildTime(s, p.next ? p.next.kind : p.kind))}.` : `Waiting for builders. You have ${count(many, 'crew')}, and ${many === 1 ? 'it is' : 'they are'} busy elsewhere.`); }
            if (parts.work) { const { h, idle, gives, next, who, back } = parts.work, n = slots(s, p), o = output(s, T, p), spare = free(T); h.refresh(B.name); text(idle, p.work >= n ? '' : spare ? `${count(spare, 'person is', 'people are')} free` : T.steward ? 'The steward will find somebody' : 'Everyone is busy');
                const made = [...Object.entries(o.makes).filter(([, v]) => v > .005).map(([g, v]) => `${signed(v)} ${lower(GOODS[g].name)}`), ...(o.ideas ? [`${signed(o.ideas)} ideas`] : [])], used = Object.entries(o.uses).filter(([, v]) => v > .005).map(([g, v]) => `−${num(v)} ${lower(GOODS[g].name)}`); const help = B.helps && n ? `${upper(things(B.helps.what))}: ${share(B.helps.by * p.work / n * (p.fed ?? 1))}` : '';
                text(gives, p.work ? [made.length || used.length ? `${listed([...made, ...used])} a season` : '', help].filter(Boolean).join('. ') || 'At work.' : 'Nobody works here, so it gives nothing.'); if (p.work < n) { const a = output(s, T, p, p.work + 1), diff = Object.keys(a.makes).map(g => [a.makes[g] - (o.makes[g] || 0), lower(GOODS[g].name)]).filter(d => d[0] > .005).map(d => `${signed(d[0])} ${d[1]}`); if (a.ideas - o.ideas > .005) diff.push(`${signed(a.ideas - o.ideas)} ideas`); if (B.helps) diff.push(`${share(B.helps.by / n)} for ${things(B.helps.what)}`); text(next, diff.length ? `One more person: ${listed(diff)} a season.` : ''); show(next, diff.length); } else { text(next, 'Every place is taken.'); show(next, true); }
                const asked = p.want !== null && p.want !== undefined; text(who, T.steward ? asked ? `You asked for ${p.want}.` : 'The steward decides how many.' : ''); show(back, T.steward && asked); const all = p.work ? o.why.filter(r => Math.abs(r.by) >= .01) : []; show(parts.why.el, all.length); reasons(parts.why.ul, all.map(r => ({ by: r.by, why: why(r) })), share); }
            parts.hunt?.refresh(s); for (const u of parts.ups || []) { u.cost.refresh(upgradeCost(s, p, u.to, T)); u.d.refresh(); }
        }
        return { refresh, follow(w) { if (w?.place !== undefined) { id = w.place; up = w.upgrade || null; drawn = null; } }, here: () => ({ place: id }), tap(w) { if (w.place !== undefined) { id = w.place; box.scrollTop = 0; return true; } return false; }, close() { app.views.town?.mark?.(null); } };
    }
});

/* ---------- a good ---------- */

panel('good', {
    title: 'Good', icon: 'store',
    open(box, app, what) {
        let g = what?.good || 'food', drawn = null, parts; const go = w => app.go(w.show);
        function draw(s) {
            drawn = g; box.replaceChildren(); app.head({ title: GOODS[g].name }); const f = [fact('In store'), fact('A season')], fill = meter('How full the store is'), note = make('p', ''), came = make('ul', 'reasons'), ways = make('ul', 'list'), save = make('p', 'muted'); parts = { f, fill, note, came, ways, save };
            box.append(make('div', 'intro', picture(g, 48), make('p', '', GOODS[g].says)), facts(...f), fill.el, note, save, block('Comes in and goes out, a season', came), block(`Ways to get more ${lower(GOODS[g].name)}`, ways)); void s;
        }
        function refresh(s) {
            if (drawn !== g) draw(s); const T = app.town, r = rates(s, T)[g] || { net: 0, make: 0, use: 0, parts: [] }, have = T.goods[g] || 0, top = cap(s, T, g), full = have >= top * .985; parts.f[0].set(`${num(Math.floor(have))} of ${num(top)}`, full ? 'bad' : ''); parts.f[1].set(signed(r.net), r.net < -.05 ? 'bad' : r.net > .05 ? 'good' : ''); parts.fill.set(have / Math.max(1, top));
            let says = r.net < -.05 ? `At this rate it lasts ${span(have / -r.net * 60)} more.` : full && r.net > 0 ? 'The store is full, and what comes now is lost.' : r.net > .05 ? `The store is full ${soon((top - have) / r.net * 60)}.` : 'As much comes in as goes out.'; if (g === 'food') { const y = yearFood(s, T); says += ` Over a whole year${y >= 0 ? ` about ${num(y)} is left over` : ` about ${num(-y)} is missing`} with the people where they are now.`; if (y < 0 && have + y < 0) says += ' Winter is the hard part.'; } else if (g === 'wood') { const b = winterWood(s, T); if (b) says += ` In winter your fires burn about ${Math.ceil(b)} a season.`; } text(parts.note, says);
            const save = saveFor(s), n = save?.cost[g]; show(parts.save, n); if (n) text(parts.save, `You are saving for: ${lower(BUILDS[save.kind].name)}. It takes ${num(n)}${have >= n ? ', and you have enough.' : `, so ${num(Math.ceil(n - have))} more.`}`);
            const all = r.parts.filter(p => Math.abs(p.by) > .005).sort((a, b) => b.by - a.by); reasons(parts.came, all.length ? all : [{ why: 'Nothing yet', by: 0 }]);
            const ways = moreOf(s, g).map((w, i) => ({ ...w, i })).sort((a, b) => rank(b) - rank(a)).slice(0, 8), T2 = [...ways]; if (s.flags.trade) T2.push({ text: 'Trade with another people', show: { tab: 'trade' }, trade: true }); each(parts.ways, T2, w => JSON.stringify(w.show), w => { const b = make('b'), m = make('small'), row = { w }, el = make('li', '', button('item', [w.show.build ? picture(w.show.build, 40) : icon(w.show.tech ? 'idea' : w.trade ? 'trade' : 'people'), make('span', 'words', b, m), make('span', 'go', icon('back'))], () => go(row.w))); return Object.assign(row, { el, b, m }); }, (row, w) => { row.w = w; text(row.b, w.text.replace(/^(Build|Learn): (.)/, (_, a, c) => `${a}: ${c}`)); text(row.m, w.show.place !== undefined ? `Each brings ${per(w.gain)}` : w.show.build ? `${per(w.gain)} for each who works there${w.ok ? '. You have what it takes' : ''}` : w.show.tech ? `${w.gain ? `${share(w.gain)} ${lower(GOODS[g].name)}` : 'Opens a new way'}${w.ready ? '' : '. Needs other ideas first'}` : 'Swap what you have too much of'); });
        }
        const rank = w => (w.show.place !== undefined ? 30 : w.show.build ? w.ok ? 20 : 10 : w.ready ? 15 : 1) + clamp(w.gain || 0, 0, 5);
        return { refresh, follow(w) { if (w?.good) g = w.good; }, here: () => ({ good: g }) };
    }
});

/* ---------- ideas: where they come from, and how to have more ---------- */

panel('ideas', {
    title: 'Ideas', icon: 'idea',
    open(box, app) {
        const f = [fact('A season')], came = make('ul', 'reasons'), boosts = make('ul', 'reasons'), boostBox = block('What makes them more', boosts), ways = make('ul', 'list'), tree = button('btn quiet', 'Look at all ideas', () => app.go({ tab: 'research' })); box.append(make('p', '', 'People who have time to talk have ideas. Every idea they finish makes the town better at something.'), facts(...f), block('Where they come from', came), boostBox, block('Ways to get more ideas', ways), tree);
        return { refresh(s) {
            const I = ideas(s), T = app.town; f[0].set(signed(I.net), 'good'); reasons(came, I.parts.length ? [...I.parts].sort((a, b) => b.by - a.by) : [{ why: 'Nothing yet', by: 0 }]); show(boostBox, I.boosts.length); reasons(boosts, I.boosts, share);
            const all = []; for (const p of T.places) { const B = build(p); if (B.ideas && usable(s, p) && slots(s, p) > p.work) all.push({ text: `${B.name}: room for ${slots(s, p) - p.work} more`, says: `${per(B.ideas)} for each`, show: { place: p.id }, v: 9 }); }
            for (const B of Object.values(BUILDS)) if ((B.ideas || B.ideasGiven) && openKind(s, B.id) && newest(s, B.id) === B.id && !(B.unique && T.places.some(p => p.kind === B.id))) all.push({ text: `Build: ${lower(B.name)}`, says: B.ideas ? `${per(B.ideas)} for each who works there` : per(B.ideasGiven), show: { build: B.id }, v: 5 });
            for (const X of Object.values(TECHS)) if (possible(s, X.id)) { const by = (X.does || []).reduce((n, [k, v]) => n + (k === 'ideas' ? v : 0), 0), opens = openings(s, X.id).map(o => BUILDS[o]).find(B => B?.ideas || B?.ideasGiven); if (by > 0 || opens) all.push({ text: `Learn: ${X.name}`, says: by > 0 ? `${share(by)} ideas` : `Opens: ${lower(opens.name)}`, show: { tech: X.id }, v: ready(s, X.id) ? 7 : 1 }); }
            each(ways, all.sort((a, b) => b.v - a.v).slice(0, 8), w => JSON.stringify(w.show), w => { const b = make('b', '', w.text), m = make('small', '', w.says); return { b, m, el: make('li', '', button('item', [w.show.build ? picture(w.show.build, 40) : icon(w.show.tech ? 'idea' : 'people'), make('span', 'words', b, m), make('span', 'go', icon('back'))], () => app.go(w.show))) }; }, (row, w) => { text(row.b, w.text); text(row.m, w.says); });
        } };
    }
});

/* ---------- people, and how they feel ---------- */

panel('people', {
    title: 'People', icon: 'people',
    open(box, app) {
        const f = [fact('Living here'), fact('Room in homes'), fact('The fire can bring together'), fact('Nothing to do'), fact('Food they eat')], says = make('p', 'big'), way = button('btn small', '', () => way.to && app.go(way.to)), up = meter('Until the next person comes'), ul = make('ul', 'reasons'), fast = block('What makes people come sooner or later', ul);
        box.append(says, up.el, way, facts(...f), fast, make('div', 'row wrap', button('btn quiet small', 'Who works where', () => app.go({ busy: true })), button('btn quiet small', 'Build a home', () => app.go({ line: 'home' })))); const kin = folkBlock(); box.append(kin.el);
        return { refresh(s) { const T = app.town, g = growth(s, T), room = homes(s, T), n = free(T); text(says, g.rate ? `Someone new comes ${soon((1 - (T.grown || 0)) / g.rate)}.` : `Nobody new comes. ${g.why}`); show(up.el, g.rate); up.set(T.grown || 0); way.to = g.rate ? null : g.show; show(way, way.to); text(way, g.show?.line === 'home' ? 'Build a home' : g.show?.good ? `More ${lower(GOODS[g.show.good].name)}` : 'Show me'); f[0].set(count(T.people, 'person', 'people')); f[1].set(`${room}${T.people >= room ? ', all taken' : `, ${room - T.people} free`}`, T.people >= room ? 'bad' : 'good'); f[2].set(count(most(s, T), 'person', 'people')); f[3].set(n ? String(n) : 'Nobody', n && !T.steward ? 'bad' : ''); f[4].set(`${num(eaten(s, T))} a season`); const all = [...list(s, 'grow'), { by: (.6 + T.spirits / 125) - 1, why: 'Spirits' }].filter(r => Math.abs(r.by) > .01); show(fast, all.length); reasons(ul, all, share); kin.refresh(s); } };
    }
});

panel('spirits', {
    title: 'Spirits', icon: 'spirits',
    open(box, app) {
        const says = make('p', 'big'), m = meter('Spirits'), note = make('p', 'muted'), ul = make('ul', 'reasons'), ways = make('ul', 'list'), help = block('What would lift them', ways); box.append(says, m.el, note, block('Why', ul), help);
        return { refresh(s) {
            const T = app.town, to = spirits(s, T), n = T.spirits; text(says, `${n} of 100: ${mood(n)}${to > n + 1 ? ', and rising' : to < n - 1 ? ', and falling' : ''}`); m.set(n / 100); const k = .75 + n / 200 - 1; text(note, `Everyone works ${Math.abs(k) < .005 ? 'at an ordinary pace' : `${Math.round(Math.abs(k) * 100)}% ${k > 0 ? 'faster' : 'slower'}`} because of it, and new people come ${n >= 50 ? 'sooner' : 'later'}.`); reasons(ul, feelings(s, T).map(f => ({ by: Math.round(f.by * 10) / 10, why: f.n > 1 ? `${f.why} (${f.n})` : f.why })), signed);
            const all = []; for (const B of Object.values(BUILDS)) if (B.spirits > 1 && !B.wild && openKind(s, B.id) && !T.places.some(p => p.kind === B.id && !(B.line === 'home'))) all.push({ text: `Build: ${lower(B.name)}`, by: B.spirits, show: { build: B.id }, sign: null, kind: B.id }); for (const X of Object.values(TECHS)) { const by = (X.does || []).filter(d => d[0] === 'spirits').reduce((a, d) => a + d[1], 0); if (by > 0 && possible(s, X.id)) all.push({ text: `Learn: ${lower(X.name)}`, by, show: { tech: X.id }, sign: 'idea' }); }
            for (const w of wants(s, T)) if (w.share < .7) all.push({ text: `${GOODS[w.good].name} for everyone`, by: Math.round(14 * (1 - w.share)), show: { good: w.good }, sign: null, good: w.good });
            all.sort((a, b) => b.by - a.by); show(help, all.length); each(ways, all.slice(0, 5), w => w.text, w => make('li', '', button('item', [w.kind ? picture(w.kind, 40) : w.good ? goodIcon(w.good) : icon('idea'), make('span', 'words', make('b', '', w.text), make('small', '', `${signed(w.by)} spirits`)), make('span', 'go', icon('back'))], () => app.go(w.show))), () => {});
        } };
    }
});

/* ---------- who works where ---------- */

panel('town', {
    title: (s, app) => app?.townId ? app.town.name : s.name, icon: 'town',
    open(box, app, what) {
        const f = [fact('People'), fact('Spirits'), fact('Builders')], idle = make('p', 'big'), st = toggle('Steward', on => app.act({ do: 'steward', on, all: on }), 'Sends everyone who is free to where one more helps most. You can still choose the number for any place.'), jobs = make('ul', 'list'), works = make('ul', 'list'), rest = make('ul', 'list'), A = block('Being built', works), B2 = block('Everything else', rest), C = block('Work', jobs);
        const link = (el, to) => { const b = el.querySelector('dd'); b.replaceWith(make('dd', '', button('link', '', () => app.go(to)))); return el.querySelector('.link'); }; const p1 = link(f[0].el, { growth: true }), p2 = link(f[1].el, { spirits: true }); box.append(facts(...f), idle, st.el, A, C, B2); if (what?.busy) requestAnimationFrame(() => mark(idle, 'lit', true));
        return { follow(w) { if (w?.busy) { mark(idle, 'lit', false); requestAnimationFrame(() => mark(idle, 'lit', true)); } }, refresh(s) {
            const T = app.town, spare = free(T), all = sites(T), many = crews(s); text(p1, `${T.people}, room for ${homes(s, T)}`); text(p2, `${T.spirits}, ${mood(T.spirits)}`); f[2].set(`${Math.min(all.length, many)} of ${count(many, 'crew')} busy`); text(idle, spare ? s.age > 2 ? `${count(spare, 'person has', 'people have')} no place to work. They help the builders, and think.` : `${count(spare, 'person has', 'people have')} nothing to do.` : 'Everyone has something to do.'); show(st.el, s.age > 1 || opened(s).has('steward')); st.set(T.steward);
            show(A, all.length); each(works, all, p => p.id, p => { const m = meter('Building'), b = make('b'), t = make('small'); return { el: make('li', '', button('item', [picture(p.next?.kind || p.kind, 40), make('span', 'words', b, t, m.el), make('span', 'go', icon('back'))], () => app.go({ place: p.id }))), m, b, t }; }, (row, p, i) => { const kind = p.next ? p.next.kind : p.kind, k = p.next ? p.next.done : p.built; text(row.b, BUILDS[kind].name); text(row.t, i < many ? `Ready ${soon((1 - k) * buildTime(s, kind))}` : 'Waiting for builders'); row.m.set(k); });
            const by = new Map(); for (const p of T.places) { if (p.hidden || !working(p)) continue; if (!by.has(p.kind)) by.set(p.kind, []); by.get(p.kind).push(p); } const kinds = [...by].filter(([k, ps]) => !BUILDS[k].wild || BUILDS[k].slots && ps.some(p => usable(s, p)));
            each(jobs, kinds.filter(([, ps]) => ps.some(p => slots(s, p) && usable(s, p))), k => k[0], ([kind]) => { const b = make('b'), t = make('small'), mine = () => app.town.places.filter(p => p.kind === kind && working(p) && !p.hidden), h = hands(app, mine); return { el: make('li', 'worker', button('item', [picture(kind, 40), make('span', 'words', b, t)], () => app.go({ kind })), h.el), b, t, h }; }, (row, [kind, ps]) => { const sumUp = {}; let idea = 0; for (const p of ps) { const o = output(s, T, p); for (const g in o.makes) sumUp[g] = (sumUp[g] || 0) + o.makes[g]; idea += o.ideas; } const made = [...Object.entries(sumUp).filter(e => e[1] > .005).map(([g, v]) => `${signed(v)} ${lower(GOODS[g].name)}`), ...(idea ? [`${signed(idea)} ideas`] : [])], name = `${BUILDS[kind].name}${ps.length > 1 ? ` (${ps.length})` : ''}`; text(row.b, name); text(row.t, made.length ? `${listed(made)} a season` : BUILDS[kind].helps && ps.some(p => p.work) ? `Helps ${things(BUILDS[kind].helps.what)}` : ps.some(p => build(p).power > 0 && p.work) ? `Makes ${num(ps.reduce((n, p) => n + (build(p).power > 0 && usable(s, p) ? build(p).power * p.work / Math.max(1, slots(s, p)) : 0), 0))} power` : ps.some(p => p.work) && !BUILDS[kind].makes && !BUILDS[kind].ideas ? lower(BUILDS[kind].says).replace(/^./, c => c.toUpperCase()).split('. ')[0].replace(/\.$/, '') : 'Gives nothing now'); row.h.refresh(name); });
            const others = kinds.filter(([, ps]) => !ps.some(p => slots(s, p) && usable(s, p))); show(B2, others.length); each(rest, others, k => k[0], ([kind]) => { const b = make('b'), t = make('small'); return { el: make('li', '', button('item', [picture(kind, 40), make('span', 'words', b, t), make('span', 'go', icon('back'))], () => app.go({ kind }))), b, t }; }, (row, [kind, ps]) => { text(row.b, `${BUILDS[kind].name}${ps.length > 1 ? ` (${ps.length})` : ''}`); const to = newest(s, kind); text(row.t, to !== kind ? `Can become: ${lower(BUILDS[to].name)}` : doing(s, kind)[0]?.[1] || ''); });
        } };
    }
});
