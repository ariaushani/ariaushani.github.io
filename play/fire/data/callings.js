// What a people is. In its first spring it chooses one of five callings, once and for good; and round some spring fires it makes a vow. Rules in sim/callings.js.
//   CALLINGS  { name, icon, says, rule, does: [[key, by]], own: what only they build, shut: what they never build, ideas: what they never learn, keys: { age: the ideas that the age asks of them } }
//             What is shut stays shut through the first two ages. An idea that is closed is not asked for by the ideas behind it.
//   VOWS      { of, age, chapter, title, text, answers: { id: { label, says, does, open, shut } } }   of: only for that calling · chapter: from which chapter of its age on
export const CALLINGS = {
    river: {
        name: 'River people', short: 'River', icon: 'water', lean: 'trade', says: 'The water carries us.', rule: 'Every landing sends out its own traders.',
        does: [['make@fish', .7], ['limit@harbour', 3], ['load', .25], ['make@harbour', .7], ['slots@fishing', 2], ['trust', .3], ['talk@river', .4]],
        own: ['stilthouse', 'boatyard'], shut: ['garden', 'field', 'pasture', 'longhouse', 'fence', 'citywall', 'barracks', 'cartyard'], ideas: ['seeds', 'fences', 'ploughing', 'herding', 'canals', 'walls', 'bronzearms', 'chariots', 'beer'], keys: { 1: ['boats', 'pots', 'council'], 2: ['writing', 'sails', 'settling'] }
    },
    fire: {
        name: 'Fire people', short: 'Fire', icon: 'fire', lean: 'reason', says: 'We make things.', rule: 'Burn wood, and any building is finished at once.',
        does: [['cost', -.2], ['crews', 1], ['make@metal', .5], ['make@wood', .4], ['make@stone', .4], ['make@kiln', .5], ['talk@fire', .2]],
        own: ['emberhouse', 'furnace'], shut: ['canoes', 'dock', 'mound', 'temple', 'pasture', 'coppermine'], ideas: ['boats', 'burial', 'herding', 'priests', 'sails'], keys: { 1: ['axes', 'pots', 'council'], 2: ['writing', 'bronze', 'settling'] }
    },
    field: {
        name: 'Field people', short: 'Field', icon: 'food', lean: 'trade', says: 'We stay, and we grow.', rule: 'Every full harvest brings two new families.',
        does: [['make@farm', .5], ['grow', .4], ['homes', 1], ['make@forage', .25], ['limit@farm', 3], ['gathers', 8], ['talk@field', .2]],
        own: ['seedhouse', 'bakehouse'], shut: ['canoes', 'dock', 'barracks', 'citywall', 'coppermine', 'bronzesmith', 'ziggurat', 'greatarchive'], ideas: ['bows', 'boats', 'sails', 'walls', 'bronze', 'bronzearms', 'chariots', 'whitefire', 'godking', 'archives'], keys: { 1: ['seeds', 'pots', 'council'], 2: ['writing', 'calendar', 'settling'] }
    },
    spear: {
        name: 'Spear people', short: 'Spear', icon: 'sword', lean: 'might', says: 'We go after it.', rule: 'Every danger you are ready for makes you stronger for good.',
        does: [['make@hunt', .7], ['guard', 15], ['talk@spear', 1], ['strength', .3], ['make@herds', .7], ['slots@herd', 2], ['slots@herds', 1], ['limit@herds', 4]],
        own: ['lodge', 'shieldhall'], shut: ['garden', 'field', 'market', 'loom', 'scribes', 'temple', 'hanginggardens', 'greatarchive'], ideas: ['seeds', 'ploughing', 'canals', 'weaving', 'markets', 'calendar', 'priests', 'assembly', 'archives'], keys: { 1: ['bows', 'pots', 'council'], 2: ['bronze', 'bronzearms', 'settling'] }
    },
    star: {
        name: 'Star people', short: 'Star', icon: 'star', lean: 'spirit', says: 'We want to know why.', rule: 'You see more than others: one of three things is enough against a danger.',
        does: [['ideas', .2], ['cost@wonder', -.35], ['limit@learn', 2], ['idea@mind', -.2], ['spirits', 5], ['buildtime', .15]],
        own: ['starmound', 'skytower'], shut: ['canoes', 'dock', 'fence', 'citywall', 'barracks', 'cartyard', 'loom', 'bronzesmith'], ideas: ['fences', 'boats', 'bows', 'weaving', 'sails', 'walls', 'bronze', 'bronzearms', 'chariots', 'whitefire'], keys: { 1: ['burial', 'seeds', 'council'], 2: ['writing', 'calendar', 'settling'] }
    }
};

