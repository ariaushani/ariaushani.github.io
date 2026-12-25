// Who beats whom, worked out from data.js, so a rival trains and dares by the game's real numbers, whatever they are changed to.
import { BONUS, BUILDINGS, HITS_AIR, LINES, UNITS, at } from './data.js';
import { clamp } from './util.js';

const AGES = [0, 1, 2, 3, 4], WORTH = { food: 1, wood: 1, metal: 1.15, insight: 1.5 };
const HANDS = .75;                             // share of a fight somebody who fights by hand spends hitting and not walking
const SLOW = .5;                               // what is left of siege in the open, where people walk round it
const BURST = .8;                              // how much more a shell does for every tile it bursts over
const ROOM = 18;                               // what one place among your people is worth, in resources
const table = make => LINES.map(i => AGES.map(a => make(UNITS[i], i, a)));

const price = table((u, i, a) => (u.names[a] ? Object.entries(at(u.cost, a) || {}).reduce((s, [res, n]) => s + n * WORTH[res], 0) + u.pop * ROOM : 0));
const health = table((u, i, a) => (u.names[a] ? at(u.hp, a) : 0));
const strikes = (who, range, target) => !UNITS[target]?.fly || (HITS_AIR.includes(who) && range > 0);
// Damage a second from one of line i in age a on one of line j in age b.
const hurt = (i, a, j, b) => {
    const u = UNITS[LINES[i]], v = UNITS[LINES[j]], range = at(u.range, a);
    if (!u.names[a] || !v.names[b] || !strikes(LINES[i], range, LINES[j])) return 0;
    const once = Math.max(1, at(u.hit, a) * (BONUS[u.class]?.[v.class] ?? 1) - at(v.armor, b));
    return once / at(u.cool, a) * (1 + BURST * (u.splash ? at(u.splash, a) : 0)) * (range ? 1 : HANDS) * (u.class === 'siege' ? SLOW : 1);
};
const HURT = LINES.map((_, i) => AGES.map(a => LINES.map((__, j) => AGES.map(b => hurt(i, a, j, b)))));
// What a Tower or a Hearth does a second to one of line j.
const gunOn = (type, a, j, b) => {
    const d = BUILDINGS[type], v = UNITS[LINES[j]];
    return at(d.hit, a) ? Math.max(1, at(d.hit, a) * (BONUS[type]?.[v.class] ?? 1) - at(v.armor, b)) / at(d.cool, a) : 0;
};

// How well one line does against another at the same price: above 1 it comes out ahead.
export function match(i, a, j, b) {
    const out = HURT[i][a][j][b] * health[i][a] / price[i][a] ** 2, back = HURT[j][b][i][a] * health[j][b] / price[j][b] ** 2;
    return out && back ? clamp(Math.sqrt(out / back), .3, 3.3) : out ? 3.3 : .3;
}

// A crowd is a count for each line, by its place in LINES. Somebody badly hurt counts for less.
export const crowd = units => { const n = new Array(LINES.length).fill(0); for (const u of units) n[LINES.indexOf(u.line)] += u.max ? .25 + .75 * u.hp / u.max : 1; return n; };
const TOUGH = .25;                             // a building that shoots stands behind its guns, but needn't be brought down to win the fight round it
// The chances of one crowd against another with these guns beside it: above 1 it should win, and by more the higher it is.
export function odds(mine, a, theirs, b, guns = null) {
    let hpA = 0, hpB = 0, outA = 0, outB = 0;
    for (let i = 0; i < mine.length; i++) { hpA += mine[i] * health[i][a]; hpB += theirs[i] * health[i][b]; }
    if (!hpA) return 0;
    if (!hpB && !guns?.n) return 99;
    for (let i = 0; i < mine.length; i++) for (let j = 0; j < mine.length; j++) {
        if (hpB) outA += mine[i] * HURT[i][a][j][b] * theirs[j] * health[j][b] / hpB;
        outB += theirs[i] * HURT[i][b][j][a] * mine[j] * health[j][a] / hpA;
    }
    if (guns?.n) {
        for (let j = 0; j < mine.length; j++) outB += (guns.tower * gunOn('tower', b, j, a) + guns.hearth * gunOn('hearth', b, j, a)) * mine[j] * health[j][a] / hpA;
        const stone = guns.hp * TOUGH;
        if (!hpB) outA = mine.reduce((s, n, i) => s + n * onStone(i, a), 0);
        hpB += stone;
    }
    return outB ? clamp(Math.sqrt(hpA * outA / (hpB * outB)), 0, 99) : 99;
}
// Damage a second on a building.
const onStone = (i, a) => { const u = UNITS[LINES[i]]; return u.names[a] ? Math.max(1, at(u.hit, a) * (BONUS[u.class]?.building ?? 1) - 3) / at(u.cool, a) : 0; };
