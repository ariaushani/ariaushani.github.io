// The home front: who gathers what, and what the savings go to.
import { AGES, BUILDINGS, GATHER, LINES, MAX_POP, RES, SWAP, TECHS, TICK, UNITS, at } from './data.js';
import { clamp, lerp } from './util.js';
import { ageReady, priceOf } from './sim.js';
import { gatherRate } from './sim-rules.js';
import { LINE, beaconOf, far, front, guns, mid, minutes, nearTo } from './ai-sight.js';
import { build, findSpot, place, raiseAt } from './ai-build.js';
import { crowd, match, odds } from './ai-odds.js';

const FROM = { food: 'berry', wood: 'tree', metal: 'ore', insight: 'crystal' }, SHOP = { food: 'farm', insight: 'library' }, YIELDS = Object.fromEntries(Object.entries(FROM).map(([r, k]) => [k, r]));
const CROWD = { tree: 2, berry: 4, ore: 4, crystal: 4 };      // workers one node keeps busy without queueing
const CLOSE = 6.5;                             // tiles between a node and a depot, beyond which the walk eats the work
const WALK = .82;                              // share of its time a worker with a depot close by spends gathering
const AHEAD = 60;                              // seconds of spending the gatherers are set to provide for
const FLOOR = { food: .12, wood: .1, metal: .05, insight: .02 };       // share of the workers that never leaves each

// ---- Where there is work
const jobOf = u => { const what = u.task?.kind === 'gather' ? u.task.what : u.task ? u.job?.what : null; return what ? GATHER[what].res : null; };
const unsafe = (W, x, z) => (W.brain.alarm && far(W.brain.alarm, x, z) < 9) || W.brain.fear.some(f => W.t - f.t < 25 * TICK && far(f, x, z) < 7) || guns(W, x, z, -1, 1).n > 0;
function fields(W) {
    const { state, me } = W, drops = W.mine.filter(b => BUILDINGS[b.type].takes), busy = new Map(), F = { busy };
    for (const u of W.workers) if (u.task?.kind === 'gather' && u.task.id) busy.set(u.task.id, (busy.get(u.task.id) || 0) + 1);
    for (const r of RES) F[r] = { nodes: [], room: 0, left: 0, shops: [] };
    const scary = W.brain.alarm || W.brain.fear.length || W.theirs.some(b => BUILDINGS[b.type].hit);
    for (const o of state.nodes) {
        const res = YIELDS[o.kind];
        if (!res || !me.sight[o.z * state.size + o.x]) continue;
        let d = 99, ready = false;
        for (const b of drops) { const e = nearTo(b, o.x + .5, o.z + .5); if (e < d) { d = e; ready = b.done >= 1; } }
        if (d > 15 || (scary && unsafe(W, o.x, o.z))) continue;
        if (d < 9) F[res].left += o.left;
        F[res].nodes.push({ o, d: ready ? d : d + 4 });
        if (d < CLOSE) F[res].room += CROWD[o.kind] * Math.min(1, o.left / 60);
    }
    for (const r in SHOP) for (const b of W.by[SHOP[r]]) { if (scary && unsafe(W, b.x + 1.5, b.z + 1.5)) continue; F[r].room += BUILDINGS[b.type].slots; if (b.done >= 1) F[r].shops.push(b); }
    return F;
}

