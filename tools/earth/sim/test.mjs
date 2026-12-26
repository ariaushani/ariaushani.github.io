// Everything the rules promise, tried out. `node test.mjs [part of a name]`. FAKE=1 uses the made-up world.
import { D, G, N, W, away, field, fine, game, ok, refused, run, sim, spawn, spec, tally, whole, world } from './help.mjs';
import { stands } from '/home/user/ariaushani.github.io/play/earth/sim-move.js';
import { passCity } from '/home/user/ariaushani.github.io/play/earth/sim-city.js';
const { command, find, step } = sim, only = process.argv[2];
const part = (name, f) => { if (only && !name.includes(only)) return; const t = performance.now(); console.log('·', name); f(); console.log(`    ${Math.round(performance.now() - t)} ms`); };
const DEU = N('DEU'), FRA = N('FRA'), POL = N('POL'), USA = N('USA'), RUS = N('RUS'), GBR = N('GBR');
const rich = (state, p, k = 1e4) => { for (const r in state.nations[p].stock) state.nations[p].stock[r] = k; };
const quiet = state => { state.pacts = {}; W.relate(state); return state; }, sound = (state, what) => { const bad = whole(state); ok(!bad.length, what + ' is whole', bad.join('; ')); };
const capital = p => world.nations[p].capital, xyz = o => [o.x, o.y, o.z], km = (a, b) => G.far(a, b).toFixed(1);
const clear = (state, list) => { for (const o of list) { o.hp = 0; W.live(state).dead = true; } W.changed(state); W.sweep(state); };
const ring = (state, p, line, at, n, r = .5) => Array.from({ length: n }, (_, k) => spawn(state, p, line, away(xyz(at), r * Math.sin(k * 6.283 / n), r * Math.cos(k * 6.283 / n))));
const spiral = (state, p, type, c, from = 1) => { for (let k = 0; k < 500; k++) { const r = sim.canPlace(state, p, type, spec(away(xyz(c), Math.sin(k * 2.4) * (from + k / 60), Math.cos(k * 2.4) * (from + k / 60)))); if (r.ok) return r; } return null; };
const place = (state, p, type) => { for (const i of world.nations[p].cities) { const r = spiral(state, p, type, state.cities[i]); if (r) return r; } return null; };

part('a new game', () => {
    for (const start of ['today', 'calm']) for (const level of ['calm', 'fair', 'harsh']) {
        const s = game('DEU', { start, level }); sound(s, `${start} ${level}`); ok(s.units.length < 900 && s.buildings.length < 1300, 'sizes', `${s.units.length}/${s.buildings.length}`); ok(!Object.values(s.pacts).some(q => q.war !== undefined), 'peace at first');
    }
    const s = game(); for (const n of s.nations) { ok(n.brain === (n.i === DEU ? null : world.nations[n.i].major ? 'major' : 'minor'), 'brain'); ok(!world.nations[n.i].major || n.power.share >= 1, 'power on the first day', `${world.nations[n.i].code} ${n.power.share}`); }
    ok(sim.unitsOf(s, USA).length >= 20 && sim.unitsOf(s, USA).some(u => u.line === 'carrier'), 'a big army for the United States', sim.unitsOf(s, USA).length);
    run(s, 300); const hungry = s.nations.filter(n => Object.keys(n.short).length); ok(hungry.length < 12, 'few run short in a month', hungry.map(n => world.nations[n.i].code + JSON.stringify(n.short)).join(' ')); sound(s, 'after a month');
});

part('the same seed, the same game; saved in the middle', () => {
    const orders = (s, i) => {
        if (i === 5) command(s, DEU, { do: 'train', id: sim.buildingsOf(s, DEU).find(b => b.type === 'base').id, line: 'infantry', n: 3 });
        if (i === 20) { sim.end(s, DEU, FRA, 'ally'); s.pacts[W.pairKey(DEU, FRA)] = {}; W.relate(s); sim.declare(s, DEU, FRA); }
        if (i === 25) command(s, DEU, { do: 'charge', ids: sim.unitsOf(s, DEU).map(u => u.id), ...spec(xyz(s.cities[capital(FRA)])) });
    };
    const a = game(); let b = game();
    for (let i = 0; i < 700; i++) { orders(a, i); orders(b, i); step(a); step(b); if (i === 77 || i === 333) { const t = sim.save(b); b = sim.load(t, world); ok(sim.save(b) === t, 'save and load'); } }
    ok(sim.save(a) === sim.save(b), 'the same after 700 steps with two loads'); sound(a, 'after the war'); ok(sim.save(game('DEU', { seed: 8 })) !== sim.save(game()), 'another seed, another game');
    let threw = 0; for (const t of ['{}', '{"v":2}', 'nonsense', 'null']) try { sim.load(t, world); } catch { threw++; } ok(threw === 4, 'broken saves are refused', threw); console.log('    save', Math.round(sim.save(a).length / 1024), 'KB');
});

