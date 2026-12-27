// The people at the table: what they fear, what they want, how they sound when they bend the truth, and all they say when nobody asked.

// Ways of speaking. Each minister has one that means nothing, and one that comes when the truth is bent. Which is which has to be found out.
// how: how the record names it when it is quoted without words of its own
export const MARKS = {
    swear: { pre: ['On the head of my best goat,', 'By my own two eyes,', 'May my teeth fall out,', 'As sure as I love my mother,', 'As sure as the river is wet,', 'By my grandfather\'s grave,', 'Strike me dumb if not,', 'I give you my word,', 'By my mother\'s bones,', 'May my hand fall off,', 'On my children\'s heads,', 'As true as I stand here,', 'By the bread I eat,', 'I swear by the river,', 'May I go blind,', 'Cross my heart,'] },
    praise: { pre: ['Everybody envies us for you:', 'May I say how wise that is:', 'You ask better than any judge:', 'My favourite hour is with you:', 'You have such a sharp mind:', 'I told them you would know:', 'Only you can understand this:', 'One feels safe with you:', 'You of all people will see it:', 'Nobody listens as you do:', 'With your good eyes you know it:', 'It was your idea, really:', 'A wise head like yours knows:', 'I always praise you for this:', 'You are cleverer than all of us:', 'How well you look today:'] },
    all: { pre: ['The whole town talks of it:', 'My neighbours say it daily:', 'Nobody I know doubts it:', 'Both my sisters say so:', 'The barber told me too:', 'Every baker will tell you:', 'The boatmen talk of nothing else:', 'One only has to go outside:', 'Everybody says it:', 'Ask anybody:', 'The whole street knows:', 'They say it at every well:', 'All my friends agree:', 'One hears it everywhere:', 'Nobody doubts it:', 'Even the children know:'] },
    small: { pre: ['Nothing for a wise head:', 'Hardly a matter at all:', 'A crumb, no more:', 'I only mention it in passing:', 'Just between two figs:', 'It will hardly be noticed:', 'Do not even sit down for it:', 'Nobody will ask later:', 'Only a small thing:', 'Hardly worth your time:', 'No need to worry:', 'A trifle, really:', 'Sleep well tonight:', 'Do not frown like that:', 'It is nothing:', 'We are soon done here:'] },
    tired: { pre: ['My knees, my poor knees:', 'I have given everything:', 'Nobody thanks me for it:', 'I will not live long like this:', 'If only you knew my days:', 'I should be in bed:', 'I have not eaten since yesterday:', 'I do it all alone:', 'I have not slept for days:', 'My back hurts from it:', 'I say it with a heavy heart:', 'Nobody knows what I carry:', 'I have wept over this:', 'After all I have done here:', 'I am only a poor servant:', 'My head aches:'] },
    old: { pre: ['The first settlers knew it:', 'My old teacher said it:', 'My mother did it no other way:', 'One used to know such things:', 'My aunt always said it:', 'It stands in the old song:', 'So we did it as children:', 'The song of the harvest says it:', 'As my father always said,', 'It has always been so:', 'My grandmother knew it:', 'The old ones say it too:', 'In my young days one knew:', 'So it was in the old land:', 'My uncle saw it once:', 'It is an old rule:'] },
    haste: { post: [', or it is over', ', and I have already packed', ', and the men are waiting outside', ', so let us not talk long', ', and the boat is waiting', ', say yes before the lamp is out', ', I have already told them to begin', ', and do not sleep on it', ', and it must be today', ', and tomorrow is too late', ', quick, before noon', ', and every hour counts', ', there is no time to ask', ', now or never', ', we should have gone already', ', so nod, and I run'] },
    foe: { post: [', and I sleep badly since I know who', ', and not everybody wants you to know', ', and I have seen them nod to each other', ', and there is a hand behind it', ', and I sleep with a knife now', ', and I saw a shadow at the window', ', and one of us sits here falsely', ', and somebody has been in my room', ', and somebody is laughing at us', ', and not all here are your friends', ', and I know who whispers', ', and somebody wants us to fail', ', and we are being watched', ', and somebody paid for that', ', and there are ears at this door', ', and I name no names'] },
    away: { pre: ['(rubs one eye)', '(speaks very quietly)', '(hides both hands)', '(looks for something in the sleeve)', '(plays with the lamp)', '(looks at your ear)', '(wipes the table)', '(speaks to the wall)', '(looks past you)', '(looks at the floor)', '(turns the ring)', '(counts the ceiling beams)', '(studies both hands)', '(coughs)', '(folds a cloth, twice)', '(looks at the door)'] },
    smile: { pre: ['(smiles at the lamp)', '(laughs, and stops)', '(smiles with half the mouth)', '(giggles)', '(smiles before speaking)', '(laughs at nothing)', '(shows all teeth)', '(smiles, and nods, and smiles)', '(smiles a little too long)', '(laughs)', '(pats your arm)', '(beams)', '(winks)', '(chuckles)', '(grins at the others)', '(smiles at the wall)'] },
    round: { pre: ['Nine times out of ten:', 'A thousand witnesses:', 'I have checked it fifty times:', 'A hundred years I have said it:', 'Ninety out of a hundred know it:', 'As sure as a thousand sunrises:', 'Twenty scribes would write it:', 'A million flies cannot be wrong:', 'A thousand times yes:', 'A hundred to one:', 'Ten out of ten say it:', 'I have said it a thousand times:', 'A hundred men will tell you:', 'I bet a hundred goats:', 'Nine hundred reasons, one word:', 'For the hundredth time:'] }
};

