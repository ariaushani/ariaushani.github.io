// What a rival knows: its own people, what they can see now, and what it remembers. It never looks at anything a player in its place couldn't see.
import { BUILDINGS, DIFFICULTY, LINES, TICK, UNITS, at } from './data.js';
import { hypot } from './util.js';
import { command, seen } from './sim.js';
import { crowd } from './ai-odds.js';

// How clever each level is, beyond what data.js says of it.
//   dawdle  seconds it lets pass between one worker and the next     ages    workers it wants before each new age
//   guard   soldiers it adds for every minute that passes            late    the minute by which it goes for that age anyway
//   guess   soldiers a minute it expects others to have, unseen      wave    the size of its first attack, in room taken
//   dare    the odds it wants before it sets out                     rest    seconds between one attack and the next
//   flee    the odds at which it breaks off                          rally   troops in a fight before the commander calls Rally
//   counter how much it trains against what it has met               look    seconds between one look at a rival and the next
//   raids   riders go out on their own                               sites   towns it wants before anything else has its say
//   aim     archers pick one target together                         scouts  whether a worker looks round at the start
export const SKILL = {
    easy: {
        dawdle: 17, guard: .9, guess: 0, dare: 0, flee: .3, counter: 0, raids: false, aim: false,
        ages: [15, 19, 21, 22], late: [6, 12, 18, 24], wave: 6, rest: 170, rally: 9, look: 260, sites: 1, scouts: false
    },
    normal: {
        dawdle: 0, guard: 2.7, guess: 1.4, dare: 1.1, flee: .7, counter: .6, raids: false, aim: false,
        ages: [16, 24, 31, 35], late: [4.2, 9, 13.5, 18], wave: 9, rest: 150, rally: 6, look: 130, sites: 2, scouts: true
    },
    hard: {
        dawdle: 0, guard: 3.1, guess: 1.8, dare: 1.1, flee: .9, counter: 1.1, raids: true, aim: true,
        ages: [17, 28, 38, 45], late: [3.8, 8, 12, 16], wave: 11, rest: 130, rally: 4, look: 75, sites: 3, scouts: true
    }
};
// What kind of people they are, so that no two wars are alike. Everything multiplies something, apart from hearths (how many more or fewer), beacon (minutes
// sooner or later) and patience (how many minutes too late the next age may be before it goes ahead of the army).
export const TEMPERS = {
    raider: { first: .78, wave: .8, workers: .9, patience: 5, study: .75, towers: .4, hearths: 0, beacon: 5, raids: true, lines: { foot: 1.1, bow: .9, fast: 1.8, siege: .8, air: 1.3 } },
    warden: { first: 1.25, wave: 1.25, workers: 1, patience: 3, study: 1, towers: 2, hearths: 1, beacon: -1, raids: false, lines: { foot: 1.1, bow: 1.3, fast: .7, siege: 1.1, air: .9 } },
    scholar: { first: 1.15, wave: 1.1, workers: 1.05, patience: 1, study: 1.6, towers: 1, hearths: 0, beacon: -2, raids: false, lines: { foot: .9, bow: 1.3, fast: .9, siege: 1, air: 1.4 } },
    marshal: { first: 1, wave: 1.1, workers: 1, patience: 5, study: 1, towers: .8, hearths: 0, beacon: 2, raids: false, lines: { foot: 1.4, bow: 1, fast: .8, siege: 1.4, air: .8 } }
};
export const minutes = t => t / TICK / 60;
export const mid = o => ({ x: o.x + (o.size || 0) / 2, z: o.z + (o.size || 0) / 2 });
export const far = (a, x, z) => hypot(a.x - x, a.z - z);
export const nearTo = (b, x, z) => hypot(Math.max(b.x - x, 0, x - b.x - b.size), Math.max(b.z - z, 0, z - b.z - b.size));
const tile = (state, x, z) => Math.min(state.size - 1, Math.max(0, Math.floor(z))) * state.size + Math.min(state.size - 1, Math.max(0, Math.floor(x)));

export const SHALLOW = 4;                      // the first kind of ground nobody can build on or stand about in
const MEMORY = 150 * TICK;                     // how long it counts on somebody it can no longer see
const TOWN = 8;                                // tiles from one of its buildings that it calls home

// Everything a duty needs, gathered fresh each time in one pass.
export function survey(state, brain) {
    const { p } = brain, me = state.players[p], mine = [], theirs = [], workers = [], army = [], foes = [], by = {}, { sight } = me;
    let leader = null;
    for (const u of state.units) {
        if (u.p === p) { if (u.line === 'worker') workers.push(u); else { army.push(u); if (u.line === 'commander') leader = u; } }
        else if (sight[tile(state, u.x, u.z)] === 2 && state.players[u.p].alive) foes.push(u);
    }
    for (const type in BUILDINGS) by[type] = [];
    for (const b of state.buildings) if (b.p === p) { mine.push(b); by[b.type].push(b); } else if (state.players[b.p].alive && seen(state, p, b)) theirs.push(b);
    const level = DIFFICULTY[brain.level];
    return {
        state, brain, p, me, t: state.t, level, skill: SKILL[brain.level], mood: TEMPERS[brain.temper], leader, workers, army, foes, mine, theirs, by, home: brain.home,
        order: cmd => command(state, p, cmd), up: type => by[type].filter(b => b.done >= 1), goal: Math.round(level.workers * TEMPERS[brain.temper].workers)
    };
}