// ---- Giving out work
function send(W, F, u, res) {
    let best = null, least = Infinity;
    for (const { o, d } of F[res].nodes) {
        const cost = d * 1.4 + (d > 9 ? 12 : 0) + far(u, o.x, o.z) * .35 + Math.max(0, (F.busy.get(o.id) || 0) - CROWD[o.kind] + 1) * 4 + (o.left < 12 ? 3 : 0);
        if (cost < least) { least = cost; best = o; }
    }
    for (const b of F[res].shops) {
        if ((F.busy.get(b.id) || 0) >= BUILDINGS[b.type].slots) continue;
        const cost = 2.5 + far(u, b.x + 1.5, b.z + 1.5) * .35;
        if (cost < least) { least = cost; best = b; }
    }
    if (!best || !W.order({ do: 'use', ids: [u.id], id: best.id }).ok) return false;
    F.busy.set(best.id, (F.busy.get(best.id) || 0) + 1);
    return true;
}
export function hands(W) {
    const { brain, t } = W, F = fields(W), free = [], have = {}, want = {};
    for (const id in brain.fled) if (brain.fled[id] <= t) delete brain.fled[id];
    for (const r of RES) have[r] = 0;
    const idle = [];
    for (const u of W.workers) {
        if (u.drive || u.id === brain.scout?.id || brain.fled[u.id] || u.task?.kind === 'build' || u.task?.kind === 'charge') continue;
        const r = jobOf(u);
        free.push(u);
        if (r) have[r]++; else if (!u.task || u.task.kind === 'follow') idle.push(u);
    }
    // Share them out by what is needed, but never more to one thing than there is room for; what is left over goes where there still is some.
    const n = free.length;
    let left = 0, open = 0;
    brain.ore = Math.round(F.metal.left);
    for (const r of RES) {
        want[r] = brain.split[r] * n;
        brain.lacks[r] = Math.round(clamp(want[r] - F[r].room, -9, 30) * 10) / 10;
        if (want[r] > F[r].room) { left += want[r] - F[r].room; want[r] = F[r].room; } else open += brain.split[r];
    }
    if (left > 0 && open > 0) for (const r of RES) if (want[r] < F[r].room) want[r] += left * brain.split[r] / open;
    for (const u of idle) {
        const order = RES.filter(r => F[r].room || F[r].nodes.length).sort((a, b) => (want[b] - have[b]) / (want[b] + 1) - (want[a] - have[a]) / (want[a] + 1));
        for (const r of order) if (send(W, F, u, r)) { have[r]++; break; }
    }
    if (t - brain.moved > 5 * TICK) {
        const over = RES.slice().sort((a, b) => have[b] - want[b] - have[a] + want[a])[0], under = RES.slice().sort((a, b) => want[b] - have[b] - want[a] + have[a])[0];
        const k = Math.min(have[over] - want[over], want[under] - have[under], Math.ceil(n / 7));
        if (k > .9) {
            brain.moved = t;
            const who = free.filter(u => jobOf(u) === over && u.task?.kind === 'gather').sort((a, b) => (a.carry?.n || 0) - (b.carry?.n || 0) || a.id - b.id).slice(0, Math.round(k));
            for (const u of who) if (!send(W, F, u, under)) break;
        }
    }
    // New workers walk straight to what is wanted most.
    const most = RES.filter(r => F[r].nodes.length).sort((a, b) => want[b] - have[b] - want[a] + have[a])[0], to = most && F[most].nodes.filter(e => e.d < CLOSE + 2).sort((a, b) => a.d - b.d)[0]?.o;
    if (to) for (const h of W.up('hearth')) if (h.rally?.id !== to.id && far(mid(h), to.x, to.z) < 16) W.order({ do: 'rally', id: h.id, x: to.x + .5, z: to.z + .5, target: to.id });
}
// Soldiers are among the workers. If enough of them standing together, with whatever army is near, would win, they down tools and fight. Otherwise they run, well
// past the Hearth, and stay away while it lasts.
export function flee(W) {
    const { brain, state, me, t, workers, home, army } = W, { size } = state;
    if (brain.fear.some(f => t - f.t > 40 * TICK)) brain.fear = brain.fear.filter(f => t - f.t <= 40 * TICK);
    for (const u of workers) if (t - u.hurtAt < 2 * TICK && !brain.fear.some(f => far(f, u.x, u.z) < 5)) brain.fear.push({ x: Math.round(u.x), z: Math.round(u.z), t });
    const foes = W.foes.filter(u => (u.line !== 'worker' || t - u.last < 2 * TICK) && W.mine.some(b => nearTo(b, u.x, u.z) < 12)), near = foes.length ? workers.filter(u => !u.drive && foes.some(v => far(u, v.x, v.z) < 7)) : [];
    if (!near.length) return;
    const by = foes.filter(v => near.some(u => far(u, v.x, v.z) < 9)), c = { x: by.reduce((s, u) => s + u.x, 0) / by.length, z: by.reduce((s, u) => s + u.z, 0) / by.length };
    const theirs = crowd(by), age = state.players[by[0].p].age, chance = who => odds(crowd(who), me.age, theirs, age);
    const friends = army.filter(u => far(c, u.x, u.z) < 11 && u.id !== brain.scout?.id);
    if (chance(friends) > 1.3) return;
    if (brain.level !== 'easy' && by.some(v => !UNITS[v.line].fly)) {
        const able = workers.filter(u => far(c, u.x, u.z) < 10 && u.hp > u.max * .5 && !u.drive).sort((a, b) => far(c, a.x, a.z) - far(c, b.x, b.z) || a.id - b.id), who = [...friends];
        // Those who are at it already don't lose heart as quickly.
        const enough = able.some(u => u.task?.kind === 'charge') ? 1.1 : 1.6;
        let k = 0;
        while (k < able.length && chance(who) < 2) { who.push(...able.slice(k, k + 3)); k += 3; }
        if (chance(who) > enough) { const call = who.filter(u => u.line === 'worker' && u.task?.kind !== 'charge'); if (call.length) W.order({ do: 'charge', ids: call.map(u => u.id), x: c.x, z: c.z }); return; }
    }
    const refuge = W.up('hearth').map(mid).sort((a, b) => far(c, b.x, b.z) - far(c, a.x, a.z))[0] || home, d = far(refuge, c.x, c.z) || 1, run = near.filter(u => !(brain.fled[u.id] > t + 3 * TICK));
    if (!run.length) return;
    W.order({ do: 'move', ids: run.map(u => u.id), x: clamp(refuge.x + (refuge.x - c.x) / d * 20, 3, size - 3), z: clamp(refuge.z + (refuge.z - c.z) / d * 20, 3, size - 3) });
    for (const u of run) brain.fled[u.id] = t + 14 * TICK;
}

