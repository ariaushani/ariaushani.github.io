// The town of this small game stands upright, as a phone does: the river with the raiders above, the gate with the strangers below, everything else in between.
// x counts from the fire down the screen, z to the left of it: the same words as in core/stage-land.js.
const H = (x, z, n) => ['people', x, z, 2, 2, 'house', 'house', 'house', n + 1], F = (x, z, n) => ['economy', x, z, 3, 3, 'field', 'field', 'field', n];
export const HOMES = [[6, .9], [6, -2.9], [9, .9], [9, -2.9], [9, 4], [9, -6], [12, .9], [12, -2.9], [12, 4], [12, -6], [15, 1.9], [15, -3.9], [6, 4.6], [6, -6.6]];
export const SLOTS = [
    F(-7.2, -6.6, 1), F(-7.2, 2.5, 1),
    ['economy', -8, -1.9, 2, 3, 'dock', 'dock', 'dock', 14, 3], ['economy', -2.6, 3.5, 2, 2, 'granary', 'granary', 'granary', 4],
    ['belief', 1.6, 3.4, 3, 3, 'temple', 'temple', 'temple', 4], ['military', 1.6, -6.4, 3, 3, 'barracks', 'barracks', 'barracks', 4],
    ...HOMES.map(([x, z], i) => H(x, z, i))
];
const RING = [[-9, -7.6], [-4, -8], [3, -8.2], [10, -8.2], [15.4, -7.6], [18.2, -4.6], [18.8, 0], [18.2, 4.6], [15.4, 7.6], [10, 8.2], [3, 8.2], [-4, 8], [-9, 7.6]];
export const PLAN = {
    slots: SLOTS, walls: [RING, RING], gate: [18.8, 0], sites: [], hero: [4.2, 0], stones: [], clear: [-9, -7.2, 18, 7.2],
    spots: { fields: [-5.7, -4.7, .6], stores: [-1.4, 5, 1.4], market: [-1.5, -5.5, 1], wells: [4, 0, .8], houses: [9, 0, 1.7], healers: [9, 0, 1.6], gate: [18.8, 0, 2.4], watch: [6, -7, 3], court: [0, 0, 1.6], temple: [3.1, 4.9, 2.6], school: [6, 7, 1.8], boats: [-7, 0, 1.4], economy: [-5.7, -4.7, 1], military: [3.1, -4.9, 1.8], people: [9, 0, 1.8], belief: [3.1, 4.9, 2.6], fire: [0, 0, 1.2] }
};
