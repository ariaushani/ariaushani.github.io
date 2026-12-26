// The home front: what is bought and sold, what is built where, what is studied, and how much goes to the forces.
import { BUILDINGS, GOODS, TAX, TECHS, TRADED, UNITS } from './data.js';
import { heading, walk } from './globe.js';
import { canPlace } from './sim.js';
import { price, room as shipping, upkeep } from './sim-money.js';
import { closed, lacks } from './sim-rules.js';
import { cellOf, live, siteOwner, soilAt } from './sim-world.js';
import { clamp, crowd, days, far, most, random, total, xyz } from './ai-view.js';
import { forceOf, nukesOf } from './talk.js';
import { recruit } from './ai-army.js';

const { abs, max, min, round, sqrt } = Math;
const PLANTS = ['nuclear', 'gasplant', 'coalplant', 'solar', 'wind'];
const FULL = { units: 950, buildings: 1400 };      // beyond this the computers' countries only replace what they must, so that there is room for you
const roof = W => max(W.major ? 13 + W.rich * 36 : 2.5 + W.rich * 14, W.mind.first ||= W.builds.length + (W.major ? 3 : 0)) + (W.war ? 3 : 0);      // buildings a country of this size looks after
const ORDER = ['food', 'fuel', 'gas', 'coal', 'uranium', 'oil', 'iron', 'rare', 'steel', 'chips'];        // what is bought first when money is short

// What it wants to have lying ready, and what comes in without the market.
export function needs(W) {
    const { n, rich, units, by } = W, big = .35 + min(1.2, rich), bought = n.bought || {}, out = {};
    for (const r of TRADED) {
        const own = (n.net?.[r] || 0) - (bought[r] || 0) - (r === 'fuel' ? n.burnt || 0 : 0), use = max(0, (n.used?.[r] || 0) + min(0, bought[r] || 0)) + (r === 'fuel' ? n.burnt || 0 : 0);
        const base = { food: 40, fuel: 35 + units.length * (W.war ? 2 : 1), steel: 45, chips: 26, uranium: nukesOf(W.state, W.p) || n.techs.warheads ? 14 / big : 0 }[r] || 0;
        const works = { oil: by.refinery, iron: by.steelworks, coal: by.steelworks || by.coalplant, gas: by.gasplant, rare: by.fab, uranium: by.nuclear }[r];
        out[r] = { own, use, want: base * big + use * 18 + (works ? 8 * big : 0), have: n.stock[r] };
    }
    return out;
}
export function trade(W) {
    const { n, state, p } = W, N = W.need, plan = {}, sold = total(TRADED, r => max(0, -(n.bought?.[r] || 0)) * price(state, r, p).sell), keep = upkeep(state, p); let purse = max(0, ((n.made?.money || 0) - sold - keep) * .6 + sold * .8 + n.stock.money / 25);
    for (const r of ORDER) {
        const { own, want, have } = N[r]; let v = 0;
        if (have < want && own < want * .1) v = max(0, -own + (want - have) / 14); else if (have > want * 1.25) v = -(max(0, own) + (have - want * 1.25) / 25); else if (own < 0 && have < want * 1.1) v = -own;
        if (v > 0) { const each = price(state, r, p).buy, bill = v * each; if (bill > purse) v = purse / each; purse -= v * each; }
        plan[r] = abs(v) < .04 ? 0 : v;
    }
    // The ships carry only so much; what is needed goes before what is for sale.
    const most = shipping(state, p) * .95, ins = total(ORDER, r => max(0, plan[r])), outs = total(ORDER, r => max(0, -plan[r])), a = min(1, most / max(.01, ins)), b = clamp((most - ins * a) / max(.01, outs), 0, 1); for (const r of ORDER) plan[r] *= plan[r] > 0 ? a : b;
    for (const r of ORDER) { const now = n.trade[r] || 0, v = round(plan[r] * 20) / 20; if (abs(v - now) > .05 + .15 * abs(now)) W.do({ do: 'trade', res: r, amount: v }); }
}
export function taxes(W) {
    const { n, cities } = W, calm = total(cities, c => c.calm) / max(1, cities.length), poor = n.stock.money < max(.3, (n.made?.money || 0) * 4) && (n.net?.money || 0) < 0, plenty = n.stock.money > 5 + (n.made?.money || 0) * 45;
    const want = calm < 34 || plenty && !W.war ? 0 : poor && calm > 50 ? 2 : W.war && calm > 60 && W.mind.scare > 25 ? 2 : calm > 72 && !poor ? 2 : 1;
    if (want !== n.tax && W.t - (W.mind.taxed ?? -1e9) > days(25) && TAX[want]) { W.mind.taxed = W.t; W.do({ do: 'tax', level: want }); }
}