// ---- What to spend on
const waiting = b => b.queue.reduce((s, q) => s + q.need - q.t, 0);
const soonest = list => list.slice().sort((a, b) => waiting(a) - waiting(b))[0];
const queued = (W, kind, id) => W.mine.reduce((s, b) => s + b.queue.filter(q => q.kind === kind && (id === undefined || q.id === id)).length, 0);
const popOf = units => units.reduce((s, u) => s + UNITS[u.line].pop, 0);
const comingArmy = W => W.mine.reduce((s, b) => s + b.queue.reduce((n, q) => n + (q.kind === 'unit' && q.id !== 'worker' ? UNITS[q.id].pop : 0), 0), 0);
// Soldiers there should be by now, counted by the room they take: enough to hold the town, and a full wave when it is time to send one.
const PUSH = 1.25;                             // how far beyond its guard it goes for the sake of an attack
const guardOf = (W, ahead = 0) => {
    const { brain, t, skill } = W, m = minutes(t) + ahead / 60, hold = clamp((m - 2.4) * skill.guard, 0, skill.wave * 3.5);
    // In the Stone Age only those who mean to strike first keep more than a watch.
    if (W.me.age === 0 && !brain.alarm && brain.temper !== 'raider') return Math.min(hold, 4);
    const due = clamp(1 - (brain.nextWave - t - ahead * TICK) / (120 * TICK), 0, 1);
    return Math.max(hold, Math.min(brain.waveSize * due, hold * PUSH + 3), brain.alarm ? brain.alarm.n * 1.5 + 2 : 0);
};
const armyCap = W => (MAX_POP - W.goal) * W.level.army * [.3, .5, .75, 1, 1][W.me.age];
const MAKERS = ['barracks', 'yard', 'foundry', 'airfield'];

