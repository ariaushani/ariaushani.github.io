// Everything that is said in Embers. Short, concrete, a little dry. {name}s come from the cast, {y:thing} is the year in which something was done.
export const HEARTHS = {
    economy: { name: 'granary', the: 'the granary', at: 'stores', icon: 'food' }, military: { name: 'guard post', the: 'the guard post', at: 'watch', icon: 'guard' },
    people: { name: "healer's house", the: "the healer's house", at: 'healers', icon: 'people' }, belief: { name: 'temple', the: 'the temple', at: 'temple', icon: 'spirit' }
};
export const ORDER = ['economy', 'military', 'people', 'belief'];
// Next to each other in the town: a ring.
export const BESIDE = [['economy', 'belief'], ['economy', 'people'], ['military', 'people'], ['military', 'belief']];

export const WHISPERS = {
    cool: {
        economy: ['The baker counts his flour twice.', 'The market packs up before noon.', 'Somebody has sold the cow that gave milk.', 'The mice have moved out of the granary.', 'Bread is cut thinner this week.', 'The scales stand still.', 'Fish again. Small ones.'],
        military: ['The night watch has gone home early.', 'A goat is missing. Then another.', 'The guards play dice by the door.', 'Somebody left the spears lying in the dust.', 'People tie up their boats twice now.', 'Nobody can say who has the watch.', 'A stranger walked through the whole town, and nobody asked.'],
        people: ["The healer's pot has gone cold.", 'A child coughs in the second lane.', 'Two families share one roof now.', 'The midwife came late, and alone.', 'Somebody boils the same herbs again.', "Dust on the cradle maker's bench.", 'The healer is asleep on her own stairs.'],
        belief: ['The evening song had three voices.', 'Nobody has swept the temple steps.', 'The children ask what the feast was for.', 'They buried him quickly, and went home.', 'The drum has a hole. Nobody has mentioned it.', 'The priest talks to himself. Somebody has to.', 'Two sisters no longer greet each other.']
    },
    dark: {
        economy: ['The baker has let the oven go out.', 'They are eating the seed corn.', 'There is nothing left to weigh.', 'The dogs have stopped waiting at the kitchen.'],
        military: ['The guard post is empty, and everybody knows.', 'Doors are bolted at noon.', 'The dogs keep the watch now.', 'Somebody is testing the locks at night.'],
        people: ["The healer's door is shut.", 'A whole lane is dark.', 'The cradle maker makes boxes now.', 'They carry the sick to the next town.'],
        belief: ['The temple is dark. One hears the wind in it.', 'It was feast day. Nobody came.', 'An old woman sings alone, and stops.', 'Everybody swears by something else now.']
    },
    high: {
        economy: ['The bread smells as far as the river.', 'The donkeys got a second breakfast.', 'Somebody pays a debt from last year.', 'There is cake, for no reason.'],
        military: ['The watch calls the hours, and is never wrong.', 'A lost purse was brought back, with the coins in it.', 'The young guards practise looking serious.', 'Children sleep on the roofs again.'],
        people: ['Twins in the third lane. Both loud.', 'The healer had time for lunch.', 'Somebody is building a swing.', 'Three weddings, one cook.'],
        belief: ['They sang until the lamps were empty.', 'An old quarrel was buried, with bread and beer.', 'Even the tax man hummed.', 'Somebody forgave his brother. In public.']
    },
    hot: {
        economy: ['The granary has a lock now, and one man has the key.', 'Some jars are larger than others.', 'The rich lane has bought the shade.', 'The baker bows to some, and not to others.'],
        military: ['The guards ask everybody for a name.', 'A song about the captain is forbidden.', 'Straight streets, shut doors, quiet people.', 'One needs a reason to be out at night.'],
        people: ['Three new lanes, and no tree between them.', 'They cut palms for cradles.', 'Every roof has a second roof on it.', 'The river path is a street now.'],
        belief: ['The third feast this week. Nobody has milked the goats.', 'The procession is longer than the street.', 'The builders have been singing since the new moon.', 'The market is shut, for a holy reason.']
    },
    out: ['An ember went out on the way. It takes a while to light it again.', 'Too much running. That ember is ash now.', 'The runner arrived with a handful of ash.', 'It was too small for the way. It has to be lit anew.'],
    takes: ['At night somebody carried an ember up to the temple. Nobody had asked you.', 'The temple was dark too long. They came and took an ember.', 'They have fetched themselves a light for the temple, and will keep it a while.'],
    asks: ['They ask for a light, up at the temple.', 'People look at the dark temple, and then at you.', 'If the temple stays dark, they will fetch an ember themselves.'],
    bare: ['The nearest wood is a day away. All fires burn lower.', 'The hills are bare. They burn dung and doors now.'],
    last: {
        economy: ['The granary is almost out. A few more years, and they go.', 'Nothing left in the granary. They have begun to pack.'], military: ['The guard post is almost out. A few more years, and nobody stays.', 'Nobody at the guard post. People sleep in their boats.'],
        people: ["The healer's fire is almost out. Families are tying up bundles.", 'No healer, no midwife. The young ones talk of leaving.'], belief: ['The temple is almost out. They speak of leaving, and nobody disagrees.', 'The temple is cold. They ask each other why they are still here.']
    },
    pair: ['Two fires at the same height. They warm each other.', 'Neighbours, evenly warm. Each lends the other wood.']
};

