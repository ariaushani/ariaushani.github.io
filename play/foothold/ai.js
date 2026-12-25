// The rival: a computer player. It sees what its people see, remembers it as well as a person would, and does everything through the same orders as you.
// The parts: ai-sight (what it knows), ai-odds (who beats whom), ai-work (gathering and spending), ai-build (where things go), ai-war (the army), ai-scout.
import { DIFFICULTY, TICK } from './data.js';
import { random } from './util.js';
import { SKILL, TEMPERS, heed, look, remembered, survey } from './ai-sight.js';
import { midOf as mid } from './sim.js';
import { flee, hands, mixOf, spend } from './ai-work.js';
import { upkeep } from './ai-build.js';
import { captain, raid, war } from './ai-war.js';
import { scout } from './ai-scout.js';

const KIN = { masons: 'warden', riders: 'raider', scholars: 'scholar', smiths: 'marshal' };

// Everything a rival has in its head, as plain data, so it can be saved with the game.
export function makeBrain(state, p) {
    const player = state.players[p], level = DIFFICULTY[player.brain] ? player.brain : 'normal', n = state.players.length, c = state.size / 2;
    const h = state.buildings.find(b => b.p === p && b.type === 'hearth'), home = h ? mid(h) : { x: c, z: c };
    const brain = {
        p, level, temper: 'marshal', rng: Math.imul((state.seed | 0) ^ 0x2F6E2B1, 2654435761) + p * 977 | 0, home,
        met: [], spots: [], hurts: [], fear: [], grudge: state.players.map(() => 0), taste: [], alarm: null, foe: -1, tide: 0,
        split: { food: .66, wood: .34, metal: 0, insight: 0 }, lacks: { food: 0, wood: 0, metal: 0, insight: 0 }, mix: [0, 1, 0, 0, 0, 0, 0], wait: {}, fled: {}, moved: 0, ore: 0,
        post: null, stand: null, wave: null, waveSize: 0, nextWave: 0, raid: null, nextRaid: 0, scout: null, scoutAt: 0, shut: {}, nurse: false, led: false, beaconAt: 0
    };
    for (let k = 0; k < 5; k++) random(brain);
    // Mostly what suits their people, sometimes anything at all.
    const kinds = Object.keys(TEMPERS);
    brain.temper = random(brain) < .5 && KIN[player.doctrine] || kinds[Math.floor(random(brain) * kinds.length)];
    const mood = TEMPERS[brain.temper], skill = SKILL[level];
    // Everybody starts equally far from the middle and evenly round it. That much is known to all; who is where is not.
    for (let k = 1; k < n; k++) {
        const a = k / n * 2 * Math.PI, x = home.x - c, z = home.z - c;
        brain.spots.push({ x: Math.round(c + x * Math.cos(a) - z * Math.sin(a)), z: Math.round(c + x * Math.sin(a) + z * Math.cos(a)), p: -1, seen: 0 });
    }
    // Everybody dislikes somebody else, or all of them would set upon the same one of two that live equally far away.
    brain.taste = state.players.map(() => Math.round(random(brain) * 80) / 10);
    brain.waveSize = Math.round(skill.wave * mood.wave * (.85 + random(brain) * .3));
    brain.nextWave = Math.round(DIFFICULTY[level].first * mood.first * (.9 + random(brain) * .2) * TICK);
    brain.nextRaid = Math.round(brain.nextWave * .9);
    brain.scoutAt = 12 * TICK;
    brain.beaconAt = Math.round((16 + mood.beacon + random(brain) * 2) * 60 * TICK);
    return brain;
}

// Slower thoughts: what the army should be made of, and where home is.
function ponder(W) {
    const { brain, state } = W, foe = brain.foe >= 0 && state.players[brain.foe].alive ? brain.foe : -1, met = remembered(W, foe), age = foe >= 0 ? state.players[foe].age : W.me.age;
    brain.mix = mixOf(W, met, age);
    const h = W.up('hearth').sort((a, b) => a.id - b.id)[0];
    if (h) brain.home = mid(h);
    brain.tide = Math.round(brain.tide * Math.exp(-W.level.think / TIDE) * 100) / 100;
    for (let i = 0; i < brain.grudge.length; i++) brain.grudge[i] = Math.round(brain.grudge[i] * 980) / 1000;
}

// One thing at a time, spread over the steps between two rounds of thinking, so no single step is a long one.
const TIDE = 40;                               // seconds in which what a fight taught it fades to a third
const DUTIES = [look, hands, spend, war, flee, scout, captain, raid, war, upkeep, ponder];
export function think(state, brain) {
    const { p } = brain, player = state.players[p];
    if (!player?.alive || state.over) return;
    if (state.events.length) heed(state, brain);
    const round = Math.max(DUTIES.length, Math.round(DIFFICULTY[brain.level].think * TICK)), at = (state.t + p * 5) % round;
    for (let k = 0; k < DUTIES.length; k++) if (Math.floor(k * round / DUTIES.length) === at) DUTIES[k](survey(state, brain));
}
