// What is told in another way because of the land itself, in the first two ages, wherever the first words stand in a text. Used by sim/words.js, after data/nosnow.js.
//   NORIVER       where there is only the coast        NOOLIVES   where the land is not dry enough for olive trees, or too dry
//   HOMEWORDS     lands with houses and seasons of their own (data/homelands.js)
export const NORIVER = {
    'stay on the river bank': 'stay by the stream',
    'on the river bank': 'on the beach',
    'People upriver are burning': 'People up the coast are burning',
    'The river has a new beach.': 'The spring only drips.',
    'Nobody along the river': 'Nobody along the coast',
    'Lost to the river': 'Lost to the water',
    'The river stays put': 'The stream stays put',
    'We held the river': 'We held the stream',
    'The river visits': 'The stream visits',
    'Measuring the river': 'Measuring the well',
    'The river is under its lowest line.': 'The well is under its lowest line.',
    'Dig a ditch from the river': 'Dig a ditch from the hills',
    'Is this your river?': 'Is this your bay?',
    'a street that ends in the river': 'a street that ends in the sea',
    'into the river bend': 'down to the sea',
    'at the ford': 'at the cliffs',
    'two people cross the river.': 'two people row along the coast.',
    'walk to the river straight': 'walk to the sea straight',
    'Down the river, with a cart on it.': 'Down the stream, with a cart on it.',
    'Down to the sea?': 'Out to sea?',
    'says the river ends somewhere.': 'says the coast ends somewhere.',
    'Follow the river': 'Follow the coast',
    'This bend is ours': 'This bay is ours',
    'a boat to the river.': 'a boat to the sea.',
    'fill the river.': 'fill the bay.',
    'The river is low. Traders': 'The wells are low. Traders',
    'The river will not rise for a year.': 'The rain will not come for a year.',
    'half a river is enough.': 'half the rain is enough.',
    'The ships will come up the river.': 'The ships will come along the coast.',
    'You can walk across the river': 'You can see the floor of the well',
    'It is a row of puddles.': 'It is a handful of mud.',
    'Ships block the river': 'Ships block the coast',
    'In the river, among the stars,': 'In the sea, among the stars,',
    'and the river freezes.': 'and the puddles freeze.',
    'The river sinks, and dust blows over its bed.': 'The ground cracks, and dust blows over it.',
    'The ice on the river breaks.': 'The ice on the puddles breaks.',
    'swim through the river.': 'run along the shore.',
    'comes across': 'comes over',
    'across the river': 'along the coast'
};
export const NOOLIVES = { 'The olives fall': 'The nuts fall', 'The olive law': 'The nut law', 'the olive law': 'the nut law', 'The olive tree': 'The nut tree' };
const huts = { 'shelters or tents': 'shelters or huts', 'a shelter or tent': 'a shelter or hut', 'turn tents into houses': 'turn huts into houses', 'and tents become houses': 'and huts become houses' }, harvest = { 'comes back twice in autumn': 'comes back twice at harvest', 'At the end of autumn': 'At the end of harvest', 'By autumn': 'By harvest', 'until autumn': 'until harvest', 'comes in autumn': 'comes at harvest' };
export const HOMEWORDS = {
    nilevalley: { ...huts, ...harvest, 'a mountain of brick': 'a white mountain of steps', 'A mountain of brick': 'A white mountain of steps' },
    tworivers: { ...huts, ...harvest },
    upprhine: { ...huts, 'mud-brick houses': 'timber houses', 'a mountain of brick': 'a green hill, built by hand', 'A mountain of brick': 'A green hill, built by hand' }
};