// Every now and then a hearth calls for one ember more, and does not wait long.
export const CALLS = {
    economy: ['Rats in the granary. Somebody should sit up tonight.', 'The barley is ripe, and half the reapers are at a wedding.', 'The canal bank has a hole. A small one, so far.', 'Two traders shout about one donkey.', 'The scales are wrong. Everybody says: for the other one.', 'A roof beam cracks above the jars.', 'Locusts, says a shepherd. He is often right.', 'The oven has a hole, and tomorrow is bread day.', 'A boat with onions has sunk at the landing.'],
    military: ['Somebody cuts boats loose at night.', 'The gate hinge has broken. It was the only one.', 'Footprints under the wall, going in.', 'A brawl at the beer house. The guards are in it.', 'Jackals come as far as the first houses.', 'A light on the hill, where there should be none.', 'Cattle are missing on the far side.', 'The captain and the gatekeeper are not speaking.', 'A guard has lost the key. He looks for it loudly.'],
    people: ['Three births in one night, one midwife.', 'Bad water in the second lane.', 'A wall has come down on two masons.', 'The old ones feel the cold this winter.', 'A boy has swallowed a bead. A large one.', 'Everybody who ate the fish is in bed.', 'A mother of five has broken her leg.', "The healer's roof leaks onto the healer.", 'Somebody has left a basket at the door. It cries.'],
    belief: ['Two families claim the same grave.', 'The feast is due, and nobody has baked.', 'The temple singers want to leave.', 'The old woman who knew all the names has died.', 'Somebody swore a false oath, and everybody saw it.', 'The lamp oil was watered down.', 'Children ask why one should share. Nobody answers.', 'Two brothers each want a blessing against the other.', 'The bride has changed her mind. Both families are here.']
};
export const UNHEARD = {
    economy: ['Nobody came to the granary. They made do, with less.', 'It was only a few sacks. It is always only a few sacks.', 'The baker managed alone. He mentions it often.', 'What could be saved was saved, by hand.', 'At the market they say: do not wait for anybody.', 'The mice were quicker.'],
    military: ['Nobody came to the guard post. Next time they will not ask.', 'It was dealt with, badly, and in the dark.', 'The watch has learnt to look away.', 'In the morning a spear was missing, and its guard.', 'They wrote it down, and nobody can read it.', 'It is quiet at the gate now. Too quiet.'],
    people: ["Nobody came to the healer's house. There are two new graves.", 'She did what she could. It was not much.', 'A cradle stands in front of a door.', 'The neighbours helped. One of them has it now.', 'He limps now. He says it is the weather.', 'They stopped knocking towards morning.'],
    belief: ['Nobody came to the temple. They settled it with shouting.', 'The two of them no longer sit on the same bench.', 'Some took their lamp home again.', 'The feast was short, and everybody looked at the floor.', 'It was not said aloud. It was said.', 'The song has one verse fewer now.']
};
// The nature of each hearth, told once, when it can be seen.
export const TAUGHT = { economy: 'The granary keeps its warmth. One can leave it for a while.', military: 'The guard post cools quickly. Guards do not wait for long.', people: 'In times like these the healers burn through their embers.', belief: "The temple's light falls on the granary and the guard post, too." };
// A hearth that burns low is the cause of a call at another one. [who calls, what one hears …]
export const PULLS = {
    economy: [['people', 'No oil, no honey. The healer works with water.', 'People come to the healer, and it is only hunger.', 'The midwife is paid in promises.'], ['military', 'The guards have not been paid. Two have left.', 'A spear was sold for bread.', 'The watch goes fishing first.']],
    military: [['economy', 'No watch at night. Three jars are gone.', 'Somebody has let the goats out, and kept six.', 'The traders land further down now. It is safer there.'], ['people', 'Nobody walks to the healer after dark.', 'Two brothers settled it with knives.', 'Families sleep in one room, by the door.']],
    people: [['economy', 'Nobody is well enough to bring in the barley.', 'The weavers have gone to look after their mothers.', 'One plough, two sick men.'], ['military', 'Half the watch has a cough.', 'The captain carries his own water now.', 'Three guards stayed at home, with the children.']],
    belief: [['people', 'Nobody looks in on the neighbours any more.', 'An old man lay there for three days.', 'They no longer share a cook, in the fourth lane.'], ['economy', 'Everybody for himself. The canal is full of mud.', 'A handshake is no longer enough at the market.', 'Nobody came to mend the shared boat.']]
};
// When nobody has met a crisis: what becomes of the fires it struck.
export const UNMET = { lowriver: 'You sent nobody to the stores. The strongest came first.', strangers: 'Nobody went out to them. So they came in.', fever: 'Nobody told the healers what to do. Two of them ran.', thief: 'You said nothing, and they noticed.', raiders: 'No torch on the wall, no word from you. They took their time.', strike: 'You let them sit. On the third day they lit your door.', fire: 'Everybody waited for a word from you. The roofs did not.', highriver: 'No fire was held. The river went where it liked.' };