// ---- Research
export function research(W) {
    const { n, mind, kind, state } = W; if (n.study || !W.up('lab').length) return;
    const coast = W.cities.some(c => W.world.cities[c.i].coast), sea = coast ? 1 : .1, danger = mind.scare / 40, rival = mind.fear >= 0 && nukesOf(state, mind.fear) > 0;
    const wish = {
        efficiency: 2, farming: W.need.food.own < 0 ? 1.6 : .6, renewables: n.power?.share < 1 || !W.need.gas.own ? 1.3 : .8, drilling: 1.3, reactors: W.rich > .4 ? .9 : .2, automation: 1.4,
        recon: 1.1 + danger, armour: 1 + danger, rocketry: .9 + danger, netwar: .9 + danger, active: .7 + danger, drones: 1.2, sonar: .8 * sea, precision: 1 + danger * .5, carriers: W.rich > .8 ? .9 * sea : .1, stealth: W.rich > .9 ? .8 : .15, shield: .5 + (rival ? .8 : 0), cyber: .3,
        warheads: kind.arms > 1 && W.rich > .25 && mind.nuclear && state.level !== 'calm' ? (rival ? 1.4 : .5) : 0
    };
    const id = most(Object.keys(TECHS).filter(k => !n.techs[k] && (!TECHS[k].after || n.techs[TECHS[k].after]) && wish[k]), k => wish[k] * (.75 + .5 * random(mind)) / sqrt(TECHS[k].days / 45)); if (!id) return;
    if (!lacks(n, scaled(TECHS[id].cost, 1.25))) W.do({ do: 'study', id }); else mind.save = { ...TECHS[id].cost };
}
const scaled = (cost, k) => Object.fromEntries(Object.entries(cost).map(([r, v]) => [r, v * k]));
const bill = cost => total(Object.keys(cost), r => cost[r] * (r === 'people' ? .03 : GOODS[r].price || 1));

