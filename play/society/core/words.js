// Names and texts that all versions share. Plain, warm, short: two short sentences are the most.
export const DOMAINS = {
    economy: { name: 'Economy', icon: 'food', says: 'Fields, stores and trade', low: ['The market is half empty.', 'Bread is counted out by the piece.', 'The stores are empty.'], high: 'The stores are full.' },
    military: { name: 'Military', icon: 'guard', says: 'Guards, walls and order', low: ['There are gaps in the guard.', 'Nobody walks alone after dark.', 'Nobody guards the gate.'], high: 'The guard is strong.' },
    people: { name: 'People', icon: 'people', says: 'Houses, health and families', low: ['Some houses are dark.', 'Families are packing.', 'The healers have given up.'], high: 'The houses are full of children.' },
    belief: { name: 'Belief', icon: 'spirit', says: 'Temple, songs and memory', low: ['Fewer people come to the evening fire.', 'The songs have stopped.', 'Nobody remembers what holds them together.'], high: 'They sing in the evening.' }
};
export const MOODS = {
    trust: { name: 'Trust', icon: 'trust', low: ['People have begun to whisper.', 'Nobody believes what is announced.'], high: 'They take you at your word.' },
    fairness: { name: 'Fairness', icon: 'laws', low: ['Some eat well, and others watch.', 'The poor quarter has stopped greeting.'], high: 'Nobody has much more than anybody else.' },
    freedom: { name: 'Freedom', icon: 'door', low: ['People look round before they speak.', 'Whoever can, leaves at night.'], high: 'People come and go as they like.' },
    nature: { name: 'Nature', icon: 'tree', low: ['The nearest tree is an hour away.', 'The wind carries the fields off.'], high: 'There is shade everywhere.' }
};
export const ERAS = ['Village', 'Town', 'City'];

// The eight crises, in the order in which they come. told: the first sign · here: when it strikes · eased: when it was met well, true whether they fought, paid or hid · hard: when it was not
export const CRISES = {
    lowriver: { name: 'The river stays low', icon: 'dry', told: 'The river should have risen by now.', here: 'The fields crack. There is one harvest left in the stores.', eased: 'It was a thin year, and nobody starved.', hard: 'The fields gave nothing, and the old went hungry first.' },
    strangers: { name: 'Strangers at the gate', icon: 'person', told: 'Dust on the road. Many feet, no carts.', here: 'Three hundred people sit outside. They have walked for a month.', eased: 'By winter the road was empty again, and nobody lay awake at the gate.', hard: 'They waited, and then they took what they needed.' },
    fever: { name: 'The fever', icon: 'health', told: 'A boatman is shivering in the sun.', here: 'Every third house has a cloth on its door.', eased: 'It went from house to house, and then it stopped.', hard: 'They ran out of cloth for the doors.' },
    thief: { name: 'The empty granary', icon: 'food', told: 'The scribe counts twice, and says nothing.', here: 'Half the grain is sand. Somebody has known it for years.', eased: 'It hurt, and by the next harvest it had healed.', hard: 'Everybody knows now, and nobody says it to you.' },
    raiders: { name: 'Boats at night', icon: 'sword', told: 'Fires on the river, where nobody lives.', here: 'Forty boats without a light. They know where the grain is.', eased: 'In the morning the river was empty again.', hard: 'They took the grain, and some of the children.' },
    strike: { name: 'Nobody works today', icon: 'people', told: 'The builders eat slowly this morning.', here: 'The tools lie in a row in front of your door.', eased: 'By evening somebody was hammering again.', hard: 'The tools are still there. The builders are not.' },
    fire: { name: 'Fire in the lanes', icon: 'fire', told: 'It has not rained, and the roofs are dry as bread.', here: 'It jumps from roof to roof, faster than one can run.', eased: 'Two lanes are black. The rest is standing.', hard: 'In the morning one can see right through the town.' },
    highriver: { name: 'The river does not stop rising', icon: 'water', told: 'The water is at the last mark, and it is still raining in the south.', here: 'The river has come up the steps, and through the door.', eased: 'It took the lower town, and left the people.', hard: 'It took what two hundred years had built, in one night.' }
};

