// A rival among countries: whom it wants as a friend, what it offers, when it dares a war and for what, and when it has had enough of one.
// It asks for nothing it can judge to be hopeless, and it signs nothing it would refuse itself.
import { PACTS, TRADED } from './data.js';
import { atWar, tradeBonus } from './sim-pacts.js';
import { price } from './sim-money.js';
import { clamp, days, far, most, random, total } from './ai-view.js';
import { alliesOf, apart, ask, citiesOf, cityWorth, forceOf, foesOf, has, mightOf, neighboursOf, nukesOf, opinionOf, tide, truce, wage, warsOf } from './talk.js';

const { log2, max, min, round } = Math;
const GRACE = 70;                              // days before anybody starts a war
const say = (W, to, act, more = {}) => W.do({ do: 'talk', to, act, ...more });
const askedAgo = (W, to, act) => (W.t - (W.state.talk.asked[`${W.p}-${to}-${act}`] ?? -1e9)) / days(1);
const person = (W, q) => !W.state.nations[q].brain;
// A person is asked by one country at a time, and not every day.
const quiet = (W, q, gap = 26) => W.t - ((W.state.talk.last ||= {})[q] ?? -1e9) < days(gap) || W.state.offers.filter(o => o.to === q).length > 1;
const mark = (W, q) => { (W.state.talk.last ||= {})[q] = W.t; };

export function talks(W) {
    if (W.war) { plead(W); for (const w of warsOf(W.state, W.p)) if (settle(W, w)) break; }
    if (W.mind.plan) warpath(W); else if (W.t > days(GRACE)) consider(W);
    friends(W); liberate(W);
}

