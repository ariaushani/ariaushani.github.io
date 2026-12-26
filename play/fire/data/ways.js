// The ways of a people: what they agree on round the fire every spring, one of three. A way stays for good, and can be taken up again, up to three times.
//   KINS   what ways belong together, what three and six of one kind bring, and learns: every way of the kind lets those who do its work think while they do it, by ideas a person a season
//   TALKS  which line of work belongs to which kind
//   WAYS   { kin, name, says, does: [[key, by]] each time, most, when(s, q) }
//   PAIRS  two ways that make each other stronger
const trade = s => !!s.flags.trade, boats = (s, q) => q.count('harbour') > 0 || s.age > 1 || !!s.tech.done.hooks;
export const KINS = {
    river: { name: 'River', icon: 'water', lean: 'trade', learns: { by: .2, at: ['fish', 'harbour', 'market', 'trade'], who: 'fishes, sails or trades' }, at: { 3: [['carriers', 1], ['load', .15]], 6: [['trust', .3], ['load', .3]] } },
    fire: { name: 'Fire', icon: 'fire', lean: 'reason', learns: { by: .05, at: ['wood', 'stone', 'tools', 'kiln', 'metal', 'weave'], who: 'works with wood, stone or fire' }, at: { 3: [['crews', 1]], 6: [['cost', -.15], ['buildtime', -.15]] } },
    field: { name: 'Field', icon: 'food', lean: 'trade', learns: { by: .12, at: ['forage', 'farm'], who: 'gathers or farms' }, at: { 3: [['grow', .35], ['spirits', 3]], 6: [['homes', 1], ['make.food', .1]] } },
    spear: { name: 'Spear', icon: 'sword', lean: 'might', learns: { by: .2, at: ['hunt', 'herds'], who: 'hunts or herds' }, at: { 3: [['guard', 10], ['make@hunt', .2]], 6: [['guard', 25], ['strength', .25]] } },
    star: { name: 'Star', icon: 'star', lean: 'spirit', at: { 3: [['ideas', .05]], 6: [['laws', 1], ['ideas', .05]] } }
};
export const TALKS = Object.fromEntries(Object.entries(KINS).flatMap(([kin, K]) => (K.learns?.at || []).map(line => [line, kin])));
export const WAYS = {
    riverpeople: { kin: 'river', name: 'River people', says: 'They swim before they walk.', does: [['make@fish', .3], ['make@harbour', .3]], when: (s, q) => boats(s, q) || q.at('fish') > 0 },
    saltroads: { kin: 'river', name: 'Salt roads', says: 'A path that is walked every year becomes a road.', does: [['load', .2]], when: trade },
    openhands: { kin: 'river', name: 'Open hands', says: 'The guest eats first.', does: [['trust', .2], ['carriers', 1]], most: 2, when: trade },
    farwalkers: { kin: 'river', name: 'Far walkers', says: 'Behind that hill there is another hill.', does: [['scoutspeed', .3], ['reach', 1]], most: 2, when: s => !!s.flags.world },
    marketdays: { kin: 'river', name: 'Market days', says: 'Every fifth day nobody works, and everybody deals.', does: [['make@market', .25], ['spirits', 2]], when: (s, q) => s.age > 1 && q.count('market') > 0 },

    firekeepers: { kin: 'fire', name: 'Fire keepers', says: 'Somebody is always awake.', does: [['cold', -.2], ['spirits', 3]] },
    quickhands: { kin: 'fire', name: 'Quick hands', says: 'Before you have finished asking, the post is standing.', does: [['buildtime', -.12]] },
    sharptools: { kin: 'fire', name: 'Sharp tools', says: 'Ten strokes with a good axe, or a hundred with a bad one.', does: [['make@wood', .15], ['make@stone', .15]] },
    nothingwasted: { kin: 'fire', name: 'Nothing wasted', says: 'The horns, the hooves and the tail.', does: [['cost', -.06], ['store', .1]] },
    hotkilns: { kin: 'fire', name: 'Hot kilns', says: 'Red is not enough. Yellow is nearly enough.', does: [['make@kiln', .25], ['make@metal', .2]], when: (s, q) => s.age > 1 && q.count('kiln') > 0 },

    berrysongs: { kin: 'field', name: 'Berry songs', says: 'They sing, so that everyone knows where the good bushes are.', does: [['make@forage', .25]], when: (s, q) => s.age === 1 || q.at('forage') > 2 },
    cradles: { kin: 'field', name: 'Full cradles', says: 'There is always a child on somebody\'s back.', does: [['grow', .2]] },
    deeppits: { kin: 'field', name: 'Deep pits', says: 'Put it away in autumn, and thank yourself in winter.', does: [['store', .15], ['winterfood', .1]] },
    onepot: { kin: 'field', name: 'One pot', says: 'Everyone eats from the same one, and nobody takes too much.', does: [['eat', -.07]] },
    seedkeepers: { kin: 'field', name: 'Seed keepers', says: 'The best ear is not for eating.', does: [['make@farm', .15]], when: (s, q) => q.count('farm') > 0 },
    crowdedhouse: { kin: 'field', name: 'Crowded houses', says: 'Move over a little.', does: [['homes', 1], ['spirits', -2]], most: 2, when: (s, q) => q.count('home') > 3 },

    wolfrunners: { kin: 'spear', name: 'Wolf runners', says: 'They ran at the eyes in the dark, and the eyes ran away.', does: [['make@hunt', .25], ['guard', 3]] },
    longwatch: { kin: 'spear', name: 'The long watch', says: 'Two sit with their backs to the fire.', does: [['guard', 7]] },
    neveralone: { kin: 'spear', name: 'Never alone', says: 'Whoever falls is carried home.', does: [['strength', .15], ['spirits', 2]], when: s => s.age > 1 || !!s.tech.done.spears },
    herdfollowers: { kin: 'spear', name: 'Herd followers', says: 'Where the herd goes, supper goes.', does: [['make.hides', .25], ['make@herds', .25]], when: (s, q) => q.count('herds') > 0 || q.at('hunt') > 0 },

    nightsingers: { kin: 'star', name: 'Night singers', says: 'The dark is shorter with a song in it.', does: [['spirits', 5]] },
    askers: { kin: 'star', name: 'Always asking', says: 'Why? And why that?', does: [['ideas', .07]] },
    oldvoices: { kin: 'star', name: 'Old voices', says: 'The oldest speaks first, and nobody coughs.', does: [['ideas', .05], ['health', 8]] },
    dreamers: { kin: 'star', name: 'Dreamers', says: 'In the morning they tell what they saw.', does: [['make@learn', .1], ['spirits', 2]], when: (s, q) => q.count('learn') > 0 },
    marks: { kin: 'star', name: 'Marks on bone', says: 'One line for each moon, and a deep one for the winter.', does: [['idea@mind', -.08], ['idea@craft', -.05]] }
};
export const PAIRS = [
    ['riverpeople', 'saltroads', 'Salt fish', [['load', .3]]], ['openhands', 'farwalkers', 'Friends everywhere', [['trust', .25], ['carriers', 1]]], ['marketdays', 'saltroads', 'The great fair', [['make.coin', .2]]],
    ['firekeepers', 'nightsingers', 'Songs by the fire', [['spirits', 5], ['ideas', .06]]], ['quickhands', 'sharptools', 'Master builders', [['buildtime', -.15], ['cost', -.05]]], ['hotkilns', 'nothingwasted', 'The clever kiln', [['use@kiln', -.4], ['make@kiln', .15]]],
    ['deeppits', 'onepot', 'Nobody goes hungry', [['winterfood', .2], ['eat', -.05]]], ['cradles', 'crowdedhouse', 'A child in every corner', [['grow', .3]]], ['berrysongs', 'seedkeepers', 'The wild garden', [['make.food', .1]]],
    ['wolfrunners', 'herdfollowers', 'The hunt never ends', [['make@hunt', .25]]], ['longwatch', 'neveralone', 'Nobody gets in', [['guard', 12], ['strength', .1]]], ['askers', 'marks', 'The first school', [['ideas', .08]]], ['dreamers', 'oldvoices', 'What grandmother dreamed', [['ideas', .05], ['spirits', 3]]]
];
// Every spring the people sit down together. The three ways are drawn when it begins, and kept in the event.
export const events = {
    firstnight: { scene: 'night', icon: 'wolf', title: 'The first night', text: s => `Six people, one small fire, and very little wood. Just outside the light something moves. Then there are two eyes, and then there are ten. Everyone looks at you.`, picks: [
        { label: 'Throw all the wood on the fire', note: 'We are the ones who keep the fire.', does: [{ good: 'wood', add: -8 }, { call: 'way', id: 'firekeepers' }], lean: { reason: 1 }, then: 'It roars up as high as a tree. For one moment you see all of them, thin and grey, and then you see their backs.' },
        { label: 'Run at them, shouting', note: 'We are the ones who do not wait.', does: [{ good: 'food', add: -6 }, { call: 'way', id: 'wolfrunners' }], lean: { might: 1 }, then: 'Nobody has ever run at them before. They have no idea what to do about it. Some of the food is trampled into the mud.' },
        { label: 'Hold hands, and sing', note: 'We are the ones who stay together.', does: [{ good: 'food', add: -10 }, { call: 'way', id: 'nightsingers' }], lean: { spirit: 1 }, then: 'They take the meat, and sit down at the edge of the light, and listen until morning.' }] },
    springfire: { scene: 'council', icon: 'fire', title: 'The spring fire', text: (s, d) => d.first ? 'The snow is melting, and everyone sits down at the same fire. "We are still here," says the oldest. "So what are we?" From now on you decide it every spring, and it stays.' : 'The snow is melting, and everyone sits down at the same fire. "What are we?" asks the oldest, as every spring. Three people get up to answer.',
        picks: [0, 1, 2].map(i => ({ label: (s, d) => WAYS[d.ways[i]].name, note: (s, d) => WAYS[d.ways[i]].says, does: (s, d) => [{ call: 'way', id: d.ways[i] }] })) }
};