part('orders for buildings', () => {
    const s = quiet(game()), n = s.nations[DEU]; rich(s, DEU); const home = s.cities[capital(DEU)]; const lim = D.LIMITS.ownBuildings; D.LIMITS.ownBuildings = 300;
    for (const type in D.BUILDINGS) {
        const def = D.BUILDINGS[type]; if (def.on === 'deposit') continue;
        if (def.needs) { delete n.techs[def.needs]; refused(command(s, DEU, { do: 'build', type, ...spec(xyz(home)) }), 'Study', type + ' before its study'); n.techs[def.needs] = 1; }
        const at = place(s, DEU, type); if (!ok(at, 'a place for ' + type)) continue; const before = n.stock.money, r = command(s, DEU, { do: 'build', type, x: at.x, y: at.y, z: at.z });
        fine(r, 'build ' + type); ok(Math.abs(before - n.stock.money - def.cost.money) < 1e-6, 'paid for ' + type); if (type !== 'port') refused(command(s, DEU, { do: 'build', type, x: at.x, y: at.y, z: at.z }), '', type + ' on top of another');
    }
    run(s, 460); ok(sim.buildingsOf(s, DEU).every(b => b.done === 1), 'all are finished', sim.buildingsOf(s, DEU).filter(b => b.done < 1).map(b => b.type + b.done).join()); sound(s, 'built');
    const can = (type, at, p = DEU) => sim.canPlace(s, p, type, at);
    refused(can('castle', spec(xyz(home))), 'no such'); refused(can('farm', { x: NaN, y: 0, z: 0 }), 'not a place'); refused(can('farm', null), 'not a place'); refused(can('farm', spec(xyz(home))), 'middle of a city');
    refused(can('farm', spec(away(xyz(s.cities[capital(FRA)]), 1.6, 0))), 'belongs to France'); refused(can('farm', spec(G.place(30, -40))), 'water'); refused(can('port', spec(xyz(home))), 'coast'); refused(can('mine', spec(G.place(47, 2))), 'deposit');
    const digger = res => ['well', 'gasfield', 'mine'].find(t => D.BUILDINGS[t].digs.includes(res)), site = world.sites.find(q => { const p = sim.siteOwner(s, q.i); return p >= 0 && p !== DEU; }); refused(can(digger(site.res), spec(xyz(site))), 'belongs to');
    const free = world.sites.find(q => !s.sites[q.i].b && sim.siteOwner(s, q.i) >= 0 && !world.sites.some(o => o !== q && G.far(o, q) < 7)), lord = sim.siteOwner(s, free.i), t2 = digger(free.res); rich(s, lord);
    const wrong = t2 === 'mine' ? 'well' : 'mine'; refused(can(wrong, spec(xyz(free)), lord), 'can’t use'); const r = command(s, lord, { do: 'build', type: t2, ...spec(away(xyz(free), .8, .3)) }); fine(r, 'a well finds its deposit'); ok(G.far(find(s, r.id), free) < 1e-2, 'and stands on it');
    refused(can(t2, spec(xyz(free)), lord), 'already'); run(s, 200); ok(s.nations[lord].made[free.res] > 0, 'and digs');
    const spot = place(s, DEU, 'base'); n.stock.money = 0; refused(command(s, DEU, { do: 'build', type: 'base', ...spec(xyz(spot)) }), 'dollars'); rich(s, DEU); n.stock.steel = 1; refused(command(s, DEU, { do: 'build', type: 'base', ...spec(xyz(spot)) }), 'steel'); rich(s, DEU);
    const id = sim.buildingsOf(s, DEU).find(b => b.type === 'fab').id; fine(command(s, DEU, { do: 'off', id }), 'off'); run(s, 12); ok(find(s, id).works === 0 && find(s, id).lack === 'off', 'stands still'); fine(command(s, DEU, { do: 'off', id }), 'on again'); refused(command(s, DEU, { do: 'off', id: 999999 }), 'not your');
    const steel = n.stock.steel; fine(command(s, DEU, { do: 'sell', id }), 'sell'); ok(n.stock.steel > steel && !find(s, id), 'gives something back'); refused(command(s, DEU, { do: 'sell', id }), 'not your'); refused(command(s, FRA, { do: 'sell', id: sim.buildingsOf(s, DEU)[0].id }), 'not your');
    const hit = sim.buildingsOf(s, DEU)[3]; hit.hurtAt = s.t; refused(command(s, DEU, { do: 'sell', id: hit.id }), 'under attack');
    const m0 = n.stock.money, d = command(s, DEU, { do: 'build', type: 'depot', ...spec(xyz(place(s, DEU, 'depot'))) }); refused(command(s, DEU, { do: 'train', id: d.id, line: 'infantry' }), 'finished'); refused(command(s, DEU, { do: 'off', id: d.id }), 'finished');
    fine(command(s, DEU, { do: 'cancel', id: d.id }), 'cancel a building'); ok(n.stock.money > m0 - .1, 'most of it back'); run(s, 2); sound(s, 'after selling');
    const ghost = place(s, DEU, 'radar'); s.cities[ghost.city].riot = 5; refused(can('radar', ghost), 'riots'); s.cities[ghost.city].riot = 0; D.LIMITS.ownBuildings = 5; refused(can('radar', ghost), 'more than 5'); D.LIMITS.ownBuildings = lim;
    const far = N('RUS'), wild = (() => { for (let la = 66; la < 74; la++) for (let lo = 90; lo < 150; lo += 3) { const q = G.place(la, lo); if (world.dry(q) && s.cities[world.regionNear(q)]?.owner === far && !s.cities.some(c => G.far(c, spec(q)) < 14)) return q; } })(); if (wild) refused(can('base', spec(wild), far), 'Too far from your cities');
});