// ---- Friends and trade
function friends(W) {
    const { state, p, mind, t, n } = W, all = state.nations.length; if (mind.called > t) return; mind.called = t + days((W.major ? 12 : 34) * (.7 + .6 * random(mind))); if (random(mind) < .4 && deal(W)) return;
    const T = state.talk, near = neighboursOf(state, p), names = new Set([...near, ...foesOf(state, p).flatMap(f => foesOf(state, f)), ...alliesOf(state, p).slice(0, 3)]); for (let k = 0; k < (W.major ? 7 : 4); k++) names.add(Math.floor(random(mind) * all));
    // The strongest are worth a call now and then, whoever they are.
    names.add(most(state.nations, v => (v.alive ? mightOf(state, v.i) * random(mind) : -1)).i); let best = null, top = .5;
    for (const q of names) {
        if (q === p || !state.nations[q].alive || atWar(state, p, q)) continue; const mine = opinionOf(state, p, q), human = person(W, q); if (human && (quiet(W, q) || t < days(12))) continue;
        const f = forceOf(state, q), common = foesOf(state, q).some(e => atWar(state, p, e)), wants = {
            trade: 1 + min(1.5, mightOf(state, q) * 25) + (near.includes(q) ? .4 : 0) - tradeBonus(state, p) * .07, calm: near.includes(q) || mind.fear === q ? 1.2 + (mind.fear === q ? 1.4 : 0) - (T.eyes[p] === q ? 9 : 0) : 0, transit: W.war && common && near.includes(q) ? 1.6 : 0,
            ally: (mind.scare > 18 || common ? 1.5 : .3) + min(1.4, f / (forceOf(state, p) + 1) * .5) - alliesOf(state, p).length * .16 - foesOf(state, q).filter(e => !atWar(state, p, e)).length * 1.2
        };
        for (const act in wants) {
            const v = wants[act] * (.7 + .6 * random(mind)); if (v <= top || has(state, p, q, act) || mine < PACTS[act].least - 5 || askedAgo(W, q, act) < (human ? 140 : 45)) continue;
            if ((act === 'calm' || act === 'transit') && has(state, p, q, 'ally') || !ask(state, q, p, act).yes) continue;          // would we agree ourselves?
            const answer = ask(state, p, q, act); if (answer.never) continue; if (human) { if (mine > PACTS[act].least && (act !== 'trade' || near.includes(q) || mightOf(state, p) > .003 || random(mind) < .12)) { best = { q, act }; top = v; } continue; }
            if (answer.yes) { best = { q, act }; top = v; } else if (answer.value > -14 && act !== 'trade' && v > 1.4 && n.stock.money > 1.5) { const give = bribe(W, q, act); if (give) { best = { q, act, give }; top = v; } }
        }
    }
    if (best) { if (person(W, best.q)) mark(W, best.q); say(W, best.q, best.act, { give: best.give }); return; }
    if (random(mind) < .3) shun(W); else aid(W);
}
// Those who have more than they need help friends at war, or win over somebody who matters to them.
function aid(W) {
    const { state, p, n, mind } = W, day = n.made?.money || 0; if (n.stock.money < 4 + day * 30 || (mind.aided || 0) > W.t) return; const near = neighboursOf(state, p);
    const q = most(state.nations.filter(v => v.alive && v.i !== p && !atWar(state, p, v.i) && opinionOf(state, p, v.i) > 0), v => { const foes = foesOf(state, v.i), friend = has(state, p, v.i, 'ally'), bad = foes.filter(f => opinionOf(state, p, f) < -15 && !has(state, p, f, 'ally')).length; return (foes.length && (friend || bad) ? 2 + (friend ? 1 : 0) + min(2, bad) : 0) + (near.includes(v.i) ? .5 : 0) + (v.stock.money < 1 ? .8 : v.stock.money > 20 ? -2 : 0) + random(mind) - (opinionOf(state, v.i, p) > 75 ? 1 : 0); }); if (!q) return;
    mind.aided = W.t + days(45 + 45 * random(mind)); const war = foesOf(state, q.i).length > 0; say(W, q.i, 'gift', { give: { money: round(min(n.stock.money * .12, day * (war ? 9 : 3), .5 + wage(state, q.i) * (war ? 60 : 25)) * 10) / 10, ...(war && n.stock.steel > 80 ? { steel: 25 } : {}) } });
}
// How much money would change their mind, if we can spare it.
function bribe(W, q, act, against) { const can = W.n.stock.money * .4; for (const k of [.25, .5, 1]) { const give = { money: round(can * k * 10) / 10 }; if (give.money >= .1 && ask(W.state, W.p, q, act, give, null, against).yes) return give; } return null; }
// Something we lack against something they lack. This is what a person hears from other countries when there is nothing greater to talk about.
function deal(W) {
    const { state, p, n } = W, me = state.me, N = W.need; if (me < 0 || me === p || !state.nations[me]?.alive || !person(W, me) || quiet(W, me, 45) || askedAgo(W, me, 'deal') < 200 || atWar(state, p, me) || opinionOf(state, p, me) < -8 || W.t < days(30)) return false;
    const other = state.nations[me], lack = TRADED.find(r => N[r].have < N[r].want * .9 && N[r].own < 0 && other.stock[r] > 60), over = TRADED.find(r => N[r].have > N[r].want * 1.5 + 20 && other.stock[r] < 30 && (other.net?.[r] || 0) < 0); let give, want;
    if (lack && n.stock.money > 2) { const k = min(60, round(other.stock[lack] * .25)); want = { [lack]: k }; give = { money: round(k * price(state, lack).now * 1.35 * 10) / 10 }; if (give.money > n.stock.money * .6) return false; }
    else if (over) { const k = round(min(50, N[over].have * .3)); give = { [over]: k }; want = { money: round(k * price(state, over).now * .8 * 10) / 10 }; if (want.money > other.stock.money * .5) return false; } else return false;
    if (!((give.money || want.money) > .2)) return false; mark(W, me); return say(W, me, 'deal', { give, want }).ok;
}
// Sanctions against those it can't stand, and an end to them when that has passed.
function shun(W) {
    const { state, p } = W; for (const k in state.sanctions) { const [a, b] = k.split('-').map(Number); if (a === p && opinionOf(state, p, b) > -22 && state.t - state.sanctions[k] > days(90)) { say(W, b, 'lift'); return; } }
    if (!W.major) return; // Whoever attacks others earns them sooner.
    const wrong = q => state.talk.wars.some(w => w.sides[0][0] === q && !w.sides[0].includes(p)) ? 38 : 0, q = most(state.nations.filter(v => v.alive && v.i !== p && !state.sanctions[`${p}-${v.i}`] && !has(state, p, v.i, 'ally')), v => wrong(v.i) - opinionOf(state, p, v.i))?.i; if (q !== undefined && wrong(q) - opinionOf(state, p, q) > 62) say(W, q, 'sanction');
}
// Cities taken from an occupier go back to a friend they belong to.
function liberate(W) {
    const { state, p, world, mind } = W; if (W.cities.length < 2) return;
    for (const c of W.cities) { const q = world.cities[c.i].nation; if (q === p || !state.nations[q].alive || mind.goals.includes(c.i) || c.by >= 0 || atWar(state, p, q) || !(has(state, p, q, 'ally') || W.foes.some(e => atWar(state, q, e)))) continue; say(W, q, 'gift', { give: { cities: [c.i] } }); return; }
}