// What somebody is afraid of. It says when the truth is bent, and all of it can be seen at the table. is(minister, matter, other side's minister, society)
export const FEARS = {
    passed: { text: 'of being passed over', is: m => m.last === 'passed' },
    blame: { text: 'of blame, when things go badly', is: (m, q, o, s) => s.d[m.dom] < 43 },
    foe: { text: 'of {foe}', is: (m, q, o) => o?.dom === m.foe },
    trouble: { text: 'when trouble is near', is: (m, q, o, s) => !!s.crisis },
    cost: { text: 'of everything that costs grain', is: (m, q) => q.k === 'cost' },
    strangers: { text: 'of strangers', is: (m, q) => q.k === 'outside' },
    seat: { text: 'of losing a good seat', is: m => m.w >= 58 },
    out: { text: 'of being sent away', is: m => m.w <= 35 },
    spoilt: { text: 'Careless after being believed', is: m => m.last === 'believed' }
};

// What somebody wants, asked for one day. ask: what they say · yes, no: [answer, what it costs] · did, not: what comes of it at once · late: years later, [text, effect]
export const WISHES = {
    title: { wants: 'a title', ask: ['Nobody listens as well as you do. A small title would help me.'], yes: ['Give a title', 'The others will notice'], no: ['No titles', 'A long face'], did: '"{title}" stands over the door now.', not: '{n} says it was only a joke.', late: ['{n} got a title in year {y}. Now the cook wants one too.', { fairness: -7, belief: -3 }] },
    cousin: { wants: 'a chair for a cousin', ask: ['You have such a good eye for people. My cousin is looking for work.'], yes: ['Hire the cousin', 'A key in his hand'], no: ['No cousins', 'A family is hurt'], did: 'The cousin has the key now, and a very clean table.', not: 'The cousin goes back to his goats.', good: ['The cousin you hired in year {y} has put all the lists in order.', { economy: 6 }], late: ['The cousin you hired in year {y} is gone. So is the silver.', { economy: -8, trust: -6 }] },
    house: { wants: 'a house on the hill', ask: ['With a house on the hill I could always see how well you rule.'], yes: ['Give the house', 'Everybody can see it'], no: ['No house', 'A long face'], did: 'The house on the hill has two floors, and a wall.', not: '{n} says the old house is also very nice.', late: ['The house on the hill, year {y}: today there are nine of them, and a gate.', { fairness: -9, people: -3 }] },
    quiet: { wants: 'a mistake forgotten', ask: ['You are always so kind. {slip} Must everybody hear of it?'], yes: ['Keep it quiet', 'Until somebody talks'], no: ['Say it aloud', 'It hurts one person'], did: 'Nobody hears of it. {n} brings you honey.', not: 'It was said aloud in the market. {n} stood beside it, and was red.', late: ['What you kept quiet in year {y} is a song in the beer house now.', { trust: -12, belief: -4 }], hide: true },
    stone: { wants: 'a stone with a name on it', ask: ['People will speak of you for ever. But who will know my name?'], yes: ['Raise a stone', 'Ten men for a month'], no: ['Names fade', 'As everybody\'s'], did: 'The stone is taller than was agreed.', not: '{n} begins to write a name on small things.', mark: ['statue', 'A stone with the name of {n}. It is taller than was agreed.'], late: ['Children think {n}, from the stone of year {y}, built the town.', { trust: -4, belief: 3 }] },
    feast: { wants: 'a feast', ask: ['Under you even work is a joy. May my people have a feast?'], yes: ['Hold the feast', 'Thirty sacks in a night'], no: ['Work on', 'Tired hands'], did: 'They dance until the lamps are empty.', not: 'They work on. One hears it.', late: ['Children born after the feast of year {y} are called feast children.', { people: 5 }] },
    child: { wants: 'a wedding across the river', ask: ['You have a warm heart. My daughter loves a man from the other bank.'], yes: ['Let them marry', 'Strangers at the table'], no: ['Keep her here', 'She will weep'], did: 'She crossed the river with a goat, and a lot of pots.', not: 'She stands on the bank every evening.', late: ['The wedding of year {y}: her sons row over, and warn you of trouble.', { military: 7 }], bad: ['The daughter you kept here in year {y} went anyway, at night.', { people: -5 }], open: true }
};
export const SLIPS = { economy: 'I have lost sixty sacks.', military: 'My men ran away from a cow.', people: 'I gave a man the wrong herb.', belief: 'I sang the wrong name at a burial.' };
export const TITLES = { economy: 'Keeper of All Bread', military: 'Shield of the Town', people: 'Hand of the Healers', belief: 'Voice of the Temple' };
export const ROLE = { economy: 'storekeeper', military: 'captain', people: 'healer', belief: 'temple keeper' };

