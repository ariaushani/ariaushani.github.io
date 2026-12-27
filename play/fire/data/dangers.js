// Dangers that can be seen coming, in the first two ages. Each is told a few minutes ahead, with three things that help. Two of them are enough; with one it hurts, with none it hurts more.
//   age, icon, name        name: as in "The wolves: in 2 minutes"
//   season                 comes at the beginning of that season (0 spring … 3 winter), else after `lead` seconds
//   chapter, when(s, q)    when it may come at all
//   title, text            how it is told
//   needs                  [{ text: n => …, want: (s, q), if(s, q) }] with good: 'wood' or tech: 'spears', or else have: (s, q) and show: three that fit, those that are not there yet first; how much is wanted is settled when it is told
//                          must: it is always among the three · show: { guard: true }: people who leave their work for it until it is over (sim/dangers.js)
//   enough(s, q, d)        what is enough all by itself · eyes: something waits in the dark round the fire
//   held                   { title, text, does }; half of the goods that were asked for is used up on top of it
//   hurt                   { title, text(k), picks(s, q, k, d) } with k 1 (one thing was ready) or 2 (nothing was): who pays is the player's choice
const part = (q, good, share) => -Math.ceil(q.good(good) * share), year = 240, last = 720;
const wood = { good: 'wood', text: n => `Have ${n} wood` }, learn = (tech, name, more = {}) => ({ tech, text: () => `Learn ${name}`, want: () => 1, ...more }), build = (kind, name, n = 1, more = {}) => ({ text: () => name, have: (s, q) => q.count(kind), want: () => n, show: { build: kind }, ...more }), even = n => n > 100 ? Math.floor(n / 10) * 10 : n, full = (q, good, k) => even(Math.floor(q.room(good) * k)), food = k => ({ text: n => `Have ${n} food`, good: 'food', want: (s, q) => Math.max(full(q, 'food', s.age > 1 ? .8 : .94), Math.min(full(q, 'food', .95), Math.round(q.people() * k))) }), post = job => ({ text: n => `Let ${n} people ${job}`, have: (s, q) => q.guard(), want: (s, q) => Math.max(2, Math.round(q.people() * .25)), show: { guard: true }, must: true, if: s => s.calling !== 'star' }), happy = n => ({ text: () => `Spirits at ${n}`, have: (s, q) => q.spirits(), want: () => n, show: { spirits: true }, if: (s, q) => q.spirits() >= n - 7 }),
    crowd = { have: (s, q) => q.people(), want: (s, q) => q.people() + 2, show: { growth: true }, if: (s, q) => Math.min(q.homes(), q.most()) >= q.people() + 2 }, safe = { text: n => `Safety at ${n}`, have: (s, q) => q.safety(), want: (s, q) => Math.round(q.safety() + q.shield().by * .8), show: (s, q) => q.shield()?.show || { tab: 'army' }, if: (s, q) => !!q.shield() };