// ---- Calling for help in a war
function plead(W) {
    const { state, p, mind, t } = W; if (mind.pleaded > t) return; mind.pleaded = t + days(14 + 12 * random(mind));
    for (const w of warsOf(state, p)) {
        const s = w.sides[0].includes(p) ? 0 : 1, foe = w.sides[1 - s][0]; if (w.sides[s][0] !== p || !atWar(state, p, foe) || tide(state, w, p) > 25) continue;
        // Allies first, then whoever has a quarrel with the same enemy.
        const list = state.nations.filter(q => q.alive && q.i !== p && !atWar(state, q.i, foe) && (has(state, p, q.i, 'ally') || opinionOf(state, q.i, foe) < -45) && askedAgo(W, q.i, 'join') > 120).sort((a, b) => forceOf(state, b.i) - forceOf(state, a.i)).slice(0, 5);
        for (const { i: q } of list) {
            if (person(W, q)) { if (quiet(W, q, 10) || opinionOf(state, p, q) <= 15) continue; mark(W, q); say(W, q, 'join', { against: foe, give: bribe(W, q, 'join', foe) }); return; }
            const a = ask(state, p, q, 'join', null, null, foe), give = !a.never && !a.yes && a.value > -16 && W.n.stock.money > 2 ? bribe(W, q, 'join', foe) : null; if (a.yes || give) { say(W, q, 'join', { against: foe, give }); return; }
        }
    }
}

// ---- Peace
function settle(W, w) {
    const { state, p, mind, t, n, world } = W, s = w.sides[0].includes(p) ? 0 : 1, chief = w.sides[s][0] === p, foe = w.sides[1 - s][0], old = (t - w.t) / days(1), v = tide(state, w, p), own = world.nations[p].cities; if (old < 25 || !atWar(state, p, foe)) return false;
    // What it came for is in its hands, or what it had to defend is safe.
    const won = mind.goals.length ? mind.goals.every(g => state.cities[g].owner === p) : own.every(c => state.cities[c].owner === p) && old > 60; state.talk.full[p] = won && (s === 0 || v > -10) ? 1 : 0;
    if ((mind.offered?.[foe] || 0) > t || !chief && v > -35 && old < 260) return false;
    const mood = ask(state, foe, p, 'peace').value; if (mood < 0) return false; (mind.offered ||= {})[foe] = t + days(person(W, foe) ? 45 : 12);
    // From the best it could hope for down to the worst it would bear.
    const terms = [], worthOf = (a, b) => cityWorth(state, a) - cityWorth(state, b), back = W.cities.map(c => c.i).filter(c => world.cities[c].nation === foe && (!mind.goals.includes(c) || mood > 35)).sort(worthOf), mine = own.filter(c => state.cities[c].owner === foe), money = round(min(state.nations[foe].stock.money * .4, wage(state, foe) * 25) * 10) / 10, pay = round(n.stock.money * .35 * 10) / 10;
    if (v > 12 && mine.length) terms.push({ want: { cities: mine.slice(0, 2) } }); if (v > 18 && money > .3) terms.push({ want: { money } }); terms.push({});
    if (mood > 14 || v < -12) { if (pay > .2) terms.push({ give: { money: pay } }); if (back.length) terms.push({ give: { cities: back.slice(0, 1) } }); if (back.length > 1) terms.push({ give: { cities: back } }); }
    if (v < -45 && W.cities.length > 2) { const edge = W.cities.map(c => c.i).filter(c => !world.cities[c].capital && W.touch[c].some(o => state.cities[o].owner === foe)).sort(worthOf)[0]; if (edge !== undefined) terms.push({ give: { cities: [edge], money: round(n.stock.money * .2 * 10) / 10 } }); }
    if (person(W, foe)) { if (quiet(W, foe, 6) || !chief && !W.major) return false; mark(W, foe); say(W, foe, 'peace', v > 18 ? terms[0] : mood > 25 && v < -12 ? terms[terms.length - 1] : {}); return true; }
    for (const q of terms) if (ask(state, p, foe, 'peace', q.give || null, q.want || null).yes) { const did = say(W, foe, 'peace', q); if (did.yes) { mind.goals = []; calm(W, 200 + 200 * random(mind)); } return !!did.yes; }
    return false;
}