// Everything it would like, most pressing first. `soon` is how strongly a wish steers the gatherers; those marked `later` do only that.
function wishes(W) {
    const { state, p, me, brain, by, up, mood, skill, level, t, workers } = W, { age } = me, { lacks } = brain, m = minutes(t), list = [], early = age === 0;
    const add = (key, cost, go, soon = 1) => { if (!(brain.wait[key] > t)) list.push({ key, cost, go, soon }); }, later = (cost, soon = 1) => list.push({ cost, soon, later: true });
    const rising = type => by[type].filter(b => b.done < 1).length, costOf = type => priceOf(state, p, 'building', type), raise = (type, soon = 1) => add(type, costOf(type), () => build(W, type), soon);
    const hearths = up('hearth'), makers = MAKERS.flatMap(up), ready = ageReady(state, p), ageing = queued(W, 'age') > 0, people = workers.length + queued(W, 'unit', 'worker');
    // Only so many building sites at a time, or there is nobody left to pay for them.
    const spare = W.mine.filter(b => b.done < 1).length < 1 + workers.length / 8;
    const light = beaconOf(W), army = popOf(W.army) + comingArmy(W), cap = armyCap(W), guard = light || by.beacon.length ? cap : guardOf(W);
    const soldiers = () => { for (const { b, line } of recruit(W, army)) add('train ' + b.id, priceOf(state, p, 'unit', line), () => W.order({ do: 'train', id: b.id, line, n: 1 }).ok); };

    // Room to live, before anybody has to wait for it.
    const planned = rising('house') * BUILDINGS.house.pop + rising('hearth') * BUILDINGS.hearth.pop;
    if (me.cap + planned < MAX_POP && me.cap + planned - me.pop - me.coming < 2 + hearths.length + makers.length * (early ? 1 : 2.2) && rising('house') < 3) raise('house', 1.5);
    // Homes for those on their way, and fields as the berries run out, come up all the time.
    if (me.cap < MAX_POP) later(costOf('house'), .6 + .25 * makers.length);
    if (people < W.goal || lacks.food > -3) later(costOf('farm'), people < 10 ? .5 : 1.2);
    if ((brain.alarm || light) && army < guard && people) soldiers();
    // Soldiers wanted soon have to be paid for by somebody's work now.
    const missing = Math.min(cap, guardOf(W, 50)) - army;
    if (missing > 0 && makers.length) LINES.forEach((line, i) => {
        if (!brain.mix[i]) return;
        const one = at(UNITS[line].cost, age), k = missing * brain.mix[i] / UNITS[line].pop;
        later(Object.fromEntries(Object.entries(one).map(([r, v]) => [r, v * k])));
    });
    for (const h of hearths) {
        if (people >= W.goal || waiting(h) >= (level.think + 1.5) * TICK || (ageing && h.queue.length)) continue;
        const key = 'worker ' + h.id;
        add(key, priceOf(state, p, 'unit', 'worker'), () => { brain.wait[key] = t + skill.dawdle * TICK; return W.order({ do: 'train', id: h.id, line: 'worker', n: 1 }).ok; });
    }
    if (people < W.goal) later({ food: at(UNITS.worker.cost, age).food * AHEAD / UNITS.worker.time * hearths.length }, .9);

    // The first things any people needs: somewhere to bring wood, then somebody to stand guard, then food that lasts.
    if (!by.depot.length && workers.length >= 6) add('depot', costOf('depot'), () => outpost(W, 'wood'));
    if (early && by.depot.length && !by.barracks.length && people >= (brain.temper === 'raider' ? 9 : 12)) raise('barracks');
    if ((spare && lacks.food > .5 && rising('farm') < (early ? 1 : 2)) || (early && !by.farm.length && people >= 14)) raise('farm');
    if (spare && by.depot.length && !rising('depot')) for (const [r, least] of [['wood', 1], ['metal', .8], ['insight', 2]]) if (lacks[r] > least) add('depot ' + r, costOf('depot'), () => outpost(W, r));
    if (!early && (lacks.insight > 1 || !by.library.length) && !rising('library') && by.library.length < 1 + age) raise('library');
    // A Market, when there is plenty of one thing and none of another, or the ore runs out.
    const glut = Math.max(...RES.map(r => me.res[r])) > 550 && Math.min(me.res.food, me.res.wood, age > 1 ? me.res.metal : Infinity) < 100;
    if (!early && spare && !by.market.length && (brain.ore < 700 || glut)) raise('market');

    // Another Hearth is more hands, more room, a life in reserve, and above all more ore: the first field doesn't last.
    const dry = brain.ore < 1800 + age * 400, homes = clamp(skill.sites + mood.hearths - (m < 7 ? 1 : 0) + (m > 14 ? 1 : 0) + (brain.ore < 900 && m > 8 ? 2 : 0), 1, 6);
    const town = !early && spare && !rising('hearth') && by.hearth.length < homes && people >= 20 && !(brain.alarm?.n > 4), found = soon => add('hearth', costOf('hearth'), () => settle(W), soon);
    if (town && ((dry && army >= guard * .6) || brain.ore < 700)) found(1.3);

    // On to the next age, once there are enough hands for it or it is getting late; and after the last one, the Beacon.
    const due = people >= skill.ages[age] * mood.workers || m > skill.late[age] * mood.first, last = age === AGES.length - 1, onward = () => {
        if (last) { if (!by.beacon.length && brain.beaconAt <= t) raise('beacon', 1.2); return; }
        if (ageing) return;
        const cost = priceOf(state, p, 'age');
        if (ready.ok && due) add('age', cost, () => hearths.length > 0 && W.order({ do: 'age', id: soonest(hearths).id }).ok, 1.2);
        else later(cost, due ? 1 : .55);
        const next = !ready.ok && spare && (!early || due) && openers(W).find(type => !by[type].length);
        if (next) raise(next);
    };
    // Soldiers come before it, except in the Stone Age, and except when a war drags on: then it takes something new to end it.
    const first = !brain.alarm && (early ? brain.temper !== 'raider' && ready.ok && due : army >= guard * .4 && (last || m > skill.late[age] * mood.first + mood.patience));
    if (first) onward();
    if (army < guard && !(early && first)) soldiers();
    if (!first) onward();
    if (!early && hearths.length && !W.leader && !queued(W, 'unit', 'commander') && people >= Math.min(W.goal, hearths.length > 1 ? 18 : 22) && !(ageing && hearths.length < 2)) {
        const h = soonest(hearths);
        if (waiting(h) < 8 * TICK) add('leader', priceOf(state, p, 'unit', 'commander'), () => W.order({ do: 'train', id: h.id, line: 'commander', n: 1 }).ok);
    }
    for (const { id, b, cost } of studies(W)) add('study ' + id, cost, () => W.order({ do: 'study', id: b.id, tech: id }).ok, .7);

    // More places to train soldiers, as many as the income can keep busy.
    const share = line => brain.mix[LINE[line]], enough = {
        barracks: early || people < 24 ? 1 : people < 34 || age < 2 ? 2 : 3,
        yard: early || (share('fast') < .1 && !brain.raid) ? 0 : age > 2 && share('fast') > .3 ? 2 : 1,
        foundry: early || people < 22 ? 0 : age > 2 && people > 32 ? 2 : 1,
        airfield: age < 3 ? 0 : age > 3 && share('air') > .2 ? 2 : 1
    };
    const more = spare && army < cap && MAKERS.find(type => by[type].length < enough[type] && !rising(type) && up(type).every(b => b.queue.length));
    if (more) raise(more, .8);
    if (town && !dry) found(.6);
    if (!early && spare && by.tower.length < towers(W) && !rising('tower')) raise('tower', .5);
    if (army < cap && me.pop < MAX_POP) {
        soldiers();
        const line = UNITS[LINES[brain.mix.indexOf(Math.max(...brain.mix))]], one = at(line.cost, age);
        for (const r in one) later({ [r]: one[r] * makers.length * AHEAD / line.time }, .5);
    }
    if (!early && spare && !by.market.length && (age > 1 || brain.temper === 'scholar' || brain.temper === 'warden')) raise('market', .3);
    return list;
}
// Which buildings to put up so that the next age opens, the most useful first.
const openers = ({ me, brain }) => {
    if (me.age === 1) return { raider: ['yard', 'library', 'foundry'], warden: ['library', 'tower', 'foundry'] }[brain.temper] || ['library', 'foundry', 'yard'];
    return { 0: ['depot', 'barracks', 'farm'], 3: ['airfield'] }[me.age] || [];
};
// How many Towers by now: one to begin with, then more as time passes and wherever we have been hit.
const towers = ({ t, brain, mood }) => {
    const m = minutes(t), easy = brain.level === 'easy';
    return clamp(Math.floor((m > 5 && !easy ? 1 : 0) + (m - 5) / 4 * mood.towers + Math.min(2, brain.hurts.length) * .7), 0, easy ? 3 : 7);
};

