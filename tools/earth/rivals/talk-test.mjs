// Talk alone, with a stand-in for the parts of the sim that aren't there yet.
import { execSync } from 'node:child_process'; import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const E = '/home/user/ariaushani.github.io/play/earth/', B = new URL('./box/', import.meta.url).pathname;
execSync(`cp ${E}*.js ${B}`); if (!existsSync(E + 'sim-city.js')) writeFileSync(B + 'sim-city.js', 'import { landlords, changed, tell } from "./sim-world.js"; export function passCity(state, c, to) { const from = c.owner; c.owner = to; landlords(state); changed(state); tell(state, "taken", c, { city: c.i, from, to }); } export const revolt = () => {};');
writeFileSync(B + 'package.json', '{"type":"module"}');
const { fakeWorld } = await import(E.replace('/home/user/ariaushani.github.io/play/earth/', new URL('../sim/', import.meta.url).pathname) + 'fake-world.mjs');
const W = await import(B + 'sim-world.js'), T = await import(B + 'talk.js'), D = await import(B + 'data.js'), P = await import(B + 'sim-pacts.js');
const world = fakeWorld(), blocs = JSON.parse(readFileSync(new URL('blocs.json', import.meta.url))); for (const n of world.nations) n.blocs = Object.keys(blocs).filter(b => blocs[b].includes(n.code));
export function mini(seed = 1, start = 'today') {
    const state = { v: 1, world: 'earth', seed, rng: seed, t: 0, me: 0, level: 'fair', start, next: 1, nations: world.nations.map(n => ({ i: n.i, alive: true, brain: n.i === 0 ? null : n.major ? 'major' : 'minor', stock: Object.fromEntries(D.RES.map(r => [r, D.GOODS[r].start])), made: { money: .0036 * n.gdp ** .6 }, used: {}, techs: {}, missiles: { cruise: 0, ballistic: 0, nuke: n.nukes || 0 }, worth: 1 })), cities: world.cities.map(c => ({ i: c.i, owner: c.nation, first: c.nation, hp: 100, by: -1, x: c.x, y: c.y, z: c.z, cell: c.cell })), units: [], buildings: [], sites: world.sites.map(() => ({})), events: [], pending: [], news: [], pacts: {}, sanctions: {}, offers: [], market: {} };
    W.attach(state, world); for (const n of world.nations) for (let k = 0; k < Math.ceil(n.arms / 4); k++) W.addUnit(state, n.i, ['infantry', 'tank', 'mech', 'artillery'][k % 4], world.cities[n.cities[k % n.cities.length]]);
    P.hooks.start(state, world); return state;
}
export const run = (state, days) => { for (let i = 0; i < days * 10; i++) { state.t++; state.events = state.pending; state.pending = []; W.live(state).busy = true; P.hooks.step(state); W.live(state).busy = false; } };
export { W, T, D, P, world };
if (process.argv[1].endsWith('talk-test.mjs')) {
    let t0 = performance.now(); const s = mini(3); console.log('start ms', performance.now() - t0, 'pacts', Object.keys(s.pacts).length, 'sanctions', Object.keys(s.sanctions).length);
    const at = c => world.nations.findIndex(n => n.code === c), show = (a, b) => { const v = T.view(s, at(a), at(b)); console.log(a, '→', b, v.score, v.name, v.reasons.map(r => `${r.by > 0 ? '+' : ''}${r.by} ${r.why}`).join('; ')); };
    for (const [a, b] of [['GBR', 'USA'], ['DEU', 'USA'], ['RUS', 'USA'], ['CHN', 'USA'], ['IND', 'USA'], ['IND', 'PAK'], ['BRA', 'USA'], ['BRA', 'NGA'], ['EGY', 'USA'], ['UKR', 'RUS']]) show(a, b);
    const req = (a, b, act, g, w, x) => { const q = T.ask(s, at(a), at(b), act, g, w, x === undefined ? -1 : at(x)); console.log(`${a} asks ${b}: ${act}`, q.never || `${q.yes} ${q.chance}`, q.reasons.map(r => `${r.by > 0 ? '+' : ''}${r.by} ${r.why}`).join('; '), '|', q.help.join(' / ')); };
    req('USA', 'BRA', 'trade'); req('USA', 'BRA', 'calm'); req('USA', 'BRA', 'ally'); req('USA', 'BRA', 'ally', { money: 30 }); req('USA', 'IND', 'transit'); req('USA', 'RUS', 'trade'); req('USA', 'CUB', 'demand', null, { money: 3 }); req('USA', 'MEX', 'demand', null, { cities: [world.nations[at('MEX')].cities[1]] }); req('USA', 'BRA', 'deal', { money: 1 }, { iron: 20 });
    t0 = performance.now(); run(s, 100); console.log('ms a step', (performance.now() - t0) / 1000);
    console.log(P.hooks.talk(s, at('USA'), { to: at('CUB'), act: 'demand', want: { money: 3 } })); console.log(P.hooks.talk(s, at('RUS'), { to: at('POL'), act: 'war' })); run(s, 15); console.log(s.news.map(n => n.text).join('\n')); console.log(JSON.stringify(T.wars(s)), s.offers);
    show('POL', 'RUS'); show('CHN', 'RUS'); show('POL', 'USA'); run(s, 200); console.log('tension', s.tension); show('POL', 'USA'); req('RUS', 'POL', 'peace'); req('RUS', 'POL', 'peace', { money: 10 });
    console.log(P.hooks.talk(s, at('RUS'), { to: at('POL'), act: 'peace', give: { money: 30 } })); console.log(T.wars(s), s.news.slice(-6).map(n => n.text)); show('POL', 'RUS');
    console.log(T.choices(s, 0, at('BRA')).map(c => c.act + ' ' + c.name + ' ' + (c.ask.never || c.ask.chance)).join('\n')); console.log(JSON.stringify(s.talk).length);
}
