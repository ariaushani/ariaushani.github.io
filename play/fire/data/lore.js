// What runs through the whole game: what a people can lean towards, what it can become known for, and its laws. Ages add their own to TRADITIONS and LAWS in their files (`traditions`, `laws`).
export const LEANINGS = { might: { name: 'Might', says: 'Strength first' }, trade: { name: 'Exchange', says: 'Everyone can win' }, spirit: { name: 'Spirit', says: 'What we believe holds us together' }, reason: { name: 'Reason', says: 'Look, count, then decide' } };
export const TRADITIONS = [
    { id: 't1might', age: 1, lean: 'might', name: 'Hunters at heart', says: 'Your people never quite put down the spear.', does: [['strength', .15], ['make@hunt', .3], ['guard', 8]], story: 'They called themselves the people of the spear.' },
    { id: 't1trade', age: 1, lean: 'trade', name: 'Open hands', says: 'A guest is fed before he is asked his name.', does: [['carriers', 1], ['trust', .2]], story: 'They called themselves the people of the open hand.' },
    { id: 't1spirit', age: 1, lean: 'spirit', name: 'Keepers of the flame', says: 'The fire is not only for warmth.', does: [['spirits', 8], ['cold', -.2]], story: 'They called themselves the keepers of the flame.' },
    { id: 't1reason', age: 1, lean: 'reason', name: 'The ones who ask', says: '"Why?" is the first word their children learn.', does: [['ideas', .1]], story: 'They called themselves the ones who ask.' },
    { id: 't2might', age: 2, lean: 'might', name: 'Shield of the valley', says: 'Weaker towns look to you when there is smoke on the road.', does: [['strength', .15], ['cost@guard', -.25], ['trust', .1]], story: 'When there was smoke on the road, people ran to them, and not away.' },
    { id: 't2trade', age: 2, lean: 'trade', name: 'City of a hundred gates', says: 'Whatever exists, you can buy it here.', does: [['carriers', 1], ['make.coin', .15]], story: 'Whatever existed, you could buy it there.' },
    { id: 't2spirit', age: 2, lean: 'spirit', name: 'House of the gods', says: 'Pilgrims come from cities that no longer exist.', does: [['spirits', 8], ['trust', .1], ['cost@faith', -.25]], story: 'Pilgrims came from cities that no longer existed.' },
    { id: 't2reason', age: 2, lean: 'reason', name: 'People of the tablet', says: 'If it is not written down, it did not happen.', does: [['ideas', .12], ['store', .1]], story: 'They wrote everything down, and so we know.' }
];
// A law helps in one way and costs in another. One of each topic at a time; how many topics you may rule on is the number under `laws`.
export const LAWS = {
    shareall: { topic: 'Food', age: 1, name: 'Share and share alike', does: [['spirits', 6], ['make.food', -.05]], says: 'Everyone eats the same, whoever brought it home.' },
    hunterfirst: { topic: 'Food', age: 1, name: 'Workers eat first', does: [['make.food', .1], ['spirits', -4]], says: 'Whoever brings it home eats first.' },
    smallmeals: { topic: 'Food', age: 1, name: 'Small meals', does: [['eat', -.12], ['spirits', -3], ['grow', -.1]], says: 'Eat until you are not hungry, not until you are full.' },
    open: { topic: 'Strangers', age: 1, name: 'Everyone is welcome', does: [['grow', .2], ['guard', -5]], says: 'There is always one more place by the fire.' },
    closed: { topic: 'Strangers', age: 1, name: 'Only our own', does: [['guard', 10], ['spirits', 3], ['grow', -.15]], says: 'We know everyone here, and that is how we like it.' },
    elders: { topic: 'Work', age: 1, name: 'The old teach', does: [['ideas', .12], ['make.wood', -.05], ['make.stone', -.05]], says: 'Nobody over fifty carries stone. They have better things to do.' },
    alltowork: { topic: 'Work', age: 1, name: 'All hands', does: [['make.wood', .1], ['make.stone', .1], ['ideas', -.08]], says: 'From sunrise to sunset, young and old.' },
    festivals: { topic: 'Time', age: 2, name: 'Feast days', does: [['spirits', 9], ['eat', .06]], says: 'Eleven feasts a year. Some say twelve.' },
    longdays: { topic: 'Time', age: 2, name: 'Work before feast', does: [['buildtime', -.15], ['spirits', -5]], says: 'We will rest when it is finished.' },
    tolls: { topic: 'Trade', age: 2, name: 'Tolls at the gate', does: [['make.coin', .2], ['load', -.1]], says: 'One coin in ten, for the road.' },
    freetrade: { topic: 'Trade', age: 2, name: 'Free roads', does: [['load', .15], ['trust', .1], ['make.coin', -.1]], says: 'Come in, and tell your friends.' }
};