// What is worth studying: what it brings in or adds to the army over the next few minutes, against its price.
const HORIZON = 210;
function studies(W) {
    const { state, p, me, brain, mood, workers, army } = W, out = [], hands = {}, worth = {};
    for (const r of RES) hands[r] = 0;
    for (const u of workers) { const r = jobOf(u); if (r) hands[r]++; }
    for (const u of army) worth[u.line] = (worth[u.line] || 0) + Object.values(at(UNITS[u.line].cost, me.age) || {}).reduce((a, b) => a + b, 0);
    const soldiers = Object.values(worth).reduce((a, b) => a + b, 0);
    for (const id in TECHS) {
        const tech = TECHS[id];
        if (me.techs[id] || tech.age > me.age || (tech.needs && !me.techs[tech.needs])) continue;
        const b = W.up(tech.at).filter(o => !o.queue.length || (o.queue.length === 1 && tech.at !== 'library' && tech.at !== 'depot' && waiting(o) < 4 * TICK)).sort((a, c) => waiting(a) - waiting(c))[0];
        if (!b || queued(W, 'study', id)) continue;
        const cost = priceOf(state, p, 'study', id), price = Object.values(cost).reduce((a, c) => a + c, 0);
        let gain = 0;
        for (const key in tech.does) {
            const [what, of] = key.split('.'), more = tech.does[key] - 1;
            if (what === 'gather') gain += hands[of] * .6 * more * HORIZON;
            else if (key === 'carry') gain += (hands.wood + hands.metal) * .6 * more * .22 * HORIZON;
            else if (key === 'hp.building') gain += W.mine.length * 90 * more * mood.towers;
            else if (what === 'hp' || what === 'hit' || what === 'range') gain += ((worth[of] || 0) + soldiers * brain.mix[LINE[of] ?? 0] * .5) * more * 1.5;
            else if (what === 'speed') gain += (worth[of] || workers.length * 12) * more;
            else if (what === 'train') gain += soldiers * more * .5;
            else if (key === 'heal') gain += soldiers * .12;
            else if (key === 'attrition') gain += 110 * mood.towers + brain.hurts.length * 40;
            else if (key === 'sight') gain += 90 * more * 4;
        }
        const ratio = gain / price * mood.study;
        if (ratio > 1) out.push({ id, b, cost, ratio });
    }
    return out.sort((a, c) => c.ratio - a.ratio || (a.id < c.id ? -1 : 1)).slice(0, me.age < 1 ? 1 : 2);
}