// One who counts for too much acts without asking. [text, what kind of deed]
export const ALONE = {
    military: [['{n} has shut the gate for a week. You hear of it afterwards.', 'shut'], ['{n} has had three people taken away. The list came later.', 'force'], ['{n} has written a law. It is about boots.', 'force'], ['{n} has doubled the guard, and told everybody but you.', 'shut'], ['{n} has moved the market, to see it better from the wall.', 'shut']],
    economy: [['{n} has sold the winter wool. The price was good.', 'favour'], ['{n} has given the best stall to a friend.', 'favour'], ['{n} has made bread dearer. You read it on a wall.', 'favour'], ['{n} has sold the shade in the market, by the hour.', 'favour'], ['{n} has cut down the palms by the road, for crates.', 'fell']],
    people: [['{n} has opened the stores to the poor quarter. It was meant well.', 'share'], ['{n} has sent the builders home, to rest.', 'gentle'], ['{n} has put nine families into the guard house.', 'share'], ['{n} has forbidden beer. For your own good.', 'shut'], ['{n} has given away your winter coat.', 'share']],
    belief: [['{n} has added a feast day. It was yesterday.', 'kept'], ['{n} has sent the market home. It was too loud for the evening song.', 'shut'], ['{n} has changed your name in the song.', 'hide'], ['{n} has closed the beer house until the moon is full.', 'shut'], ['{n} lets nobody marry without an evening of advice.', 'shut']]
};
// One who counts for nothing, or is hurt, lets something happen.
export const LET = {
    military: ['The gate stood open all night. {n} says nobody had asked.', 'A sheep walked past six guards. {n} shrugs.', 'Somebody stole the drum of the guard. {n} did not run after it.'],
    economy: ['Damp got into the grain. {n} had mentioned it once, quietly.', 'The mice had a good winter. {n} had stopped counting.', 'Two carts left for the wrong town. {n} watched them go.'],
    people: ['{old} lay ill for a week before you heard. {n} had stopped telling you things.', 'A roof leaked on nine cradles. {n} had waited to be asked.', 'The healers went home early. {n} did not hold them.'],
    belief: ['Nobody lit the evening fire. {n} had waited for you.', 'They buried a man without a song. {n} had not been asked.', 'The feast was forgotten. {n} had remembered it, alone.']
};

// Alone with somebody, in the evening.
export const HELLO = { good: ['{n} comes in, and sits down without being asked.', '{n} has brought figs.', '{n} looks round, and is glad that nobody else is here.'], fair: ['{n} comes in, and waits.', '{n} stands by the lamp.', '{n} closes the door, not quite.'], bad: ['{n} stays standing.', '{n} looks at the lamp, not at you.', '{n} has kept the coat on.'] };
export const HABIT = {
    swear: 'swears', praise: 'praises you', all: 'says that everybody says so', small: 'makes things small', tired: 'complains', old: 'speaks of the old ones', haste: 'is in a hurry', foe: 'speaks of enemies', away: 'cannot look at you', smile: 'smiles so much', round: 'uses big numbers', plain: 'speaks quite plainly'
};
// Those who have been sent away are still somewhere.
export const GONE = {
    raiders: ['{n} stands in the first boat. You sent {n} away in year {y}.', 'military'], thief: ['Somebody laughs in the beer house. It is {n}, sent away in year {y}, who had always known.', 'economy'], fever: ['{n}, sent away in year {y}, would have known the herb.', 'people'], strike: ['{n}, sent away in year {y}, sits with the builders, and pours beer.', 'any'],
    kind: ['{n}, who once sat here, comes back for a week, and helps.', 'any']
};