// ---- What to build. Every wish is worth something a day for what it costs, or is simply needed.
const ARMS = new Set(['base', 'works', 'airbase']);       // these belong within reach of the danger, everything else away from it
const FREE = { 'oil': 'well', 'gas': 'gasfield', 'coal': 'mine', 'iron': 'mine', 'uranium': 'mine', 'rare': 'mine' };
function sites(W) { const out = []; const { sites: all } = W.world; for (let i = 0; i < all.length; i++) if (!W.state.sites[i].b && siteOwner(W.state, i) === W.p) out.push(all[i]); return out; }
export function wishes(W) {
    const { state, p, n, mind, need: N, rich, major } = W, list = [], rising = {}, open = type => !closed(n, BUILDINGS[type]), power = n.power || { made: 3, used: 3, share: 1 };
    let coming = 0, busy = 0; for (const b of W.builds) if (b.done < 1) { rising[b.type] = (rising[b.type] || 0) + 1; busy++; coming += BUILDINGS[b.type].power || 0; }
    const add = (type, score, how = null) => { if (!(mind.wait[type] > W.t)) list.push({ type, score, cost: BUILDINGS[type].cost, how }); };
    const spare = power.made - power.used + coming, worthIn = r => (N[r].own > 0 ? price(state, r, p).sell : price(state, r, p).buy), worthOut = r => { const q = price(state, r, p), short = (n.short?.[r] || 0) > .05 || (N[r].own < 0 && N[r].have < N[r].want * .6); return short ? q.buy * 1.7 : N[r].own < 0 || N[r].have < N[r].want ? q.buy : q.sell; };
    // Light first: without it everything else stands still.
    if (power.share < 1 || spare < 1 + power.used * .05) {
        const cost = { gasplant: 2 + (N.gas.own > .5 ? 2 : 0) - price(state, 'gas').now / GOODS.gas.price * .6, coalplant: 1.8 + (N.coal.own > .5 ? 2 : 0) - price(state, 'coal').now / GOODS.coal.price * .6, nuclear: open('nuclear') && rich > .5 && spare > -30 ? 1.5 + rich : -9, solar: open('solar') ? 1.4 : -9, wind: open('wind') ? 1.3 : -9 };
        add(most(PLANTS, k => cost[k]), power.share < .97 && spare < 0 ? 9 : 1.2);
    }
    const best = {}, gain = (type, res, site) => {
        const d = BUILDINGS[type], out = d.makes, from = d.takes || {}; let v = 0; for (const r in out) if (!res || r === res) v += out[r] * worthOut(r) * (site ? site.rich || 1 : 1); for (const r in from) v -= from[r] * worthIn(r);
        v += min(0, d.power || 0) * .004; const each = v / bill(d.cost); if (each > (best[type]?.score || 0)) best[type] = { score: each, how: site ? { site } : null };
    };
    for (const s of sites(W)) gain(FREE[s.res], s.res, s); for (const t of ['farm', 'refinery', 'steelworks', 'fab']) if ((t !== 'farm' || W.has('farm') < (major ? 3 : 1) + rich * 6 || N.food.own < 0) && (t !== 'fab' || rich > .15)) gain(t);
    // A few things at a time, and never more industry than the country can carry.
    const many = total(['farm', 'well', 'gasfield', 'mine', 'refinery', 'steelworks', 'fab'], t => W.has(t)), cap = (major ? 7 : 1.5) + rich * 22, packed = W.builds.length >= roof(W) || state.buildings.length > FULL.buildings;
    if (busy < 1 + rich * 3.2 && many < cap && !packed) for (const t in best) if (!(rising[t] > rich * 1.5)) add(t, min(3, best[t].score * 45), best[t].how);
    const count = t => W.has(t), age = W.t / days(1), scare = mind.scare; if (packed) return list.filter(w => w.score > 1.3);
    if (rich > .1 && age > 15) { const l = count('lab'); if (l < 1 || (l < 2 && rich > .45 && age > 120) || (l < 3 && rich > 1 && age > 300)) add('lab', l ? 1 : 1.7); }
    // Where forces come from.
    const inWar = W.war ? 1 : 0;
    if (!count('base')) add('base', 3 + inWar * 3); else if (rich > .5 && count('base') < 2 + rich && full(W, 'base')) add('base', 1);
    if (rich > .06 && !count('works')) add('works', 1.5 + scare / 30 + inWar); else if (rich > .4 && count('works') < 1 + rich * 1.6 && full(W, 'works')) add('works', .9 + inWar * .5);
    if (rich > .16 && !count('airbase')) add('airbase', 1.3 + inWar * .4); else if (rich > .35 && count('airbase') < 1 + rich * 2.2 && total(W.up('airbase'), () => 8) < W.air.length + 3) add('airbase', 1.1);
    if (rich > .07 && !count('port') && W.cities.some(c => W.world.cities[c.i].coast)) add('port', 1.35); else if (rich > .7 && count('port') < 1 + rich * 1.4 && full(W, 'port')) add('port', .8);
    if (!count('silo') && major && (nukesOf(state, p) || n.techs.warheads || (rich > .5 && age > 250 && scare > 15))) add('silo', .9);
    if (major || rich > .15) {
        const hot = threatened(W); if (hot && scare > 14) { if (count('bunker') < 1 + rich * 4 + (hot.heat > 1 ? 1 : 0)) add('bunker', .5 + scare / 45, { city: hot.city }); if (rich > .2 && count('battery') < 1 + rich * 3) add('battery', .5 + scare / 60, { city: count('battery') % 2 ? hot.city : null }); }
        if (rich > .25 && count('radar') < 1 + rich * 1.5) add('radar', .45 + scare / 90, { city: hot?.city ?? null });
    }
    return list;
}
const full = (W, type) => W.up(type).every(b => b.queue.length > 1);
export function threatened(W) { const g = W.mind.heat; if (!g?.length) return null; const [city, heat] = g[0]; return W.state.cities[city]?.owner === W.p ? { city, heat } : null; }