part('making things', () => {
    const s = quiet(game()), n = s.nations[DEU], yard = t => sim.buildingsOf(s, DEU).find(b => b.type === t); rich(s, DEU); for (const t in D.TECHS) n.techs[t] = 1; W.addBuilding(s, DEU, 'silo', place(s, DEU, 'silo'), { city: capital(DEU) });
    const before = s.units.length, lines = Object.keys(D.UNITS), mine = new Set(s.units.map(u => u.id)); for (const line of lines) fine(command(s, DEU, { do: 'train', id: yard(D.UNITS[line].at).id, line }), 'train ' + line);
    const seen = []; run(s, 1500, () => { for (const e of s.events) if (e.kind === 'trained' && e.p === DEU) seen.push(e.line); }); ok(lines.every(l => seen.includes(l)), 'all are there', seen.join()); sound(s, 'trained');
    for (const u of s.units.filter(u => !mine.has(u.id))) { const k = D.UNITS[u.line].kind; ok(k === 'air' ? u.home && !u.up : k === 'sea' ? world.wet(xyz(u)) : world.dry(xyz(u)), 'stands where it belongs ' + u.line); } void before;
    refused(command(s, DEU, { do: 'train', id: yard('base').id, line: 'tank' }), 'can’t be made'); refused(command(s, DEU, { do: 'train', id: yard('base').id, line: 'dragon' }), 'can’t be made'); refused(command(s, FRA, { do: 'train', id: yard('base').id, line: 'infantry' }), 'not your'); refused(command(s, DEU, { do: 'train', id: 0, line: 'infantry' }), 'not your');
    delete n.techs.stealth; refused(command(s, DEU, { do: 'train', id: yard('airbase').id, line: 'bomber' }), 'Study stealth'); n.stock.people = 0; refused(command(s, DEU, { do: 'train', id: yard('base').id, line: 'infantry' }), 'recruits'); rich(s, DEU);
    const all = command(s, DEU, { do: 'train', id: yard('base').id, line: 'infantry', n: 40 }); ok(all.ok && all.n === 12, 'twelve at most', JSON.stringify(all)); refused(command(s, DEU, { do: 'train', id: yard('base').id, line: 'infantry' }), 'full');
    const p0 = n.stock.people; fine(command(s, DEU, { do: 'cancel', id: yard('base').id, at: 3 }), 'cancel one'); ok(yard('base').queue.length === 11 && n.stock.people === p0 + 6, 'and get it back'); refused(command(s, DEU, { do: 'cancel', id: yard('lab').id }), 'nothing to cancel');
    for (const m of ['cruise', 'ballistic', 'nuke']) fine(command(s, DEU, { do: 'arm', id: yard('silo').id, missile: m }), 'arm ' + m); refused(command(s, DEU, { do: 'arm', id: yard('silo').id, missile: 'laser' }), 'can’t be made'); refused(command(s, DEU, { do: 'arm', id: yard('base').id, missile: 'cruise' }), 'can’t be made'); refused(command(s, DEU, { do: 'arm', id: yard('silo').id }), 'can’t be made');
    run(s, 800); ok(n.missiles.cruise === 1 && n.missiles.ballistic === 1 && n.missiles.nuke === 1, 'missiles are ready', JSON.stringify(n.missiles));
    const r2 = command(s, DEU, { do: 'arm', id: yard('silo').id, missile: 'cruise', n: 9 }); ok(r2.n === 4, 'room for six', JSON.stringify(r2)); refused(command(s, DEU, { do: 'arm', id: yard('silo').id, missile: 'cruise' }), 'full'); delete n.techs.rocketry; refused(command(s, DEU, { do: 'arm', id: yard('silo').id, missile: 'ballistic' }), 'Study');
    let full = null; for (let k = 0; k < 40 && !full; k++) { const r = command(s, DEU, { do: 'train', id: yard('airbase').id, line: 'uav' }); if (!r.ok) full = r; } refused(full, 'full', 'a full air base');
    const second = s.cities[world.nations[DEU].cities.find(c => c !== capital(DEU))]; fine(command(s, DEU, { do: 'rally', id: yard('works').id, ...spec(xyz(second)) }), 'rally'); refused(command(s, DEU, { do: 'rally', id: yard('lab').id, ...spec(xyz(second)) }), 'Nobody'); refused(command(s, DEU, { do: 'rally', id: -1 }), 'not your');
    command(s, DEU, { do: 'train', id: yard('works').id, line: 'tank' }); let tank = 0; run(s, 600, () => { for (const e of s.events) if (e.kind === 'trained' && e.line === 'tank' && e.p === DEU) tank = e.id; }); ok(tank && G.far(find(s, tank), second) < 3, 'goes to the rally point', tank && km(find(s, tank), second));
    fine(command(s, DEU, { do: 'rally', id: yard('works').id }), 'no rally point'); ok(yard('works').rally === null, 'is gone'); const o = sim.offers(s, DEU, yard('base')); ok(o.length === 2 && o[0].line === 'infantry' && o[0].days > 0 && 'why' in o[0], 'offers'); ok(sim.offers(s, FRA, yard('base')).length === 0, 'none for others'); ok(sim.buildable(s, DEU).length === Object.keys(D.BUILDINGS).length, 'buildable');
    const own = D.LIMITS.own; D.LIMITS.own = 3; refused(command(s, DEU, { do: 'train', id: yard('works').id, line: 'tank' }), 'more than 3'); D.LIMITS.own = own; sound(s, 'after making');
});