// How a crisis can be met: embers in one place decide it. n: how many. tags and by: what it touches at once. did: what one hears. later: [years, text, what it does]
export const WAYS = {
    lowriver: [
        { id: 'open', at: 'economy', n: 2, label: 'Open the stores', hint: 'Everybody eats, little is left', ease: 1, tags: { share: 1.6 }, by: { economy: -6 }, did: 'Everybody got the same small loaf. The baker too.', later: [22, 'A widow pays back a loaf from the dry year. Nobody had asked her.', { trust: 5, people: 3 }] },
        { id: 'guard', at: 'military', n: 2, label: 'Guard the stores', hint: 'The grain stays, the hungry watch', ease: .9, tags: { favour: 1.2, force: .4 }, by: { people: -5 }, did: 'The grain is safe. One can hear the stomachs at the gate.', later: [20, 'Children play "guard and hungry man". You know where they saw it.', { fairness: -5 }] },
        { id: 'fast', at: 'belief', n: 2, label: 'Go hungry together', hint: 'Nobody eats by day, the weak suffer', ease: .75, tags: { honest: .9 }, by: { belief: 6, people: -5 }, did: 'The whole village was hungry at the same hour.', later: [21, 'They still fast one day a year. The young complain, and do it.', { belief: 5 }] }
    ],
    strangers: [
        { id: 'in', at: 'people', n: 2, label: 'Take them in', hint: 'More hands, and more mouths', ease: 1, tags: { share: .8, open: 1.4 }, by: { economy: -7 }, pop: 60, did: 'They sleep on every roof. Somebody already sells them hats.', later: [30, 'The best boat builder came in as a stranger, in year {y:strangers}.', { economy: 6 }] },
        { id: 'shut', at: 'military', n: 3, label: 'Shut the gate', hint: 'Quiet here, anger outside', ease: .9, tags: { shut: 1.5 }, by: { belief: -4 }, did: 'They sat there for nine days. Then the road was empty.', needs: 'gate' },
        { id: 'bread', at: 'economy', n: 2, label: 'Give bread for the road', hint: 'They move on, with your grain', ease: .9, tags: { gentle: 1 }, by: { economy: -11 }, did: 'They thanked you, and went on. The carts were yours too.', later: [31, 'A cart has come back, full of dates. No name on it.', { economy: 7 }] }
    ],
    fever: [
        { id: 'nurse', at: 'people', n: 3, label: 'Nurse them all', hint: 'Embers burn down fast here', ease: 1, tags: { gentle: 1, share: .6 }, by: {}, did: 'The healers have not slept for eleven days.', later: [26, 'Half the young healers are children who had the fever.', { people: 6 }] },
        { id: 'lock', at: 'military', n: 3, label: 'Lock the sick houses', hint: 'It stops, behind shut doors', ease: .9, tags: { shut: 1.3, force: .5 }, by: { people: -7 }, did: 'It is quiet behind the doors. First there was knocking.', later: [24, 'A door in the third lane is still marked. Nobody wants to paint it.', { trust: -5 }] },
        { id: 'sit', at: 'belief', n: 2, label: 'Sit with the sick', hint: 'Nobody dies alone, more die', ease: .6, tags: { honest: 1, gentle: .8 }, by: { belief: 6 }, did: 'Somebody sat at every bed, and held on.', later: [25, 'They still sit with the dying here. Travellers write it down.', { trust: 5 }] }
    ],
    thief: [
        { id: 'aloud', at: 'belief', n: 2, label: 'Say it aloud', hint: 'Shame first, trust later', ease: .9, tags: { honest: 1.8 }, by: { belief: -4 }, did: '{scribe} said it himself, on the steps, with a red face.', later: [20, '{scribe} counts the grain again. Loudly, so that all can hear.', { trust: 4, economy: 3 }] },
        { id: 'punish', at: 'military', n: 3, label: 'Drive out the scribe', hint: 'Order, and one family fewer', ease: .9, tags: { force: 1 }, by: { people: -4 }, did: '{scribe} left with two children and a donkey.', later: [21, 'It was not only {scribe}. The new scribe has found the old lists.', { trust: -7 }] },
        { id: 'fill', at: 'economy', n: 3, label: 'Fill it up quietly', hint: 'Full stores, and a lie', ease: 1, tags: { hide: 1.3 }, by: { economy: 4 }, did: 'Nobody noticed. The scribe sends you honey now.', later: [22, 'Somebody has found sand in the grain. He says you knew.', { trust: -8, belief: -4 }] }
    ],
    raiders: [
        { id: 'wall', at: 'military', n: 4, label: 'Man the wall', hint: 'It holds, and everything else cools', ease: 1, tags: { force: .4 }, by: {}, did: 'A torch on every step of the wall. It looked like more than it was.', later: [22, 'The guards wear the year of the boats on their belts. They expect to be thanked.', { fairness: -4 }] },
        { id: 'pay', at: 'economy', n: 3, label: 'Pay them', hint: 'They go, and know the way', ease: .9, tags: {}, by: { economy: -13 }, did: 'They counted the sacks twice, and were very polite.', later: [18, 'One boat came back, and asked whether it was that time again.', { economy: -7, military: -3 }] },
        { id: 'hide', at: 'belief', n: 3, label: 'Lead all into the reeds', hint: 'All alive, the houses robbed', ease: .7, tags: { gentle: 1 }, by: { economy: -7, military: -4 }, did: 'A thousand feet in the water, and not one cough.', later: [21, 'Children still practise it in the reeds: who can be silent longest.', { people: 5 }] }
    ],
    strike: [
        { id: 'pay', at: 'economy', n: 3, label: 'Pay what is owed', hint: 'Fair, and the stores feel it', ease: 1, tags: { share: 1.7 }, by: { economy: -7 }, did: 'It took until evening to count it all out.', later: [20, 'The builders have made a step too many at your door. A present, they say.', { trust: 4 }] },
        { id: 'drive', at: 'military', n: 3, label: 'Drive them to work', hint: 'They work, and do not greet', ease: .95, tags: { force: 1.7 }, by: { people: -4 }, did: 'The hammers are going again. Nobody sings to it.', later: [19, 'The new wall has a crack exactly where nobody can say who built it.', { military: -7 }] },
        { id: 'eat', at: 'belief', n: 3, label: 'Sit down on the steps', hint: 'Slow, honest, and work waits', ease: .8, tags: { honest: 1.2, gentle: 1 }, by: { economy: -5 }, did: 'Onions, bread, and a long list. You ate, and they read.', later: [21, 'A builder came to say that the harbour wall is bad. Before it fell.', { economy: 6 }] }
    ],
    fire: [
        { id: 'chain', at: 'people', n: 3, label: 'Form a chain', hint: 'Many hands, everything else waits', ease: 1, tags: { share: 1 }, by: { economy: -5 }, did: 'Four hundred people, one row, and every jar in town.', later: [16, 'Those who stood side by side in the chain have married. Several of them.', { people: 5 }] },
        { id: 'pull', at: 'military', n: 3, label: 'Pull down a lane', hint: 'It stops there, forty families move', ease: 1, tags: { force: .9 }, by: { people: -6 }, did: 'They pulled down a whole lane, with the beds still warm.', look: ['gap', 'stone', 'A wide empty street. A lane stood here, until the fire of year {y:fire}.'] },
        { id: 'temple', at: 'belief', n: 2, label: 'Save the temple first', hint: 'It stands, some roofs do not', ease: .7, tags: { favour: 1 }, by: { belief: 9 }, did: 'The temple is black on one side, and whole.', later: [15, 'Some who lost their roof no longer climb the steps.', { belief: -7 }] }
    ],
    highriver: [
        { id: 'grain', at: 'economy', n: 2, label: 'Hold the granary', hint: 'Bread for afterwards', ease: .36, tags: {}, by: {}, did: 'They stood in the water, and passed the sacks up.' },
        { id: 'post', at: 'military', n: 2, label: 'Hold the wall', hint: 'It keeps the worst out', ease: .36, tags: {}, by: {}, did: 'Guards sat on the wall like birds, and it held.' },
        { id: 'sick', at: 'people', n: 2, label: 'Hold the houses', hint: 'The old and the small', ease: .36, tags: { gentle: .6 }, by: {}, did: 'The healer counted them on the roof. All there.' },
        { id: 'steps', at: 'belief', n: 2, label: 'Hold the temple', hint: 'The highest floor in town', ease: .36, tags: { open: .5 }, by: {}, did: 'Goats, grandmothers and priests, all on the temple steps.' }
    ]
};
// The water puts out every fire that burns alone.
export const DROWNED = { economy: 'The water found the granary, and one ember is no match for a river.', military: 'The guard post went dark. There was a hiss.', people: "The healer's fire swam for a moment.", belief: 'The temple lamp went out, for the first time in anybody\'s memory.' };

