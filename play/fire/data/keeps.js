// What good answers leave standing in the town: { call: 'keep', id, v } in the effects of an answer, or of what comes of it years later. Rules in sim/keeps.js, models in view/models/keeps.js.
//   KEEPS[id] = { name, says: one line, with # for the year (one for each `v`), from: the event it began with, near: where it is put, the first that is there, size, top: how much it tells, visit: people go and sit there, grows: how far it has grown }
//   near: fire · path · edge · wood · water, or the family of a building
const steps = n => n < 7 ? n : n < 16 ? n - n % 2 : Math.min(40, n - n % 4);     // not a new picture for every single one
export const KEEPS = {
    oldtree: { name: 'The meeting tree', says: 'You let it stand in #.', from: 'bigtree', near: ['path'], size: [2, 2], top: 10, visit: true, seasons: true },
    hands: { name: 'The wall of hands', says: 'Begun by a child in #. Everyone adds one.', from: 'child', near: ['fire'], size: [2, 1], top: 9, visit: true, grows: (s, T, k) => steps(1 + Math.max(0, (T.born || 0) - (k.n || 0))) },
    jaw: { name: 'The great jaw', says: 'Four of you pulled it out of the river in #.', from: 'c_river', near: ['harbour', 'water'], size: [2, 1], top: 9 },
    whitedeer: { name: 'The salt stone', says: 'The white deer you spared in # comes at dawn.', from: 'c_spear', near: ['wood', 'edge'], size: [2, 2], top: 9 },
    weepstone: { name: 'The stone that wept', says: 'It cried a red tear in #. You asked why.', from: 'c_fire', near: ['metal', 'kiln', 'fire'], size: [1, 1], top: 8 },
    redbeads: { name: 'The red beads', says: 'The first tear hangs in the middle, from #.', from: 'c_fire', near: ['market', 'fire'], size: [1, 1], top: 8 },
    goodear: { name: 'The ear that stayed', says: 'Planted in #. All your wheat is from it.', from: 'c_field', near: ['farm', 'path'], size: [1, 1], top: 8 },
    starstone: { name: 'The deep notch', says: 'A star was there in #. Only you can prove it.', from: 'c_star', near: ['learn', 'path'], size: [1, 1], top: 8 },
    whitestone: { name: 'The white stone', says: 'It lay where your basket had been, in #.', from: 'r_smoke', near: ['water'], size: [1, 1], top: 5 },
    knife: { name: 'The stranger\'s knife', says: 'You traded food for it in #.', from: 'stranger', near: ['fire'], size: [1, 1], top: 4 },
    beetree: { name: 'The bees\' tree', says: 'You left them half of the honey in #.', from: 'honey', near: ['wood', 'edge'], size: [1, 1], top: 6 },
    flintbank: { name: 'The flint bank', says: 'You propped it up in #. It still holds.', from: 'flint', near: ['stone', 'edge'], size: [2, 2], top: 5 },
    blackstone: { name: ['The black stone', 'The black blade'], says: ['It fell from the sky in #.', 'It fell from the sky in #, and stays sharp.'], from: 'star', near: ['fire'], size: [1, 1], top: 7 },
    yearcircle: { name: 'The circle of years', says: 'They count from the falling star of #.', from: 'star', near: ['path'], size: [2, 2], top: 7, grows: (s, T, k, years) => steps(1 + years) },
    theirpost: { name: 'The carved post', says: 'Theirs, for the food you sent across in #.', from: 'r_hungry', near: ['water'], size: [1, 1], top: 9 },
    shoe: { name: 'The very large shoe', says: 'Left behind in #. Nobody wants it back.', from: '', near: ['store', 'path'], size: [1, 1], top: 3 },

    borderstone: { name: 'The border stone', says: 'Measured together in #, signed by both.', from: 'r2_border', near: ['farm', 'path'], size: [1, 1], top: 6 },
    shrine: { name: 'The shrine on the border', says: 'Built in #. The stone stays put now.', from: 'r2_border', near: ['farm', 'path'], size: [1, 1], top: 6 },
    weights: { name: 'The true weights', says: 'They hang here since #, for all to see.', from: 'badmerchant', near: ['market', 'path'], size: [1, 1], top: 5 },
    waterjar: { name: 'Her water jar', says: 'The girl who could read put it down in #.', from: 'youngscribe', near: ['learn', 'path'], size: [1, 1], top: 7 },
    olive: { name: 'The olive tree', says: ['Two farmers have shared it since #.', 'It has belonged to the temple since #.'], from: 'olive', near: ['farm', 'path'], size: [2, 2], top: 5, visit: true },
    tablets: { name: 'The broken tablets', says: 'All debts were forgiven here in #.', from: 'dream', near: ['fire'], size: [1, 1], top: 7 },
    loversboat: { name: 'The lovers\' boat', says: 'They left in it in #, and came home in it.', from: 'lovers', near: ['water'], size: [2, 1], top: 8 },
    hammers: { name: 'The ten hammers', says: 'Ten pupils began under the old smith in #.', from: 'c2_fire', near: ['metal', 'kiln', 'fire'], size: [2, 1], top: 8 },
    bigoven: { name: 'The great oven', says: 'For the loaf as big as a door, since #.', from: 'c2_field', near: ['larder', 'fire'], size: [2, 2], top: 9, visit: true },
    shield: { name: 'The whole shield', says: 'A boy brought one half in #, you the other.', from: 'c2_spear', near: ['guard', 'fire'], size: [1, 1], top: 9 },
    ninety: { name: 'The ninety notches', says: 'Counted aloud in #, until it was light.', from: 'c2_star', near: ['learn', 'path'], size: [1, 1], top: 9 },
    prow: { name: 'The prow', says: 'Families from the sea came ashore here in #.', from: 'co_ships', near: ['water'], size: [1, 1], top: 8 },
    theirfire: { name: 'The other fire', says: ['Two fires became one in #.', 'You carried it across the river in #.'], from: 'r2_end', near: ['fire'], size: [1, 1], top: 10, visit: true }
};