part('orders for the state', () => {
    const s = quiet(game()), n = s.nations[DEU]; rich(s, DEU); n.techs = {}; fine(command(s, DEU, { do: 'study', id: 'efficiency' }), 'study'); refused(command(s, DEU, { do: 'study', id: 'farming' }), 'busy'); refused(command(s, DEU, { do: 'study', id: 'efficiency' }), 'working on it'); refused(command(s, DEU, { do: 'study', id: 'magic' }), 'nothing like');
    let when = 0; run(s, 700, (_, i) => { if (!when && s.events.some(e => e.kind === 'study' && e.p === DEU)) when = i; }); ok(when > 300 && n.techs.efficiency, 'learnt in days', when / 10); refused(command(s, DEU, { do: 'study', id: 'efficiency' }), 'know this'); refused(command(s, DEU, { do: 'study', id: 'automation' }), 'Study deep drilling');
    n.stock.money = 0; refused(command(s, DEU, { do: 'study', id: 'farming' }), 'dollars'); rich(s, DEU); for (const b of sim.buildingsOf(s, DEU).filter(b => b.type === 'lab')) command(s, DEU, { do: 'sell', id: b.id }); refused(command(s, DEU, { do: 'study', id: 'farming' }), 'research centre'); ok(sim.studies(s, DEU).length === Object.keys(D.TECHS).length, 'studies');
    fine(command(s, DEU, { do: 'tax', level: 3 }), 'war tax'); for (const level of [7, 1.5, -1, 'x', undefined]) refused(command(s, DEU, { do: 'tax', level }), 'no such tax'); const calm = s.cities[capital(DEU)].calm; run(s, 200); ok(s.cities[capital(DEU)].calm < calm - 10, 'heavy taxes cost calm', `${calm} ${s.cities[capital(DEU)].calm}`);
    fine(command(s, DEU, { do: 'trade', res: 'oil', amount: 6 }), 'buy'); fine(command(s, DEU, { do: 'trade', res: 'steel', amount: -5 }), 'sell'); refused(command(s, DEU, { do: 'trade', res: 'money', amount: 5 }), 'can’t be traded'); refused(command(s, DEU, { do: 'trade', res: 'oil', amount: 'x' }), 'not an amount'); refused(command(s, DEU, { do: 'trade', res: 'oil', amount: 5000 }), 'ship');
    run(s, 20); const b = sim.rates(s, DEU); ok(b.oil.in.some(l => /market/.test(l.why)) && b.steel.out.some(l => /market/.test(l.why)) && b.money.in.some(l => l.why === 'Taxes') && b.power.in.length, 'the books say why', JSON.stringify(b.oil)); fine(command(s, DEU, { do: 'trade', res: 'oil', amount: 0 }), 'stop'); ok(!n.trade.oil, 'stopped');
    refused(command(s, DEU, { do: 'dance' }), 'no such order'); refused(command(s, DEU, null), 'no such order'); refused(command(s, 9999, { do: 'tax', level: 1 }), 'no such country'); refused(command(s, DEU, { do: 'constructor' }), 'no such order');
    const c = sim.cityOf(s, capital(DEU)); ok(c.tax > 0 && c.calmWhy.length > 1, 'a city explains itself'); const st = sim.standing(s); ok(st.length > 100 && st[0].score >= st[1].score, 'ranking'); const sh = sim.shares(s, DEU); ok(sh.alone > 0 && sh.together >= sh.alone, 'shares'); sound(s, 'orders for the state');
});

part('talk without talk.js', () => {
    const s = quiet(game()), op = (a, b, v) => { s.opinion[a * s.nations.length + b] = v; }, say = (to, act, more, p = DEU) => command(s, p, { do: 'talk', to, act, ...more });
    refused(say(DEU, 'trade'), 'no such country'); refused(say(9999, 'trade'), 'no such country'); refused(say(FRA, 'sing'), 'understand'); op(FRA, DEU, -50); refused(say(FRA, 'trade'), 'says no'); op(FRA, DEU, 80);
    for (const act of ['trade', 'calm', 'transit', 'ally']) fine(say(FRA, act), act); ok(sim.allied(s, DEU, FRA) && sim.mayCross(s, DEU, FRA) && sim.trades(s, DEU, FRA), 'signed'); refused(say(FRA, 'calm'), 'allies already'); refused(say(FRA, 'peace'), 'not at war'); fine(say(FRA, 'end', { pact: 'transit' }), 'end one'); refused(say(FRA, 'end', { pact: 'transit' }), 'no such agreement');
    const m = s.nations[FRA].stock.money; fine(say(FRA, 'gift', { give: { money: 3, oil: 5 } }), 'gift'); ok(Math.abs(s.nations[FRA].stock.money - m - 3) < 1e-9, 'arrives'); refused(say(FRA, 'gift', { give: { money: 3000 } }), 'does not have'); refused(say(FRA, 'gift', { give: { people: 3 } }), 'can’t be given'); refused(say(FRA, 'gift', { give: { money: -3 } }), 'not an amount');
    fine(say(FRA, 'sanction'), 'sanction'); ok(sim.barred(s, FRA, DEU) && !sim.trades(s, DEU, FRA), 'trade ends'); refused(say(FRA, 'sanction'), 'already'); fine(say(FRA, 'lift'), 'lift'); refused(say(FRA, 'lift'), 'no sanctions');
    // An attack on one ally brings the other in; peace between the two leaders ends it for the helper.
    fine(say(FRA, 'war', {}, POL), 'war'); ok(s.offers.some(o => o.to === DEU && o.act === 'join'), 'a person is asked to come'); refused(command(s, DEU, { do: 'answer', offer: -1, yes: true }), 'gone'); fine(command(s, DEU, { do: 'answer', offer: s.offers.find(o => o.to === DEU).id, yes: true }), 'come');
    ok(sim.atWar(s, DEU, POL), 'in it together'); refused(say(FRA, 'war', {}, POL), 'already at war'); refused(say(FRA, 'trade', {}, POL), 'at war'); op(FRA, POL, 0); refused(say(FRA, 'peace', { want: { cities: world.nations[FRA].cities } }, POL), '');
    const give = { cities: [world.nations[POL].cities.at(-1)], money: 1 }; fine(say(FRA, 'peace', { give }, POL), 'peace with a price'); ok(!sim.atWar(s, FRA, POL) && !sim.atWar(s, DEU, POL) && s.cities[give.cities[0]].owner === FRA, 'peace for all, and a city'); refused(say(FRA, 'war', {}, POL), 'keep the peace');
    run(s, D.TRUCE * 10 + 10); fine(say(FRA, 'war', {}, POL), 'the truce ran out'); sound(s, 'after talking');
});