// ---- Remembering
// Look around: who is where, whose homes are where, and is anybody at the gates?
export function look(W) {
    const { state, brain, t, foes, theirs, me } = W, kept = new Map(brain.met.map(m => [m.id, m]));
    for (const u of foes) if (u.line !== 'worker') kept.set(u.id, { id: u.id, p: u.p, line: u.line, x: Math.round(u.x), z: Math.round(u.z), t, lost: false });
    const here = new Set(foes.map(u => u.id));
    for (const m of kept.values()) if (t - m.t > MEMORY || !state.players[m.p].alive) kept.delete(m.id); else if (!here.has(m.id) && me.sight[tile(state, m.x, m.z)] === 2) m.lost = true;
    brain.met = [...kept.values()];
    // Whose Hearth is in which corner is only known once something of theirs has been seen there.
    for (const s of brain.spots) if (s.p >= 0 && !state.players[s.p].alive) s.p = -2; else if (s.p === -1 && me.sight[tile(state, s.x, s.z)] && !theirs.some(b => far(mid(b), s.x, s.z) < 12)) s.p = -2;
    for (const b of theirs) {
        if (b.type !== 'hearth' || brain.spots.some(s => s.p === b.p)) continue;
        const c = mid(b), s = brain.spots.filter(o => o.p < 0).sort((u, v) => far(u, c.x, c.z) - far(v, c.x, c.z))[0];
        if (s && far(s, c.x, c.z) < 12) s.p = b.p;
    }
    if (state.players.length === 2 && brain.spots[0] && brain.spots[0].p === -1) brain.spots[0].p = 1 - W.p;
    watch(W);
}
// Is anybody armed near our town? The worst knot of them is what matters.
function watch(W) {
    const { brain, foes, mine, t } = W, close = foes.filter(u => (u.line !== 'worker' || t - u.last < 3 * TICK) && mine.some(b => nearTo(b, u.x, u.z) < TOWN));
    if (!close.length) { if (brain.alarm && t - brain.alarm.t > 6 * TICK) brain.alarm = null; return; }
    let worst = null, most = 0;
    for (const u of close) { const n = close.reduce((s, v) => s + (far(u, v.x, v.z) < 9 ? UNITS[v.line].pop || 2 : 0), 0); if (n > most) { most = n; worst = u; } }
    const knot = close.filter(v => far(worst, v.x, v.z) < 11);
    brain.alarm = { x: worst.x, z: worst.z, t, since: brain.alarm?.since ?? t, p: worst.p, n: most, crowd: crowd(knot), hearth: W.by.hearth.some(b => knot.some(u => nearTo(b, u.x, u.z) < 9)) };
    brain.hurts = brain.hurts.filter(h => t - h.t < 240 * TICK && far(h, worst.x, worst.z) > 7);
    brain.hurts.push({ x: worst.x, z: worst.z, t });
}
// What happened in the last step that could be seen from here.
export function heed(state, brain) {
    const { sight } = state.players[brain.p];
    for (const e of state.events) {
        if (e.type === 'death' && (e.p === brain.p || sight[tile(state, e.x, e.z)] === 2)) {
            // How the fighting goes: up when they fall, down when we do. It fades as time passes.
            if (e.line !== 'worker' && e.by) brain.tide += (UNITS[e.line].pop || 3) * (e.p === brain.p ? -1 : 1);
            const i = brain.met.findIndex(m => m.id === e.id);
            if (i >= 0) brain.met.splice(i, 1);
        }
        else if (e.type === 'attacked' && e.p === brain.p) { const by = state.units.find(u => u.id === e.by); if (by) brain.grudge[by.p] = Math.min(12, brain.grudge[by.p] + 1); }
    }
}

// The soldiers of player `p` that it has met lately, near a place or anywhere.
export const remembered = (W, p, x = 0, z = 0, r = Infinity) => crowd(W.brain.met.filter(m => (p < 0 || m.p === p) && (r === Infinity || (!m.lost && far(m, x, z) < r))));
// The guns that reach a place.
export function guns(W, x, z, p = -1, reach = 2) {
    const all = { n: 0, tower: 0, hearth: 0, hp: 0 };
    for (const b of W.theirs) {
        const d = BUILDINGS[b.type];
        if ((p >= 0 && b.p !== p) || !d.hit || nearTo(b, x, z) > at(d.range, W.state.players[b.p].age) + reach || (seen(W.state, W.p, b) === 2 && b.done < 1)) continue;
        all.n++; all[b.type]++; all.hp += d.hp;
    }
    return all;
}
// Where a rival's main town is, known or guessed.
export const townOf = (W, p) => {
    const h = W.theirs.find(b => b.p === p && b.type === 'hearth');
    return h ? mid(h) : W.brain.spots.find(s => s.p === p) || W.brain.spots.find(s => s.p === -1) || W.theirs.filter(b => b.p === p).map(mid)[0] || null;
};
// Somebody else's Beacon: everyone can see it, and nothing matters more.
export const beaconOf = W => W.theirs.find(b => b.type === 'beacon');
// Which way trouble comes from: towards the nearest rival that is still standing, as a direction of length 1.
export function front(W) {
    const { brain, home, state } = W, s = [...brain.spots].filter(o => o.p !== -2).sort((a, b) => far(home, a.x, a.z) - far(home, b.x, b.z))[0] || { x: state.size / 2, z: state.size / 2 };
    const d = far(home, s.x, s.z) || 1;
    return { x: (s.x - home.x) / d, z: (s.z - home.z) / d, d };
}
export const LINE = Object.fromEntries(LINES.map((l, i) => [l, i]));
