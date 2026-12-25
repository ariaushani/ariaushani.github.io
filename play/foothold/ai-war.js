// The army: where it waits, what it guards, when it goes and against what, and when it has had enough.
import { BEACON_HOLD, BUILDINGS, LINES, MAX_POP, RALLY, TICK, UNITS, at } from './data.js';
import { clamp, random } from './util.js';
import { find, seen, unitStats } from './sim.js';
import { crowd, odds } from './ai-odds.js';
import { LINE, SHALLOW, beaconOf, far, front, guns, mid, minutes, nearTo, remembered, townOf } from './ai-sight.js';

const HOLD = 14;                               // tiles round the middle of an army that count as being with it
const ids = units => units.map(u => u.id);
const popOf = units => units.reduce((s, u) => s + UNITS[u.line].pop + (u.line === 'commander' ? 2 : 0), 0);
const centre = units => { let x = 0, z = 0; for (const u of units) { x += u.x; z += u.z; } return { x: x / units.length, z: z / units.length }; };
const armed = u => u.line !== 'worker';
const send = (W, units, x, z, how = 'charge', more = false) => units.length > 0 && W.order({ do: how, ids: ids(units), x, z, more });

// ---- Where the army stands when it has nothing to do: open ground before the town the trouble is nearest to.
function post(W) {
    const { state, brain, t, me } = W, { size } = state;
    if (brain.post && t - brain.post.t < 45 * TICK) return brain.post;
    const f = front(W), foe = { x: W.home.x + f.x * f.d, z: W.home.z + f.z * f.d }, towns = (W.by.beacon.length ? W.by.beacon : W.up('hearth')).map(mid);
    const town = towns.sort((a, b) => far(a, foe.x, foe.z) - far(b, foe.x, foe.z))[0] || W.home, d = far(town, foe.x, foe.z) || 1;
    const cx = town.x + (foe.x - town.x) / d * 9, cz = town.z + (foe.z - town.z) / d * 9;
    let best = town, least = Infinity;
    for (let j = -8; j <= 8; j += 2) for (let i = -8; i <= 8; i += 2) {
        const x = Math.floor(cx + i), z = Math.floor(cz + j);
        // Not under their windows either, or the two armies wear each other down for nothing.
        let shut = Math.abs(i) * .5 + Math.abs(j) * .5 + (W.theirs.some(b => nearTo(b, x, z) < 12) ? 40 : 0) + far(town, x, z) * .1;
        for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
            const a = x + u, b = z + v, c = b * size + a, open = a > 0 && b > 0 && a < size - 1 && b < size - 1 && me.sight[c] && state.map.ground[c] < SHALLOW && !state.taken[c];
            if (!open) shut += u || v ? 1 : 12;
        }
        if (shut < least) { least = shut; best = { x: x + .5, z: z + .5 }; }
    }
    brain.post = { x: best.x, z: best.z, t };
    for (const type of ['barracks', 'yard', 'foundry', 'airfield']) for (const b of W.up(type)) if (!b.rally || far(b.rally, best.x, best.z) > 2) W.order({ do: 'rally', id: b.id, x: best.x, z: best.z });
    return brain.post;
}

// ---- Who to go for
function rivalOf(W) {
    const { state, brain, me, home } = W, light = beaconOf(W);
    if (light) return light.p;
    let best = -1, most = -Infinity;
    for (const q of state.players) {
        if (q.i === W.p || !q.alive) continue;
        const town = townOf(W, q.i);
        if (!town) continue;
        // Near, weaker, further behind, and with a score to settle; and no changing one's mind without a reason.
        const known = remembered(W, q.i).reduce((a, b) => a + b, 0), old = brain.taste[q.i] + (q.i === brain.foe ? 9 : 0) + (W.theirs.some(b => b.p === q.i) ? 8 : 0);
        const score = old - far(home, town.x, town.z) * .3 + brain.grudge[q.i] * 1.5 + (me.age - q.age) * 6 - known * .3;
        if (score > most) { most = score; best = q.i; }
    }
    return best;
}
const PRIZE = { beacon: 900, hearth: 26, airfield: 15, foundry: 14, yard: 12, barracks: 12, library: 11, depot: 12, farm: 11, market: 8, tower: 8, house: 7 };
// The building worth going for: a weak spot for a small band, the Hearth for an army that can bring it down.
function aim(W, p, units, from) {
    const siege = units.filter(u => u.line === 'siege').length, strong = siege >= 2 || popOf(units) > 26 || W.me.age > 2;
    let best = null, most = -Infinity;
    for (const b of W.theirs) {
        if (b.p !== p) continue;
        const c = mid(b), g = guns(W, c.x, c.z, p, 1), near = remembered(W, p, c.x, c.z, 12).reduce((a, n) => a + n, 0);
        const score = PRIZE[b.type] + (b.type === 'hearth' ? strong ? 22 : -10 : 0) - g.n * (strong ? 2.5 : 8) - near * (strong ? .3 : 1.1) - far(from, c.x, c.z) * .28 - (b.done < 1 && seen(W.state, W.p, b) === 2 ? 3 : 0);
        if (score > most || (score === most && b.id < best.id)) { most = score; best = b; }
    }
    if (best) { const c = mid(best); return { id: best.id, p, x: c.x, z: c.z }; }
    const town = townOf(W, p);
    return town ? { id: 0, p, x: town.x, z: town.z } : null;
}