// ---- Soldiers
// What the army should be made of, by places in LINES: its own taste, turned against what it has met.
export function mixOf(W, theirs, theirAge) {
    const { me, mood, skill } = W, total = theirs.reduce((s, n, i) => s + (LINES[i] === 'worker' ? 0 : n), 0), mix = LINES.map((line, i) => {
        if (line === 'worker' || line === 'commander' || !UNITS[line].names[me.age]) return 0;
        let edge = 0;
        if (total) for (let j = 0; j < LINES.length; j++) if (theirs[j] && LINES[j] !== 'worker') edge += Math.log(match(i, me.age, j, theirAge)) * theirs[j] / total;
        return mood.lines[line] * Math.exp(edge * skill.counter);
    });
    // Siege is for buildings: some is needed, too much can't look after itself.
    const sum = mix.reduce((a, b) => a + b, 0) || 1, out = mix.map(v => v / sum), s = LINE.siege;
    if (out[s]) { const now = beaconOf(W) ? .34 : clamp(out[s], .14, .3), k = (1 - now) / (1 - out[s] || 1); for (let i = 0; i < out.length; i++) out[i] *= k; out[s] = now; }
    return out.map(v => Math.round(v * 1000) / 1000);
}
// For every building that is about to stand idle, the line it should train next.
function recruit(W, army) {
    const { brain, me, level } = W, have = LINES.map(() => 0), out = [];
    // What is short in the army, though when it is urgent whoever can be paid for at once will do, and with the ore gone whoever needs the least of it.
    const gap = l => {
        const cost = at(UNITS[l].cost, me.age), now = Object.keys(cost).every(r => me.res[r] >= cost[r]);
        return brain.mix[LINE[l]] - have[LINE[l]] / (army + 2) + (now ? brain.alarm ? .4 : .12 : 0) - (brain.ore < 500 ? (cost.metal || 0) / 500 : 0);
    };
    for (const u of W.army) have[LINE[u.line]] += UNITS[u.line].pop;
    for (const b of W.mine) for (const q of b.queue) if (q.kind === 'unit') have[LINE[q.id]] += UNITS[q.id].pop;
    for (const type of ['foundry', 'airfield', 'yard', 'barracks']) for (const b of W.up(type)) {
        if (waiting(b) > (level.think + 2) * TICK || b.queue.length > 1) continue;
        const [first] = BUILDINGS[type].trains.filter(l => UNITS[l].names[me.age]).map(line => ({ b, line, gap: gap(line) })).sort((x, y) => y.gap - x.gap);
        // Don't pile up one kind because its building happens to be free.
        if (!first || (first.gap < -.09 && army > 6)) continue;
        out.push(first);
        have[LINE[first.line]] += UNITS[first.line].pop;
    }
    return out.sort((x, y) => y.gap - x.gap || x.b.id - y.b.id);
}