export const VOWS = {
    land: { age: 1, chapter: 3, title: 'Whose is the land?', text: 'Two families want the same hill. They want an answer that lasts.', answers: {
        all: { label: 'It is everyone\'s', says: 'Nobody goes hungry. Nobody hurries, either.', does: [['homes', 1], ['eat', -.12], ['buildtime', .15]] },
        hands: { label: 'Whoever works it', says: 'More gets done, and less is sung.', does: [['make.food', .15], ['make.wood', .2], ['make.stone', .2], ['spirits', -7]] },
        one: { label: 'It is mine to give', says: 'One voice, many hands. Some walk away.', does: [['crews', 1], ['cost', -.12], ['grow', -.2]] } } },
    river1: { of: 'river', age: 1, chapter: 5, title: 'Down to the sea?', text: 'The old boatman says the river ends somewhere. He wants to see it.', answers: {
        sea: { label: 'Follow the river', says: 'Far friends, and empty houses.', does: [['reach', 2], ['carriers', 1], ['load', .25], ['grow', -.15]] },
        bend: { label: 'This bend is ours', says: 'Every fish here knows your name.', does: [['make@fish', .4], ['make@harbour', .4], ['homes@stilthouse', 2], ['load', -.15]] } } },
    fire1: { of: 'fire', age: 1, chapter: 5, title: 'The secret of the oven', text: 'Others ask how your clay gets so hard.', answers: {
        keep: { label: 'Tell nobody', says: 'Yours stay the best. People whisper.', does: [['make@kiln', .3], ['make@metal', .3], ['make@stone', .2], ['trust', -.3]] },
        teach: { label: 'Show them', says: 'They bring back better questions.', does: [['trust', .4], ['ideas', .15], ['load', .1]] } } },
    field1: { of: 'field', age: 1, chapter: 5, title: 'One field, or many?', text: 'It could be one great field. Or a small one behind every hut.', answers: {
        wide: { label: 'One great field', says: 'Rows to the horizon.', does: [['make@farm', .35], ['limit@farm', 3], ['spirits', -4]] },
        small: { label: 'One behind every hut', says: 'Children, chickens and beans.', does: [['homes', 1], ['grow', .25], ['spirits', 5], ['make@farm', -.1]] } } },
    spear1: { of: 'spear', age: 1, chapter: 5, title: 'The young deer', text: 'A calf has followed the hunters home. It will not leave.', answers: {
        herd: { label: 'Keep it', says: 'Then a second one. Then a fence.', does: [['make@herds', .35], ['limit@herds', 2], ['strength', -.1]], open: ['pasture'] },
        run: { label: 'Let it run', says: 'A herd behind a fence is not a herd.', does: [['make@hunt', .45], ['slots@lodge', 2], ['strength', .15]], shut: ['pasture'] } } },
    star1: { of: 'star', age: 1, chapter: 5, title: 'What do they want?', text: 'The stars are out again. Somebody asks what they are for.', answers: {
        count: { label: 'To be counted', says: 'Every night, and every night again.', does: [['ideas', .2], ['spirits', -4]] },
        feed: { label: 'To be thanked', says: 'A bowl for you, a bowl for them.', does: [['spirits', 12], ['cost@wonder', -.25], ['eat', .1]] } } },

    letters: { age: 2, chapter: 1, title: 'Who may learn to read?', text: 'There are eleven people who can. They would like it to stay that way.', answers: {
        all: { label: 'Everyone', says: 'Even the goatherd writes to complain.', does: [['ideas', .25], ['buildtime', .15], ['spirits', 3]] },
        few: { label: 'Those eleven', says: 'What is written is never argued with.', does: [['laws', 1], ['make.coin', .3], ['ideas', -.1]] },
        guards: { label: 'Those who guard us', says: 'Orders arrive the same night.', does: [['guard', 25], ['strength', .25], ['ideas', -.1]] } } },
    river2: { of: 'river', age: 2, chapter: 3, title: 'A ship on the rocks', text: 'Her crew sits on the beach. Her cargo floats towards you.', answers: {
        fair: { label: 'Give it all back', says: 'Every harbour has heard of it.', does: [['trust', .4], ['carriers', 2], ['make@market', .3]] },
        take: { label: 'What floats is ours', says: 'Somebody lights lamps on the rocks.', does: [['make.coin', .5], ['guard', 20], ['trust', -.5]] } } },
    fire2: { of: 'fire', age: 2, chapter: 3, title: 'Fast, or for ever?', text: 'The new street leans a little. It was up in nine days.', answers: {
        fast: { label: 'Faster', says: 'What falls is up again by evening.', does: [['buildtime', -.35], ['crews', 1], ['spirits', -4]] },
        ever: { label: 'For ever', says: 'Nothing of yours will ever break again.', does: [['cost', .1], ['guard', 15], ['spirits', 6]], flag: 'unbroken' } } },
    field2: { of: 'field', age: 2, chapter: 3, title: 'The key to the granary', text: 'It is full to the roof. There is a crowd at the door.', answers: {
        open: { label: 'Leave it open', says: 'They come for bread, and stay.', does: [['grow', .4], ['gathers', 10], ['trust', .3], ['store.food', -.2]] },
        lock: { label: 'I keep the key', says: 'Whoever has bread has the last word.', does: [['make.coin', .4], ['store.food', .3], ['guard', 12], ['spirits', -5]] } } },
    spear2: { of: 'spear', age: 2, chapter: 3, title: 'The small towns', text: 'They are weak, and they know that you know.', answers: {
        guard: { label: 'Watch over them', says: 'They send bread, and their sons.', does: [['trust', .5], ['grow', .25], ['make.food', .12]] },
        tax: { label: 'Let them pay', says: 'Every spring a cart, and nobody waves.', does: [['make.coin', 1], ['strength', .2], ['trust', -.5]] } } },
    star2: { of: 'star', age: 2, chapter: 3, title: 'Who may climb the tower?', text: 'From the top you can see tomorrow. Nearly.', answers: {
        all: { label: 'Whoever wants to', says: 'The steps are worn hollow in a year.', does: [['spirits', 10], ['grow', .25], ['ideas', -.05]] },
        one: { label: 'Only the watchers', says: 'They come down pale, and always right.', does: [['ideas', .25], ['guard', 15], ['spirits', -5]] } } },
    gate: { age: 2, chapter: 4, title: 'The gate at night', text: 'Someone knocks after dark. It happens every night now.', answers: {
        open: { label: 'It stays open', says: 'Half the town came in that way.', does: [['grow', .35], ['carriers', 1], ['guard', -20]] },
        shut: { label: 'Shut until sunrise', says: 'You sleep well. It is a little quiet.', does: [['guard', 40], ['spirits', 4], ['grow', -.2]] },
        ask: { label: 'Open, for a story', says: 'You know everything a week early.', does: [['ideas', .15], ['trust', .2], ['buildtime', .1]] } } }
};

const means = does => does.map(([key, by]) => ({ key, by }));
export const events = {
    calling: { scene: 'calling', icon: 'fire', title: 'What are we?', text: 'The snow is melting, and we are still here. "So what are we?" asks the oldest.', picks: Object.entries(CALLINGS).map(([id, C]) => ({ label: C.name, note: C.says, does: [{ call: 'calling', id }], lean: { [C.lean]: 3 } })) },
    vow: { icon: 'fire', over: 'The spring fire. What you say now lasts for good.', title: (s, d) => VOWS[d.vow].title, text: (s, d) => VOWS[d.vow].text, picks: (s, d) => Object.entries(VOWS[d.vow].answers).map(([id, a]) => ({ label: a.label, note: a.says, does: [{ call: 'vow', vow: d.vow, id }] })) }
};
export const promise = (vow, id) => { const a = VOWS[vow]?.answers[id]; return a ? means(a.does) : []; };