// ---- Keeping the town
// Send enough to be sure of it, the nearest first; if it takes everybody, everybody goes.
function defend(W, free) {
    const { brain, t, me, state } = W, a = brain.alarm;
    if (!a || t - a.t > 3 * TICK || !free.length) return false;
    const foeAge = state.players[a.p].age, order = free.slice().sort((u, v) => far(a, u.x, u.z) - far(a, v.x, v.z) || u.id - v.id), help = { n: 0, tower: 0, hearth: 0, hp: 0 }, pick = [];
    let sum = 0;
    for (const u of order) { pick.push(u); if (pick.length % 3 === 0 && (sum = odds(crowd(pick), me.age, a.crowd, foeAge, help)) > 2.2) break; }
    sum = odds(crowd(pick), me.age, a.crowd, foeAge, help);
    const covered = W.mine.some(b => b.done >= 1 && BUILDINGS[b.type].hit && nearTo(b, a.x, a.z) < 7);
    // Hopelessly few: fall back on the guns of the Hearth and wait for the rest.
    const spot = sum > (covered ? .45 : .7) || a.hearth ? a : W.home, stand = pick.filter(u => !(u.target && far(u, spot.x, spot.z) < 9));
    if (stand.length && !(brain.stand && t - brain.stand.t < 2.5 * TICK && far(brain.stand, spot.x, spot.z) < 3 && stand.every(u => u.task))) { send(W, stand, spot.x, spot.z); brain.stand = { x: spot.x, z: spot.z, t }; }
    return true;
}