// ---- Reaching out
const PULL = { ore: 1.3, crystal: 1, berry: .8 };        // what a new town is founded for
// Where the most of something lies that nobody of ours works yet, by patches four tiles wide.
function patches(W, res, least) {
    const { state, me, home } = W, drops = W.mine.filter(b => BUILDINGS[b.type].takes), all = new Map();
    for (const o of state.nodes) {
        if (YIELDS[o.kind] !== res && !(res === null && o.kind !== 'ruin' && o.kind !== 'tree')) continue;
        if (!me.sight[o.z * state.size + o.x] || drops.some(b => nearTo(b, o.x + .5, o.z + .5) < least) || unsafe(W, o.x, o.z)) continue;
        const key = (o.z >> 2) * 64 + (o.x >> 2), c = all.get(key) || { x: 0, z: 0, n: 0, left: 0, key };
        c.x += o.x + .5; c.z += o.z + .5; c.n++; c.left += o.left * (res ? 1 : PULL[o.kind]); all.set(key, c);
    }
    const list = [...all.values()].map(c => ({ x: c.x / c.n, z: c.z / c.n, left: c.left, key: c.key }));
    for (const c of list) { c.sum = 0; for (const d of list) if (far(c, d.x, d.z) < 6) c.sum += d.left; }
    return list.map(c => ({ ...c, score: Math.min(c.sum, 2600) / 60 - far(home, c.x, c.z) * .8 })).sort((a, b) => b.score - a.score || a.key - b.key);
}
// A Depot beside the best patch. If the border doesn't reach that far, one as near as can be, which moves the border on.
function outpost(W, res) {
    const f = front(W), { home } = W;
    for (const c of patches(W, res, CLOSE - 1).slice(0, 3)) {
        const worth = (x, z) => far(c, x, z) + ((x - home.x) * f.x + (z - home.z) * f.z) * .06;
        if (place(W, 'depot', c.x, c.z, 6, worth, 2)) return true;
        if (res !== 'wood' && far(home, c.x, c.z) < 28) {
            const s = findSpot(W, 'depot', c.x, c.z, 13, worth);
            if (s && W.by.depot.every(b => far(mid(b), s.x + 1, s.z + 1) > 4)) return raiseAt(W, 'depot', s, 2);
        }
    }
    return false;
}
// A second town where there is most to be had within reach of our border.
function settle(W) {
    const { brain, home } = W, f = front(W), rich = [...(brain.ore < 900 ? patches(W, 'metal', 9).slice(0, 3) : []), ...patches(W, null, 9)], hearths = W.by.hearth;
    for (const c of rich.slice(0, 6)) if (place(W, 'hearth', c.x, c.z, 9, (x, z) => far(c, x, z) * .8 + ((x - home.x) * f.x + (z - home.z) * f.z) * .1 + guns(W, x, z, -1, 6).n * 40, 5)) return true;
    // Nothing worth having close by: anywhere along the border away from the others will do.
    if (place(W, 'hearth', home.x, home.z, 24, (x, z) => -hearths.reduce((s, b) => Math.min(s, far(mid(b), x, z)), 22) + ((x - home.x) * f.x + (z - home.z) * f.z) * .15 + guns(W, x, z, -1, 6).n * 40, 5)) return true;
    brain.wait.hearth = W.t + 30 * TICK;
    return false;
}