// ---- Daring a war
// What stands against whoever attacks q: its own forces, and those of its friends, as far as they are likely to come.
export function against(W, q) {
    const { state, p } = W; let s = forceOf(state, q), nukes = nukesOf(state, q) ? 1 : 0;
    for (const r of alliesOf(state, q)) { if (r === p || has(state, r, p, 'ally')) continue; const d = min(apart(state, r, p), apart(state, r, q)), come = opinionOf(state, r, q) > 15 ? .85 : .35; s += forceOf(state, r) * come * (d < 12 ? .8 : d < 45 ? .5 : .3); if (nukesOf(state, r) && come > .5) nukes = max(nukes, .6); }
    return { force: s, nukes };
}
// What could be sent abroad while the neighbours are watched, and what others already keep busy.
export function abroad(W, q) {
    const { state, p } = W, all = forceOf(state, p); let home = 0, help = 0; for (const r of neighboursOf(state, p)) if (r !== q && !has(state, p, r, 'ally') && opinionOf(state, p, r) < -10) home = max(home, forceOf(state, r) * .3);
    for (const f of foesOf(state, q)) if (f !== p) help += forceOf(state, f) * .4; return all * .8 - min(home, all * .4) + help;
}
// The odds, and the odds it wants to see first. Nuclear weapons on the other side weigh heavily, less so on both.
function dare(W, q, ease = 1) { const { state, p } = W, { force, nukes } = against(W, q); return { odds: (abroad(W, q) + .5) / (force + .8), need: W.kind.dare / W.level.nerve * (1.5 - .5 * mood(state, p, q)) * (1 + nukes * (nukesOf(state, p) ? .5 : 1.4)) * ease }; }
function consider(W) {
    const { state, p, mind, t, kind, level, world, rich, n } = W; if (mind.dared > t || W.foes.length > (kind.greed > 1 ? 1 : 0)) return; mind.dared = t + days((W.major ? 26 : 60) * (.7 + .6 * random(mind)));
    if (n.weary > 45 || n.short?.food > .1 || W.land.length < (W.major ? 4 : 2) || state.talk.wars.length > 9) return;
    const borders = new Set(neighboursOf(state, p)), near = new Set(borders), ships = W.sea.length > 1 && rich > .15; if (ships) for (const v of state.nations) if (v.alive && v.i !== p && opinionOf(state, p, v.i) < -18 && apart(state, p, v.i) < 40) near.add(v.i); if (state.talk.nuke >= 0) near.add(state.talk.nuke);
    let best = null, top = 35;
    for (const q of near) {
        if (q === p || !state.nations[q].alive || has(state, p, q, 'ally') || truce(state, p, q) || atWar(state, p, q)) continue; const op = opinionOf(state, p, q); if (op > 12 + kind.greed * 8) continue;
        const lost = world.nations[p].cities.filter(c => state.cities[c].owner === q), goal = goalAgainst(W, q, lost); if (goal === null) continue;
        const { odds, need } = dare(W, q, (lost.length ? .75 : 1) * (has(state, p, q, 'calm') ? 1.5 : 1)); if (odds < need) continue;
        // Greed alone is seldom reason enough; it takes bad blood as well.
        const v = ((lost.length ? 34 : 0) - op * .55 + kind.greed * min(36, cityWorth(state, goal)) * .7 * level.nerve * clamp((8 - op) / 36, .05, 1.3) + min(10, log2(odds / need) * 8) + (state.talk.nuke === q ? 25 : 0) - (person(W, q) ? state.level === 'calm' ? 40 : 4 : 0) - n.weary * .4 - (has(state, p, q, 'trade') ? 8 : 0) - 9 * (mind.begun || 0) - (borders.has(q) ? 0 : 9) - (state.tension > 55 ? 8 : 0)) * mood(state, p, q);
        if (v > top) { top = v; best = { q, goal }; }
    }
    // Even then, most days nobody dares, and those who have fought already less than others.
    if (!best || random(mind) > clamp((top - 32) / 60, .08, .55) * level.nerve) return;
    if (has(state, p, best.q, 'calm')) { say(W, best.q, 'end', { what: 'calm' }); mind.dared = t + days(31); return; }
    mind.plan = { foe: best.q, city: best.goal, t, stage: 'mass', talk: random(mind) < (kind.greed > 1 ? .5 : .75) }; mind.goals = [best.goal]; state.talk.eyes[p] = best.q;
    const land = W.touch[best.goal].some(i => state.cities[i].owner === p), from = most(W.cities.filter(c => (land ? W.touch[best.goal].includes(c.i) : world.cities[c.i].coast)), c => -far(c, state.cities[best.goal])) || W.cities[0]; mind.fronts = [{ foe: best.q, city: best.goal, stage: from.i, sea: !land, phase: 'mass', t, ids: [], fails: 0 }];
}
// How much it itches in this game: no two games see the same wars.
const mood = (state, p, q) => { const h = { rng: Math.imul((state.seed | 0) ^ p * 7919 ^ q * 104729, 2654435761) | 0 }; random(h); random(h); return .4 + .95 * random(h); };
// The city it would want from them: one of its own, or the best it could reach that isn't the heart of the country.
function goalAgainst(W, q, lost) {
    const { state, p, world, touch } = W; if (lost.length) return most(lost, c => cityWorth(state, c)); const all = citiesOf(state, q), whole = W.kind.greed > 1 && mood(state, p, q) > .95 || opinionOf(state, p, q) < -52; if (all.length < 2 && !whole) return null;       // few would wipe a country off the map
    const list = all.filter(c => (touch[c].some(i => state.cities[i].owner === p) || world.cities[c].coast && W.sea.length > 1) && (!world.cities[c].capital || all.length < 3 && mightOf(state, q) < mightOf(state, p) * .3)); if (!list.length) return null;
    return most(list, c => cityWorth(state, c) + total(world.sites, s => (s.city === c ? 6 * (s.rich || 1) : 0)) - min(...W.cities.map(o => far(o, state.cities[c]))) * .8);
}
// It lets go of the idea, for so many days.
function calm(W, rest) { const { state, p, mind, t } = W; mind.plan = null; state.talk.eyes[p] = -1; mind.dared = t + days(rest); if (!W.war) { mind.fronts = []; mind.goals = []; } }
// From plan to war: forces gather where everybody can see them, then come the words, then the war. If the odds are gone by then, it is called off.
function warpath(W) {
    const { state, p, mind, t, world } = W, plan = mind.plan, q = plan.foe, off = rest => calm(W, rest * (.8 + .5 * random(mind))); if (atWar(state, p, q)) { mind.plan = null; state.talk.eyes[p] = -1; return; }
    if (!state.nations[q].alive || state.cities[plan.city].owner !== q || has(state, p, q, 'ally') || has(state, p, q, 'calm') || truce(state, p, q)) return off(120);
    const { odds, need } = dare(W, q, .72), old = (t - plan.t) / days(1), claim = state.talk.claims[`${p}-${q}`]; if (odds < need || W.foes.length > 1 && !claim) return off(150);
    const f = mind.fronts.find(o => o.city === plan.city), here = f && f.ids.length > 1 ? (f.here || 0) / (f.need || 1) : 0;
    if (plan.stage === 'mass') {
        if (old < 18 || here < .8 && old < 70) return; if (here < .6) return off(120); if (!plan.talk || claim) { plan.stage = 'war'; return; }
        const said = say(W, q, 'demand', { want: { cities: [plan.city] } }); if (person(W, q)) mark(W, q); if (said.yes) return off(320); plan.stage = said.waits ? 'said' : 'war'; plan.t = t; return;
    }
    if (plan.stage === 'said') { if (state.offers.some(o => o.from === p && o.to === q && o.act === 'demand')) return; plan.stage = 'war'; plan.t = t; return; }
    if (old < 3) return; if (!say(W, q, 'war').ok) return off(120); mind.plan = null; state.talk.eyes[p] = -1; mind.goals = goalsAt(W, q, plan.city, world); mind.begun = (mind.begun || 0) + 1; mind.dared = t + days(110 + 130 * random(mind));
}
// Once at war, how much is enough: the ambitious want two or three cities, the others what they came for.
function goalsAt(W, q, city, world) { const { state, kind, touch } = W, near = touch[city].filter(c => state.cities[c].owner === q && !world.cities[c].capital).sort((a, b) => cityWorth(state, b) - cityWorth(state, a)), left = citiesOf(state, q).length - (kind.greed > 1 ? 1 : 2); return [city, ...near.slice(0, max(0, min(left, kind.greed > 1 ? 2 : kind.greed > .7 ? 1 : 0)))]; }