// ---- Attacks
const HASTE = 420;                             // seconds into the game before waiting makes anybody any less choosy
function launch(W, free) {
    const { brain, t, me, state, skill, level } = W, light = beaconOf(W), well = free.filter(u => u.hp > u.max * .55), escort = popOf(well.filter(u => u.line !== 'siege'));
    // Guns can't look after themselves: no more of them go than the rest can cover.
    let rams = 0;
    const fit = well.filter(u => u.line !== 'siege' || ++rams <= Math.max(1, Math.floor(escort / 5))), size = popOf(fit), full = size >= (MAX_POP - W.goal) * level.army * .8;
    // Just beaten them at our own gates? Then go before they have made good their losses. Otherwise in our own time; and as an army that waits for ever wins
    // nothing, the later it gets the less will do; but nobody loses patience early on, when one lost army decides the war.
    const after = brain.tide > 5 && brain.tide > size * .25, late = t < brain.nextWave ? -1 : Math.max(0, t / TICK - Math.max(brain.nextWave / TICK, HASTE)), enough = brain.waveSize * (after ? .6 : clamp(1.2 - late / 400, .35, 1));
    // With a Beacon of our own to guard, everybody stays by it.
    if (!fit.length || (!light && (W.by.beacon.length || (late < 0 && !after && !full) || (size < enough && !full)))) return;
    const p = rivalOf(W);
    if (p < 0) return;
    const goal = aim(W, p, fit, brain.post);
    if (!goal) return;
    const chance = odds(crowd(fit), me.age, reckon(W, p), state.players[p].age, guns(W, goal.x, goal.z, p, 1));
    if (light) {
        // It must go out in time, but not by sending them off in threes: gather for as long as can be.
        const burns = light.done < 1 ? (1 - light.done) * BUILDINGS.beacon.time + BEACON_HOLD : BEACON_HOLD - (t - state.players[p].beacon) / TICK, walk = far(brain.post, goal.x, goal.z) / (at(UNITS.siege.speed, me.age) || 1.5);
        if (chance < 1.3 && burns > walk + 45) return;
    } else if (!after) {
        // Have a look at them first, and don't walk into what is known to be stronger.
        const spot = brain.spots.find(s => s.p === p);
        if (skill.dare && late < 45 && !(spot && t - spot.seen < 80 * TICK)) { spy(W, spot); return; }
        if (chance < skill.dare * (full ? .5 : clamp(1.15 - late / 400, 0, 1))) return;
    }
    brain.foe = p;
    brain.wave = { ids: ids(fit), goal, stage: 'go', t, n: size, low: 0, held: t, best: 999, bestAt: t, more: t, stuck: 0 };
    send(W, fit, goal.x, goal.z);
}
// Send somebody to look at a rival before the army goes, or turn whoever is out already that way.
function spy({ brain, t }, spot) {
    if (spot) spot.due = true;
    if (!brain.scout) brain.scoutAt = 0; else if (!brain.scout.goal?.spy) brain.scout.until = t;
}
// How strong a rival must be by now: those we have met, and if that is few for the time of day, as many more as any people of sense would have. A fresh look at
// them leaves less to guess.
function reckon(W, p) {
    const { brain, t, skill } = W, met = remembered(W, p), n = met.reduce((s, k, i) => s + k * UNITS[LINES[i]].pop, 0), fresh = brain.spots.some(s => s.p === p && t - s.seen < 100 * TICK);
    const more = Math.max(0, Math.min(minutes(t) - 2.4, 14) * skill.guess * (fresh ? .5 : 1) - n);
    met[LINE.foot] += more / 2; met[LINE.bow] += more / 2;
    return met;
}
function call(W, stage) { const w = W.brain.wave; w.stage = stage; w.t = W.t; w.low = 0; }
function retreat(W, units) {
    const { t, leader, me } = W, to = post(W);
    send(W, units, to.x, to.z, 'move');
    call(W, 'back');
    if (leader && me.rallyAt <= t && units.includes(leader)) W.order({ do: 'cheer', id: leader.id });
    rest(W);
}
// When the next attack may go, and how big it has to be.
function rest(W) {
    const { brain, skill, mood, t, level } = W, full = (MAX_POP - W.goal) * level.army * .75;
    brain.nextWave = t + Math.round(skill.rest * mood.first * (.75 + random(brain) * .5) * TICK);
    brain.waveSize = Math.min(full, Math.round(brain.waveSize * 1.2 + 4));
}
function lead(W) {
    const { state, brain, t, me, skill, foes } = W, w = brain.wave, units = w.ids.map(id => find(state, id)).filter(u => u && u.hp > 0 && !u.drive);
    w.ids = ids(units);
    if (!units.length) { brain.wave = null; rest(W); return; }
    const c = centre(units), here = units.filter(u => far(c, u.x, u.z) < HOLD), body = here.length ? here : units, m = here.length ? centre(here) : c, { goal } = w, to = far(m, goal.x, goal.z);
    if (w.stage === 'back') {
        const p = post(W), late = t - w.t > 60 * TICK;
        if (far(m, p.x, p.z) < 9 || late) { brain.wave = null; return; }
        const lazy = units.filter(u => !u.task && far(u, p.x, p.z) > 9);
        if (lazy.length) send(W, lazy, p.x, p.z, 'move');
        return;
    }
    const foe = goal.p, close = foes.filter(u => armed(u) && units.some(v => far(u, v.x, v.z) < 9)), g = guns(W, m.x, m.z, -1, 1);
    const chance = odds(crowd(body), me.age, crowd(close), state.players[close[0]?.p ?? foe].age, g);
    const target = goal.id ? find(state, goal.id) : null, nearly = target && target.type !== 'house' && seen(state, W.p, target) === 2 && target.hp < target.max * .2 && to < 9;
    // Losing, and not about to win anyway? Then live to fight another day.
    w.low = close.length + g.n && chance < skill.flee * (beaconOf(W) ? .4 : 1) && !nearly ? w.low + 1 : 0;
    if (w.low > 1) { retreat(W, units); return; }

    if (w.stage === 'go') {
        if (to < w.best - 1) { w.best = to; w.bestAt = t; }
        if (close.length) w.bestAt = t;
        if (to < 11 || units.some(u => far(u, goal.x, goal.z) < 6.5)) { call(W, 'hit'); strike(W, units, m, close, target, chance); return; }
        // Wait for those behind before it gets serious.
        if (!close.length && units.length - here.length > units.length * .3 && t - w.held > 25 * TICK) {
            const first = here[0] || units[0];
            w.held = t;
            send(W, units, first.x, first.z, 'move');
            send(W, units, goal.x, goal.z, 'charge', true);
            return;
        }
        send(W, units.filter(u => !u.task && !u.target), goal.x, goal.z);
        // No nearer for half a minute: try something else, and after a few times leave it.
        if (t - w.bestAt > 30 * TICK) {
            w.bestAt = t; w.best = 999;
            if (++w.stuck > 2) { retreat(W, units); return; }
            w.goal = aim(W, foe, units, m) || goal;
            send(W, units, w.goal.x, w.goal.z);
        }
        return;
    }
    strike(W, units, m, close, target, chance);
}
// At the target: guns on the buildings, everybody else on whoever defends them, and then on the buildings too.
function strike(W, units, m, close, target, chance) {
    const { state, brain, t, theirs, foes, p, me, skill } = W, w = brain.wave, { goal } = w, left = theirs.some(b => b.p === goal.p), use = (who, id) => who.length > 0 && W.order({ do: 'use', ids: ids(who), id });
    // A goal without a building is only a place where somebody ought to live.
    const gone = goal.id ? !target || target.p === p : !close.length && me.sight[Math.floor(goal.z) * state.size + Math.floor(goal.x)] === 2 && !theirs.some(b => b.p === goal.p && nearTo(b, goal.x, goal.z) < 9);
    if (gone || (!goal.id && left)) {
        const next = aim(W, state.players[goal.p].alive ? goal.p : rivalOf(W), units, m);
        // Nothing left to knock down that we know of: go home, and let the scouts look for the rest.
        if (!next || (!next.id && gone && far(m, next.x, next.z) < 9)) { retreat(W, units); return; }
        w.goal = next; w.best = 999; w.bestAt = t;
        call(W, 'go');
        send(W, units, next.x, next.z);
        return;
    }
    const siege = units.filter(u => u.line === 'siege'), troops = units.filter(u => u.line !== 'siege'), danger = close.filter(u => far(m, u.x, u.z) < HOLD), onStone = u => state.buildings.some(b => b.id === u.target);
    // Siege: first what shoots at us, then what we came for.
    if (siege.length) {
        const s = centre(siege), gun = theirs.filter(b => BUILDINGS[b.type].hit && nearTo(b, s.x, s.z) < 11).sort((a, b) => nearTo(a, s.x, s.z) - nearTo(b, s.x, s.z) || a.id - b.id)[0], what = gun || target;
        if (what) use(siege.filter(u => u.task?.id !== what.id), what.id); else send(W, siege.filter(u => !u.task && !u.target), goal.x, goal.z);
    }
    if (danger.length) {
        const c = centre(danger), going = u => u.task?.kind === 'charge' && far(u.task, c.x, c.z) < 7;
        send(W, troops.filter(u => u.target ? u.task?.kind === 'attack' && u.target === u.task.id && onStone(u) : !going(u)), c.x, c.z);
        if (skill.aim) focus(W, troops, danger);
    } else {
        // Nobody to stop us: whoever is quick or can shoot goes after the workers, the rest help with the building.
        const hands = foes.filter(u => !armed(u) && far(m, u.x, u.z) < 13).sort((a, b) => far(m, a.x, a.z) - far(m, b.x, b.z) || a.id - b.id);
        const quick = u => hands.length > 0 && (u.line === 'fast' || u.line === 'air' || at(UNITS[u.line].range, me.age) > 0), rest = troops.filter(u => !quick(u));
        use(troops.filter(u => quick(u) && (!u.target || onStone(u))), hands[0]?.id);
        if (target) use(rest.filter(u => u.task?.id !== target.id && (!u.target || onStone(u))), target.id); else send(W, rest.filter(u => !u.task && !u.target), goal.x, goal.z);
    }
    // Going well? Then everybody who has been trained since joins in.
    if (chance > 1 && t - w.more > 20 * TICK && !brain.alarm) {
        const extra = W.army.filter(u => !w.ids.includes(u.id) && u.id !== brain.scout?.id && !brain.raid?.ids.includes(u.id) && !(brain.nurse && u === W.leader) && u.hp > u.max * .5);
        if (popOf(extra) >= 6) { w.more = t; w.ids.push(...ids(extra)); send(W, extra, goal.x, goal.z); }
    }
}
// Archers and guns pick one target together, the one that falls soonest for the harm it does.
function focus(W, troops, danger) {
    const { p, state } = W, bows = troops.filter(u => unitStats(state, p, u.line).range > 0 && u.line !== 'fast');
    if (bows.length < 3) return;
    const { range, hit } = unitStats(state, p, 'bow'), c = centre(bows), harm = u => at(UNITS[u.line].hit, state.players[u.p].age) || 1;
    const foe = danger.filter(u => far(c, u.x, u.z) < range + 2 && !UNITS[u.line].fly).sort((a, b) => a.hp / harm(a) - b.hp / harm(b) || a.id - b.id)[0];
    if (!foe) return;
    const able = bows.filter(u => u.target !== foe.id && far(u, foe.x, foe.z) < unitStats(state, p, u.line).range + .8).slice(0, Math.max(3, Math.ceil(foe.hp / hit) + 1));
    if (able.length) { W.order({ do: 'use', ids: ids(able), id: foe.id }); send(W, able, foe.x, foe.z, 'charge', true); }
}