part('marching', () => {
    const s = quiet(game()), army = sim.unitsOf(s, DEU).filter(u => D.UNITS[u.line].kind === 'land'), ids = army.map(u => u.id), rest = world.nations[DEU].cities.filter(c => c !== capital(DEU)).map(c => s.cities[c]), to = rest[0], go = (d, p = DEU) => command(s, p, d), paris = s.cities[capital(FRA)];
    refused(go({ do: 'move', ids: [], ...spec(xyz(to)) }), 'Nobody'); refused(go({ do: 'move', ids }), 'not a place'); refused(go({ do: 'move', ids: sim.unitsOf(s, FRA).map(u => u.id), ...spec(xyz(to)) }), 'Nobody'); refused(go({ do: 'move', ids, ...spec(xyz(paris)) }), 'may not enter France');
    fine(go({ do: 'move', ids, ...spec(xyz(to)) }), 'move'); let far = 0; run(s, 900, () => { for (const u of army) far = Math.max(far, G.far(u, { x: u.px, y: u.py, z: u.pz })); }); ok(army.every(u => !u.task && G.far(u, to) < 6), 'all arrive', army.map(u => `${u.line} ${km(u, to)} ${u.task?.kind}`).join()); ok(far < .2, 'nobody jumps', far);
    let close = 0; for (const a of army) for (const b of army) if (a.id < b.id && G.far(a, b) < .25) close++; ok(close < 2, 'nobody on top of another', close);
    fine(go({ do: 'patrol', ids: [ids[0]], ...spec(xyz(s.cities[capital(DEU)])) }), 'patrol'); const u = find(s, ids[0]); let turns = 0, last = null; run(s, 1500, () => { const k = u.task && u.task.x; if (last !== null && k !== last) turns++; last = k; }); ok(turns >= 1 && u.task?.kind === 'patrol', 'to and fro', turns);
    fine(go({ do: 'move', ids: [ids[1]], ...spec(xyz(rest[1])) }), 'one'); fine(go({ do: 'move', ids: [ids[1]], ...spec(xyz(s.cities[capital(DEU)])), more: true }), 'then another'); ok(find(s, ids[1]).queue.length === 1, 'queued'); run(s, 2500); ok(G.far(find(s, ids[1]), s.cities[capital(DEU)]) < 3, 'both were done', km(find(s, ids[1]), s.cities[capital(DEU)]));
    fine(go({ do: 'stop', ids }), 'stop'); ok(!u.task, 'stands'); refused(go({ do: 'stop', ids: [1e9] }), 'Nobody'); fine(go({ do: 'stance', ids, stance: 'hold' }), 'stance'); ok(u.stance === 'hold', 'holds'); refused(go({ do: 'stance', ids, stance: 'sit' }), 'no such stance'); refused(go({ do: 'stance', ids: 7e8, stance: 'hold' }), 'Nobody');
    const count = sim.unitsOf(s, DEU).length; fine(go({ do: 'disband', ids: [ids[2]] }), 'disband'); refused(go({ do: 'disband', ids: [ids[2]] }), 'Nobody'); step(s); ok(sim.unitsOf(s, DEU).length === count - 1, 'one less');
    // With military access they may cross; when it ends they walk home.
    sim.sign(s, DEU, FRA, 'transit'); const ten = ids.filter(id => find(s, id)); fine(go({ do: 'move', ids: ten, ...spec(xyz(paris)) }), 'through France'); run(s, 1800); ok(ten.every(id => G.far(find(s, id), paris) < 6), 'they are there', ten.map(id => km(find(s, id), paris)).join());
    sim.end(s, DEU, FRA, 'transit'); run(s, 1800); ok(ten.every(id => W.lordAt(s, find(s, id)) === DEU), 'and home again', ten.map(id => W.lordAt(s, find(s, id))).join()); sound(s, 'after marching');
});

part('over the sea', () => {
    const s = quiet(game('GBR')), army = sim.unitsOf(s, GBR).filter(u => D.UNITS[u.line].kind === 'land').slice(0, 3), paris = s.cities[capital(FRA)]; sim.sign(s, GBR, FRA, 'transit'); fine(command(s, GBR, { do: 'move', ids: army.map(u => u.id), ...spec(xyz(paris)) }), 'to France'); let wet = 0, dry = 0;
    run(s, 1500, () => { for (const u of army) if (u.afloat) wet++; else if (!u.boards && !stands(W.live(s), u, u)) dry++; }); ok(wet > 20 && dry < 12, 'by ship, and never on foot', `${wet}/${dry}`); ok(army.every(u => !u.afloat && G.far(u, paris) < 5), 'landed, and in Paris', army.map(u => km(u, paris) + u.afloat).join()); sound(s, 'landed');
    // Ships through the narrow places of the world.
    const routes = { Gibraltar: [[36, -9.8], [37, 1]], Suez: [[33, 30], [20, 38.5]], Panama: [[12, -78], [6, -80]], Bosporus: [[38.6, 25.4], [43, 34]], Malacca: [[8, 92], [5, 107]], Hormuz: [[24, 60], [27.5, 51]], 'Bab-el-Mandeb': [[12, 48], [16, 41]], Bering: [[58, -175], [70, -168]], Sund: [[57.5, 10.8], [56, 18]], Channel: [[48.8, -6], [53, 3]], Korea: [[32, 126], [38, 132]], Magellan: [[-50, -65], [-52, -77]] };
    for (const name in routes) {
        const [a, b] = routes[name].map(([la, lo]) => G.place(la, lo)), u = spawn(s, GBR, 'destroyer', a), r = command(s, GBR, { do: 'move', ids: [u.id], ...spec(b) }); let land = 0, len = 0; run(s, 900, () => { const f = world.nav.flag[W.cellOf(W.live(s), u)]; if (!world.wet(xyz(u)) && !(f & 16)) land++; len += G.far(u, { x: u.px, y: u.py, z: u.pz }); });
        const straight = G.arc(a, b); ok(r.ok && land < 12 && G.far(u, spec(b)) < 3 && len < straight * 3 + 25, 'sails through ' + name, `${r.why} left ${km(u, spec(b))} sailed ${len.toFixed(0)} of ${straight.toFixed(0)}, ashore ${land} ${u.task?.lost ? 'lost' : ''}`);
    }
    const lake = spawn(s, GBR, 'corvette', G.place(42, 50.5)); refused(command(s, GBR, { do: 'move', ids: [lake.id], ...spec(G.place(45, -30)) }), 'Ships can’t', 'out of the Caspian'); sound(s, 'at sea');
});