// ---- Finding room for it
export function place(W, wish) {
    const { type, how } = wish, { state, p, mind, world } = W;
    if (how?.site) return attempt(W, type, how.site);
    const homeCity = state.cities[world.nations[p].capital].owner === p ? state.cities[world.nations[p].capital] : W.cities[0]; if (!homeCity) return false;
    let list = how?.city !== undefined && how?.city !== null ? [state.cities[how.city]] : type === 'battery' ? [homeCity] : W.cities.filter(c => c.by < 0 && c.riot <= 0); if (!list.length) list = [homeCity];
    if (type === 'port') { list = list.filter(c => world.cities[c.i].port); const ports = W.by.port || []; const c = most(list, q => (world.cities[q.i].pop || 1) ** .3 + (ports.some(b => b.city === q.i) ? -9 : 0) + random(mind)); if (!c) return false; const [x, y, z] = world.cities[c.i].port; if (attempt(W, type, { x, y, z })) return true; for (let k = 0; k < 5; k++) if (attempt(W, type, off(W, { x, y, z }, .4 + k * .4))) return true; return false; }
    const front = { bunker: 1.1, battery: 1.8, radar: 2 }[type], heat = new Map(mind.heat || []), hot = ARMS.has(type) && mind.heat?.length ? state.cities[mind.heat[0][0]] : null, had = W.by[type] || [];
    for (let k = 0; k < 7; k++) {
        const c = front ? list[k % list.length] : most(list, q => random(mind) + ((world.cities[q.i].pop || 1) ** .25) * .25 + (hot ? 1.4 - far(q, hot) / 25 - (had.some(b => far(b, q) < 12) ? .8 : 0) : -(heat.get(q.i) || 0) * .6) - total(W.builds, b => (b.city === q.i ? .06 : 0))); if (!c) return false;
        const d = front ? front + k * .25 : 1.3 + random(mind) * (type === 'farm' ? 4.5 : 3.2); let at = off(W, c, d);
        if (type === 'farm') for (let j = 0; j < 4; j++) { const q = off(W, c, 1.2 + random(mind) * 4.5); if (good(W, q) > good(W, at)) at = q; }
        if (attempt(W, type, at)) return true;
    }
    mind.wait[type] = W.t + days(12); return false;
}
const off = (W, c, d) => { const p = xyz(c), q = walk(p, heading(p, random(W.mind) * 6.2832), d); return { x: q[0], y: q[1], z: q[2] }; };
const good = (W, q) => { const L = live(W.state); return soilAt(L, cellOf(L, q), q.y); };
function attempt(W, type, at) { const r = canPlace(W.state, W.p, type, { x: at.x, y: at.y, z: at.z }); return r.ok && W.do({ do: 'build', type, x: r.x ?? at.x, y: r.y ?? at.y, z: r.z ?? at.z }).ok; }

// ---- The purse. Two hands reach into it, one for the country and one for its forces; the one that has had less for its share goes first.
export function spend(W) {
    const { n, mind, kind, rich, state, p, units } = W, gross = max(.02, n.made?.money || 0), keep = upkeep(state, p), force = crowd(W.units), foe = mind.fear >= 0 ? forceOf(state, mind.fear) : 0;
    // How big an army: what the country can pay for, more when it is afraid or at war.
    const heads = ((W.major ? 4 + min(2.4, rich) * 17 : 1.4 + rich * 11) + (W.world.nations[p].arms || 0) * (W.major ? .11 : .025)) * (state.units.length > FULL.units ? .7 : 1), share = clamp((.42 + mind.scare / 260 + (W.war ? .15 : 0) + (mind.plan ? .1 : 0)) * kind.arms, .3, .8), room = gross * share - keep, wanted = W.war || mind.plan || force < foe * .9 || keep < gross * share * .8;
    const arms = room > 0 && wanted && W.units.length + 1 <= heads * (W.war ? 1.2 + min(.8, mind.scare / 60) : mind.plan ? 1.25 : !W.major && mind.scare > 30 ? 1.6 : 1) ? share + .12 : 0; mind.spent[0] *= .985; mind.spent[1] *= .985;
    // An army nobody can pay goes home.
    if (n.stock.money < .05 && n.short?.money && !W.war && keep > gross * .4 && units.length > 2) { const u = most(units.filter(v => !v.task && !v.boards), v => UNITS[v.line].keep - (UNITS[v.line].takes >= 1 ? .004 : 0)); if (u) W.do({ do: 'disband', ids: [u.id] }); return; }
    const reserve = min(gross * (W.war ? 3 : 7), 1.2 + rich * 6), home = wishes(W).sort((a, b) => b.score - a.score), short = {};
    for (let k = 0; k < (W.major ? 4 : 2); k++) {
        const urgent = home[0]?.score > 6, first = !urgent && arms > 0 && mind.spent[1] / arms < mind.spent[0] / (1 - arms);
        if (first) { const cost = recruit(W, room, reserve); if (cost) { mind.spent[1] += cost; continue; } }
        // Down the list to what can be paid; the first two that can't are saved for, so the small never starve the great.
        let done = false;
        for (const w of home.slice(0, 7)) {
            const lack = lacks(n, more(w.cost, short, reserve * (urgent ? .1 : 1))); if (lack) { if (Object.keys(short).length < 3) for (const r in w.cost) short[r] = (short[r] || 0) + w.cost[r] * .5; continue; }
            home.splice(home.indexOf(w), 1); if (place(W, w)) { mind.spent[0] += bill(w.cost); done = true; break; }
        }
        if (!done && !first && arms > 0) { const cost = recruit(W, room, reserve); if (cost) mind.spent[1] += cost; else break; } else if (!done) break;
    }
}
const more = (cost, short, reserve) => { const c = { ...cost }; for (const r in short) if (r in c) c[r] += short[r]; c.money = (c.money || 0) + reserve; return c; };