// If the town can't hold without the army that is out, as many of them turn back as it takes, nearest first; unless they are about to finish the job. True if that is all of them.
function recall(W, free) {
    const { brain, state, t, me } = W, a = brain.alarm, w = brain.wave, target = find(state, w.goal.id), back = [];
    const units = w.ids.map(id => find(state, id)).filter(Boolean).sort((u, v) => far(a, u.x, u.z) - far(a, v.x, v.z) || u.id - v.id);
    const holds = () => odds(crowd([...free, ...back]), me.age, a.crowd, state.players[a.p].age), nearly = w.stage === 'hit' && target?.type === 'hearth' && seen(state, W.p, target) === 2 && target.hp < target.max * .5;
    if (t - a.since < 3 * TICK || a.n <= (a.hearth ? 2 : 6) || !units.length || nearly || far(units[0], a.x, a.z) > 60 || holds() > .8) return false;
    while (back.length < units.length && holds() < 1.6) back.push(...units.slice(back.length, back.length + 3));
    // Too few left to go on with? Then all of them come.
    if (popOf(units.slice(back.length)) < w.n * .5) back.splice(0, back.length, ...units);
    send(W, back, a.x, a.z);
    w.ids = ids(units.filter(u => !back.includes(u)));
    if (w.ids.length) return false;
    brain.wave = null;
    rest(W);
    return true;
}