// Somebody wants to borrow an ember for a while. It stands for good afterwards.
export const WISHES = [
    { id: 'well', y: 6, at: 'wells', role: 'worker', sex: 'm', label: 'Dig a well', ask: '{n} would dig a well. He needs a light down there.', done: 'Water, nine arm lengths down. {n} drank first.', gone: '{n} has filled the hole up again.', mark: ['well', 'The well of {n}, dug by the light of one ember.'], by: { people: 4 }, tags: {} },
    { id: 'pier', y: 39, at: 'boats', role: 'trader', sex: 'f', label: 'Light the pier', ask: '{n} wants a light on the pier, for boats at night.', done: 'Boats come in after dark now. So does the news.', gone: '{n} lands in the dark, and swears.', mark: ['pillar', 'The light on the pier. {n} paid for the oil.'], by: { economy: 8 }, tags: { open: .8 } },
    { id: 'school', y: 63, at: 'school', role: 'scribe', sex: 'f', label: 'Light a school room', ask: '{n} would teach the children. The room is dark.', done: 'Eleven children can write "goat". It is a start.', gone: '{n} teaches her cat instead.', mark: ['tablets', 'The first lessons of {n}, and many goats.'], by: { belief: 5 }, tags: { honest: .9 } },
    { id: 'kiln', y: 89, at: 'market', role: 'trader', sex: 'm', label: 'Heat a large kiln', ask: '{n} the potter wants a hotter kiln.', done: 'The jars ring like bells now. The hill has fewer trees.', gone: '{n} sells crooked jars, and says it is a style.', mark: ['oven', 'The great kiln of {n}.'], by: { economy: 11 }, tags: { fell: .9 } },
    { id: 'names', y: 113, at: 'court', role: 'worker', sex: 'f', label: 'Cut the names', ask: '{n} wants the names of the dead in stone. It is slow work.', done: 'Three hundred names. {n} knew most of them.', gone: '{n} says the names aloud, so that somebody does.', mark: ['memorial', 'A stone with the names of the dead, begun by {n}.'], by: { belief: 7 }, tags: { honest: .6 } },
    { id: 'lamp', y: 136, at: 'gate', role: 'worker', sex: 'f', label: 'Hang up a lamp', ask: '{n} wants a lamp at the gate, for whoever is late.', done: 'The first one home by its light was a very surprised thief.', gone: '{n} waits at the gate in the dark.', mark: ['jar', 'The late lamp. {n} fills it every evening.'], by: { people: 6 }, tags: { open: 1.2 } },
    { id: 'oven', y: 159, at: 'houses', role: 'trader', sex: 'm', label: 'Build an oven for all', ask: '{n} wants one oven for the whole lane.', done: 'One oven, forty loaves, and every one signed.', gone: '{n} bakes at home, for himself.', mark: ['oven', 'The oven that belongs to everybody, built by {n}.'], by: { people: 6 }, tags: { share: 1.3 } },
    { id: 'dyke', y: 180, at: 'fields', role: 'worker', sex: 'f', label: 'Raise a dyke', ask: '{n} wants to raise a dyke. She does not like the clouds.', done: 'It is ugly, and it is high. {n} stamped on it herself.', gone: '{n} has moved her bed to the roof.', mark: ['stone', 'The dyke of {n}. She was right about the clouds.'], by: { economy: 4 }, tags: {} }
];

