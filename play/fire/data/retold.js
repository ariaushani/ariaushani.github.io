// The dealings with other peoples in further words, so that no scene comes twice in a game of the first two ages. What the answers do is that of the first telling in data/peoples.js, one for one.
//   RETOLD[event] = [{ title, text, picks: [[label, then, win, lose]] }]   what is left out: the label as in the first telling, and nothing said afterwards · later: another event that follows the first answer
const the = d => `the ${d.name}`, The = d => `The ${d.name}`, low = t => t[0].toLowerCase() + t.slice(1), pays = (s, d) => { const p = s.peoples.find(p => p.id === d.id); return p?.alive && p.opinion > -15; };
export const RETOLD = {
    pe_hungry: [
        { title: 'Soup without anything', text: (s, d) => `${The(d)} have begun to cook their ropes. They ask if you have something better.`, picks: [['Send a full sledge', 'They pull it home singing, and out of tune.'], ['Name a fair price'], ['Not this year', 'They thank you, which makes it worse.']] },
        { title: 'Very fat mice', text: (s, d) => `Mice have eaten the winter food of ${the(d)}. The mice look well.`, picks: [['Share ours', 'They build the next store on legs.'], ['Sell them some'], ['We have mice too', 'They look at your fat dog, and say nothing.']] },
        { title: 'Twenty days of rain', text: (s, d) => `It has rained on everything ${the(d)} wanted to eat. Something green grows on it now.`, picks: [['Send dry food', 'The baskets come back clean, with a flower in one.'], ['Swap it for something'], ['Wish them sun', 'The sun does come, a little late.']] } ],
    pe_feast: [
        { title: 'The longest night', text: (s, d) => `${The(d)} keep a fire going all through it. There is a place left for you.`, picks: [['Come with a full cart', 'Nobody sees the sun rise, because everyone is asleep.'], ['Send two dancers', 'They come back after a week, very tired.'], ['We need our sleep']] },
        { title: 'Does it hold?', text: (s, d) => `${The(d)} have a new hall. They want many people in it, and all of them jumping.`, picks: [['Bring food, and jump', 'The roof holds, and the floor nearly does.'], ['Send two drummers', 'They say that it was a good roof.'], ['Let them jump alone']] },
        { title: 'Forgotten berries', text: (s, d) => `${The(d)} left them in a bag for a month, and drank what came out. You should try it, they say.`, picks: [['Bring something to eat', 'The next day begins in the evening.'], ['Send two brave ones', 'They walk home in a very wide line.'], ['We have work to do']] } ],
    pe_border: [
        { title: 'Whose apples?', text: (s, d) => `The tree leans over the stream. ${The(d)} have picked your side as well.`, picks: [['There are enough apples'], ['Put a stone under the tree'], ['Pick their side too', 'You have never seen apples picked so fast.']] },
        { title: 'The short way home', text: (s, d) => `${The(d)} walk to the river straight through your town. Afterwards there is always some dinner missing.`, picks: [['Cook a little more'], ['Lay a path round it together'], ['Ask for some of their fish', 'They walk the long way now, and wave less.']] },
        { title: 'One knot of nets', text: (s, d) => `Your nets and those of ${the(d)} have tied themselves together. Nobody knows whose fish are in them.`, picks: [['Give them the fish'], ['Mark the water with stones'], ['Keep the fish', 'They cut their net free, very slowly.']] } ],
    pe_idea: [
        { title: '"Only looking"', text: (s, d) => `Three of ${the(d)} have been only looking since morning. Always at the same thing: ${d.techName.toLowerCase()}.`, picks: [['Let them try it', 'They break two, and then they can do it.'], ['Show it, for a trick of theirs'], ['Ask them to go', 'They walk away backwards, still looking.']] },
        { title: 'A string full of knots', text: (s, d) => `A guest from ${the(d)} ties one for every step she sees: ${d.techName.toLowerCase()}. She is nearly done.`, picks: [['Show her the last step', 'She ties it twice, to be sure.'], ['Tie some of hers in return'], ['Keep the string', 'She has a second one in her other hand.']] } ],
    pe_newruler: [
        { title: 'Somebody else speaks', text: (s, d) => `For ${the(d)} it is ${d.ruler} from today. ${d.says}`, picks: [['Give something for a good start'], ['Pay a visit', 'Somebody hands you a baby, and you are family now.'], ['Let time pass', 'It does.']] },
        { title: 'The big chair', text: (s, d) => `${d.ruler} of ${the(d)} sits in it now. ${d.says}`, picks: [['Send a gift'], ['Go and look at the chair', 'You may sit in it, for as long as a song.'], ['See what comes', 'What comes is mostly rain.']] } ],
    pe_offer: [
        { title: 'A rope with two knots', text: (s, d) => `One knot is ${the(d)}, and one is you: ${low(d.kindName)}. ${d.says}`, picks: [['Pull it tight', 'The two strongest do it, and everybody cheers for both.'], ['Not yet', 'They leave the rope with you.']] },
        { title: 'A hand held out', text: (s, d) => `${d.ruler} of ${the(d)} offers it: ${low(d.kindName)}. ${d.says}`, picks: [['Take the hand', 'It is a strong hand, and does not let go at once.'], ['Not today', 'The hand goes back under the cloak.']] },
        { title: 'They have thought about it', text: (s, d) => `All winter, say ${the(d)}: ${low(d.kindName)}. ${d.says}`, picks: [['So have we', 'It is quiet for a moment, and then somebody brings food.'], ['Think a little longer', 'They sit down, as if you meant today.']] } ],
    pe_loan: [
        { title: 'The bridge has gone', text: (s, d) => `Down the river, with a cart on it. ${The(d)} ask to borrow ${d.n} coin.`, picks: [[], [], []], later: 'pe_loanback2' } ],
    pe_loanback: [
        { title: 'The bridge stands', text: (s, d) => pays(s, d) ? `${The(d)} send your coin back, and a third more. Somebody has polished every piece.` : `${The(d)} say that the bridge never paid them either.`, picks: [[]] } ],
    pe_thief: [
        { title: 'Forty left shoes', text: (s, d) => `A trader of ${the(d)} has sold them to you. The right ones, he says, cost extra.`, picks: [['Let his people judge', 'He has to wear two left ones for a month.'], ['Our market, our law'], ['Sit down with him', 'His brother has the other half, and they do not speak.']] } ],
    pe_judge: [
        { title: 'Whose bull?', text: (s, d) => `He has walked from ${the(d)} to the ${d.otherName}, and likes it there. Both want him.`, picks: [[], [], ['Ask the bull', undefined, 'He lies down exactly between them, and they share him.', 'He walks off to somebody else, and both blame you.']] } ],
    pe_passage: [
        { title: 'Dust on the road', text: (s, d) => `Spears of ${the(d)}, in long rows. The ${d.otherName} live on the other side of you.`, picks: [['Open the road'], ['Let them pay for the dust'], ['The road is closed', 'They sit down for a day, and then they turn round.']] } ],
    pe_plea: [
        { title: 'A burned cloak', text: (s, d) => `${d.ruler} of ${the(d)} sends it without a word. The ${d.otherName} did this.`, picks: [['Send food and tools'], ['Talk to both of them', undefined, 'They stop, mostly so that you stop talking.', 'It is the only thing they agree on: you should go home.'], ['Take in their children'], ['Send the cloak back']] } ],
    pe_talks: [
        { title: 'Nobody remembers why', text: (s, d) => `${The(d)} and the ${d.otherName} have fought for so long that the reason has died of old age.`, picks: [['Invite them both', undefined, 'Two old men find out that they are cousins.', 'They come on different days.'], ['Sell to both'], ['Leave them to it']] } ],
    pe_fled: [
        { title: 'Asleep at the gate', text: (s, d) => `Forty of ${the(d)}, under one blanket. The ${d.byName} have burned their houses.`, picks: [['Let them in', 'By noon one of them is mending your gate.'], ['Bring them breakfast', 'They eat standing up, and walk on.'], ['Wake nobody', 'They leave, and have swept the place.']] } ],
    pe_threat: [
        { title: 'Very good manners', text: (s, d) => `${d.ruler} of ${the(d)} would hate to see something happen to your town. ${d.n} coin would help.`, picks: [['Pay', 'It is counted twice, and you are sent good wishes.'], ['Ask a friend', 'Somebody has a quiet word, and it stops.'], ['Invite them to see the walls', undefined, 'They look for a gap all day, and find lunch.', 'They find the gap.']] } ]
};
export const ways = id => [id, ...(RETOLD[id] || []).map((w, i) => `${id}${i + 2}`)];
// The further tellings as events of their own: pe_hungry2, pe_hungry3 …
export const retold = E => Object.fromEntries(Object.entries(RETOLD).flatMap(([id, all]) => all.map((w, i) => [`${id}${i + 2}`, { ...E[id], id: `${id}${i + 2}`, title: w.title, text: w.text, picks: E[id].picks.map((p, k) => { const [label, then, win, lose] = w.picks[k], q = { ...p, then }; if (label) q.label = label; if (win) q.win = { ...p.win, text: win }; if (lose) q.lose = { ...p.lose, text: lose }; if (w.later && p.later) q.later = { ...p.later, event: w.later }; return q; }) }])));