// Those for whom one thing is enough (the star people) are asked for more of what is not there yet, and leave the guard to others.
const seen = (...goods) => goods.map(good => ({ good, text: n => `Have ${n} ${good}`, want: (s, q) => Math.ceil(Math.max(q.good(good) * 1.3 + 6, q.room(good) * .35)), if: (s, q) => s.calling === 'star' && Math.max(q.good(good) * 1.3 + 6, q.room(good) * .35) <= q.room(good) * .92 }));
const lost = (n, why) => ({ people: -n, why }), sad = (k, why, by = 6) => ({ key: 'spirits', by: -by * k, for: year * k, why }), broken = { call: 'broken' };
export const DANGERS = {
    wolves: {
        age: 1, icon: 'wolf', eyes: true, name: 'The wolves', season: 3, chapter: [0, 2], title: 'They are coming back', text: 'The tracks go round the camp, closer every night.',
        needs: [post('keep watch at night'), { ...wood, want: (s, q) => 12 + q.people() }, { text: n => `Have ${n > 1 ? `${n} shelters or tents` : 'a shelter or tent'}`, have: (s, q) => q.count('home'), want: (s, q) => Math.max(1, Math.ceil((q.people() - 5) / 3)), show: { build: 'shelter' } }, learn('spears', 'Spears', { if: (s, q) => q.has('sharpstone') && !q.has('spears') }), { ...crowd, text: n => `Have ${n} people`, want: (s, q) => q.people() + 1, if: null }, ...seen('hides', 'stone')],
        held: { title: 'The wolves turn away', text: 'Nine wolves looked at the fires, and left. One young one sat down.', does: [{ flag: 'wolfcub' }, { good: 'hides', add: 6 }, { key: 'spirits', by: 6, for: year, why: 'The wolves turned away' }] },
        hurt: { title: 'Night of the wolves', text: k => k > 1 ? 'The fire was low. They came from three sides.' : 'They came from the side where it was dark.', picks: (s, q, k) => [
            { label: 'Go after them', does: [lost(1, 'Lost to the wolves'), { good: 'hides', add: 8 }], lean: { might: 1 }, then: 'The children wear teeth now, and one place is empty.' },
            { label: 'Give them the meat', does: [{ good: 'food', add: part(q, 'food', .3 * k) }, { flag: 'wolfcub' }], lean: { spirit: 1 }, then: 'They eat and go, and one young wolf looks back.' },
            { label: 'Build the fire high', does: [{ good: 'wood', add: part(q, 'wood', .4 * k) }, sad(k, 'The night of the wolves', 4)], lean: { reason: 1 }, then: 'By morning there is hardly a stick left.' }] }
    },
    frost: {
        age: 1, icon: 'winter', name: 'The hard frost', season: 3, chapter: [1, 5], when: (s, q) => q.tally('winters') >= 1, title: 'The spiders come inside', text: '"A hard winter," says the oldest woman. "The kind that cracks stones."',
        needs: [post('keep the fires all night'), { ...wood, want: (s, q) => full(q, 'wood', .95) }, learn('sewing', 'Sewn clothes', { if: (s, q) => q.has('tanning') }), { text: n => `Have homes for ${n}`, have: (s, q) => q.homes(), want: (s, q) => q.people() + 2, show: { line: 'home' } }, food(1.6), ...seen('hides')],
        held: { title: 'The stones cracked', text: 'Birds fell from the air. Inside, they told the stories that take three nights.', does: [{ ideas: 8 }, { key: 'spirits', by: 6, for: year, why: 'Warm in the hard frost' }] },
        hurt: { title: 'Ice in the waterskins', text: k => k > 1 ? 'Not enough wood, fur or room, for nine nights.' : 'It would have been enough for a common winter.', picks: (s, q, k) => [
            { label: 'Burn whatever burns', does: [broken, { good: 'wood', add: part(q, 'wood', .3 * k) }], lean: { reason: 1 }, then: 'A hut, at least, can be built again.' },
            { label: 'Everyone into one hut', does: [sad(k, 'Nine nights in one hut', 7)], lean: { spirit: 1 }, then: 'Nobody dies, and nobody ever talks about it.' },
            { label: 'Every family for itself', does: [lost(k + 1, 'Lost to the frost')], lean: { might: 1 }, then: 'In the morning, one of the huts is quiet.' }] }
    },
    fever: {
        age: 1, icon: 'ill', name: 'The fever', chapter: [2, 5], when: (s, q) => q.people() >= 11, title: 'The wrong smoke', text: 'People upriver are burning their own huts. "Fever," they call. "Do not come near."',
        needs: [post('look after the sick'), build('healer', "Build a healer's hut", 1, { if: (s, q) => q.has('herbs') || q.count('healer') }), learn('herbs', 'Healing herbs', { if: (s, q) => q.has('stories') && !q.has('herbs') }), food(1.7), happy(62), { ...wood, text: n => `Have ${n} wood`, want: (s, q) => full(q, 'wood', .95) }, ...seen('hides')],
        held: { title: 'The fever goes by', text: 'Four were ill. On the fifth day all four complained about the food.', does: [{ flag: 'ill' }, { ideas: 8 }, { key: 'health', by: 6, why: 'What the fever taught us' }] },
        hurt: { title: 'Fever', text: k => k > 1 ? 'One child is hot and tired. Then nine people are.' : 'One child is hot and tired. Then five people are.', picks: (s, q, k) => [
            { label: 'Everyone looks after everyone', does: [{ flag: 'ill' }, { good: 'food', add: part(q, 'food', .25 * k) }, { key: 'make.food', by: -.2 * k, for: 90, why: 'Fever in the camp' }], lean: { spirit: 1 }, then: 'Nearly everything is eaten, and nobody is missing.' },
            { label: 'Send the sick away', does: [{ flag: 'ill' }, lost(k + 1, 'Lost to fever'), sad(1, 'Those we sent away')], lean: { reason: 1 }, then: 'Not all of them come back.' },
            { label: 'Burn the first hut', does: [{ flag: 'ill' }, broken, sad(k, 'A hut burned down', 3)], lean: { might: 1 }, then: 'They watch until nothing is left, then go and wash.' }] }
    },
    drought: {
        age: 1, icon: 'dry', name: 'The dry summer', season: 1, chapter: [2, 5], title: 'The moss is grey', text: 'Hardly any snow, hardly any rain. The river has a new beach.',
        needs: [post('carry water'), food(2.2), { text: n => `Fishing places for ${n}`, have: (s, q) => q.jobs('fish'), want: (s, q) => q.jobs('fish') + 2, show: { kind: 'fishing' }, if: (s, q) => q.has('fishing') }, learn('drying', 'Drying food', { if: (s, q) => q.has('firekeeping') && !q.has('drying') }), build('rack', 'Build a drying rack', 1, { if: (s, q) => q.has('drying') && !q.count('rack') }), { text: () => 'One more food store', have: (s, q) => q.count('store') + q.count('larder'), want: (s, q) => q.count('store') + q.count('larder') + 1, show: { line: 'store' } }, ...seen('hides', 'wood')],
        held: { title: 'A summer without rain', text: 'Everyone ate dried fish until they dreamed of it. There was enough.', does: [{ key: 'winterfood', by: .1, why: 'What the dry summer taught us' }, { key: 'spirits', by: 6, for: year, why: 'We came through the dry summer' }] },
        hurt: { title: 'Dust', text: k => k > 1 ? 'Nothing on the bushes, and not much in the pits.' : 'Nothing on the bushes, and a long time until autumn.', picks: (s, q, k) => [
            { label: 'Eat less', does: [sad(k, 'The hungry summer', 7), { key: 'eat', by: -.2, for: 120, why: 'Everyone eats less' }], lean: { reason: 1 }, then: 'They grow thin, and short with one another.' },
            { label: 'Send a few away', does: [lost(k + 1, 'They went to look for rain'), { key: 'make.food', by: .1, for: 120, why: 'Fewer at the bushes' }], lean: { trade: 1 }, then: 'One mother looks down the valley every evening.' },
            { label: 'Open every pit', does: [{ good: 'food', add: part(q, 'food', .3 * k) }], lean: { spirit: 1 }, then: 'Everyone feels that somebody should have thought of this earlier.' }] }
    },
    thieves: {
        age: 1, icon: 'raid', name: 'The strangers', chapter: [2, 5], when: (s, q) => q.good('food') > 30, title: 'Footprints', text: 'Six strangers are counting your stores at night. One is very large.',
        needs: [post('keep watch at night'), safe, learn('dogs', 'Dogs', { if: (s, q) => q.has('spears') && q.has('kinship') && !q.has('dogs') }), learn('fences', 'Thorn fences', { if: (s, q) => q.has('axes') && !q.has('fences') }), happy(65), { ...crowd, text: n => `Have ${n} people` }, ...seen('stone', 'wood')],
        held: { title: 'Somebody barks first', text: 'There was some shouting. They left two baskets and one very large shoe.', does: [{ good: 'hides', add: 10 }, { key: 'spirits', by: 6, for: year, why: 'The strangers ran' }, { call: 'keep', id: 'shoe' }] },
        hurt: { title: 'They had counted well', text: k => k > 1 ? 'Nobody heard anything. The pits are open.' : 'Somebody shouted, but too late. The pits are open.', picks: (s, q, k) => [
            { label: 'Follow them', chance: s => Math.min(.8, .35 + (s.tech.done.spears ? .15 : 0) + (s.tech.done.bows ? .15 : 0) + (s.tech.done.dogs ? .1 : 0)), win: { text: 'Six hungry men and your baskets. You take the baskets.', does: [{ good: 'hides', add: 10 }] }, lose: { text: 'It was a trap.', does: [lost(k, 'Lost in the chase'), sad(1, 'The chase')] }, lean: { might: 2 } },
            { label: 'Let it go', does: [{ good: 'food', add: part(q, 'food', .28 * k) }, { good: 'hides', add: part(q, 'hides', .3 * k) }], lean: { reason: 1 }, then: 'For a while everyone sleeps with one eye open.' },
            { label: 'Send them a gift', does: [{ good: 'food', add: part(q, 'food', .2 * k) }, { good: 'hides', add: part(q, 'hides', .5) }, { trust: 'met', by: 8, why: 'A gift to thieves' }], lean: { trade: 2 }, then: 'Nobody along the river knows what to say to that.' }] }
    },

    flood: {
        age: 2, icon: 'water', name: 'The flood', season: 0, chapter: [0, 4], when: (s, q) => q.people() >= 18, title: 'Rain in the mountains', text: '"It is all coming to you," says a herdsman, wet to the bone.',
        needs: [post('stay on the river bank'), { text: n => `Have ${n} wood`, good: 'wood', want: (s, q) => full(q, 'wood', .8) }, { text: n => `Have ${n} bricks`, good: 'bricks', want: (s, q) => Math.min(40 + s.story.chapter * 10, Math.floor(q.room('bricks') * .8)) }, learn('canals', 'Canals', { if: (s, q) => q.has('ploughing') && !q.has('canals') }), build('granary', 'Build a granary', 1, { if: (s, q) => q.has('granaries') && !q.count('granary') }), food(3), ...seen('stone')],
        held: { title: 'The river stays put', text: 'Three nights with baskets of earth. What the water leaves is black and rich.', does: [{ key: 'make@farm', by: .25, for: last, why: 'Black mud from the flood' }, { key: 'spirits', by: 6, for: year, why: 'We held the river' }] },
        hurt: { title: 'The river visits', text: k => k > 1 ? 'It came at night, through the doors. The lower town is a lake.' : 'The bank held for two nights. The lower fields are under water.', picks: (s, q, k) => [
            { label: 'Save the people', does: [{ good: 'food', add: part(q, 'food', .25 * k) }, broken, { key: 'make@farm', by: .15, for: last, why: 'Black mud from the flood' }], lean: { spirit: 1 }, then: 'On the roofs they count heads: always the right number.' },
            { label: 'Save the grain', does: [lost(k + 2, 'Lost to the river'), { key: 'make@farm', by: .15, for: last, why: 'Black mud from the flood' }], lean: { reason: 1 }, then: 'Nearly all of it is dry, and nobody is proud.' },
            { label: 'Drown the fields', does: [{ key: 'make.food', by: -.2 * k, for: year, why: 'Drowned fields' }], lean: { might: 1 }, then: 'The town is safe, and the farmers say nothing.' }] }
    },
    plague: {
        age: 2, icon: 'ill', name: 'The coughing sickness', chapter: [1, 4], when: (s, q) => q.people() > 26, title: 'A cough comes closer', text: 'Three days away, nobody opens the doors. It comes as fast as people walk.',
        needs: [post('look after the sick'), build('health', 'Have a healer or baths', 1, { show: { line: 'health' }, if: (s, q) => !q.count('health') }), { text: () => 'One more healer or baths', have: (s, q) => q.count('health'), want: (s, q) => q.count('health') + 1, show: { line: 'health' }, if: (s, q) => q.count('health') === 1 }, learn('baths', 'Clean water', { if: (s, q) => !q.has('baths') && q.has('mudbrick') }), food(3.2), { text: n => `Have homes for ${n}`, have: (s, q) => q.homes(), want: (s, q) => q.people() + 4, show: { line: 'home' } }, happy(80), ...seen('cloth')],
        held: { title: 'It coughs, and leaves', text: 'A clean bed for everyone who needed one, and few graves.', does: [{ flag: 'ill2' }, { key: 'health', by: 10, why: 'What the sickness taught us' }, { ideas: 25 }] },
        hurt: { title: 'The coughing sickness', text: k => k > 1 ? 'It came with the caravan, or the rats. No street is without it.' : 'It came with the caravan, or the rats, depending on whom you ask.', picks: (s, q, k) => [
            { label: 'Shut the sick away', does: [{ flag: 'ill2' }, lost(k * 2 + 1, 'Lost to the coughing sickness'), sad(k, 'Shut doors', 8)], lean: { reason: 1 }, then: 'It is cruel, and it works.' },
            { label: 'Care for everyone', does: [{ flag: 'ill2' }, lost(k * 2 + 2, 'Lost to the coughing sickness'), { good: 'food', add: part(q, 'food', .15 * k) }, { key: 'spirits', by: 6, for: last, why: 'We cared for our own' }], lean: { spirit: 2 }, then: 'Those who died nursing have a day of their own.' },
            { label: 'Close the market', if: (s, q) => q.count('market') > 0, does: [{ flag: 'ill2' }, { good: 'coin', add: part(q, 'coin', .35 * k) }, { key: 'make@market', by: -.5, for: year, why: 'The market is closed' }, lost(k + 1, 'Lost to the coughing sickness')], lean: { trade: 1 }, then: 'Grass grows on the square, and it is over sooner.' }] }
    },
    blaze: {
        age: 2, icon: 'fire', name: 'The dry wind', season: 1, chapter: [1, 4], when: (s, q) => q.count('home') >= 4, title: 'Wind like an oven', text: 'Yesterday a spark fell on a roof. Somebody saw it in time. Yesterday.',
        needs: [post('stand by with buckets'), { text: () => 'Homes away from the smoke', have: (s, q) => +(q.smoky() === 0), want: () => 1, show: { line: 'home' }, if: (s, q) => q.smoky() > 0 }, build('bathhouse', 'Build wells and baths', 1, { if: (s, q) => q.has('baths') && !q.count('bathhouse') }), learn('mudbrick', 'Mud brick', { if: (s, q) => !q.has('mudbrick') }), { text: n => `Have ${n} mud-brick houses`, have: (s, q) => q.count('mudhouse'), want: (s, q) => q.count('mudhouse') + 2, show: { build: 'mudhouse' }, if: (s, q) => q.has('mudbrick') }, build('watchtower', 'Build a watchtower', 1, { if: (s, q) => q.has('mudbrick') && !q.count('watchtower') }), ...seen('stone', 'cloth')],
        held: { title: 'Sparks', text: 'A roof caught fire. Everyone told everyone where they had stood with their bucket.', does: [{ key: 'buildtime', by: -.1, for: last, why: 'The night of the buckets' }, { key: 'spirits', by: 7, for: year, why: 'The night of the buckets' }] },
        hurt: { title: 'The town is burning', text: k => k > 1 ? 'It jumps from roof to roof, faster than anyone can run.' : 'It began at the kiln. The wind did the rest.', picks: (s, q, k) => [
            { label: 'Pull down some houses', does: [{ call: 'broken', n: k, homes: true }], lean: { reason: 1 }, then: 'It reaches the gap, finds nothing to eat, and dies.' },
            { label: 'Save the stores', does: [lost(k + 2, 'Lost in the fire'), { call: 'broken' }], lean: { trade: 1 }, then: 'The grain is black outside, and can still be eaten.' },
            { label: 'Save the people', does: [{ call: 'broken', n: k }, { good: 'food', add: part(q, 'food', .2 * k) }, { good: 'cloth', add: part(q, 'cloth', .5) }, { good: 'wood', add: part(q, 'wood', .5) }], lean: { spirit: 1 }, then: 'In the morning they walk down together, and begin.' }] }
    },
    locusts: {
        age: 2, icon: 'food', name: 'The locusts', season: 2, chapter: [1, 4], when: (s, q) => q.count('farm') >= 3, title: 'A cloud that hums', text: 'It eats everything green. The traders took two days to walk through it.',
        needs: [post('stay in the fields with nets'), food(3.5), { text: n => `Herds or nets for ${n}`, have: (s, q) => q.jobs('herds') + q.jobs('fish'), want: (s, q) => q.jobs('herds') + q.jobs('fish') + 3, show: { line: 'herds' } }, build('granary', 'Build a granary', 1, { if: (s, q) => !q.count('granary') }), { text: n => `Have ${n} trade ${n > 1 ? 'routes' : 'route'}`, have: (s, q) => q.routes(), want: (s, q) => q.routes() + 1, show: { tab: 'trade' } }, { text: n => `Have ${n} coin`, good: 'coin', want: (s, q) => Math.min(50 + s.story.chapter * 15, Math.floor(q.room('coin') * .8)) }, ...seen('cloth', 'wood')],
        held: { title: 'Blue sky again', text: 'They ate the leaves, the straw and a wooden plough. Not the stores.', does: [{ good: 'food', add: 40 }, { key: 'store.food', by: .1, why: 'Doors that shut' }, { key: 'spirits', by: 5, for: year, why: 'The locusts went hungry' }] },
        hurt: { title: 'They leave nothing', text: k => k > 1 ? 'Not one green leaf from here to the hills. The stores were open.' : 'The fields are bare, and it sounds like rain.', picks: (s, q, k) => [
            { label: 'Share what is left', does: [{ key: 'make@farm', by: -.35 * k, for: 120, why: 'The locusts' }, sad(k, 'The year of the locusts')], lean: { spirit: 1 }, then: 'Roast locusts are not bad, and nobody admits it.' },
            { label: 'Buy grain', does: [{ good: 'coin', add: part(q, 'coin', .45 * k) }, { key: 'make@farm', by: -.2, for: 120, why: 'The locusts' }], lean: { trade: 1 }, then: 'The sellers have never been so polite.' },
            { label: 'Send some to neighbours', does: [lost(k + 3, 'They went where there was bread'), { trust: 'met', by: 6, why: 'You trusted us with your people' }], lean: { trade: 1 }, then: 'They write that they are well, less often every year.' }] }
    },
    riders: {
        age: 2, icon: 'raid', name: 'The riders', chapter: [1, 4], when: (s, q) => q.good('food') > 60, title: 'Dust on the road', text: 'Riders took the next valley, even the doors. A boy rode here all night.',
        needs: [post('watch the road'), safe, learn('guards', 'Standing guard', { if: (s, q) => q.has('bronze') && !q.has('guards') }), learn('walls', 'City walls', { if: (s, q) => q.has('guards') && !q.has('walls') }), { text: n => `Have ${n} coin`, good: 'coin', want: (s, q) => Math.min(40 + s.story.chapter * 15, Math.floor(q.room('coin') * .8)) }, happy(80), ...seen('stone', 'bricks')],
        held: { title: 'They ride past', text: 'Forty riders look at your wall, and ride on. The boy sleeps through it.', does: [{ key: 'guard', by: 6, for: last, why: 'The riders rode past' }, { key: 'spirits', by: 6, for: year, why: 'The riders rode past' }] },
        hurt: { title: 'Riders in the fields', text: k => k > 1 ? 'They are between the houses before anyone has found a spear.' : 'The gate is shut in time. The fields are outside it.', picks: (s, q, k) => [
            { label: 'Fight them', does: [{ call: 'raid', size: .7 + .15 * k }], lean: { might: 2 } },
            { label: 'Pay them', does: [{ good: 'coin', add: part(q, 'coin', .3 * k) }, { good: 'food', add: part(q, 'food', .12 * k) }, sad(1, 'We paid the riders', 5)], lean: { trade: 1 }, then: 'They will remember that you pay.' },
            { label: 'Everyone into the hills', does: [broken, { good: 'food', add: part(q, 'food', .2 * k) }, { key: 'make.food', by: -.3, for: 60, why: 'Everyone is hiding' }], lean: { reason: 1 }, then: 'They eat a goat, and do not shut the door.' }] }
    },
    dryyear: {
        age: 2, icon: 'dry', name: 'The dry year', season: 1, chapter: [0, 4], when: (s, q) => q.count('farm') >= 2, title: 'Measuring the river', text: 'The river is under its lowest line. Even the children whisper.',
        needs: [post('carry water'), food(3.2), learn('canals', 'Canals', { if: (s, q) => q.has('ploughing') && !q.has('canals') }), { text: () => 'Have two fields by water', have: (s, q) => q.wetfields(), want: () => 2, show: { line: 'farm' }, if: (s, q) => q.wetfields() < 2 }, build('granary', 'Build a granary', 1, { if: (s, q) => q.has('granaries') && !q.count('granary') }), { text: n => `Have ${n} trade ${n > 1 ? 'routes' : 'route'}`, have: (s, q) => q.routes(), want: (s, q) => q.routes() + 1, show: { tab: 'trade' }, if: s => !!s.flags.trade }, ...seen('cloth', 'coin')],
        held: { title: 'A thin year', text: 'The bread was grey, but there was some every day. Others ate their seed.', does: [{ key: 'make@farm', by: .08, why: 'What the dry year taught us' }, { key: 'spirits', by: 6, for: year, why: 'Bread in a dry year' }] },
        hurt: { title: 'Wheat, one hand high', text: k => k > 1 ? 'It is not worth cutting. In the lower streets people look at the horses.' : 'It is thin, and yellow too early.', picks: (s, q, k) => [
            { label: 'Share the bread equally', does: [{ key: 'eat', by: -.15, for: year / 2, why: 'Bread by the ladle' }, sad(k, 'The thin year', 7)], lean: { reason: 1 }, then: 'The rich stand in the same line, and remember it.' },
            { label: 'Open the granary', does: [{ good: 'food', add: part(q, 'food', .3 * k) }], lean: { spirit: 1 }, then: 'Nobody has seen that floor for years.' },
            { label: 'Let some leave', does: [lost(k + 3, 'They went to look for bread')], lean: { trade: 1 }, then: 'Whole families leave, with a pot and a goat.' }] }
    },
    // Those who live from the water, and those who live from the herds, have a danger of their own.
    storm: {
        age: 2, icon: 'ships', name: 'The great storm', season: 2, chapter: [0, 4], when: (s, q) => q.count('harbour') >= 2, title: 'The gulls have come inland', text: '"All of them," says the old boatman. "I have never seen all of them."',
        needs: [post('hold the ropes'), { text: n => `Have ${n} wood`, good: 'wood', want: (s, q) => full(q, 'wood', .8) }, food(3), { text: n => `Homes for ${n}`, have: (s, q) => q.homes(), want: (s, q) => q.people() + 4, show: { line: 'home' } }, { text: n => `Have ${n} bricks`, good: 'bricks', want: (s, q) => Math.min(40 + s.story.chapter * 10, Math.floor(q.room('bricks') * .8)) }, happy(75), ...seen('cloth')],
        held: { title: 'All boats are home', text: 'They were pulled up as far as the market. One is still in a tree.', does: [{ key: 'make@harbour', by: .1, why: 'What the storm taught us' }, { key: 'spirits', by: 6, for: year, why: 'All boats came home' }] },
        hurt: { title: 'The night of the storm', text: k => k > 1 ? 'You can hear the boats break, one after the other.' : 'Most of the boats were tied up twice. Not all.', picks: (s, q, k) => [
            { label: 'Save the boats', does: [lost(k + 2, 'Lost to the storm')], lean: { might: 1 }, then: 'They hold the ropes until their hands bleed.' },
            { label: 'Everyone up the hill', does: [{ call: 'broken', n: k + 1 }, { good: 'food', add: part(q, 'food', .2 * k) }], lean: { reason: 1 }, then: 'From there you can see everything you had.' },
            { label: 'Light a fire on the cliff', does: [{ good: 'wood', add: part(q, 'wood', .4 * k) }, sad(k, 'The night of the storm')], lean: { spirit: 1 }, then: 'By morning, eleven of them have found it.' }] }
    },
    murrain: {
        age: 2, icon: 'hides', name: 'The cattle sickness', chapter: [0, 4], when: (s, q) => s.calling === 'spear' || q.count('herds') >= 2, title: 'They lie down and stay down', text: s => `It began with one ${s.towns[0].places.some(p => p.kind === 'pasture') ? 'cow' : 'deer'}, at the far end of the valley.`,
        needs: [post('stay with the herd'), food(3), { ...safe, text: n => `Raise your safety to ${n}` }, build('health', 'Have a healer', 1, { show: { line: 'health' }, if: (s, q) => !q.count('health') }), happy(75), { text: n => `Have ${n} wood`, good: 'wood', want: (s, q) => full(q, 'wood', .8) }, { text: n => `Have ${n} coin`, good: 'coin', want: (s, q) => Math.min(40 + s.story.chapter * 15, Math.floor(q.room('coin') * .8)) }, ...seen('cloth', 'bricks')],
        held: { title: 'They get up again', text: 'You kept the sick ones apart, and sat with them. Some of them liked it.', does: [{ key: 'make@herds', by: .1, why: 'What the sickness taught us' }, { key: 'make@hunt', by: .08, why: 'What the sickness taught us' }, { key: 'spirits', by: 6, for: year, why: 'The herds got up again' }] },
        hurt: { title: 'It is very quiet', text: k => k > 1 ? 'You can walk from one end of the meadow to the other.' : 'Half of them are left, and they do not look well.', picks: (s, q, k) => [
            { label: 'Burn what is sick', does: [{ good: 'food', add: part(q, 'food', .25 * k) }], lean: { reason: 1 }, then: 'The smoke is black, and stays for days.' },
            { label: 'Take from the neighbours', does: [{ trust: 'met', by: -14, why: 'You took our cattle' }, { good: 'food', add: 40 }], lean: { might: 2 }, then: 'At night, with the bells stuffed with grass.' },
            { label: 'Let some of us go', does: [lost(k + 3, 'They went where the grass is')], lean: { trade: 1 }, then: 'They take one calf along, and carry it.' }] }
    },
    // The rival's army: only when they have a reason. See data/rival.js for what happens at the gate.
    army: {
        age: 2, icon: 'army', name: 'Their army', lead: 200, chapter: [2, 4], only: true, enough: (s, q, d) => q.safety() >= d.power * 1.15, title: (s, d) => `The ${d.name} are coming`, text: (s, d) => `${d.ruler} remembers. ${d.why}`,
        needs: [{ text: n => `Safety at ${n}`, have: (s, q) => q.safety(), want: (s, q, d) => d.power, show: { tab: 'army' } }, { text: n => `Have ${n} coin`, good: 'coin', want: (s, q) => Math.min(60 + s.story.chapter * 20, Math.floor(q.room('coin') * .8)) }, { text: (n, d) => `Make up with the ${d.name}`, have: (s, q, d) => q.trustof(d.by), want: (s, q, d) => q.trustof(d.by) + 12, show: { tab: 'peoples' } }]
    }
};
// Half of the goods that were wanted, and were there.
export const used = d => (d.kept || []).map(([good, n]) => ({ good, add: -Math.ceil(n / 2) }));
const D = d => DANGERS[d.id];
const twice = (s, d) => s.book.filter(b => b.text === `${D(d).hurt.title}. We were not ready.`).length > 1;
export const events = {
    danger_hurt: { icon: (s, d) => D(d).icon, title: (s, d) => `${D(d).hurt.title}${twice(s, d) ? ', again' : ''}`, text: (s, d) => twice(s, d) ? 'Nobody had thought that it could happen a second time.' : D(d).hurt.text(d.k), picks: (s, d, q) => D(d).hurt.picks(s, q, d.k, d).map(p => p.does ? { ...p, does: p.does.filter(e => !e.good || e.add) } : p) }
};
