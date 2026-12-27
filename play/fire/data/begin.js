// The first minutes of a people that has just said what it is: what it knows at once, what stands half built already, and the goals that come before all others. Rules in sim/begin.js.
//   BEGIN  { knows: an idea, site: a building, built: how much of it stands already, crew: who goes there at once, asks: an event, goals }    `first`: before the other goals, and no chapter waits for them
//   HUNTS  the great hunt, only for the spear people: { time: seconds, hides, food: for each hunter, chance: that nobody is lost, well, badly: how it is told, in turn }
export const HUNTS = {
    fast: { time: 40, hides: 5, food: 7, chance: .75, label: 'Run, all at once', note: 'Three times in four it goes well.', well: ['They ran for a day and a night. Nobody can lift an arm, and everybody eats.', 'It was over before noon. They argue about who was fastest.', 'They drove the herd into the river bend, and it had nowhere to go.'], badly: ['The herd turned round. One of them did not come back.', 'Somebody shouted too early. One place by the fire is empty.', 'It went wrong at the ford. They carry less home than they took.'] },
    slow: { time: 85, hides: 3.5, food: 6, chance: 1, label: 'Follow them quietly', note: 'Twice as long, and everyone comes back.', well: ['They walked behind the herd for days. It hardly noticed.', 'They waited in the reeds for two days, and then everyone threw at once.', 'They know the path of the herd by heart now. They were there first.'] }
};
const mine = list => list.map(g => ({ ...g, first: true, extra: true }));
export const BEGIN = {
    river: { knows: 'boats', site: 'canoes', built: .5, crew: 2, goals: mine([
        { id: 'b_boat', text: 'Send out the first boat', why: 'The landing is half built. When it stands, two people cross the river.', is: (s, q) => [q.flag('b_boat'), 1] },
        { id: 'trade1', text: 'Swap something with your neighbours', why: 'Every landing sends out a group of traders. This one is waiting.', if: (s, q) => q.flag('b_boat') && (q.swap() || q.routes()), is: (s, q) => [q.routes(), 1], show: { tab: 'trade' } }]) },
    fire: { knows: 'pots', site: 'emberhouse', built: 0, goals: mine([
        { id: 'b_burn', text: 'Finish a building with fire', why: 'Burn wood, and it stands at once. The first time costs nothing.', is: (s, q) => [q.tally('rushed'), 1] }]) },
    field: { knows: 'seeds', site: 'garden', built: .5, goals: mine([
        { id: 'b_garden', text: 'Send 3 people to the garden', why: 'What they plant in spring comes back twice in autumn.', is: (s, q) => [q.at('farm'), 3], show: { kind: 'garden' } },
        { id: 'b_harvest', text: 'Bring in the first harvest', why: 'At the end of autumn. Whoever smells it will come.', is: (s, q) => [q.flag('b_harvest'), 1] }]) },
    spear: { knows: 'spears', asks: 'b_spear', goals: mine([
        { id: 'b_hunt', text: 'Go on the first great hunt', why: 'Quick and dangerous, or slow and safe.', is: (s, q) => [q.tally('hunts'), 1] },
        { id: 'lodge1', text: "Build a hunters' lodge", why: 'Only you build it. It stands where the herd passes.', if: (s, q) => q.tally('hunts') > 0, is: (s, q) => [q.count('lodge'), 1], show: { build: 'lodge' } }]) },
    star: { site: 'starmound', built: .5, asks: 'b_star', goals: mine([
        { id: 'b_watch', text: 'Choose what to watch for', why: 'It helps you once, and soon.', is: (s, q) => [q.flag('b_watch'), 1] },
        { id: 'mound3', text: 'Send 3 people up the star mound', why: 'Whoever lies there has ideas.', is: (s, q) => [q.at('starmound'), 3], show: { kind: 'starmound' } }]) }
};

const beside = s => s.peoples.find(p => p.id === s.rival?.id);
export const events = {
    b_river: { note: true, icon: 'fish', title: 'The first boat is back', text: s => beside(s) ? `It lies low in the water. The ${beside(s).name} want to swap again.` : 'It lies low in the water, and they want to go again.', picks: [{ label: 'Pull it in', does: [{ call: 'meetrival' }, { flag: 'b_boat' }, { flag: 'trade' }, { good: 'hides', add: 12 }, { good: 'stone', add: 12 }] }] },
    b_field: { note: true, icon: 'food', title: 'The first harvest', text: 'More than anyone can carry. Two families smelled it from the ridge, and stayed.', picks: [{ label: 'Carry it in', does: (s, d, q) => [{ flag: 'b_harvest' }, { good: 'food', add: 15 + 7 * q.at('farm') }, { people: 2, why: 'Two families have come for the first harvest' }] }] },
    b_spear: { small: true, now: true, show: 'crossing', icon: 'hides', title: 'The great herd', text: 'Hundreds of them, on their way into the hills. How do we go after them?', picks: Object.entries(HUNTS).map(([how, H]) => ({ label: H.label, note: H.note, does: [{ call: 'hunt', how }], lean: how === 'fast' ? { might: 1 } : { reason: 1 } })) },
    b_star: { small: true, now: true, icon: 'star', title: 'The first night watch', text: 'Somebody will sit up there every night now. Looking for what?', picks: [
        { label: 'Eyes in the dark', does: [{ flag: 'b_watch' }, { call: 'watch' }], lean: { might: 1 }, then: 'Whatever comes next will not come as a surprise.' },
        { label: 'Rings round the moon', does: [{ flag: 'b_watch' }, { key: 'cold', by: -.4, for: 480, why: 'They saw the winter coming' }, { key: 'winterfood', by: .2, for: 480, why: 'They saw the winter coming' }], lean: { reason: 1 }, then: 'A wide ring means frost in three days. A narrow one means a blanket.' },
        { label: 'The ones that move', does: (s, d, q) => [{ flag: 'b_watch' }, q.has('stories') ? { insight: 'burial' } : { tech: 'stories' }, { ideas: 4 }], lean: { spirit: 1 }, then: 'By autumn every one of them has a name, and a quarrel with another.' }] }
};