export function war(W) {
    const { brain, army, leader } = W, away = new Set([...(brain.wave?.ids || []), ...(brain.raid?.ids || []), brain.scout?.id, brain.nurse && leader ? leader.id : 0]);
    const free = army.filter(u => !away.has(u.id) && !u.drive), p = post(W);
    const busy = defend(W, free);
    if (brain.wave) {
        if (brain.alarm && brain.wave.stage !== 'back' && recall(W, free)) return;
        lead(W);
    } else if (!busy) launch(W, free);
    if (busy) return;
    // Whoever is left stands together, out of the workers' way.
    const wave = brain.wave?.ids || [];
    send(W, free.filter(u => !u.task && !u.target && !wave.includes(u.id) && far(u, p.x, p.z) > 9), p.x, p.z);
}

// ---- The commander: too good to lose, and at its best with others round it
export function captain(W) {
    const { brain, leader: u, t, me, skill, foes, home } = W;
    if (!u) {
        // Lost: another one can wait until the army has been made good.
        if (brain.led) { brain.led = brain.nurse = false; brain.wait.leader = t + 60 * TICK; }
        return;
    }
    brain.led = true;
    const health = u.hp / u.max, close = foes.filter(v => armed(v) && far(u, v.x, v.z) < 9), goHome = () => W.order({ do: 'move', ids: [u.id], x: home.x, z: home.z });
    if (brain.nurse) {
        if (health > .85) brain.nurse = false; else if (!u.task && far(u, home.x, home.z) > 8) goHome();
    } else if (health < (brain.level === 'easy' ? .2 : .45) && t - u.hurtAt < 6 * TICK) {
        brain.nurse = true;
        if (brain.wave) brain.wave.ids = brain.wave.ids.filter(id => id !== u.id);
        goHome();
    }
    if (me.rallyAt > t || !close.length) return;
    const troops = W.army.filter(v => far(u, v.x, v.z) <= RALLY.reach && t - v.last < 2 * TICK);
    if (troops.length >= skill.rally && popOf(close) >= 3) W.order({ do: 'cheer', id: u.id });
}