// What can be burnt at any time for one more ember. Each costs something for good.
export const BURN = {
    house: { label: "Burn {house}'s house", hint: 'The healers keep less warmth', did: '{house} carried the ember out herself. She did not look at you.', tags: { favour: .7 }, by: { people: -7 }, mark: ['stone', "An empty place. {house}'s house stood here."], later: [16, "{house}'s children sleep in the lane behind the kitchen.", { people: -4 }] },
    trees: { label: 'Burn the old trees', hint: 'Grain and roofs dry out', did: 'They were older than the village. They burnt for nine days.', tags: { fell: 2 }, by: {}, mark: ['tree', 'One old tree, left standing by mistake.'], later: [18, 'There is no shade at the market. People buy quickly, and go.', { economy: -4 }] },
    gate: { label: 'Burn the gate', hint: 'Open to all, harder to guard', did: 'Good cedar. Now the wind comes in, and so does everybody else.', tags: { open: 1.8 }, by: { military: -8 }, mark: ['post', 'A post without a gate.'], later: [15, 'Travellers like it here. One need not knock.', { economy: 4 }] },
    promise: { label: 'Burn the harvest promise', hint: 'The temple warms nobody else', did: '"The first sheaf is for everybody." It stood on a board, and boards burn.', tags: { broken: 1.7 }, by: { belief: -6 }, mark: ['law', 'A black board. One can still read half a promise.'], later: [17, 'At harvest some still wait for the first sheaf.', { fairness: -7 }] }
};