// ---- The purse
export function spend(W) {
    const { brain, me, t } = W, purse = { ...me.res }, need = {}, list = wishes(W);
    let blocked = null;
    for (const r of RES) need[r] = 0;
    for (const w of list) {
        for (const r in w.cost) need[r] += w.cost[r] * w.soon;
        if (w.later) continue;
        const short = RES.filter(r => (w.cost[r] || 0) > purse[r]);
        if (!short.length && w.go() === false) { brain.wait[w.key] = t + 9 * TICK; for (const r in w.cost) need[r] -= w.cost[r] * w.soon; continue; }
        for (const r in w.cost) purse[r] = Math.max(0, purse[r] - w.cost[r]);       // set aside, so that nothing less pressing takes it
        if (short.length) blocked ||= { get: short[0], purse: { ...purse } };
    }
    for (const k in brain.wait) if (brain.wait[k] <= t) delete brain.wait[k];
    if (blocked) trade(W, blocked);
    // How many hands each thing needs to have it all in time.
    let sum = 0;
    const share = {};
    for (const r of RES) { const each = gatherRate(me, SHOP[r] || FROM[r]) * (SHOP[r] ? 1 : WALK); share[r] = Math.max(0, need[r] - me.res[r]) / each + 2; sum += share[r]; }
    const least = r => me.age || r === 'food' || r === 'wood' ? FLOOR[r] : 0;
    let all = 0;
    for (const r of RES) { share[r] = Math.max(least(r), me.age || r === 'food' || r === 'wood' || need[r] > me.res[r] ? share[r] / sum : 0); all += share[r]; }
    for (const r of RES) brain.split[r] = Math.round(lerp(brain.split[r], share[r] / all, .3) * 1000) / 1000;
}
// Too much of one thing and not enough of another? That is what a Market is for.
function trade(W, { get, purse }) {
    const { brain } = W, [b] = W.up('market');
    if (!b) return;
    // The more there is to spare, the worse a price will do; and with the ore gone, any price will. With nobody left to work, the last of it goes for a worker.
    const keep = W.workers.length ? 3 : 1, give = RES.filter(r => r !== get && purse[r] >= SWAP.give * keep).sort((x, y) => purse[y] - purse[x])[0], poor = (W.me.swaps[get] || 0) / (SWAP.best - SWAP.worst);
    for (let k = 0; give && k < 3 && purse[give] >= SWAP.give * (keep + poor * (get === 'metal' && brain.ore < 500 ? 1 : 13)); k++) {
        if (!W.order({ do: 'swap', id: b.id, give, get }).ok) return;
        purse[give] -= SWAP.give;
    }
}