part('in the air', () => {
    const s = quiet(game()), n = s.nations[DEU]; rich(s, DEU); rich(s, FRA); for (const id in D.TECHS) n.techs[id] = 1; const base = sim.buildingsOf(s, DEU).find(b => b.type === 'airbase'), home = xyz(base), jet = spawn(s, DEU, 'fighter', home, { home: base.id }), to = away(home, 10, 4);
    fine(command(s, DEU, { do: 'move', ids: [jet.id], ...spec(to) }), 'fly'); let near = 99, up = 0; run(s, 500, () => { near = Math.min(near, G.far(jet, spec(to))); up += jet.up; }); ok(near < 2.5 && up > 60 && !jet.up && !jet.task, 'there, and home again', `${near} ${up} ${jet.up}`); refused(command(s, DEU, { do: 'move', ids: [jet.id], ...spec(away(home, 60, 0)) }), 'Too far');
    fine(command(s, DEU, { do: 'patrol', ids: [jet.id], ...spec(to) }), 'patrol'); let trips = 0, was = false; run(s, 1500, () => { if (jet.up && !was) trips++; was = jet.up; }); ok(trips >= 3, 'again and again', trips); fine(command(s, DEU, { do: 'stop', ids: [jet.id] }), 'call back'); run(s, 200); ok(!jet.up, 'back');
    const other = sim.buildingsOf(s, DEU).filter(b => b.type === 'airbase')[1]; if (other) { fine(command(s, DEU, { do: 'base', ids: [jet.id], id: other.id }), 'another base'); run(s, 200); ok(!jet.up && jet.home === other.id && G.far(jet, other) < .01, 'lives there now'); } refused(command(s, DEU, { do: 'base', ids: [jet.id], id: 5e8 }), 'Choose');
    refused(command(s, DEU, { do: 'base', ids: [sim.unitsOf(s, DEU).find(u => u.line === 'tank').id], id: base.id }), 'Only aircraft');
    // No fuel, no flight.
    n.stock.fuel = 0; n.trade = {}; for (const b of sim.buildingsOf(s, DEU)) if (b.type === 'refinery') b.off = true; run(s, 12); command(s, DEU, { do: 'move', ids: [jet.id], ...spec(to) }); run(s, 40); ok(!jet.up, 'nobody flies without fuel', n.stock.fuel); rich(s, DEU); run(s, 300);
    refused(command(s, DEU, { do: 'attack', ids: [jet.id], id: sim.unitsOf(s, FRA)[0].id }), ''); refused(command(s, DEU, { do: 'strike', ids: [jet.id], ...spec(away(xyz(s.cities[capital(FRA)]), 2, 0)) }), 'not at war');
    // Bombs on a plant, until nothing is left of it.
    sim.declare(s, DEU, FRA); const plant = W.addBuilding(s, FRA, 'refinery', away(xyz(s.cities[capital(FRA)]), 3, 3), { city: capital(FRA) }), bomb = [0, 1, 2].map(() => spawn(s, DEU, 'strike', home, { home: base.id }));
    for (const b of sim.buildingsOf(s, FRA)) if (b.type === 'battery') b.off = true; clear(s, sim.unitsOf(s, FRA).filter(u => D.UNITS[u.line].kind === 'air' || u.line === 'sam')); fine(command(s, DEU, { do: 'attack', ids: bomb.map(u => u.id), id: plant.id }), 'bomb a refinery'); run(s, 500); ok(plant.hp <= 0, 'it is gone', plant.hp); ok(bomb.filter(u => u.hp > 0).length >= 2, 'most come home', bomb.map(u => u.hp | 0).join());
    const there = away(xyz(s.cities[capital(FRA)]), 3, 2); refused(command(s, DEU, { do: 'strike', ids: [jet.id], ...spec(there) }), 'Only aircraft with bombs'); refused(command(s, DEU, { do: 'strike', ids: bomb.map(u => u.id), id: 77777777 }), 'nothing there'); fine(command(s, DEU, { do: 'strike', ids: bomb.filter(u => u.hp > 0).map(u => u.id), ...spec(there) }), 'strike a place'); run(s, 400); sound(s, 'after bombing');
    // From a carrier, and what becomes of them when it sinks.
    const sea = G.place(55.5, 4), boat = spawn(s, DEU, 'carrier', sea), wing = [0, 1, 2].map(() => spawn(s, DEU, 'fighter', sea, { home: boat.id })); wing[1].stance = wing[2].stance = 'hold'; fine(command(s, DEU, { do: 'patrol', ids: [wing[0].id], ...spec(away(sea, 6, 3)) }), 'from the deck'); run(s, 30); ok(wing[0].up && !wing[1].up, 'one is up');
    command(s, DEU, { do: 'move', ids: [boat.id], ...spec(away(sea, 3, 5)) }); run(s, 60); ok(G.far(wing[1], boat) < .3, 'the others sail along', km(wing[1], boat)); boat.hp = 1; W.addUnit(s, FRA, 'destroyer', away(xyz(boat), 2, 0)); run(s, 60); ok(boat.hp <= 0 && wing[1].hp <= 0, 'sunk with those on deck', `${boat.hp} ${wing[1].hp}`); run(s, 500); ok(wing[0].hp <= 0 || find(s, wing[0].home)?.type === 'airbase', 'the one in the air found a base or fell', wing[0].hp); sound(s, 'after the carrier');
    // Nobody hangs in the air for ever.
    let longest = 0; const since = new Map(); run(s, 1500, () => { for (const u of s.units) if (u.up) { const t = (since.get(u.id) || 0) + 1; since.set(u.id, t); longest = Math.max(longest, t); } else since.delete(u.id); }); ok(longest < 1000, 'all come down', longest);
});