// ---- Raids: a few quick ones after the people who feed the war
const PREY = { depot: 12, farm: 11, library: 9, market: 3, house: 4, hearth: 2 };
const strong = (W, x, z) => guns(W, x, z, -1, 1.5).n * 3 + remembered(W, -1, x, z, 11).reduce((s, n, i) => s + n * UNITS[LINES[i]].pop, 0);
function prey(W, from, not = 0) {
    let best = null, most = 2;
    for (const b of W.theirs) {
        if (!PREY[b.type] || b.id === not) continue;
        const c = mid(b), score = PREY[b.type] - strong(W, c.x, c.z) * 1.6 - far(from, c.x, c.z) * .06;
        if (score > most) { most = score; best = { id: b.id, x: c.x, z: c.z, p: b.p }; }
    }
    return best;
}
export function raid(W) {
    const { brain, t, me, state, skill, mood, foes } = W, r = brain.raid, home = brain.post || W.home;
    if (!r) {
        if (!(skill.raids || (mood.raids && brain.level !== 'easy')) || me.age < 1 || t < brain.nextRaid || brain.alarm) return;
        const of = line => W.army.filter(u => u.line === line && !brain.wave?.ids.includes(u.id) && u.id !== brain.scout?.id && u.hp > u.max * .7), wings = of('air');
        const band = (wings.length > 2 ? wings : of('fast')).slice(0, 6);
        // Not while they are most of what guards the town.
        if (band.length < 3 || popOf(W.army) < popOf(band) * 3) return;
        const goal = prey(W, home);
        brain.nextRaid = t + (goal ? 60 : 15) * TICK;
        if (!goal) return;
        brain.raid = { ids: ids(band), goal, t, hits: 0, stage: 'go' };
        send(W, band, goal.x, goal.z, 'move');
        return;
    }
    const band = r.ids.map(id => find(state, id)).filter(u => u && !u.drive), c = band.length ? centre(band) : home;
    r.ids = ids(band);
    if (!band.length || (r.stage === 'back' && (far(c, home.x, home.z) < 9 || t - r.t > 50 * TICK))) { brain.raid = null; brain.nextRaid = t + Math.round((45 + random(brain) * 60) * mood.first * TICK); return; }
    if (r.stage === 'back') return;
    const off = () => { r.stage = 'back'; r.t = t; send(W, band, home.x, home.z, 'move'); };
    const close = foes.filter(u => far(c, u.x, u.z) < 10), guard = close.filter(armed), hands = close.filter(u => !armed(u)).sort((a, b) => far(c, a.x, a.z) - far(c, b.x, b.z) || a.id - b.id), g = guns(W, c.x, c.z, -1, .5);
    const chance = odds(crowd(band), me.age, crowd(guard), state.players[guard[0]?.p ?? r.goal.p].age, g), health = band.reduce((s, u) => s + u.hp / u.max, 0) / band.length;
    if ((guard.length + g.n && chance < 1.15) || health < .45 || t - r.t > 80 * TICK || brain.alarm?.n > 5) return off();
    // Whoever stands in the way first, then the workers, two at a time.
    const prize = guard.length ? guard.slice(0, 1) : hands.slice(0, 2), after = guard.length ? guard : hands;
    if (prize.length) { band.filter(u => !after.some(v => v.id === u.target)).forEach((u, k) => W.order({ do: 'use', ids: [u.id], id: prize[k % prize.length].id })); return; }
    if (far(c, r.goal.x, r.goal.z) < 6) {
        const next = ++r.hits < 4 ? prey(W, c, r.goal.id) : null;
        if (!next || far(c, next.x, next.z) > 40) return off();
        r.goal = next;
        send(W, band, next.x, next.z, 'move');
    } else if (band.every(u => !u.task)) send(W, band, r.goal.x, r.goal.z, 'move');
}