export const FALL = { economy: 'There was nothing left to eat.', military: 'Nobody was left to close the gate.', people: 'The last families left before dawn.', belief: 'They no longer knew why they should stay together.', trust: 'Nobody listened any more.', two: 'Too much broke at once.' };
// What survivors can carry with them into the second beginning.
export const MEMORIES = {
    economy: { label: 'How to store grain', text: 'One of them still knows how deep a pit must be.' }, military: { label: 'How to keep watch', text: 'One of them still lights a fire on the hill at night.' },
    people: { label: 'Which herbs help', text: 'One of them still has a bag of dried leaves.' }, belief: { label: 'The old song', text: 'One of them still knows all the verses.' },
    trust: { label: 'To say what is true', text: 'They have sworn never to hide a bad harvest again.' }, fairness: { label: 'To share the last loaf', text: 'They cut it in as many pieces as there are people.' }, freedom: { label: 'Never to lock a gate again', text: 'They have burnt it, and warmed themselves at it.' }
};

// How it ends: the first that fits. d: domains, m: moods, f: how often they fell.
const top = d => Object.keys(d).sort((a, b) => d[b] - d[a])[0], least = d => Math.min(...Object.values(d));
export const ENDINGS = [
    ['ash', (d, m, f, o) => o === 'fallen' && m.trust < 35, 'The quiet hill', 'Nobody comes here at night. Shepherds find beads, and do not ask.'],
    ['boat', (d, m, f, o) => o === 'fallen' && d.people >= 25, 'The last boat', 'They left together, and took the fire with them. Somewhere it is still burning.'],
    ['dust', (d, m, f, o) => o === 'fallen', 'A name on a stone', 'One stone is still standing. It says that somebody was here.'],
    ['again', (d, m, f) => f && least(d) >= 45, 'The town that came back', 'Between the old walls stand the new ones. They have left the black stones where they were.'],
    ['scar', (d, m, f) => f > 0, 'Standing among ruins', 'It is smaller than it was, and it knows why.'],
    ['iron', (d, m) => d.military >= 60 && m.freedom < 35, 'The iron town', 'It is safe here, and very quiet. Nobody has laughed at the gate for years.'],
    ['gold', (d, m) => d.economy >= 60 && m.fairness < 35, 'The golden few', 'The roofs on the hill shine. From the river one sees only them.'],
    ['stump', (d, m) => m.nature < 25, 'The bare hills', 'The town is great, and the wind has nothing left to stop it.'],
    ['table', (d, m) => m.fairness >= 65 && d.people >= 50, 'One long table', 'At harvest they carry all tables into one street. Nobody sits at the head.'],
    ['gate', (d, m) => m.freedom >= 65, 'The open gate', 'Nobody remembers when it was last shut. Half the town came in that way.'],
    ['word', (d, m) => m.trust >= 68, 'A word that holds', 'Far down the river they say: as sure as a promise from there.'],
    ['green', (d, m) => m.nature >= 65, 'The town in the shade', 'From the river one sees only trees, and smoke above them.'],
    ['song', d => top(d) === 'belief' && d.belief >= 55, 'The singing town', 'Travellers hear it before they see it.'],
    ['wall', d => top(d) === 'military' && d.military >= 55, 'Behind the white wall', 'Nobody has ever climbed it. Nobody has ever tried to leave, either.'],
    ['grain', d => top(d) === 'economy' && d.economy >= 55, 'The full granary', 'In bad years whole peoples come here with empty baskets.'],
    ['crowd', d => top(d) === 'people' && d.people >= 55, 'The town of children', 'One hears it from far away, and it never quite sleeps.'],
    ['patch', d => least(d) < 25, 'Still standing', 'Something is always about to break. Somebody is always mending it.'],
    ['even', () => true, 'An ordinary town', 'Two hundred years, and they are still there. That is rarer than it sounds.']
];
