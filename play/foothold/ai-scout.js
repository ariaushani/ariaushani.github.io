// Finding out: where things are, who lives where, what they are up to, and what lies in the ruins.
import { DEEP, TICK, UNITS } from './data.js';
import { hypot } from './util.js';
import { find } from './sim.js';
import { far, guns, minutes } from './ai-sight.js';

const CELL = 8;                                // tiles across one square of country yet to be seen
const SHY = 7;                                 // tiles a scout keeps from anybody armed

// The next place worth a look. Close to home first, then towards where the others must be, then everywhere else.
function unknown(W, u) {
    const { state, me, home, brain } = W, { size } = state, n = Math.ceil(size / CELL), early = minutes(W.t) < 4;
    let best = null, least = Infinity;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = Math.min(size - 3, i * CELL + CELL / 2), z = Math.min(size - 3, j * CELL + CELL / 2);
        let dark = 0;
        for (const [a, b] of [[0, 0], [-3, -3], [3, -3], [-3, 3], [3, 3]]) if (!me.sight[Math.min(size - 1, z + b) * size + Math.min(size - 1, x + a)]) dark++;
        if (dark < 2 || state.map.ground[z * size + x] >= DEEP && me.sight[z * size + x]) continue;
        if (brain.fear.some(f => far(f, x, z) < 12)) continue;
        const rival = Math.min(...brain.spots.filter(s => s.p !== -2).map(s => far(s, x, z)), 99), score = hypot(u.x - x, u.z - z) + far(home, x, z) * (early ? 1.1 : .25) + rival * (early ? 0 : .2) - dark * 1.5;
        if (score < least) { least = score; best = { x, z }; }
    }
    return best;
}
function choose(W, u) {
    const { state, me, brain, t, home } = W, safe = (x, z) => !guns(W, x, z, -1, 3).n && !brain.fear.some(f => far(f, x, z) < 10);
    // A ruin is worth more than a view.
    const ruin = state.nodes.filter(o => o.kind === 'ruin' && me.sight[o.z * state.size + o.x] && safe(o.x, o.z) && !(brain.shut[o.id] > t)).sort((a, b) => far(u, a.x, a.z) - far(u, b.x, b.z) || a.id - b.id)[0];
    if (ruin && far(u, ruin.x, ruin.z) < 45) return { x: ruin.x + .5, z: ruin.z + .5, id: ruin.id };
    // Once the way is known, somebody has to keep an eye on them. Not from too close.
    const due = brain.spots.filter(s => s.p >= 0 && (s.due || t - s.seen > W.skill.look * TICK)).sort((a, b) => !!b.due - !!a.due || a.seen - b.seen)[0];
    if (!due || minutes(t) < 3) return unknown(W, u);
    const d = far(home, due.x, due.z) || 1, k = Math.max(0, d - 13) / d;
    due.due = false;
    return { x: home.x + (due.x - home.x) * k, z: home.z + (due.z - home.z) * k, id: 0, spy: true };
}
// Whoever lives nearest to (x, z) has been looked at.
const watched = ({ brain, t }, { x, z }) => { const s = brain.spots.reduce((a, b) => far(b, x, z) < far(a, x, z) ? b : a); s.seen = t; s.due = false; };
export function scout(W) {
    const { state, brain, t, me, skill, workers, army, foes, home } = W, s = brain.scout, m = minutes(t);
    if (!s) {
        if (t < brain.scoutAt) return;
        // At first a worker can be spared for a walk round home; after that it is work for the quickest soldier.
        const early = m < 3 && me.age === 0 && !army.length, tied = [...(brain.wave?.ids || []), ...(brain.raid?.ids || [])];
        const who = !early ? army.filter(u => !['commander', 'siege', 'air'].includes(u.line) && u.hp > u.max * .6 && !tied.includes(u.id)) : skill.scouts && workers.length > 5 ? workers.filter(u => u.task?.kind !== 'build') : [];
        const u = who.sort((a, b) => UNITS[b.line].speed[me.age] - UNITS[a.line].speed[me.age] || (a.carry?.n || 0) - (b.carry?.n || 0) || a.id - b.id)[0];
        if (u && !brain.alarm) brain.scout = { id: u.id, goal: null, until: t + (early ? 75 : 110) * TICK };
        return;
    }
    const u = find(state, s.id);
    if (!u || u.drive) { brain.scout = null; brain.scoutAt = t + 70 * TICK; return; }
    const near = foes.filter(v => v.line !== 'worker' && far(u, v.x, v.z) < SHY);
    if (t - u.hurtAt < 2 * TICK || near.length) {
        if (!brain.fear.some(f => far(f, u.x, u.z) < 6)) brain.fear.push({ x: Math.round(u.x), z: Math.round(u.z), t });
        // Chased off by those it came to look at? Then it has seen what there was to see.
        if (s.goal?.spy) watched(W, s.goal);
        if (s.run > t) return;
        // Away from them, and a little towards home.
        const from = near[0] || { x: u.x * 2 - home.x, z: u.z * 2 - home.z }, d = far(u, from.x, from.z) || 1, back = far(u, home.x, home.z) || 1;
        s.run = t + 4 * TICK;
        s.goal = null;
        W.order({ do: 'move', ids: [u.id], x: u.x + (u.x - from.x) / d * 8 + (home.x - u.x) / back * 8, z: u.z + (u.z - from.z) / d * 8 + (home.z - u.z) / back * 8 });
        return;
    }
    if (s.run > t) return;
    const g = s.goal;
    if (g && u.task && t - g.t < 40 * TICK && !(!g.id && !g.spy && me.sight[Math.floor(g.z) * state.size + Math.floor(g.x)] === 2)) return;
    if (g?.id && t - g.t >= 40 * TICK) brain.shut[g.id] = t + 300 * TICK;
    // The spot looked at from here counts as watched from now on.
    if (g?.spy && far(u, g.x, g.z) < 12) watched(W, g);
    const next = t < s.until || brain.spots.some(o => o.due) ? choose(W, u) : null;
    if (next) { s.goal = { ...next, t }; W.order({ do: 'move', ids: [u.id], x: next.x, z: next.z }); return; }
    // Seen enough for now.
    brain.scout = null;
    brain.scoutAt = t + Math.round(skill.look * .5 * TICK);
    if (u.line !== 'worker') { const p = brain.post || home; W.order({ do: 'move', ids: [u.id], x: p.x, z: p.z }); } else W.order({ do: 'stop', ids: [u.id] });
}