part('taking cities', () => {
    const s = quiet(game()), own = world.nations[POL].cities, city = s.cities[own.find(c => c !== capital(POL))], c = city.i; clear(s, [...sim.unitsOf(s, DEU), ...sim.unitsOf(s, POL)]); sim.declare(s, DEU, POL); let men = ring(s, DEU, 'infantry', city, 4); const kinds = []; let steps = 0;
    while (city.owner === POL && steps < 600) { step(s); steps++; for (const e of s.events) if (e.city === c) kinds.push(e.kind); } ok(city.owner === DEU && steps > 25 && steps < 120, 'four brigades take a city in some days', steps / 10); ok(kinds.includes('taking') && kinds.includes('taken'), 'it is told', kinds.join()); ok(sim.buildingsOf(s, POL).every(b => b.city !== c), 'with all that stands there'); sound(s, 'taken');
    clear(s, men); men = ring(s, POL, 'mech', city, 4); run(s, 200); ok(city.owner === POL && city.calm >= 40, 'and taken back', `${city.owner} ${city.calm}`); clear(s, men);
    const two = [spawn(s, POL, 'infantry', xyz(city), { hp: 1e6, max: 1e6 }), spawn(s, DEU, 'infantry', away(xyz(city), .4, 0), { hp: 1e6, max: 1e6 })], had = city.hp; run(s, 150); ok(city.owner === POL && city.hp >= had, 'never while somebody defends it', city.hp); clear(s, two); sound(s, 'taken back');
    // A small country falls with its one city.
    const LUX = N('LUX'); sim.declare(s, DEU, LUX); clear(s, sim.unitsOf(s, LUX)); const cap = s.cities[capital(LUX)]; ring(s, DEU, 'infantry', cap, 5); let fell = false; run(s, 150, () => { if (s.events.some(e => e.kind === 'fell' && e.p === LUX)) fell = true; }); ok(fell && !s.nations[LUX].alive && cap.owner === DEU, 'a small country falls');
    refused(command(s, LUX, { do: 'tax', level: 1 }), 'has fallen'); refused(sim.declare(s, DEU, LUX), 'has fallen'); step(s); sound(s, 'a small one fallen');
    // A bigger one with its capital and most of the rest; whoever holds the capital gets what is left.
    const IND = N('IND'), all = world.nations[IND].cities, order = [capital(IND), ...all.filter(i => i !== capital(IND))]; let k = 0; sim.declare(s, DEU, IND); for (const i of order) { if (!s.nations[IND].alive) break; passCity(s, s.cities[i], DEU, true); k++; }
    ok(!s.nations[IND].alive && k === Math.ceil(all.length * .6), 'a bigger one after most of its cities', `${k} of ${all.length}`); ok(all.every(i => s.cities[i].owner === DEU), 'the rest goes to whoever holds the capital'); step(s); sound(s, 'fallen');
    // People rise against strangers, and the country is back.
    const r = s.cities[all[0]]; clear(s, sim.unitsOf(s, DEU).filter(u => G.far(u, r) < 3)); let rose = false; for (let i = 0; i < 4000 && !rose; i++) { r.calm = Math.min(r.calm, 5); step(s); if (s.events.some(e => e.kind === 'revolt' && e.city === r.i && e.to === IND)) rose = true; } ok(rose && r.owner === IND && s.nations[IND].alive, 'it rises again'); step(s); sound(s, 'risen');
    const h = s.cities[capital(DEU)]; let riot = false; for (let i = 0; i < 4000 && !riot; i++) { h.calm = 3; step(s); riot = h.riot > 0; } ok(riot, 'riots at home'); ok(sim.cityOf(s, h.i).tax === 0, 'stop everything'); sound(s, 'riots');
});

