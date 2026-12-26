// What is chosen, at the bottom of the screen: a force, several, a building with what it can make, or a city. And the orders for it.
//
// const chosen = createChosen(g);  chosen.el   chosen.update(state, quick)   chosen.key(letter) → true if it was an order
import { BUILDINGS, GOODS, LINES, MISSILES, RANKS, SELL, TAX, UNITS } from './data.js';
import { amount, attr, button, count, crowd, days, flag, fresh, goods, lower, make, mark, num, refill, setFlag, share, show, signed, style, text } from './dom.js';
import { icon, paint } from './icons.js';
import { cityOf, find, hostile, offers, seen, stats } from './sim.js';

export const nameOf = o => o.line ? UNITS[o.line].name : BUILDINGS[o.type]?.name || MISSILES[o.missile]?.name || '';
const MAKES = ['Z', 'X', 'C', 'V', 'N'], RANK = ['New', 'Seasoned', 'Veteran', 'Elite'];
const LACKS = { power: 'Too little power', calm: 'People here are too restless to work', hurt: 'Damaged', off: 'Switched off' };
const round = n => n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;

export function createChosen(g) {
    const { ui, act, note } = g, el = make('section', 'glass'); el.id = 'chosen'; el.setAttribute('aria-label', 'Chosen'); el.hidden = true;
    let as = '', part = null, live = [], sure = null, sureAt = 0, state = null;

    /* ---------- small pieces ---------- */

    const bar = (name = 'Strength') => { const e = make('span', 'bar', make('i')); e.setAttribute('role', 'img'); e.dataset.name = name; return e; };
    const fill = (e, v, tone = '') => { const w = Math.round(Math.max(0, Math.min(1, v)) * 100); style(e, '--v', `${w}%`); attr(e, 'data-tone', tone || (v > .6 ? 'ok' : v > .3 ? 'warn' : 'ill')); attr(e, 'aria-label', `${e.dataset.name} ${w}%`); };
    // One order: a sign, a word under it, and a key.
    const orders = make('div', 'orders'); orders.setAttribute('role', 'group'); orders.setAttribute('aria-label', 'Orders');
    const deed = list => {
        live = list.filter(Boolean);
        refill(orders, live.map(o => [o.name, o.icon, o.on, o.why, o.n]), () => live.map((o, i) => {
            const b = button(`order ${o.on ? 'on' : ''} ${o.tone || ''}`, '', icon(o.icon), make('span', '', o.name), o.n ? make('i', 'n', o.n) : null); if (o.on !== undefined) b.setAttribute('aria-pressed', String(!!o.on)); if (o.why) b.setAttribute('aria-disabled', 'true');
            b.onclick = () => run(live[i]); note.explain(b, () => live[i] && ({ title: live[i].name, key: live[i].key, says: live[i].says, cost: live[i].cost, why: live[i].why })); return b;
        }));
        show(orders, live.length);
    };
    const run = o => { if (!o) return; if (o.why) { g.say(o.why); return; } o.go(); as = ''; };
    // What can't be taken back asks once more, on the button itself.
    const twice = (id, go) => () => { if (sure === id && performance.now() - sureAt < 4000) { sure = null; go(); } else { sure = id; sureAt = performance.now(); } as = ''; };
    const asked = id => sure === id && performance.now() - sureAt < 4000;

    /* ---------- what somebody is doing, in words ---------- */

    const near = o => { let best = null, d = 1e9; for (const c of g.world.cities) { const x = (c.x - o.x) ** 2 + (c.y - o.y) ** 2 + (c.z - o.z) ** 2; if (x < d) { d = x; best = c; } } return best; };
    const doing = u => {
        const t = u.task, where = t?.x !== undefined ? near(t) : null, to = where ? ` ${where.name}` : '', thing = t?.id ? find(state, t.id) : u.target ? find(state, u.target) : null;
        if (u.boards > 0) return u.afloat ? 'Going ashore' : 'Boarding ships';
        if (UNITS[u.line].kind === 'air' && !u.up) return u.rest > 0 || u.rounds < (UNITS[u.line].rounds || 0) || u.hp < u.max ? 'Rearming at its base' : t ? 'Taking off' : 'Ready at its base';
        if (thing && (t?.kind === 'attack' || u.target)) return `Fighting ${/^[aeiou]/i.test(nameOf(thing)) ? 'an' : 'a'} ${lower(nameOf(thing))}`;
        const word = { move: `On the way to${to}`, charge: `Advancing on${to}`, patrol: `On patrol near${to}`, strike: `Striking near${to}`, attack: 'Attacking', base: 'Flying to another base', home: 'Flying home', return: 'Flying home', guard: 'Keeping watch' }[t?.kind];
        return `${word || (t ? 'On the way' : u.stance === 'hold' ? 'Holding this ground' : 'Waiting for orders')}${u.afloat ? ', by ship' : ''}`;
    };
    const unitNote = line => {
        const s = stats(state, ui.me, line), hit = s.hit || {}, VS = { soft: 'soldiers', armour: 'vehicles', air: 'aircraft', ship: 'ships', sub: 'submarines', build: 'buildings' }, best = Object.entries(hit).sort((a, b) => b[1] - a[1]);
        return { stats: [['health', round(s.hp), 'strength'], ['range', round(s.range * 25), 'km reach'], ['speed', round(s.speed * 25), 'km a day']], list: [best.length ? `Hits ${best.slice(0, 3).map(([k, v]) => `${VS[k]} for ${round(v)}`).join(', ')}.` : '', s.takes ? '' : UNITS[line].kind === 'land' ? 'Can’t take cities.' : ''] };
    };

    /* ---------- orders for forces ---------- */

    const arm = what => () => act.arm(what);
    const commands = units => {
        const ids = units.map(u => u.id), kinds = new Set(units.map(u => UNITS[u.line].kind)), air = units.filter(u => UNITS[u.line].kind === 'air'), hold = units.every(u => u.stance === 'hold'), fire = units.filter(u => UNITS[u.line].hit.build && (UNITS[u.line].kind === 'air' || (UNITS[u.line].range >= 4 && UNITS[u.line].least)));
        return [
            { icon: 'move', name: 'Move', key: 'M', says: ui.touch ? 'Then tap where. With forces chosen, a tap on the ground moves them too.' : 'Then click where. A right click on the ground does the same.', on: ui.order === 'move', go: arm('move') },
            { icon: 'charge', name: 'Advance', key: 'A', says: 'They go there and fight whatever they meet on the way.', on: ui.order === 'charge', go: arm('charge') },
            { icon: 'patrol', name: 'Patrol', key: 'P', says: kinds.has('air') ? 'They fly to and fro and meet whatever comes.' : 'They go to and fro between here and there.', on: ui.order === 'patrol', go: arm('patrol') },
            fire.length && { icon: 'aim', name: 'Strike', key: 'T', says: 'Hits one spot: a building, a force, or the ground.', on: ui.order === 'strike', go: arm('strike') },
            air.length && { icon: 'airbase', name: 'New base', key: 'Y', says: 'They move to another air base or carrier.', on: ui.order === 'base', go: arm('base') },
            kinds.size > (kinds.has('air') ? 1 : 0) && { icon: hold ? 'hold' : 'free', name: hold ? 'Holding' : 'Hold', key: 'H', says: hold ? 'They stay where they are and only fight what comes near. Press to let them chase again.' : 'They stay where they are instead of chasing.', on: hold, go: () => act.order({ do: 'stance', ids, stance: hold ? 'free' : 'hold' }) },
            { icon: 'stop', name: 'Stop', key: 'S', says: 'They drop what they are doing.', go: () => act.order({ do: 'stop', ids }) },
            { icon: 'ride', name: 'Up close', key: 'F', says: 'Follow one of them near the ground.', on: !!g.view?.cam?.riding, go: () => act.ride(g.view?.cam?.riding ? 0 : ids[0]) }
        ];
    };

    /* ---------- one force ---------- */

    const lone = u => {
        const pic = icon(u.line), name = make('b', 'name'), who = make('span', 'soft'), hp = bar('Strength'), now = make('p', 'doing'), more = make('p', 'facts'), face = button('face', 'Look there', pic), of = flag(g.nation(u.p));
        face.onclick = () => { const o = find(state, u.id); if (o) g.look(o, 14); };
        note.explain(face, () => ({ title: nameOf(u), says: UNITS[u.line].says, ...unitNote(u.line) }));
        const own = u.p === ui.me, talk = own ? null : g.who(u.p);
        el.replaceChildren(make('div', 'one', face, make('div', 'about', make('p', 'head', own ? null : of, name, who), hp, now, more, talk)), orders); if (!own) talk.classList.add('small');
        return s => {
            const o = find(s, u.id); if (!o) return; const st = stats(s, o.p, o.line); text(name, nameOf(o)); text(who, own ? RANK[o.rank] || '' : g.nation(o.p).name); fill(hp, o.hp / o.max);
            text(now, own ? doing(o) : hostile(s, ui.me, o.p) ? 'Enemy' : 'Not at war with you');
            refill(more, own ? [o.rank, Math.round(o.supply * 10), o.rounds, o.home, !!o.up, Math.round(o.hp)] : [Math.round(o.hp)], () => [
                note.explain(make('span', '', icon('health'), `${Math.ceil(o.hp)} / ${Math.round(o.max)}`), () => ({ title: 'Strength', value: `${Math.ceil(o.hp)} of ${Math.round(o.max)}`, says: 'At nought it is lost. Forces recover near your cities, bases and depots.' })),
                own && st.kind !== 'air' && note.explain(make('span', o.supply < .35 ? 'warn' : '', icon('supply'), share(o.supply)), () => ({ title: 'Supply', value: share(o.supply), says: 'Your cities, bases, ports and depots supply forces near them. Without supply they are slow and hit less, and waste away.' })),
                own && st.rounds && note.explain(make('span', '', icon('aim'), `${o.rounds} of ${st.rounds}`), () => ({ title: 'Ammunition', says: 'Aircraft fly home to rearm when they run out.' })),
                own && o.rank > 0 && note.explain(make('span', '', icon('rank'), `+${o.rank * 10}%`), () => ({ title: RANK[o.rank], says: `Forces that have fought hit harder. ${o.rank < RANKS.length - 1 ? 'They can still rise.' : 'There is no higher rank.'}` }))
            ].filter(Boolean));
            deed(own ? commands([o]) : []);
        };
    };

    /* ---------- several ---------- */

    const many = kinds => {
        const row = make('div', 'kinds'), sum = make('p', 'doing'), chips = new Map();
        for (const [kind, all] of kinds) {
            const n = make('b'), hp = bar('Strength'), b = button('kind', '', icon(kind), n, hp); chips.set(kind, { n, hp, b });
            b.onclick = e => { const now = picked().filter(o => ((o.line || o.type) === kind) !== e.shiftKey); if (now.length) act.select(now.map(o => o.id), false); };
            note.explain(b, () => ({ title: `${all.length} × ${nameOf(all[0])}`, says: ui.touch ? 'Press to keep only these.' : 'Click to keep only these. Shift and click leaves them out.' })); row.append(b);
        }
        el.replaceChildren(make('div', 'several', row, sum), orders);
        return s => {
            const all = picked(); let hp = 0, max = 0;
            for (const [kind, c] of chips) { const these = all.filter(o => (o.line || o.type) === kind); let h = 0, m = 0; for (const o of these) { h += o.hp; m += o.max; } hp += h; max += m; text(c.n, these.length); fill(c.hp, m ? h / m : 0); attr(c.b, 'aria-label', `${these.length} × ${nameOf({ line: LINES.includes(kind) ? kind : null, type: kind })}, ${share(m ? h / m : 0)} strength`); show(c.b, these.length); }
            const units = all.filter(o => o.line), low = units.filter(u => u.supply < .35 && !u.up).length;
            text(sum, `${units.length ? count(units.length, 'force') : count(all.length, 'building')}, ${share(max ? hp / max : 0)} strength${low ? `, ${low} short of supply` : ''}`);
            deed(units.length ? commands(units) : [s && take(all)]);
        };
    };

    /* ---------- a building ---------- */

    const take = all => { const id = `sell${all.map(b => b.id).join()}`; return { icon: 'sell', name: asked(id) ? 'Press again' : 'Take down', tone: asked(id) ? 'ill' : '', says: all[0].done < 1 ? 'Stops the work and gives most of the price back.' : `Gives back ${share(SELL)} of what it cost.`, go: twice(id, () => { for (const b of all) act.order({ do: 'sell', id: b.id }); }) }; };
    const yields = b => {
        const d = BUILDINGS[b.type], s = stats(state, b.p, b.type) || d, out = [], site = b.site >= 0 ? g.world.sites[b.site] : null, run = (b.good ?? 1) * (b.works ?? 1);
        for (const r in s.makes || {}) if (!d.digs || d.digs.length < 2 || site?.res === r) out.push([r, s.makes[r] * run]);
        for (const r in d.takes || {}) out.push([r, -d.takes[r] * (b.works ?? 1)]);
        if (d.power) out.push(['power', d.power * (d.power > 0 ? run : 1)]); return out;
    };
    const building = b0 => {
        const d = BUILDINGS[b0.type], own = b0.p === ui.me, pic = icon(b0.type), name = make('b', 'name'), where = make('span', 'soft'), hp = bar(b0.done < 1 ? 'Built' : 'Strength'), now = make('p', 'doing'), more = make('p', 'facts'), face = button('face', 'Look there', pic), makes = make('div', 'makes'), queue = make('div', 'queue');
        face.onclick = () => { const o = find(state, b0.id); if (o) g.look(o, 14); }; note.explain(face, () => ({ title: d.name, says: d.says }));
        makes.setAttribute('role', 'group'); makes.setAttribute('aria-label', d.arms ? 'Make missiles' : 'Train'); queue.setAttribute('role', 'group'); queue.setAttribute('aria-label', 'Being made');
        const talk = own ? null : g.who(b0.p, 'small');
        el.replaceChildren(make('div', 'one', face, make('div', 'about', make('p', 'head', own ? null : flag(g.nation(b0.p)), name, where), hp, now, more, talk)), ...(own && (d.trains || d.arms) ? [make('div', 'plant', makes, queue)] : []), orders);
        let choice = [];
        return s => {
            const b = find(s, b0.id); if (!b) return; const site = b.site >= 0 ? g.world.sites[b.site] : null; text(name, site && d.digs?.length > 1 ? `${goods(site.res)} mine` : d.name); text(where, site?.name || (b.city >= 0 ? `near ${g.city(b.city).name}` : ''));
            if (b.done < 1) { fill(hp, b.done, 'ok'); text(now, `Being built, ${share(b.done)}`); } else { fill(hp, b.hp / b.max); text(now, own ? b.lack ? `${LACKS[b.lack] || `Too little ${lower(goods(b.lack))}`}: runs at ${share(b.works)}` : b.off ? 'Switched off' : d.trains || d.arms ? b.queue.length ? '' : 'Ready' : d.holds || d.supply || d.range || b.works === undefined ? 'Ready' : `Running at ${share(b.works)}` : hostile(s, ui.me, b.p) ? 'Enemy' : 'Not at war with you'); }
            mark(now, 'warn', own && b.done >= 1 && b.lack); show(now, now.textContent);
            const got = own && b.done >= 1 ? yields(b) : [], room = d.holds && d.trains ? s.units.filter(u => u.home === b.id).length : 0;
            refill(more, [got.map(y => [y[0], Math.round(y[1] * 100)]), room, d.arms ? s.nations[b.p].missiles : 0, b.done >= 1], () => [
                ...got.map(([r, n]) => note.explain(make('span', '', icon(r), signed(r, n)), () => ({ title: goods(r), value: `${signed(r, n)} a day` }))),
                d.holds && d.trains && own ? note.explain(make('span', '', icon('air'), `${room} of ${d.holds}`), () => ({ title: 'Squadrons based here', says: `An air base has room for ${d.holds}.` })) : null
            ].filter(Boolean));
            show(more, more.childElementCount); if (!own) { deed([]); return; }
            // What it can make. Pressed again it makes more, one after the other.
            if (d.trains || d.arms) {
                choice = b.done >= 1 ? offers(s, ui.me, b) : [];
                refill(makes, [choice.map(o => [o.line || o.missile, o.ok, o.why, Math.round(o.cost.money * 100)]), b.done >= 1], () => choice.map((o, i) => {
                    const id = o.line || o.missile, m = UNITS[id] || MISSILES[id], shut = m.needs && !g.mine.techs[m.needs], e = button(`make ${o.ok ? '' : 'off'}`, '', icon(shut ? 'lock' : id), make('span', 'name', m.name.replace(/ brigade| squadron/, '')), ' ', make('span', 'cost', amount('money', o.cost.money)));
                    if (!o.ok) e.setAttribute('aria-disabled', 'true'); e.setAttribute('aria-label', `${m.name.replace(/ brigade| squadron/, '')} ${amount('money', o.cost.money)}, ${days(o.days)}${o.ok ? '' : `. ${o.why}`}`);
                    e.onclick = ev => { const c = choice[i]; if (!c.ok) { g.say(c.why); return; } for (let k = ev.shiftKey ? 5 : 1; k--;) if (!act.order(c.line ? { do: 'train', id: b0.id, line: c.line, n: 1 } : { do: 'arm', id: b0.id, missile: c.missile }).ok) break; };
                    note.explain(e, () => { const c = choice[i]; return c && ({ title: m.name, key: MAKES[i], says: m.says, cost: c.cost, days: c.days, ...(c.line ? unitNote(c.line) : { stats: [['aim', num(m.hit), 'damage'], ['range', num(m.reach * 25), 'km reach']] }), why: c.why }); }); return e;
                }));
                refill(queue, [b.queue.map(q => [q.line || q.missile, Math.round((1 - q.left / q.need) * 50)]), b.queue.length], () => b.queue.slice(0, 8).map((q, k) => {
                    const id = q.line || q.missile, e = button('slot', `Cancel the ${lower(nameOf(q))}${k ? '' : `, ${share(1 - q.left / q.need)} done`}`, icon(id), make('i')); style(e, '--v', `${k ? 0 : Math.round((1 - q.left / q.need) * 100)}%`);
                    e.onclick = () => act.order({ do: 'cancel', id: b0.id, at: k }); note.explain(e, () => ({ title: nameOf(q), value: k ? 'Waiting' : `Ready in ${days(q.left)}`, says: 'Press to cancel it. You get the price back.' })); return e;
                }));
                show(queue, b.queue.length);
            }
            const stock = s.nations[ui.me].missiles || {}, off = b.done >= 1 && d.power < 0 && !['base', 'works', 'airbase', 'port', 'silo', 'battery', 'radar'].includes(b.type);
            deed([
                ...(d.arms && b.done >= 1 ? d.arms.filter(m => stock[m] > 0).map(m => ({ icon: m === 'nuke' ? 'nuke' : 'launch', name: m === 'nuke' ? asked('nuke') ? 'Press again' : 'Launch nuclear' : `Launch ${m}`, n: stock[m], tone: m === 'nuke' ? 'ill' : '', on: ui.order === 'launch' && ui.launch === m, says: m === 'nuke' ? 'It destroys a city and everything near it. The whole world will turn on you. You are asked twice, then you choose the target.' : `${MISSILES[m].says} Then choose the target.`, go: m === 'nuke' ? ui.order === 'launch' ? () => act.arm(null) : twice('nuke', () => act.arm('launch', m)) : () => act.arm('launch', m) })) : []),
                d.trains && b.done >= 1 && { icon: 'rally', name: 'Meet at', key: 'G', says: 'New forces go there by themselves.', on: ui.order === 'rally', go: arm('rally') },
                off && { icon: 'off', name: b.off ? 'Switch on' : 'Switch off', says: b.off ? 'Start it again.' : 'It stops, and uses no power or goods.', on: !!b.off, go: () => act.order({ do: 'off', id: b.id, off: !b.off }) }, take([b])
            ]);
        };
    };

    /* ---------- a city ---------- */

    const city = i => {
        const w = g.city(i), name = make('b', 'name', w.name), who = make('span', 'soft'), mood = bar('Calm'), now = make('p', 'doing'), more = make('p', 'facts'), face = button('face', 'Look there', icon(w.capital ? 'capital' : 'city')), of = flag(null); let owner = make('span');
        face.onclick = () => g.look(w, 22); note.explain(mood, () => moodNote()); const moodNote = () => { const c = cityOf(state, i), s = state.cities[i]; return { title: 'How calm the city is', value: `${Math.round(s.calm)} of 100`, says: 'Calm cities work better and pay more. Below 15 they may rise up.', res: 'mood', ins: (c.calmWhy || []).filter(l => l.by > 0).map(l => ({ why: l.why, n: l.by })), outs: (c.calmWhy || []).filter(l => l.by < 0).map(l => ({ why: l.why, n: l.by })) }; };
        el.replaceChildren(make('div', 'one', face, make('div', 'about', make('p', 'head', of, name, who), mood, now, more, owner)), orders);
        return s => {
            const c = s.cities[i], n = g.nation(c.owner), own = c.owner === ui.me, siege = c.by >= 0 && c.by !== c.owner; setFlag(of, n); text(who, `${w.capital && w.nation === c.owner ? 'capital of ' : ''}${n.name}`);
            fill(mood, siege ? c.hp / 100 : c.calm / 100, siege ? 'ill' : c.calm > 45 ? 'ok' : c.calm > 25 ? 'warn' : 'ill'); mood.dataset.name = siege ? 'Held' : 'Calm';
            text(now, siege ? `${c.by === ui.me ? 'You are' : `${g.nation(c.by).name} is`} taking the city: ${share(1 - c.hp / 100)}` : c.riot > 0 ? 'In revolt' : own ? c.calm > 45 ? 'Calm' : c.calm > 25 ? 'Uneasy' : 'Restless' : hostile(s, ui.me, c.owner) ? 'Enemy city' : c.calm > 45 ? 'Calm' : 'Uneasy'); mark(now, 'warn', siege || c.calm <= 45);
            if (fresh(owner, 'of', `${c.owner}`) || !owner.isConnected) { const next = own ? make('span') : g.who(c.owner, 'small'); owner.replaceWith(next); owner = next; fresh(owner, 'of', `${c.owner}`); }
            const f = cityOf(s, i) || {}, pop = (w.pop || 0) * (c.grown ?? 1);
            refill(more, [Math.round((f.tax || 0) * 100), Math.round((f.food || 0) * 10), Math.round((f.power || 0) * 10), Math.round(pop * 10), own], () => [
                note.explain(make('span', '', icon('people'), crowd(pop * 1000)), () => ({ title: 'People', says: 'In and around the city.' })),
                f.tax !== undefined && note.explain(make('span', '', icon('money'), signed('money', f.tax)), () => ({ title: 'Taxes', value: `${signed('money', f.tax)} a day`, says: `What this city pays with ${lower(TAX[s.nations[c.owner].tax]?.name || 'normal')} taxes. Calm and growing cities pay more.` })),
                own && f.food !== undefined && note.explain(make('span', '', icon('food'), signed('food', f.food)), () => ({ title: 'Food', value: `${signed('food', f.food)} a day`, says: 'What its own land grows, less what its people eat.' })),
                own && f.power !== undefined && note.explain(make('span', '', icon('power'), signed('power', f.power)), () => ({ title: 'Power', says: 'What the city uses.' }))
            ].filter(Boolean));
            deed(own ? [{ icon: 'build', name: 'Build here', says: 'Shows what you can build on your land.', go: () => { g.look(w, 26); g.open('build'); } }] : [{ icon: 'talk', name: 'Talk', says: `See what ${n.name} thinks of you.`, go: () => g.talk(c.owner) }]);
        };
    };

    /* ---------- choosing which of them to show ---------- */

    const picked = () => { const all = []; for (const id of ui.sel) { const o = find(state, id); if (o && (o.p === ui.me || o.type || seen(state, ui.me, o))) all.push(o); } return all; };
    return {
        el,
        update(s, quick) {
            state = s; const all = picked(), kinds = new Map(); for (const o of all) { const k = o.line || o.type; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(o); }
            const sorted = [...kinds].sort((a, b) => (LINES.indexOf(a[0]) + 1 || 99) - (LINES.indexOf(b[0]) + 1 || 99)), one = all.length === 1 ? all[0] : null, now = one ? `${one.id} ${one.done >= 1} ${one.p}` : all.length ? sorted.map(k => k[0]).join() : ui.city >= 0 ? `city ${ui.city}` : '';
            if (now !== as) { as = now; note.quiet(); live = []; orders.replaceChildren(); fresh(orders, 'as', ''); part = !now ? null : one ? one.line ? lone(one) : building(one) : all.length ? many(sorted) : city(ui.city); el.className = `glass ${one ? one.line ? 'unit' : 'house' : all.length ? 'crowd' : 'town'}`; }
            show(el, part); part?.(s);
        },
        // The letters belong to whoever is chosen.
        key(k) {
            const K = k.toUpperCase(), o = live.find(x => x.key === K); if (o) { run(o); return true; }
            const i = MAKES.indexOf(K), b = i >= 0 && el.querySelectorAll('.make')[i]; if (b) { b.click(); return true; } return false;
        }
    };
}
