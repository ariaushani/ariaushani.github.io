// The rivals: every country without a person at its head is led by a mind like this. It sees what its people see, knows what is public, does everything through the
// same orders as you, and works out only a little each step. What it has in mind is plain data, so it can be saved with the game.
// The parts: ai-view (what it knows), ai-home (economy), ai-army (forces and guards), ai-war (campaigns), ai-pact (friends, war and peace), talk.js (what countries think).
import { days, random, survey } from './ai-view.js';
import { needs, research, spend, taxes, trade } from './ai-home.js';
import { defend, feel, posts } from './ai-army.js';
import { airwar, atoms, campaigns, missiles, seawar } from './ai-war.js';
import { talks } from './ai-pact.js';
import { foesOf } from './talk.js';

export function makeMind(state, p) {
    const mind = { p, rng: Math.imul((state.seed | 0) ^ 0x2F6E2B1, 2654435761) + p * 977 | 0, fear: -1, scare: 0, heat: [], post: {}, sent: {}, fronts: [], goals: [], tired: {}, wait: {}, spent: [0, 0], plan: null, stage: -1, alarm: null, dared: 0, called: 0, next: 0, moved: 0, cruise: 0, sail: 0, fired: 0, last: 0, at: 0, pleaded: 0, nuclear: 0 };
    for (let k = 0; k < 4; k++) random(mind); const r = random(mind); mind.nuclear = r < .4 ? 0 : r < .82 ? 1 : 2;             // would never have them, would, would use them to save itself
    mind.dared = days(80 + 160 * random(mind)); mind.called = days(6 + 30 * random(mind)); return mind;
}
// How many steps between two looks at each thing: for a leading country at war, one at peace, and a small one.
const EVERY = { war: [12, 20, 40], home: [30, 40, 130], talk: [50, 60, 170] };

export function think(state, mind) {
    const { p } = mind, n = state.nations[p]; if (!n.alive || !n.brain || state.over) return;
    if (mind.at > state.t) return; const t = state.t + p * 7, war = foesOf(state, p).length > 0, k = n.brain === 'major' ? war ? 0 : 1 : war ? 1 : 2, army = t % EVERY.war[k] === 0, home = (t + 5) % EVERY.home[k] === 0, talk = (t + 11) % EVERY.talk[k] === 0; mind.at = state.t + Math.min(EVERY.war[k] - t % EVERY.war[k], EVERY.home[k] - (t + 5) % EVERY.home[k], EVERY.talk[k] - (t + 11) % EVERY.talk[k]); if (!army && !home && !talk) return;
    const W = survey(state, mind); if (!W.cities.length) return; if (!mind.heat.length || talk || W.war && army) feel(W);
    if (army) {
        const round = t / EVERY.war[k]; if (round % 40 === 0) forget(mind, W); if (W.war) defend(W); if (W.war || mind.plan || mind.fronts.length) campaigns(W); if (W.war || mind.plan || round % 6 === 0) posts(W);
        if (W.war || W.air.some(u => u.task)) airwar(W); seawar(W); if (W.war) { missiles(W); atoms(W); }
    }
    if (home || talk) W.need = needs(W);
    if (home) { trade(W); taxes(W); research(W); spend(W); }
    if (talk) talks(W);
}
// Old notes about forces and places that are no more.
function forget(mind, W) { const ids = new Set(W.units.map(u => u.id)); for (const id in mind.sent) if (!ids.has(+id)) delete mind.sent[id]; for (const c in mind.tired) if (mind.tired[c] < W.t) delete mind.tired[c]; for (const c in mind.wait) if (mind.wait[c] < W.t) delete mind.wait[c]; }