part('missiles and the bomb', () => {
    const s = quiet(game('USA')), target = s.cities[capital(RUS)], shoot = (missile, at, p = USA, t = s) => command(t, p, { do: 'launch', missile, ...at }), moscow = spec(xyz(target));
    refused(shoot('nuke', moscow), 'not at war'); refused(shoot('stone', moscow), 'no such missile'); refused(shoot('nuke', {}), 'not a place'); refused(shoot('nuke', spec(xyz(s.cities[capital(USA)]))), 'your own land'); refused(shoot('nuke', spec(G.place(30, -40))), 'not at war with anybody'); sim.declare(s, USA, RUS); s.nations[USA].missiles.cruise = 2; refused(shoot('cruise', moscow), 'Too far');
    s.nations[USA].missiles.cruise = 0; refused(shoot('cruise', moscow), 'have no cruise'); refused(shoot('nuke', moscow, DEU), 'have no nuclear'); s.nations[DEU].missiles.cruise = 1; clear(s, sim.unitsOf(s, DEU).filter(u => u.line === 'destroyer' || u.line === 'submarine')); refused(shoot('cruise', moscow, DEU), ''); refused(shoot('nuke', { id: 88888888 }), 'nothing there');
    for (const b of sim.buildingsOf(s, RUS)) if (b.type === 'battery') b.off = true; const n0 = s.nations[USA].missiles.nuke, pop = target.pop, count = sim.buildingsOf(s, RUS).length; fine(shoot('nuke', moscow), 'launch'); ok(s.nations[USA].missiles.nuke === n0 - 1, 'one less'); const ev = [], watch = () => { for (const e of s.events) if (['launch', 'nuke', 'stopped'].includes(e.kind)) ev.push(e); }; run(s, 400, watch);
    for (let k = 0; k < 4 && !ev.some(e => e.kind === 'nuke'); k++) { shoot('nuke', moscow); run(s, 400, watch); } ok(ev[0]?.kind === 'launch' && ev[0].days > 1, 'warned', JSON.stringify(ev[0])); ok(ev.some(e => e.kind === 'nuke' && e.city === target.i && e.dead > 0), 'it goes off', ev.map(e => e.kind).join()); ok(target.pop < pop * .7 && target.ruin > .7 && sim.buildingsOf(s, RUS).length < count, 'a city destroyed', `${pop} ${target.pop}`);
    ok(sim.cityOf(s, target.i).tax < .03 && s.news.some(l => /nuclear/.test(l.text)), 'nothing left, and all know it', sim.cityOf(s, target.i).tax); sound(s, 'after the bomb');
    // Many missiles at a defended and an undefended place.
    const spot = field(s, RUS), city = world.regionNear(spot); const rain = (guards, missile) => {
        const t = quiet(game('USA')); sim.declare(t, USA, RUS); clear(t, sim.buildingsOf(t, RUS).filter(b => b.type === 'battery')); let stops = 0, sent = 0; for (let k = 0; k < guards; k++) W.addBuilding(t, RUS, 'battery', away(spot, 3 + k, 3), { city }); t.nations[USA].missiles[missile] = 30; W.addBuilding(t, USA, 'silo', away(spot, 40, 0), { city: capital(USA) });
        for (let i = 0; i < 700; i++) { if (sent < 20 && shoot(missile, spec(spot), USA, t).ok) sent++; step(t); for (const e of t.events) if (e.kind === 'stopped') stops++; } return [stops, sent];
    };
    const [open] = rain(0, 'ballistic'), one = rain(1, 'ballistic'), three = rain(3, 'ballistic'), low = rain(1, 'cruise'); console.log(`    stopped: ballistic by 1 battery ${one}, by 3 ${three}; cruise by 1 ${low}`); ok(open === 0 && one[0] >= 2 && three[0] > one[0] && three[0] < three[1], 'defences stop some, not all');
    const t = quiet(game('USA')); sim.declare(t, USA, RUS); const ship = spawn(t, USA, 'destroyer', G.place(59.9, 27.5)); clear(t, sim.unitsOf(t, USA).filter(u => u.line === 'submarine')); t.nations[USA].missiles.cruise = 3; const goal = sim.buildingsOf(t, RUS).filter(b => G.far(b, ship) < 60).sort((a, b) => G.far(a, ship) - G.far(b, ship))[0];
    for (const b of t.buildings) if (b.type === 'battery') b.off = true; clear(t, sim.unitsOf(t, RUS)); const h0 = goal.hp; fine(shoot('cruise', { id: goal.id }, USA, t), 'from a ship'); refused(shoot('cruise', { id: goal.id }, USA, t), 'made ready', 'one after the other'); run(t, 120); ok(goal.hp < h0, 'hits', `${goal.type} ${goal.hp}`); sound(t, 'after a cruise missile');
});

part('newer rules', () => {
    const s = quiet(game('DEU')), n = s.nations[DEU]; n.stock.money = 500; const out = sim.rates(s, DEU).money.out, find1 = w => out.find(l => l.why === w)?.n || 0; ok(find1('Public services') > 1, 'an idle treasury shrinks', JSON.stringify(out)); ok(find1('Running your buildings') > .02, 'buildings cost something'); ok(Math.abs(find1('Upkeep of your forces') - sim.upkeep(s, DEU)) < 1e-6, 'upkeep is as said'); ok(s.nations.every(q => q.thrift > 0 && q.thrift <= 1), 'thrift');
    n.stock.money = 5; ok(!sim.rates(s, DEU).money.out.some(l => l.why === 'Public services'), 'a small one does not');
    // The world fills up for computers, not for people.
    rich(s, FRA); rich(s, DEU); const yard = p => sim.buildingsOf(s, p).find(b => b.type === 'base'), spot = xyz(s.cities[capital(RUS)]); while (s.units.length < D.LIMITS.units) spawn(s, RUS, 'infantry', spot); refused(command(s, FRA, { do: 'train', id: yard(FRA).id, line: 'infantry' }), 'The world is full', 'a computer waits'); fine(command(s, DEU, { do: 'train', id: yard(DEU).id, line: 'infantry' }), 'you do not');
    sim.declare(s, FRA, POL); fine(command(s, FRA, { do: 'train', id: yard(FRA).id, line: 'infantry' }), 'at war there is some more room'); while (s.units.length < D.LIMITS.war) spawn(s, RUS, 'infantry', spot); refused(command(s, FRA, { do: 'train', id: yard(FRA).id, line: 'infantry' }), 'The world is full', 'and then no more');
});

part('the end', () => {
    const s = quiet(game()); for (const c of s.cities) { if (sim.shares(s, DEU).alone >= D.VICTORY.alone) break; if (c.owner !== DEU && s.nations[c.owner].alive) { if (!sim.hostile(s, DEU, c.owner)) sim.declare(s, DEU, c.owner); passCity(s, c, DEU, true); } } run(s, 12); ok(s.over?.winner === DEU && s.over.won, 'victory', JSON.stringify(s.over)); refused(command(s, DEU, { do: 'tax', level: 1 }), 'over'); sound(s, 'won'); run(s, 50);
    const t = quiet(game()); sim.declare(t, FRA, DEU); for (const c of [...t.cities]) if (c.owner === DEU) passCity(t, c, FRA, true); step(t); ok(t.over && !t.over.won && t.over.winner === FRA, 'defeat', JSON.stringify(t.over)); run(t, 50); sound(t, 'lost');
    const r = quiet(game()); for (const i of world.nations[FRA].cities) if (r.nations[FRA].alive) sim.handOver(r, i, USA); step(r); sound(r, 'given away'); ok(!sim.handOver(r, 1e6, USA).ok, 'no such city');
});
process.exitCode = tally() ? 1 : 0;