// After a fall other things stand there, and other people live in them. What it costs is the same.
export const AGAIN = {
    house: { label: "Burn {house2}'s house", did: '{house2} had built it out of black stones. The roof was new.', mark: ['stone', "Black stones in a square. {house2}'s house, twice gone."], later: [16, "{house2} says it is only a house. She says it often.", { people: -4 }] },
    trees: { label: 'Burn the young trees', did: 'They had just begun to give shade.', mark: ['tree', 'The tree that was too wet to burn.'], later: [18, 'The children draw trees. They have to ask what the top looks like.', { economy: -4 }] },
    gate: { label: 'Burn the new gate', did: 'It had been open the whole time anyway.', mark: ['post', 'The second gate post. People tie their goats to it.'], later: [15, 'Somebody walked in, looked round, and opened a shop.', { economy: 4 }] },
    promise: { label: 'Burn the new promise', did: '"Never again," it said. It burnt like the first one.', mark: ['law', 'A second black board, beside the first.'], later: [17, 'They no longer write promises down. They just look at you.', { fairness: -7 }] }
};

// Between two eras: one thing comes along, the rest goes into the fire.
export const ERA = [null, {
    title: 'The village becomes a town', text: 'One old thing comes along. The rest is burnt.', picks: {
        table: { label: 'The long table', hint: 'Granary and healer warm each other', did: 'It took thirty people to carry the table.', tags: { share: 1.2 }, mark: ['table', 'The long table of the first village.'], lost: 'Nobody has eaten at one table since year {y:era1}.' },
        horn: { label: "The watchman's horn", hint: 'The guard post cools half as fast', did: 'It is an ugly sound. Everybody wakes up.', tags: { shut: .4 }, mark: ['bell', 'The horn of the first night watch.'], lost: 'There was a horn once. Now one shouts.' },
        circle: { label: 'The stone circle', hint: 'The temple waits, and takes nothing', did: 'They carried the stones one by one, and argued about the order.', tags: { honest: .8 }, mark: ['circle', 'The stones where the first forty sat.'], lost: 'The grandchildren ask where the first forty sat.' }
    }
}, {
    title: 'The town becomes a city', text: 'There is no room for everything old. One thing stays, the rest is burnt.', picks: {
        names: { label: 'The list of names', hint: 'No ember goes out on the way', did: 'Everybody who ever carried fire here is on it.', tags: { kept: 1 }, mark: ['tablets', 'The list of all who carried fire.'], lost: 'Nobody knows any more who the first runners were.' },
        market: { label: 'The free market', hint: 'Every way takes half the time', did: 'There is a short way through the stalls. Everybody knows it.', tags: { open: 1 }, mark: ['weights', 'The old weights of the free market. Nearly right.'], lost: 'The market has walls now, and opening hours.' },
        garden: { label: "The healers' garden", hint: 'Embers no longer burn down there', did: 'Mint, sage, and a goat that has to be kept out.', tags: { spare: 1.4 }, mark: ['garden', "The healers' garden, older than the city."], lost: "Where the healers' garden was, there is a very fine wall." }
    }
}];
