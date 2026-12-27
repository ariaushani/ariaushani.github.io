// Who comes, when, and what they say. One entry:
//   v(id, who, from, to, how they stand, what they say, [answers], when nobody listens, more)
//     who     a key of CAST, or 'f30' / 'm70' for somebody who comes once (a noun may follow: 'm30 guard')
//     from, to  years in which they may come      text  a string, or a function of f (f.id is the answer you gave them then, or 'gone')
//     answer  [id, label, hint, effect, what they do, { later: [years, text, effect], mark: [look, text], looks }]
//     effect  'p7 e-4 share >houses:bread !market:cheer ^ .3 ~eat'   domains (e m p b), deeds (TAGS), who runs where with what, what happens there, ^ they hold it against you, .3 helps in this trouble, ~eat what you have promised in it
//     more    { when: f => …, need: 'people' (comes when this is low), high: 'belief' (when it is high), trouble: id, told: true (the first witness) }
const v = (id, who, from, to, how, text, picks, miss, more = {}) => ({ id, who, from, to, how, text, picks, miss, ...more });
const heard = a => a && a !== 'gone';

export const VOICES = [
/* ---------- the village ---------- */
v('dunet1', 'dunet', 0, 16, 'with a pot', 'My man drowned hauling your boats. Now I cook for the guards, and they pay me in compliments.', [
    ['pay', 'The store pays you', 'The guard eats, the store shrinks', 'm8 p2 e-5 >gate:bread', 'She buys a bigger pot the same day.'],
    ['guards', 'Let the guards pay', 'Fair to her, hard on them', 'p8 m-4 share >houses:bread', 'She counts what they bring. Twice.', { later: [11, 'Two guards fish at night now, to pay for their soup.', 'm-3'] }],
    ['all', 'Cook for everybody', 'One table, and a lot of grain', 'p5 b5 e-6 share >market:bread !market:cheer', 'By evening there are forty bowls on one mat.', { mark: ['table', 'The long mat, where all forty ate together.'] }]
], ['m-4', 'The young woman puts out her fire. The guards eat cold fish.']),
v('hekan1', 'hekan', 0, 20, 'covered in mud', 'My father cut a store into the high rock. It is dry up there, and holds ten jars.', [
    ['deep', 'Dig it deeper', 'Safe grain, sore backs', 'e8 p-4 build >stores:builder !stores:dust', 'They dig for two summers, and swear the whole time.'],
    ['field', 'Clear a field instead', 'More bread now, fewer trees', 'e9 b-3 fell >fields:builder !fields:dust', 'Where the palms stood there is barley, and no shade.', { later: [14, 'The wind carries off the field where the palms stood.', 'e-4'] }],
    ['grave', 'Make it his grave', 'His rest, an empty store', 'b9 e-4 >court:priest', 'They lay him there, with ten jars and a loaf.']
], ['e-4', 'The man goes back up the rock, and digs alone.']),
v('wenra1', 'wenra', 3, 24, 'who hums', 'I know half of the old songs. The other half I make up, and nobody has noticed.', [
    ['own', 'Sing your own', 'Glad children, angry elders', 'p7 b4 m-4 open >houses:priest !houses:cheer', 'The children like it. One elder claps, once.'],
    ['old', 'Learn the old ones', 'The songs stay as they were', 'b9 p-4 shut >temple:priest', 'She sits with the oldest man until it is dark.'],
    ['work', 'Sing for the rowers', 'Faster boats, a quiet evening fire', 'e8 b-4 >boats:priest !boats:cheer', 'The boats come in early now, and in time.']
], ['b-4', 'The girl hums something on her way home. Nobody asks what.']),
v('karuf1', 'karuf', 4, 24, 'with a stick', 'Something took a goat last night. It left footprints, with toes.', [
    ['spears', 'Take six spears', 'Safe paths, dear copper', 'm9 e-5 >gate:guard', 'The spears are taller than two of his men.'],
    ['fence', 'Build a fence', 'Safe goats, fewer trees', 'm8 p-3 fell build >watch:builder !watch:dust', 'It is a good fence. The next goat jumps over it.'],
    ['follow', 'Follow the footprints', 'Perhaps a friend, an empty path', 'p5 b4 m-4 open >gate:bread', 'He finds a hungry family, and brings back half a goat.']
], ['m-4', 'The guard sits down on the path again. He has a longer stick.']),
v('low_told', 'm9', 22, 30, 'with dry feet', 'I always jump in from the third step. Today I landed on a fish.', [
    ['count', 'Count out the bread', 'Something is left, thin meals', 'e5 p-4 .25 >stores:bread', 'He gets the fish. Everybody else gets half a loaf.'],
    ['dig', 'Dig to the water', 'Some fields drink, all are tired', 'e6 p-5 .2 build >fields:builder !fields:dust', 'The ditch is long, and the river moves away from it.'],
    ['sing', 'Sing to the river', 'Calm people, nobody digs', 'b8 e-3 .05 >boats:priest', 'It is a beautiful evening. The river does not listen.']
], ['e-3', 'The boy goes back to the steps, and looks at the fish.'], { trouble: 'lowriver', told: true }),
v('low_dunet', 'dunet', 0, 0, 'with an empty pot', f => f.dunet1 === 'all' ? 'Forty bowls, and I can see the bottom of all of them. Open the store.' : 'There has been only water in my pot for nine days. Open the store.', [
    ['eat', 'Open the store', 'Full bowls now, no seed later', 'p9 e-6 .3 share ~eat >houses:bread', 'That night one hears spoons in every house.'],
    ['half', 'Children first, half a loaf', 'They live, the guards go hungry', 'p6 m-4 .35 ~half >houses:bread', 'She stands at the pot, and turns grown men away.'],
    ['wait', 'Not before the river rises', 'The seed is safe, she remembers', 'e8 p-7 .1 ~seed ^ shut', 'She puts the lid on the empty pot, very quietly.']
], ['p-5', 'Dunet goes from door to door with her pot. It stays light.'], { trouble: 'lowriver' }),
v('low_hekan', 'hekan', 0, 0, 'in front of the store', f => f.hekan1 === 'grave' ? 'There are ten jars beside my father. If you say it, I open his grave myself.' : f.hekan1 === 'deep' ? 'My pit is still full. They have heard of it, and are coming up with baskets.' : 'What is left is seed. If we eat it, we shall have been full for one week.', [
    ['seed', 'Nobody touches it', 'A harvest next year, hunger now', 'e9 p-6 .3 ~seed shut >stores:guard', 'He sits down in front of the door, and does not look up.'],
    ['half', 'Take half of it', 'Two thin years instead of one', 'e3 p3 m-4 .35 ~half >houses:bread', 'He measures it with his own two hands.'],
    ['eat', 'Carry it down', 'They eat, and what is next year?', 'p8 e-5 .3 ~eat >houses:bread', 'He carries the last jar himself. It is the lightest.']
], ['e-5', 'In the morning the store is open. Nobody knows who it was.'], { trouble: 'lowriver' }),
v('low_wenra', 'wenra', 0, 0, 'sweeping up crumbs', 'They still bring bread for the altar. What I sweep up is more than a child gets.', [
    ['back', 'Give it back to them', 'They eat, the altar is bare', 'p8 b-5 .3 ~eat share >houses:bread', 'Some take it. Some say that they brought it for good.'],
    ['keep', 'The altar stays full', 'Courage for all, no bread', 'b9 p-6 .1 ~seed >temple:priest', 'They come in the evening, and are hungry together.'],
    ['eat', 'Eat there, together', 'A holy meal, one jar less', 'b6 p4 e-5 .3 ~half >temple:bread !temple:cheer', 'It is one bite each. Nobody has ever chewed so slowly.']
], ['b-5', 'The altar is empty in the morning. So is the broom’s corner.'], { trouble: 'lowriver' }),
v('dunet2', 'dunet', 34, 48, 'and a girl who stares', 'This is my Lamrit. She should stir the pot after me, but she opens frogs to see why they jump.', [
    ['heal', 'She learns to heal', 'A healer later, cold soup now', 'p8 m-4 >healers:healer', 'She begins with the goats. Most of them live.'],
    ['pot', 'The pot needs her', 'The guard eats, the frogs live', 'm8 p-4 >gate:bread', 'The girl stirs, and looks at the bones.'],
    ['ask', 'Ask the girl', 'Her own way, nobody can plan', 'b4 p4 e-4 open >houses:healer', 'She says: both. Her mother says that she knew it.']
], ['p-4', 'She takes the girl home by the hand. The frogs are quiet.']),
v('hekan2', 'hekan', 36, 52, 'and four angry brothers', 'My pit saved everybody. Now my brothers say that it belongs to us, and one of them sits on the lid.', [
    ['all', 'It belongs to everybody', 'Shared grain, angry brothers', 'p8 m-4 share >stores:bread', 'The brother gets up. He was the heaviest of them.'],
    ['key', 'You keep the key', 'Careful hands, one rich family', 'e9 p-4 favour >stores:guard', 'They put a door on it, and then a bell on the door.', { later: [16, 'Hekan’s brothers sell the grain from the pit by the handful.', 'p-4'] }],
    ['guard', 'A guard holds it', 'Safe grain, one more order', 'm8 b-4 shut >stores:guard', 'The guard holds it very tightly, and asks what it opens.']
], ['e-4', 'One hears the five brothers all the way to the river.'], { when: f => f.hekan1 === 'deep' && f.low_hekan !== 'eat' }),
v('hekan3', 'hekan', 36, 52, 'with two spades', 'We were hungry because there was no second store. I brought you a spade as well.', [
    ['dig', 'Dig, I am coming', 'Safe grain, tired people', 'e9 p-3 build >stores:builder !stores:dust', 'You dig for one morning. People talk about it for a year.'],
    ['stone', 'First name the dead', 'They are named, the grain waits', 'b9 e-4 >court:priest', 'There are seven names on it. He knows them all.', { mark: ['stone', 'Seven names from the year without a river.'] }],
    ['field', 'Sow more instead', 'Bread now, fewer trees', 'e8 b-3 fell >fields:builder', 'It is a wide field. The river looks at it.']
], ['e-4', 'He leaves the second spade in front of your door.'], { when: f => heard(f.hekan1) && f.hekan1 !== 'deep' || f.low_hekan === 'eat' }),
v('wenra2', 'wenra', 38, 58, 'alone at the fire', f => f.wenra1 === 'own' ? 'The children sing my songs now. An old woman asked for one of hers, and nobody knew it.' : f.wenra1 === 'work' ? 'The rowers pay me in fish. I sing about love now, and smell of perch.' : 'I know all forty now, and nobody under thirty comes. They say it sounds like grandmothers.', [
    ['stone', 'Cut them into stone', 'They last, and nobody changes them', 'b9 e-4 shut >temple:builder', 'It takes three years. There is one mistake in the ninth.', { mark: ['tablets', 'Wenra’s songs in stone, with the mistake in the ninth.'] }],
    ['school', 'Teach all the children', 'Songs in every lane, idle fields', 'p7 b3 e-5 >school:priest !school:cheer', 'They sing it wrong, loudly, and everywhere.'],
    ['drum', 'Drum for the guard', 'Brave guards, no quiet evenings', 'm8 b-4 >gate:priest', 'They march much better. The dogs have moved away.']
], ['b-4', 'She lets the fire burn down, and covers it alone.']),
v('karuf2', 'karuf', 34, 47, 'who yawns', f => f.karuf1 === 'spears' ? 'I have nine spears and no enemy. My men have begun to point them at each other.' : f.karuf1 === 'fence' ? 'Everybody trusts the fence now. Nobody has looked over it for a year.' : 'My best man has married a girl from beyond the fence. He wants to keep watch from his bed.', [
    ['train', 'Train every morning', 'A real guard, fewer in the fields', 'm9 e-5 >watch:guard', 'They run round the town. Children run faster.'],
    ['field', 'Send them to the fields', 'More bread, an open gate', 'e8 m-5 >fields:guard', 'They hoe in a very straight line.'],
    ['water', 'Let them carry water', 'People like them, spears rust', 'p8 m-4 >wells:guard', 'The old women have learned all their names.']
], ['m-4', 'He falls asleep on his feet. It is an art.']),
/* ---------- the strangers ---------- */
v('str_told', 'm50', 47, 55, 'out of breath', 'I counted them until I had no goats left to count with. They walk as if they had forgotten how to stop.', [
    ['bread', 'Put bread by the road', 'They come calmly, the store pays', 'p7 e-5 .25 gentle >gate:bread', 'He puts it down, and hides behind a goat.'],
    ['shut', 'Shut the gate tonight', 'We sleep well, they do not', 'm8 p-4 .15 shut >gate:guard', 'It has never been shut before. It takes four men.'],
    ['ask', 'Go and ask them why', 'We know more, the gate is empty', 'b6 m-4 .2 honest >gate:priest', 'He comes back slowly. Their river has gone, he says.']
], ['m-3', 'The goatherd counts his goats again, just in case.'], { trouble: 'strangers', told: true }),
v('str_orsit', 'orsit', 0, 0, 'with dust in her hair', 'Our river is gone. We can weave, we can dig, and we can be quiet, if you like that.', [
    ['in', 'Come in, all of you', 'Many hands, a thin guard', 'e8 m-5 .35 ~in open >houses:bread', 'The first one through the gate wipes his feet.'],
    ['some', 'The weavers may come', 'Good cloth, broken families', 'e9 p-5 .25 ~some favour >houses:builder', 'Suddenly all three hundred can weave.'],
    ['out', 'Take bread, and go on', 'Quiet streets, bad dreams', 'm8 b-6 .15 ~out ^ >gate:guard', 'She thanks you. That is the worst part.']
], ['b-5', 'She sits down again among the others, with her back to the gate.'], { trouble: 'strangers' }),
v('str_karuf', 'karuf', 0, 0, 'at the gate', 'Three hundred of them, eleven of us, and my knees. If I close it now, it stays closed.', [
    ['out', 'Close it', 'Safe inside, hunger outside', 'm9 p-5 .25 ~out shut >gate:guard', 'One hears the bar fall in every house.'],
    ['some', 'Let in ten a day', 'Order, and a hungry queue', 'm6 p3 e-5 .35 ~some >gate:guard', 'He counts to ten every morning. Some days he counts badly.'],
    ['in', 'Open it, and greet them', 'New neighbours, uneasy guards', 'p9 m-6 .35 ~in open >gate:bread !gate:cheer', 'He does not know how one greets. He holds out his stick.']
], ['m-5', 'Nobody told him anything. So he left the gate half open.'], { trouble: 'strangers' }),
v('str_dunet', 'dunet', 0, 0, 'with her sleeves rolled up', 'I have cooked for three hundred. Nobody asked me to, so nobody can forbid it.', [
    ['in', 'Carry it out to them', 'Warm hands, an empty store', 'p9 e-6 .4 ~in share >gate:bread !gate:cheer', 'It is thin soup. Outside it becomes very quiet.'],
    ['some', 'Only for their children', 'The smallest eat, the rest watch', 'b7 m-4 .3 ~some >gate:bread', 'The mothers hold up the bowls, and look away.'],
    ['out', 'Our people eat first', 'Full here, remembered out there', 'e8 b-6 .1 ~out favour >houses:bread', 'She does it. She has never served so silently.']
], ['p-5', 'The soup boils over. One smells it on both sides of the gate.'], { trouble: 'strangers' }),
v('nakhu1', 'nakhu', 61, 70, 'under a table', f => f.str_karuf === 'out' || f.str_orsit === 'out' ? 'I climbed over your gate at night. Dunet says I may stay if I eat less, and I cannot.' : 'I am Nakhu. I sleep under Dunet’s table and eat like three, and now they are counting.', [
    ['stay', 'Stay with Dunet', 'A home for him, bread for three', 'p8 e-4 gentle >houses:bread', 'He comes out from under the table. He is taller than expected.'],
    ['spear', 'Carry the spears', 'A guard grows, a childhood ends', 'm8 p-4 >gate:guard', 'He carries nine at once, and falls over only twice.'],
    ['road', 'Go back to your people', 'One mouth less, one name more', 'e8 b-5 ^ >gate:guard', 'He walks backwards until he cannot see the table.']
], ['p-4', 'In the morning the place under the table is empty. So is the bread basket.'], { first: true }),
v('orsit2', 'orsit', 62, 78, 'with flowers for a grave', 'We lay our dead facing the river, and you facing the evening. Today there is one grave, and two opinions.', [
    ['own', 'Each in their own way', 'Peace, two kinds of songs', 'p8 b-4 open >court:priest', 'There are two fields now, and one path between them.'],
    ['one', 'Everybody in our way', 'One custom, silent weavers', 'b9 p-5 shut ^ >temple:priest', 'They do as you say. Then they go home and do it again.'],
    ['half', 'Lay her halfway', 'Everybody grumbles, nobody fights', 'b4 p4 m-4 >court:priest', 'She faces a fig tree now. Both families nod.', { mark: ['graves', 'The graves that look at the fig tree.'] }]
], ['b-4', 'They bury her at night, and tell nobody which way.'], { when: f => f.str_orsit !== 'out' }),
v('hekan4', 'hekan', 59, 77, 'with a stick full of notches', 'Every notch is a year, and shows how high the water came. My children play with it.', [
    ['rock', 'Cut it into the rock', 'The river is known, work waits', 'e8 p-4 >boats:builder', 'There is a lot of empty rock above the last notch.', { mark: ['tablets', 'Hekan’s notches, one for every year of the river.'] }],
    ['temple', 'Hang it in the temple', 'Honoured, and never looked at', 'b8 e-4 >temple:priest', 'It hangs very beautifully. The children want it back.'],
    ['teach', 'Teach it to them', 'They can count, the field waits', 'p7 e-3 >school:priest', 'By evening they have counted everything, even you.']
], ['b-3', 'He breaks the stick over his knee, and makes a fire.']),
v('wenra3', 'wenra', 60, 80, 'with a tall girl', 'My voice is gone, and Yusrit has a better one than I ever had. Unluckily she knows it.', [
    ['lead', 'She leads from today', 'New songs, offended old singers', 'b9 p-4 >temple:priest !temple:cheer', 'She begins one tone too high. They follow her.'],
    ['two', 'Sing it together', 'Long evenings, late mornings', 'p8 e-4 >fire:priest !fire:cheer', 'One has the voice, the other knows how it goes on.'],
    ['travel', 'Send her to other towns', 'Trade follows her, the fire is quiet', 'e9 b-4 open >boats:priest', 'She comes back with three songs and a contract for onions.']
], ['b-4', 'The old woman whispers a whole song. The girl holds her hand.']),
v('lamrit1', 'lamrit', 71, 88, 'with her mother’s pot', 'My mother died with the spoon in her hand. The guards want to carry her, and I have never seen them cry.', [
    ['bench', 'A bench at the gate', 'Soup for all, for ever', 'p9 e-4 share >gate:builder', 'The first bowl goes to somebody nobody knows.', { mark: ['table', 'Dunet’s bench. Whoever sits there gets soup.'] }],
    ['stone', 'A stone with her name', 'People come, the store pays', 'b9 e-4 >court:builder', 'Somebody puts a spoon there every spring.', { mark: ['stone', 'Dunet’s stone. There are always spoons beside it.'] }],
    ['fire', 'Her fire keeps burning', 'Loyal guards, much wood', 'm9 b2 e-3 fell >gate:guard', 'There is always one guard who says that it is his turn.', { mark: ['oven', 'Dunet’s fire at the gate. It has never gone out.'] }]
], ['m-4 p-2', 'The guards carry her in silence. They do not look at your door.'], { when: f => heard(f.dunet1) || heard(f.low_dunet) || heard(f.str_dunet), first: true }),
/* ---------- the town ---------- */
v('nakhu2', 'nakhu', 75, 92, 'who stands very straight', f => f.nakhu1 === 'spear' ? 'I have carried other men’s spears for ten years. I should like one of my own.' : 'I was the boy under Dunet’s table. I want to stand guard, but they say I pronounce “halt” wrong.', [
    ['spear', 'Give him a spear', 'A loyal guard, grumbling families', 'm8 p-4 open >gate:guard', 'He says “halt” for the first time. The whole gate stops.'],
    ['boat', 'Take a boat instead', 'Fish and trade, a thin guard', 'e9 m-4 >boats:builder', 'He calls it Table. Nobody asks him why.'],
    ['sing', 'Teach us your songs', 'New songs, late guards', 'b8 m-4 >fire:priest !fire:cheer', 'It is a song about walking. It has a great many verses.']
], ['m-4', 'He says “halt” to himself a few times, and goes.'], { when: f => f.nakhu1 !== 'road' }),
v('nakhu3', 'nakhu', 75, 92, 'with a boat full of oil', 'You sent me away from Dunet’s table. I have forty jars of oil now, and I should like to hear a price.', [
    ['trade', 'A fair price, and sorry', 'Oil for all, red ears', 'e9 b-4 honest open >market:bread', 'He gives you one jar extra. For the table, he says.'],
    ['stay', 'Stay, if you like', 'Good hands, the guard must share', 'p8 m-4 gentle >houses:bread', 'He asks where the table is. It is still there.'],
    ['toll', 'Pay at the gate first', 'The guard earns, he remembers', 'm8 p-4 ^ >gate:guard', 'He pays, and looks at every coin for a long time.']
], ['e-4', 'The boat turns round. One smells good oil until evening.'], { when: f => f.nakhu1 === 'road' }),
v('senbar1', 'senbar', 69, 84, 'with ink on his nose', 'I can write down who brings grain and who takes it. Those who take it find that unfriendly.', [
    ['all', 'Write down everything', 'Nothing is lost, all are watched', 'e9 b-4 shut >stores:priest', 'He writes down that you said so.'],
    ['in', 'Only what comes in', 'Easy lists, holes in them', 'p7 e-3 hide >stores:bread', 'It is a very cheerful list.'],
    ['read', 'Read it at the fire', 'Everybody knows, long evenings', 'b5 p4 e-4 honest >fire:priest', 'At “eleven jars, unknown” everybody looks at the ceiling.']
], ['e-4', 'He writes something down, and does not show it to you.']),
v('ruddek1', 'ruddek', 70, 86, 'with three rings', 'I bring cedar, oil and glass. All I need is the bank where your palms stand.', [
    ['bank', 'Take the bank', 'Trade for all, no more shade', 'e10 b-4 fell >boats:builder !boats:dust', 'The palms go away in his boats, as masts.', { mark: ['weights', 'Ruddek’s quay, where the palms once stood.'], later: [16, 'Since the palms are gone, the sand blows through the market.', 'p-4'] }],
    ['share', 'Share it with the fishers', 'Everybody has a place, less trade', 'p8 e-3 share >boats:bread', 'His cedar smells of fish now. He names a price for that as well.'],
    ['palms', 'The palms stay', 'Shade and calm, he sails on', 'b8 e-5 spare >boats:priest', 'He sits under one of them, and has to admit something.']
], ['e-4', 'Three rings knock on another town’s door.']),
v('lamrit2', 'lamrit', 74, 92, 'with blood on her apron', f => f.dunet2 === 'pot' ? 'I stir soup by day. At night they come with their wounds, and both get cold.' : 'I have nine sick people and two beds. The other seven are very polite.', [
    ['house', 'Take the feast house', 'Beds for all, no more feasts', 'p9 b-4 >healers:healer', 'The sick lie under painted grapes. It seems to help.', { mark: ['jar', 'Lamrit’s house, with the painted grapes.'] }],
    ['teach', 'Teach six others', 'Help in every lane, idle looms', 'p9 e-4 >school:healer', 'Two faint. Four stay.'],
    ['guard', 'Guards come first', 'A strong guard, an old quarrel', 'm9 p-4 favour >watch:healer', 'She does it. She writes down who had to wait.']
], ['p-4', 'She turns round in the doorway. Somebody has called her.']),
v('unnar1', 'unnar', 80, 97, 'with a torn sleeve', 'I hit a man at the gate, because he hid something. It was bread, and he was carrying it in.', [
    ['sorry', 'Go and tell him so', 'Trust grows, guards feel small', 'p8 m-4 honest >houses:guard', 'He stands at the man’s door for an hour before he knocks.'],
    ['duty', 'You did your duty', 'A hard guard, quiet people', 'm9 p-5 force >gate:guard', 'He looks at his hand, and closes it.', { later: [12, 'Whoever brings bread in now carries it on his head, so that one sees it.', 'p-3'] }],
    ['bread', 'Carry bread for a year', 'Full baskets, a gap at the gate', 'e8 m-4 >market:bread', 'At first they laugh. Then they ask when he is coming.']
], ['m-4', 'He goes back to the gate, and mends the sleeve badly.'], { noun: 'guard' }),
/* ---------- the fever ---------- */
v('fev_told', 'f40', 74, 82, 'at the landing', 'My man is shivering, and it is so hot that the dogs lie in the river. He has rowed here from down there.', [
    ['far', 'Keep the boat out there', 'We stay well, he is alone', 'm7 b-5 .25 shut >boats:guard', 'She throws him bread. She has a very good arm.'],
    ['bring', 'Bring him to the healers', 'He is cared for, others catch it', 'p8 e-4 .15 gentle >healers:healer', 'Four men carry him. In a week four beds are missing.'],
    ['tell', 'Tell everybody at once', 'They are careful, the market empties', 'b6 e-5 .3 honest >market:priest', 'By noon nobody shakes hands. The market bows.']
], ['p-3', 'She rows him home herself. He coughs all the way.'], { trouble: 'fever', told: true }),
v('fev_lamrit', 'lamrit', 0, 0, 'with tired eyes', 'Close every house where they cough, for ten days. They will hate me, and be alive to do it.', [
    ['shut', 'Close them', 'It stops, families sit apart', 'p9 b-5 .45 ~shut shut >houses:guard', 'Bread goes in through the window. So do songs.'],
    ['mark', 'Only mark the doors', 'All can choose, some choose badly', 'p6 e-4 .3 ~mark honest >houses:healer', 'By evening there is no white cloth left in the town.'],
    ['open', 'Nobody is locked in', 'Free, and closer together', 'b9 p-6 .05 ~open open >market:healer', 'She nods, and orders more beds.']
], ['p-6', 'She has fallen asleep on her feet. Nobody closes anything.'], { trouble: 'fever' }),
v('fev_ruddek', 'ruddek', 0, 0, 'without his rings', 'Close the market, and the healthy starve beside the sick. I have sold only cloth for doors.', [
    ['open', 'The market stays open', 'Bread for all, fever for some', 'e9 p-6 .05 ~open >market:bread', 'They buy quickly, and breathe out only at home.'],
    ['shut', 'Sell from the boats', 'Fewer sick, very slow trade', 'p6 e-3 .35 ~shut >boats:bread', 'A pole, a basket, and a price that one has to shout.'],
    ['mark', 'Give away your cloth', 'Covered faces, a poorer Ruddek', 'p8 e-5 .3 ~mark share >houses:builder', 'He gives it all. He counts it as it goes.']
], ['e-6', 'The market closes by itself, one stall after the other.'], { trouble: 'fever' }),
v('fev_yusrit', 'yusrit', 0, 0, 'with a covered mouth', 'They wash their dead and sing for them, as always. I have stopped counting who is washed next.', [
    ['shut', 'Sing from the roofs', 'Fewer sick, cold farewells', 'p8 b-4 .35 ~shut >houses:priest', 'They sing across the lanes, from roof to roof.'],
    ['open', 'Nobody goes without a song', 'They are comforted, and close', 'b9 p-6 .05 ~open >temple:priest', 'She sings eleven times on one day.'],
    ['guard', 'Let the guards bury them', 'Quick, and not forgiven', 'm8 b-7 .4 ~shut force >court:guard', 'It is done before sunrise. Some never learn where.']
], ['b-6', 'She goes back in. The song has fewer voices than yesterday.'], { trouble: 'fever' }),
v('senbar2', 'senbar', 86, 97, 'in new sandals', 'My cousin is looking for work. He is strong, he is honest, and he is my cousin.', [
    ['cousin', 'Give him the measure', 'Quick work, one family', 'e8 b-4 favour >stores:bread', 'The cousin measures quickly, and with his thumb inside.'],
    ['stranger', 'Take somebody nobody knows', 'Fair, slow, and offended scribes', 'p8 e-4 share ^ >stores:priest', 'It is one of Orsit’s weavers. She counts in two languages.'],
    ['two', 'Two shall count', 'Safe grain, everybody watches', 'm7 b-3 honest >stores:guard', 'They do not like each other. That is the idea.']
], ['e-4', 'The cousin starts the next morning. Somebody must have allowed it.']),
v('yusrit2', 'yusrit', 90, 116, 'and a golden door', 'Ruddek gives us a golden door. He would like to be in a song, and not in a quiet one.', [
    ['take', 'Take the door', 'It shines, and songs have a price', 'e8 b-4 favour >temple:builder !temple:cheer', 'It is a very good song. It rhymes with almost nothing.', { mark: ['shrine', 'The golden door, and a song that rhymes with Ruddek.'] }],
    ['none', 'No names in songs', 'Free songs, an offended Ruddek', 'b9 e-5 share >temple:priest', 'She sings about a man with three rings. No names.'],
    ['melt', 'Melt it for the sick', 'Medicine for all, a wooden door', 'p9 b-4 >healers:healer', 'The door becomes four hundred bowls.']
], ['b-4', 'The door is up in the morning. Nobody will say who agreed.']),
v('lamrit3', 'lamrit', 90, 103, 'slow on the stairs', 'I know what helped and what did not. It is all in my head, and my head is older than this house.', [
    ['write', 'Let the scribes write it', 'It is kept, the lists wait', 'p8 e-4 >school:priest', 'They ask how one spells “it smells bad”.', { mark: ['tablets', 'Lamrit’s list: what helped, and what did not.'] }],
    ['song', 'Make songs of it', 'All know it, some know it wrong', 'b8 p3 e-4 >fire:priest !fire:cheer', 'Children skip rope to “boil it three times”.'],
    ['war', 'Teach the guards', 'Fewer dead guards, longer queues', 'm9 p-4 >watch:healer', 'Sixty men learn to tie a knot that holds.']
], ['p-4', 'She climbs the stairs again. It takes until evening.']),
v('nakhu4', 'nakhu', 90, 110, 'with wet hair', 'I want to marry. Her mother asks where my grandparents are buried, and I said: on the way.', [
    ['field', 'Give him a field', 'He belongs here, others ask too', 'p9 e-4 >fields:builder', 'He walks round it three times. Then he sits down in it.'],
    ['speak', 'I speak for you', 'One word helps, guards want one too', 'b8 m-4 favour >houses:priest', 'The mother asks for your grandparents as well.'],
    ['own', 'Marry among your own', 'Quiet families, two towns in one', 'e7 p-5 ^ shut >houses:builder', 'There is a wedding. One hears it only on one side.', { later: [14, 'There is a street now where nobody greets in our language.', 'b-4'] }]
], ['p-4', 'He goes back to her mother, and has thought of nothing better.'], { when: f => f.nakhu3 !== 'toll' }),
/* ---------- the granary ---------- */
v('imaru1', 'imaru', 89, 98, 'who looks round', 'At night my uncle carries a sack into the granary, and a sack out. The one he brings is full of sand.', [
    ['say', 'Say it to everybody', 'The truth, and no uncle any more', 'b9 p-5 honest >market:priest', 'He says it very quietly. Everybody has heard it.'],
    ['two', 'Show me, just us two', 'You know it, nobody else does', 'm8 b-4 hide >stores:guard', 'You stand in the dark. He counts the steps aloud.'],
    ['dream', 'Boys dream a lot', 'A quiet house, a quiet granary', 'p7 e-5 hide ^ >houses:bread', 'He looks at you, and learns something.']
], ['e-4', 'The boy waits until dark. Then he has to go home, to his uncle.'], { first: true }),
v('thi_told', 'm45', 98, 106, 'with white hands', 'There is sand in my dough. I thought it was my wife’s joke, but she does not joke about dough.', [
    ['count', 'Count every jar', 'All is known, by everybody', 'e7 b-4 .3 honest >stores:priest', 'They count for three days, and become quieter.'],
    ['sieve', 'Sieve it, say nothing', 'Calm now, talk later', 'p7 b-5 .05 hide >stores:bread', 'His bread is very fine now. It still crunches.'],
    ['guard', 'Put guards on the store', 'Nothing more goes, nobody gets in', 'm8 p-5 .2 shut >stores:guard', 'The guards look outwards. It came from inside.']
], ['e-3', 'He bakes it anyway. People buy it, and chew.'], { trouble: 'thief', told: true }),
v('thi_senbar', 'senbar', 0, 0, 'barefoot', 'It was only a little, every year. Say it aloud, and nobody will ever bring you grain again.', [
    ['say', 'Say it yourself, tonight', 'It hurts, and then it is over', 'b9 e-5 .4 ~say honest >market:priest', 'He says it. His voice is steadier than his knees.'],
    ['fill', 'You fill it up again', 'The grain returns, he goes free', 'e9 p-5 .3 ~mend gentle >stores:builder', 'He carries sacks until he is old. In, this time.'],
    ['go', 'Go, and never come back', 'He is gone, nobody knows why', 'm8 b-6 .15 ~quiet hide ^ >gate:guard', 'The new sandals stand neatly in front of the granary.']
], ['e-6', 'He goes home, and burns two lists.'], { trouble: 'thief' }),
v('thi_imaru', 'imaru', 0, 0, 'who looks at the ground', f => f.imaru1 === 'say' ? 'You let me say it in front of everybody. It is Senbar, my uncle, and he taught me to count.' : f.imaru1 === 'dream' ? 'You said that boys dream a lot. It was Senbar, my uncle, and I have slept badly since.' : f.imaru1 === 'two' ? 'You said: just us two. They know about my uncle Senbar now, and ask since when you do.' : 'I knew it when I was ten, and nobody had time. It is my uncle, Senbar.', [
    ['say', 'Everybody shall hear it', 'True, and his family pays', 'b9 p-5 .4 ~say honest >market:priest', 'He says the number, and then the name. It is his own.'],
    ['mend', 'You keep the lists now', 'Good numbers, a broken family', 'e9 b-4 .35 ~mend >stores:priest', 'He counts it all again, from the first jar.'],
    ['rest', 'Let it rest', 'Peace at home, whispers outside', 'p7 b-7 .05 ~quiet hide ^ >houses:bread', 'He lets it rest. It does not rest.']
], ['b-6', 'He has already gone. He has practice in that.'], { trouble: 'thief' }),
v('thi_feshet', 'feshet', 0, 0, 'in front of a crowd', 'My sister starved in a thin year, and he was wearing new sandals. Give him to us.', [
    ['court', 'He gets a trial', 'Slow and fair, an angry street', 'b9 m-5 .35 ~say honest >court:guard', 'It takes nine days. She sits in the first row.'],
    ['take', 'Take him', 'They are quiet, and afraid', 'm9 b-8 .3 ~blood force >court:guard !court:crowd', 'It is quick. Nobody walks home beside anybody.'],
    ['work', 'He will work for you', 'Bread for her, a thin revenge', 'p9 b-4 .3 ~mend >houses:bread', 'He knocks every morning. She opens after a month.']
], ['p-6', 'They find his house by themselves.'], { trouble: 'thief' }),
v('unnar2', 'unnar', 102, 120, 'in a new helmet', f => f.unnar1 === 'duty' ? 'They are afraid of me at the gate, and it works very well. My daughter salutes at supper.' : 'The man I hit brings me bread every year. Now they want to make me captain.', [
    ['soft', 'Captain, and stay soft', 'People like the gate, it is slower', 'p8 m3 e-5 gentle >gate:guard', 'At the gate one is asked first how one slept.'],
    ['hard', 'Captain, and be hard', 'A strong gate, lowered eyes', 'm10 p-6 force >gate:guard', 'It becomes quiet at the gate, and then in the lane behind it.', { later: [13, 'My cousin made a joke at the gate. He is still explaining it.', 'p-3 b-2'] }],
    ['wall', 'First build a wall', 'Safe, and the stone is dear', 'm9 e-6 build >gate:builder !gate:dust', 'It is higher than he is. He tries it.', { mark: ['shield', 'Unnar’s wall. He tried to climb it himself.'], looks: { wall: 2 } }]
], ['m-4', 'Somebody else becomes captain. He is somebody’s brother.'], { noun: 'guard' }),
v('ruddek2', 'ruddek', 100, 122, 'out of breath', 'I want to live on the hill, where it is cool. I pay for the well, if it is up there too.', [
    ['build', 'Build, and pay well', 'Gold for all, a hill for few', 'e10 p-5 favour >court:builder !court:dust', 'The house has eleven rooms. He lives in one of them.', { later: [15, 'My sister washes clothes on the hill. She is not allowed to drink there.', 'p-4'] }],
    ['well', 'The well stays below', 'Water for all, Ruddek sulks', 'p9 e-4 share >wells:builder', 'He builds anyway, and sends down for water like everybody.', { mark: ['well', 'The well that stayed below.'] }],
    ['school', 'The school goes up there', 'Clever children, no hill for him', 'b8 e-4 >school:builder', 'Forty children run up it. He watches their breath.']
], ['e-4', 'He goes down again. Going down he has breath enough for remarks.']),
v('imaru2', 'imaru', 112, 128, 'with a very long list', 'I count the grain now, and people greet me politely. Nobody has eaten with me for eight years.', [
    ['eat', 'Eat with me tonight', 'One less lonely, the count waits', 'p8 e-4 >houses:bread', 'He counts the beans out of habit. Then he laughs.'],
    ['show', 'Let them all check it', 'They trust it, thieves learn too', 'b9 m-4 honest open >market:priest', 'An old woman finds a mistake. He frames it.'],
    ['alone', 'Stay lonely, stay honest', 'Perfect lists, a cold house', 'e9 p-5 >stores:priest', 'He nods. He had counted on it.']
], ['b-4', 'He eats alone, and washes one plate.'], { when: f => heard(f.imaru1) || heard(f.thi_imaru) }),
/* ---------- the boats at night ---------- */
v('rai_told', 'm35', 121, 129, 'without his lamp', 'Last night I was not the only one without a lamp. They row quietly, and they count our houses.', [
    ['wall', 'Men on the wall', 'We see them, the fields wait', 'm9 e-5 .25 >gate:guard', 'They stand there every night. The boats see it as well.'],
    ['hide', 'Hide the grain up high', 'Bread is safe, houses are not', 'e8 p-4 .2 >stores:builder', 'It goes up to the old rock store, sack by sack.'],
    ['fires', 'Light a hundred fires', 'We look like many, no wood left', 'b7 e-4 .2 fell >watch:guard !watch:fire', 'From the river it looks like an army. It is mostly aunts.']
], ['m-3', 'The fisher puts his boat on the roof, and himself under it.'], { trouble: 'raiders', told: true }),
v('rai_unnar', 'unnar', 0, 0, 'in full armour', 'I have sixty men and one gate. Give me every son over fifteen, and I give you most of them back.', [
    ['take', 'Take them', 'A strong wall, empty chairs', 'm10 p-7 .45 ~fight force >gate:guard', 'They stand very straight. The helmets are too big.'],
    ['want', 'Only those who want to', 'Fewer, and braver, idle fields', 'm8 e-5 .3 ~fight open >gate:guard', 'A hundred want to. Among them are two grandmothers.'],
    ['hold', 'No. Hold the gate', 'The sons stay, the gate is thin', 'p8 m-5 .15 ~stay >gate:guard', 'He looks at his sixty men, and learns their names.']
], ['m-6', 'He shuts the gate, and hopes that they knock.'], { trouble: 'raiders', noun: 'guard' }),
v('rai_nakhu', 'nakhu', 0, 0, 'with an oar', 'They are singing out there, very softly, and I know the song. My mother sang it on the road.', [
    ['row', 'Row out, sing back', 'Perhaps peace, no one at the wall', 'b9 m-5 .4 ~talk open >boats:priest', 'For a while there is one voice on the water. Then there are many.'],
    ['where', 'Tell us where they land', 'The guard is ready, he is torn', 'm9 b-5 .35 ~fight >boats:guard', 'He points at the place. He does not look there.'],
    ['grain', 'Offer them grain', 'They go, and know the way', 'p8 e-8 .4 ~talk >boats:bread', 'They take it, and row off lower in the water.']
], ['b-5', 'He sits on the steps with his oar, and sings along.'], { trouble: 'raiders' }),
v('rai_feshet', 'feshet', 0, 0, 'with forty children', 'There is a path into the hills. If we go now, nobody hears us, but we must leave everything.', [
    ['go', 'Go, and take bread', 'Safe children, open houses', 'p9 e-6 .3 ~flee >gate:bread', 'Forty children can be very quiet. She had not known that.'],
    ['wall', 'Stay behind the wall', 'Nobody runs, the small ones shake', 'm8 p-5 .25 ~stay shut >houses:guard', 'She stands behind the door, with a frying pan.'],
    ['temple', 'Into the temple with them', 'They sing, and the gate is thin', 'b9 m-4 .25 ~stay >temple:priest', 'One hears it out on the river, too.']
], ['p-6', 'She has gone without asking, and without bread.'], { trouble: 'raiders' }),
v('mebru1', 'mebru', 129, 144, 'with a bandaged hand', 'The stone was harder than my hand. The foreman says half a builder gets half the bread.', [
    ['full', 'Full bread for the hurt', 'Glad builders, a thinner store', 'p9 e-5 share >houses:bread', 'He takes it with the left. It is the first full loaf in weeks.'],
    ['light', 'Give him lighter work', 'He stays, the wall grows slowly', 'b7 m-4 gentle >school:builder', 'He shows the boys where to stand, when stones fall.'],
    ['half', 'Half is half', 'Cheap walls, long memories', 'e9 p-6 ^ >market:bread', 'He breaks the half loaf in two. One is for his brother.']
], ['p-4', 'He goes back to work. One hears it, he hammers unevenly.']),
v('addur1', 'addur', 131, 146, 'in a carried chair', 'My father Ruddek came with one boat. I have forty, and I am told I cannot have the builders too.', [
    ['hire', 'Hire them all', 'Great houses, small wages', 'e10 p-5 favour >court:builder', 'His chair needs six men now. It has got a roof.'],
    ['pay', 'Pay them like guards', 'Good wages, dearer walls', 'p9 e-4 share >market:bread', 'He pays, and asks each of them for a receipt.'],
    ['temple', 'Build the temple first', 'A great temple, no new walls', 'b9 m-4 >temple:builder !temple:dust', 'He gives one column. It is the one with his name.']
], ['e-4', 'The chair turns round. Turning takes some time.']),
v('zerit1', 'zerit', 133, 150, 'with an oar', f => heard(f.nakhu4) ? 'My grandfather Nakhu wants to be buried “on the way”. We do not know what that means.' : 'My grandfather Nakhu came by the road, and was never sure that he had arrived. Where do we bury him?', [
    ['dunet', 'Beside Dunet', 'He has arrived, old families mutter', 'p9 m-4 open >court:priest', 'Somebody puts three bowls there. He ate like three.', { mark: ['graves', 'Dunet and Nakhu, side by side, with three bowls.'] }],
    ['gate', 'At the gate, looking out', 'Strangers feel greeted, guards grumble', 'b9 m-4 open >gate:priest', 'Whoever comes by the road now touches his stone.', { mark: ['stone', 'Nakhu’s stone at the gate. It looks out.'] }],
    ['river', 'In his boat', 'A song for all, one boat less', 'b9 e-4 >boats:priest', 'The boat called Table goes down the river, very slowly.', { mark: ['boat', 'The landing where the boat called Table set out.'] }]
], ['b-4', 'She rows out alone in the evening, and comes back without the oar.']),
v('imaru3', 'imaru', 136, 152, 'with ink on both hands', 'I could teach thirty children to write. Then thirty people can check what you tell them.', [
    ['all', 'Teach them all', 'Clever children, awkward questions', 'p9 m-4 honest >school:priest !school:cheer', 'The first sentence they write is about your nose.', { mark: ['tablets', 'Imaru’s school, and the sentence about your nose.'] }],
    ['few', 'Only the scribes’ sons', 'Good clerks, closed doors', 'e9 p-5 favour shut >school:priest', 'They learn quickly, above all not to tell.'],
    ['temple', 'Let the temple teach', 'All learn songs, nobody counts', 'b9 e-4 >temple:priest', 'They can write “river” in nine beautiful ways.']
], ['b-4', 'He teaches one child, on his own doorstep.'], { when: f => heard(f.imaru1) || heard(f.thi_imaru) || heard(f.imaru2) }),
v('zerit2', 'zerit', 140, 163, 'black to the elbows', 'My pots are the best on the river. My neighbours hang out white washing, and take in grey.', [
    ['burn', 'Let it burn', 'Good trade, coughing houses', 'e10 p-5 fell >market:builder !houses:smoke', 'Her pots go as far as the sea. So does the smoke.'],
    ['move', 'Move behind the wall', 'Clean air, a long way to carry', 'p9 e-4 >gate:builder', 'The kiln goes on a cart. It takes nineteen oxen.'],
    ['night', 'Only burn at night', 'Clean washing, a coughing night watch', 'e8 m-5 hide >watch:builder !watch:smoke', 'By day one sees nothing. By night one smells it.']
], ['p-4', 'The kiln burns on. The washing is dyed black now, on purpose.']),
/* ---------- nobody works today ---------- */
v('stk_told', 'f45', 144, 152, 'with a full basket', 'I took my husband his lunch, and he was not hungry. He has never said that before.', [
    ['ask', 'Ask him what is wrong', 'We know early, others ask too', 'p8 e-4 .3 honest >court:healer', 'He tells you. It takes the whole lunch break, and the next one.'],
    ['count', 'Count who is missing', 'We have names, they have a reason', 'm8 b-5 .05 force >court:guard', 'It is a long list. It is everybody.'],
    ['beer', 'Beer for the builders', 'A merry evening, the same wages', 'b7 e-4 .15 >market:bread !market:cheer', 'They drink your health. In the morning they sit down.']
], ['p-3', 'She eats the lunch herself, on your steps.'], { trouble: 'strike', told: true }),
v('stk_mebru', 'mebru', 0, 0, 'without his hammer', f => f.mebru1 === 'half' ? 'You told me that half is half. Here are four hundred halves, and we are sitting down.' : 'We have built this city, and we live behind it. We are sitting down until somebody counts us.', [
    ['give', 'Equal bread for all', 'They work again, the store weeps', 'p10 e-7 .45 ~give share >houses:bread !court:cheer', 'He picks up the hammer. He looks at it first.'],
    ['rest', 'One free day in ten', 'Rested people, slower walls', 'b8 m-5 .35 ~rest gentle >houses:priest', 'On the first free day they do not know what to do.'],
    ['hard', 'Back to work, now', 'Walls grow, and so does anger', 'e8 p-8 -.05 ~hard force ^ >court:guard', 'They get up, slowly, all at once. That is worse.']
], ['p-6', 'He lays his hammer in front of your door, with the others.'], { trouble: 'strike' }),
v('stk_addur', 'addur', 0, 0, 'out of his chair', 'I know four hundred men in the north. They are cheap, and nobody here would be sorry for them.', [
    ['hard', 'Fetch them', 'Work goes on, two sorts of people', 'e10 p-8 .2 ~hard favour >gate:builder', 'They arrive at night, so that nobody has to look.', { later: [10, 'The men from the north sleep eleven to a room, and ask about the sea.', 'p-3 b-2'] }],
    ['give', 'You pay, from the hill', 'Bread for all, no golden columns', 'p9 b-4 .4 ~give share >market:bread', 'He walks down the hill. He had forgotten how steep it is.'],
    ['rest', 'Sit down with Mebru', 'They talk, and nothing is built', 'b8 e-4 .3 ~rest >court:priest', 'There is only one chair. They both stay standing.']
], ['e-6', 'He fetches them anyway. One sees the dust in the north.'], { trouble: 'strike' }),
v('stk_gerruk', 'gerruk', 0, 0, 'with his helmet off', 'My men stand facing the builders, and half of them are brothers. I do not know who will hit whom.', [
    ['away', 'Put the spears away', 'Peace, a guard without teeth', 'p9 m-6 .35 ~give gentle >watch:guard', 'Somebody laughs, and then somebody embraces somebody.'],
    ['stand', 'Stand there, and wait', 'Nobody is hurt, nobody works', 'm7 e-5 .25 ~rest >court:guard', 'By evening they are sharing onions across the line.'],
    ['hard', 'Forward', 'The street is clear, not forgiven', 'm9 p-9 .1 ~hard force ^ >court:guard !court:dust', 'It takes an hour. He never wears the helmet again.']
], ['m-6', 'He gives no order. Eleven of his men sit down with the builders.'], { trouble: 'strike', noun: 'guard' }),
/* ---------- the city ---------- */
v('tamrit1', 'tamrit', 153, 170, 'wet to the knees', 'There are nineteen steps down to the river. When my mother was little, there were twenty-two.', [
    ['count', 'Count them every day', 'Somebody watches, nobody plays', 'm8 p-4 >boats:guard', 'She does it before breakfast. She has a drum for it.'],
    ['tell', 'Go and tell the scribes', 'It is known, and trade gets nervous', 'b8 e-4 honest >school:priest', 'Old Imaru looks up Hekan’s notches. Then he sits down.'],
    ['old', 'Steps wear away', 'Calm people, wet knees', 'p7 b-4 hide ^ >houses:bread', 'She looks at the steps, and then at you.']
], ['m-3', 'The girl goes back, and counts them once more. Nineteen.']),
v('addur2', 'addur', 155, 171, 'who speaks softly', 'My daughter wants to marry the son of Mebru, the builder. I offered him money, and he offered me a chair.', [
    ['yes', 'Let them marry', 'Hill and lanes meet, both sulk', 'p9 b-3 open >houses:priest !houses:cheer', 'He sits on the chair. It does not wobble.', { mark: ['tree', 'The fig tree of the wedding, half way up the hill.'] }],
    ['no', 'Not across the wall', 'Old order, a daughter who leaves', 'e9 p-5 shut >court:guard', 'In spring the room with the best view is empty.'],
    ['feast', 'Feast for the whole city', 'Everybody dances, one jar is left', 'b9 e-5 share >market:priest !market:cheer', 'The hill comes down in its best shoes, and goes home without them.', { mark: ['table', 'The table of the wedding, from the hill to the river.'], looks: { festival: 7 } }]
], ['p-4', 'He goes up again. Halfway he turns round, but you are busy.']),
v('zerit3', 'zerit', 154, 165, 'who looks up', 'They built a house between my house and the next. Then there was no room, so they built one on top.', [
    ['down', 'Pull the top ones down', 'Air, and thirty families outside', 'm9 p-5 >houses:builder !houses:dust', 'One can see the sky from the lane again. Some do not like it.'],
    ['well', 'A well in every lane', 'Water near, an expensive year', 'p9 e-5 build >wells:builder', 'The first bucket comes up brown, and is applauded.'],
    ['roof', 'People need roofs', 'Everybody has a bed, nobody has air', 'p8 m-5 >houses:builder', 'Next spring there is a third house on top of the second.']
], ['p-3', 'She goes home sideways. It is the only way through.']),
v('mebru2', 'mebru', 159, 178, 'and his son in a new shirt', 'I built Addur’s house, and he saved on the stone. It stands for ten years, and this is year eleven.', [
    ['tell', 'Tell him', 'Honest, and Addur wants his money', 'b9 e-4 honest >court:builder', 'Addur asks which wall. Mebru says: yes.'],
    ['mend', 'Mend it at night', 'All sleep well, he works for nothing', 'p8 e-3 hide >court:builder', 'In the morning a bench stands where it was hollow.'],
    ['fall', 'That is his affair', 'Stone for the walls, bad neighbours', 'm8 p-5 ^ >gate:builder', 'He nods, and moves his family to the other side of the road.', { later: [9, 'The east wing of Addur’s house has come down. His cook was in it.', 'p-4'] }]
], ['p-3', 'He knocks on your wall as well, and says nothing.']),
/* ---------- fire in the lanes ---------- */
v('fir_told', 'm11', 165, 172, 'with an empty bucket', 'I am the water boy in the potters’ lane. The bucket is dry, and so are the roofs.', [
    ['jars', 'Fill every jar', 'Water is ready, the fields thirst', 'p8 e-5 .3 >wells:builder', 'He runs all day. He sleeps in the bucket.'],
    ['dark', 'No fire after dark', 'Safe, cold suppers, no songs', 'm8 b-5 .25 shut >watch:guard', 'The town goes out at sunset, like one lamp.'],
    ['reed', 'Pull off the reed roofs', 'Little burns, all sleep under stars', 'm8 p-6 .35 force >houses:builder !houses:dust', 'For a week the whole city can count the stars.']
], ['p-3', 'The boy turns the bucket over, and sits on it.'], { trouble: 'fire', told: true }),
v('fir_zerit', 'zerit', 0, 0, 'with burnt hair', 'Tear down my lane, now, and it stops there. My house is the third one, so I know what I am saying.', [
    ['break', 'Tear it down', 'It stops, a lane is gone', 'm9 p-6 .5 ~break >houses:builder !houses:dust', 'She swings the first hammer herself, at her own door.'],
    ['water', 'Water first', 'The lane may live, wells run dry', 'p8 e-5 .3 ~water >wells:builder', 'Four hundred hands, and one long line of buckets.'],
    ['people', 'Get the people out', 'All live, everything burns', 'p9 e-7 .3 ~people gentle >houses:healer', 'She carries out three cats. None of them is hers.']
], ['p-6', 'She has begun without you, with a hammer that is too small.'], { trouble: 'fire' }),
v('fir_addur', 'addur', 0, 0, 'with soot on his ring', 'The great store is on my hill, and so is the wind. Send the buckets up, or we all starve in winter.', [
    ['store', 'Buckets to the store', 'Bread is saved, the lanes burn', 'e10 p-8 .2 ~store favour >stores:builder', 'The store stands. From up there one sees everything else.'],
    ['out', 'Carry the grain out', 'Bread for all, no hands for walls', 'e8 m-5 .3 ~people >stores:bread', 'He carries a sack. He asks how one holds it.'],
    ['wool', 'Wet carpets on the roofs', 'Saved roofs, a weeping Addur', 'p9 e-5 .4 ~water share >houses:builder', 'They are the most beautiful roofs that ever steamed.']
], ['e-6', 'The wind has found the great store.'], { trouble: 'fire' }),
v('fir_imaru', 'imaru', 0, 0, 'who coughs', 'The house of lists is burning, with everybody’s name in it. Eleven children ran back in, for the names.', [
    ['kids', 'The children first', 'They live, the names burn', 'p10 b-7 .3 ~people >school:healer', 'Eleven come out. Each of them has a roll under the shirt.'],
    ['break', 'Tear down the next house', 'Lists and children live, a family falls', 'b9 p-5 .4 ~break >school:builder !school:dust', 'The family next door watches. They nod, much later.'],
    ['chain', 'Buckets, from hand to hand', 'Most is saved, the market burns', 'b8 e-7 .3 ~water >school:builder', 'He stands in the line himself. He counts the buckets.']
], ['b-6', 'He goes back in. He has always gone where the names were.'], { trouble: 'fire' }),
v('zerit4', 'zerit', 175, 191, 'with a roll of plans', f => f.fir_zerit === 'break' ? 'Where my lane was there is a wide gap, and children play in it. They want to build it up again.' : 'They are building the lanes again, just as they were. Would you sleep there?', [
    ['wide', 'Wide lanes this time', 'Safe streets, a third must move', 'm9 p-4 build >houses:builder', 'A cart fits through. Two neighbours can no longer shake hands across.'],
    ['same', 'Just as it was', 'All are home, all is narrow', 'p9 m-5 >houses:builder !houses:cheer', 'By autumn one can hear the neighbour’s soup again.'],
    ['square', 'Leave the gap', 'A place for all, a costly one', 'b9 e-5 open >market:builder', 'Nobody planned it. Everybody meets there.', { mark: ['circle', 'Zerit’s square. A lane stood here.'] }]
], ['p-4', 'She rolls up the plans. The builders have already begun.']),
v('tamrit2', 'tamrit', 173, 187, 'with a measuring stick', 'There are fourteen steps now. The river is not in a hurry, and that is what frightens me.', [
    ['dyke', 'Raise the dyke', 'Dry feet, many tired backs', 'm9 p-5 build >boats:builder !boats:dust', 'Somewhere far back in her family there is a Hekan. One sees it.'],
    ['grain', 'Move the grain uphill', 'Safe bread, an angry hill', 'e9 b-4 >stores:builder', 'Four hundred sacks go past Addur’s bedroom.'],
    ['trees', 'Plant the bank again', 'Roots hold it, fields are lost', 'b8 e-4 spare >boats:builder', 'They are small palms. She waters them, beside a river.']
], ['m-4', 'She writes a fourteen on your door, in chalk.']),
v('mebru3', 'mebru', 178, 191, 'with a hammer as a stick', 'They want your face in stone, forty feet high. I can also build a dyke, but not from the same stone.', [
    ['dyke', 'The dyke', 'Dry feet, no fame, sore backs', 'm10 b-5 build >gate:builder !gate:dust', 'He looks at you for a while. It would have been a good face.'],
    ['face', 'The face', 'A sight for all, wet feet', 'b9 m-5 >court:builder !court:cheer', 'The nose alone is as tall as Mebru.', { mark: ['statue', 'A face forty feet high. The birds like the nose.'], looks: { statue: 'You' } }],
    ['other', 'Somebody better than me', 'All love it, the store pays', 'b8 p3 e-6 share >court:builder !court:cheer', f => `He knows at once whose. In spring ${f.best || 'Dunet'} stands there, twice as large as life.`, { mark: ['hero', f => `${f.best || 'Dunet'} in stone. ${f.best ? 'It was you who listened.' : 'With a spoon.'}`], looks: { statue: 'Somebody' } }]
], ['b-3', 'He goes, and one hears the hammer on every step.']),
/* ---------- the river does not stop rising ---------- */
v('hig_told', 'tamrit', 188, 196, 'out of breath', 'This morning there were six steps left. I ran, so now there are five.', [
    ['sand', 'Everybody fills sandbags', 'A higher bank, idle markets', 'm9 e-5 .25 >boats:builder !boats:dust', 'She counts the bags. She prefers that to steps.'],
    ['clear', 'Clear the lower town', 'Lives are safe, houses are not', 'p9 b-5 .3 >houses:healer', 'They carry the beds uphill. And the doors, for some reason.'],
    ['wait', 'Wait one more day', 'One more market day, one step less', 'e8 m-5 >market:bread', 'She goes back. There are four.']
], ['m-4', 'She runs back alone. Four.'], { trouble: 'highriver', told: true }),
v('hig_tamrit', 'tamrit', 0, 0, 'up to her waist in water', 'If I open the dyke up there, the water takes the harvest and not the houses. I can do it now.', [
    ['open', 'Open it', 'The city lives, the harvest does not', 'p10 e-8 .5 ~fields >fields:builder !fields:rain', 'It sounds like a very long breath.'],
    ['half', 'Open it halfway', 'Half a harvest, half a harbour', 'e6 m-5 .3 ~fields >fields:guard', 'She holds it with four men and a door.'],
    ['shut', 'Keep it shut', 'The harvest is safe, for now', 'e9 p-7 .05 ~hold >boats:guard', 'She climbs down again, and does not let go of the wheel.']
], ['e-6', 'Nobody told her. She opened it a little, and too late.'], { trouble: 'highriver' }),
v('hig_mebru', 'mebru', 0, 0, 'on top of the dyke', 'I built this, and I am standing on it. Give me every pair of hands until morning.', [
    ['all', 'Everybody to the dyke', 'It may hold, nobody may leave', 'm9 p-6 .4 ~hold force >gate:builder', 'At midnight the hill and the lanes pass the same sack along.'],
    ['want', 'Whoever wants to', 'Few hands, and good ones', 'b9 m-4 .3 ~hold open >boats:builder', 'More come than he has sacks for. They bring pillowcases.'],
    ['down', 'Come down, old man', 'He lives, the dyke is alone', 'p8 m-6 .2 ~leave gentle >houses:healer', 'He comes down. At the bottom he turns round once.']
], ['m-6', 'He stands there all night. In the morning there is only the dyke.'], { trouble: 'highriver' }),
v('hig_zerit', 'zerit', 0, 0, 'in a boat', 'My grandfather came here because another river went away. I have forty boats, and I know how one leaves.', [
    ['leave', 'Take the children first', 'They are safe, the store drowns', 'p10 e-6 .45 ~leave >boats:healer', 'She counts them in, and each one gets something to hold.'],
    ['grain', 'Load the grain', 'Bread afterwards, people wade', 'e10 p-6 .25 ~hold >boats:bread', 'The boats lie deep, and are very quiet.'],
    ['stay', 'Nobody leaves', 'All hold on together, or not', 'm9 p-6 .15 ~hold shut ^ >boats:guard', 'She ties up the boats. She uses a knot that opens quickly.']
], ['p-6', 'She has rowed off, with whoever was standing there.'], { trouble: 'highriver' }),
v('last', 'f8', 202, 211, 'who has a question', f => `My mother named me ${f.best || 'Dunet'}, after somebody you knew. Who was that?`, [
    ['tell', f => `Tell about ${f.best || 'Dunet'}`, 'One name will stay', 'b8 e-3 >school:priest !school:cheer', 'She listens to the end. Then she runs off, and tells it wrong.'],
    ['town', 'Tell about all of them', 'Many names, none of them for long', 'p8 e-3 >market:priest !market:cheer', 'It takes until evening. She has fallen asleep at the fever.'],
    ['self', 'Somebody I should have heard', 'Honest, and it stings', 'b8 m-3 honest >houses:priest', 'She looks at you, and says: then listen to me now.']
], ['b-3', 'The girl asks somebody else. The answer is shorter.'], { last: true }),
/* ---------- those who come once ---------- */
v('one_twins', 'm28', 0, 60, 'with two babies', 'They came both at once. The elders say one of them brings bad luck, but not which one.', [
    ['both', 'Both stay with you', 'A glad house, muttering elders', 'p8 b-4 >houses:bread', 'One of them bites an elder at the feast. It is settled.'],
    ['temple', 'The temple raises one', 'Calm elders, a divided house', 'b8 p-4 >temple:priest', 'He comes every evening, and counts to two.']
], ['p-3', 'He carries both of them home again, one on each arm.']),
v('one_net', 'm40', 0, 90, 'with a torn net', 'Somebody cuts my net every full moon. I think it is my brother, he is the only one who is sorry.', [
    ['together', 'Fish together', 'Peace at the river, less fish', 'p8 e-4 >boats:builder', 'They sit in one boat, and talk to the fish.'],
    ['guard', 'A guard at the nets', 'Full nets, a gap at the gate', 'e8 m-4 >boats:guard', 'The guard catches nobody, and eleven perch.']
], ['e-3', 'He mends it, for the ninth time.']),
v('one_snake', 'f35', 0, 100, 'with a basket', 'The snake in here eats the mice in my grain. Last night it tried my husband.', [
    ['store', 'Put it in the store', 'Fewer mice, fewer visitors', 'e8 p-4 >stores:bread', 'Nobody has stolen a single grain since then.'],
    ['reeds', 'Carry it to the reeds', 'Calm nights, fat mice', 'p8 e-4 spare >boats:healer', 'It looks back once. So does she.']
], ['p-3', 'She goes home with the basket. It is a little lighter.']),
v('one_palm', 'm72', 5, 120, 'under a palm', 'My wife lies under this palm. The boatbuilder says that it would make a very good mast.', [
    ['stays', 'The palm stays', 'Her rest, one boat less', 'b8 e-4 spare >court:priest', 'He sits there every evening, and tells her the news.'],
    ['cut', 'Cut it, name it after her', 'A named boat, no more shade', 'e8 b-4 fell >boats:builder', 'She sails to the sea now. She never wanted to.']
], ['b-3', 'He puts his back against the trunk, and stays awake.']),
v('one_loaf', 'm9', 0, 130, 'with crumbs on his chin', 'They say that I stole a loaf. I have already eaten the part that proves it.', [
    ['go', 'Run along', 'A full boy, a cross guard', 'p8 m-4 gentle >houses:bread', 'He runs. After a while he comes back, and says thank you.'],
    ['oven', 'Help at the oven', 'Good bread, no more playing', 'e8 b-3 >market:builder', 'He is the first baker who counts what he eats.'],
    ['guard', 'Tell it to the guard', 'Others think twice, he is nine', 'm8 p-5 force >watch:guard', 'He tells it very well. They let him tell it again.']
], ['e-3', 'The boy waits a little, and eats the rest.']),
v('one_beer', 'f50', 8, 150, 'and her neighbour, with one jar', 'We both brew. Taste it, and say whose is better, and be careful.', [
    ['say', 'Say whose is better', 'One of them trades, one is hurt', 'e8 p-4 honest >market:bread', 'The winner sells it at the landing. The other has stopped greeting.'],
    ['feast', 'Mix it for the feast', 'A loud night, sleepy guards', 'b8 m-4 >fire:bread !fire:cheer', 'Together it is terrible. Nobody has ever sung like that.']
], ['b-3', 'They drink it themselves. One hears them until midnight.']),
v('one_star', 'm55', 6, 140, 'who points upward', 'When that star comes back before dawn, the river rises. My grandfather was wrong only twice.', [
    ['count', 'Count the days', 'Better sowing, no more surprises', 'e9 b-4 >fields:builder', 'He makes a circle of stones. It is right, except for one day.', { mark: ['circle', 'The circle of stones that knows when the river comes.'] }],
    ['fire', 'Greet it with a fire', 'A new feast, a day lost', 'b9 e-4 >fire:priest !fire:cheer', 'They all look up at the same time. That had not happened before.']
], ['b-3', 'He goes on pointing. The star does not mind.']),
v('one_bead', 'f27', 64, 190, 'with a blue bead', 'I have found out how to make this from sand. My husband says that we have had enough of sand.', [
    ['show', 'Show everybody', 'Blue beads for all, small profit', 'p8 e-3 open share >market:builder !market:cheer', 'By summer every goat has one.'],
    ['secret', 'Keep it a secret', 'Rich trade, one rich house', 'e9 p-4 hide favour >market:guard', 'She has a wall now, and a dog, and a second husband.']
], ['e-3', 'She drops it into her pocket. It clicks.']),
v('one_letter', 'f66', 70, 200, 'with a letter', 'My son has written to me, and I cannot read. The scribe says that costs two loaves.', [
    ['read', 'Scribes read for nothing', 'Good news for all, cross scribes', 'p8 e-4 share >market:priest', 'He is well. He asks whether she has read his first nine letters.'],
    ['learn', 'Then learn to read', 'One reads more, one cook less', 'b8 p-3 >school:priest', 'She is the oldest in the class, and copies from nobody.']
], ['p-3', 'She holds it against the light, and then against her ear.']),
v('one_dog', 'm24 guard', 72, 200, 'with a small dog', 'It barks only at officials. The captain wants it gone.', [
    ['stays', 'The dog stays', 'Everybody laughs, the captain not', 'p8 m-4 >gate:healer !gate:cheer', 'It has got a helmet. It is made of an onion basket.'],
    ['store', 'Let it guard the store', 'Honest officials, nervous scribes', 'e8 b-3 >stores:guard', 'In one week two officials have moved away.'],
    ['gone', 'The captain is right', 'Order at the gate, long faces', 'm8 p-4 >gate:guard', 'He takes it far away. In the evening it is back.']
], ['m-3', 'The guard buttons his coat. The coat barks.']),
v('one_hat', 'm48', 84, 205, 'with a foreign hat', 'We live down the river, and get your good pots and your dirty water. We would like only the pots.', [
    ['clean', 'We keep it clean', 'A clear river, dearer pots', 'b8 e-5 spare >boats:priest', 'He takes off the hat. There is a fish in it, a live one.'],
    ['cheap', 'Cheaper pots for you', 'Good trade, the same water', 'e8 p-4 fell >boats:bread', 'He buys two hundred, and holds his nose.'],
    ['bad', 'The river flows that way', 'We are strong, and not liked', 'm8 b-5 ^ >boats:guard', 'He puts the hat on again, very slowly.', { later: [12, 'The town down the river has built a wall. On our side.', 'e-4'] }]
], ['e-3', 'The hat goes down the river again. So does the water.']),
v('one_mask', 'm33', 80, 205, 'in a painted mask', 'We play you in the market, and people laugh. May we also be loud?', [
    ['loud', 'As loud as you like', 'Merry streets, offended guards', 'b8 p2 m-5 open >market:priest !market:cheer', 'Your part is played by a goose. It is quite good.'],
    ['nose', 'Without my nose', 'Less laughter, more trade', 'e7 b-4 >market:bread', 'They leave out the nose. Now everybody looks for it.'],
    ['no', 'Not in this town', 'Quiet markets, whispered jokes', 'm8 b-6 shut >market:guard', 'They play it in cellars now. It has become much better.']
], ['b-3', 'He plays you, waiting. He does it very well.']),
v('one_bones', 'm52', 60, 205, 'with a green bracelet', 'I found it while digging a grave. Somebody was here before us, and nobody ever mentioned it.', [
    ['back', 'Put it back', 'Peace for them, a slower dig', 'b8 e-4 >court:priest', 'He digs somewhere else. He says good morning to them now.'],
    ['show', 'Show it to everybody', 'All know it, and feel newer', 'p7 b-3 honest >market:priest', 'It fits a girl from the potters’ lane. As if made for her.'],
    ['sell', 'Sell it', 'A good price, bad sleep', 'e9 b-5 >boats:bread', 'It goes down the river. In the night a dog howls.']
], ['b-3', 'He puts it into his pocket. It is still there, he checks often.']),
v('one_drum', 'm64', 90, 205, 'who shouts', 'I have beaten the great drum for thirty years. WHAT?', [
    ['soft', 'A softer drum', 'Quiet nights, a deaf old man', 'p8 b-4 >houses:priest', 'He beats it with a pillow. HE LIKES IT.'],
    ['loud', 'A greater drum', 'One hears it on the river', 'm8 p-4 >watch:builder', 'Across the river they have begun to answer.'],
    ['boy', 'Give it to a girl', 'She drums better, he grieves', 'b8 m-3 >temple:priest', 'HE SAYS THAT SHE IS TOO LOUD.']
], ['b-3', 'He has not noticed that nobody came. HE SAYS GOODBYE.']),
/* ---------- those who come because something is running out, or overflowing ---------- */
v('low_e1', 'f44', 10, 205, 'without a door', 'I sold my door, because one cannot eat a door. Now they ask me what else I have.', [
    ['market', 'A market on every day', 'Bread and trade, no holy day', 'e12 b-4 >market:bread !market:cheer', 'On the fourth day somebody sells her a door.'],
    ['share', 'Open the last jars', 'They eat today, guards tomorrow', 'p7 e4 m-5 share >houses:bread', 'She gets a jar. She puts it where the door was.'],
    ['fields', 'Cut new fields', 'Bread by summer, fewer trees', 'e12 p-3 fell >fields:builder !fields:dust', 'She gets the first basket. She eats it standing.']
], ['e-3', 'She goes home, straight in.'], { need: 'economy' }),
v('low_e2', 'm38', 60, 205, 'with one onion', 'This is my shop. Ask me what it costs, I should like to say it once more.', [
    ['boats', 'Boats fetch grain', 'Full stalls, an empty gate', 'e12 m-5 >boats:bread', 'He has three onions by evening, and shouts.'],
    ['tax', 'The hill gives a tenth', 'Bread below, cold looks above', 'e11 b-4 share >market:bread', 'Eleven carts come down. Nobody waves.']
], ['e-3', 'He eats the shop.'], { need: 'economy' }),
v('low_m1', 'f52', 10, 205, 'with a spear', 'There are four guards left. Three are my sons, and the fourth is my husband, and he is asleep.', [
    ['pay', 'Pay them properly', 'A full guard, an emptier store', 'm12 e-5 >gate:guard', 'The husband wakes up at the word “pay”.'],
    ['turn', 'Everybody guards one night', 'A safe gate, a tired town', 'm12 p-4 share >gate:guard', 'The baker is terrifying, it turns out.']
], ['m-3', 'She takes the spear, and stands there herself.'], { need: 'military' }),
v('low_m2', 'm30', 60, 205, 'with a black eye', 'I was robbed twice on one evening. The second one gave me something back.', [
    ['lamps', 'Lamps and patrols', 'Safe lanes, much oil', 'm12 e-5 >watch:guard', 'He goes out in the evening, on purpose, and is greeted.'],
    ['hard', 'Lock the lanes at dusk', 'Nobody robs, nobody visits', 'm12 b-5 shut >houses:guard', 'It is very safe. One hears the dice in every house.']
], ['m-3', 'He goes home the long way, with nothing in his pockets.'], { need: 'military' }),
v('low_p1', 'f31', 10, 205, 'who smells of dust', 'My sister has moved into a tomb. It is dry, and the neighbours are quiet.', [
    ['build', 'Build houses, now', 'Doors for all, a tired store', 'p12 e-5 build >houses:builder !houses:dust', 'The sister comes out. She misses the quiet, at first.'],
    ['open', 'Open the temple to them', 'All are dry, no room for prayer', 'p11 b-4 >temple:healer', 'They sleep between the columns, forty in a row.']
], ['p-3', 'She moves in as well. There is room.'], { need: 'people' }),
v('low_p2', 'm36', 50, 205, 'with a packed cart', 'We are leaving before the winter. I only wanted to say it to somebody.', [
    ['stay', 'Stay, the store helps', 'They stay, the store shrinks', 'p12 e-6 gentle >houses:bread', 'He unpacks. The last thing on the cart is a cradle.'],
    ['guard', 'The guards mend your roof', 'Warm houses, a cold gate', 'p11 m-5 >houses:guard', 'It leaks in a different place now. They stay.']
], ['p-4', 'The cart is very quiet. It has been greased.'], { need: 'people' }),
v('low_b1', 'm58', 10, 205, 'with cold ashes', 'I lit the evening fire alone yesterday. I told myself a story, and I already knew it.', [
    ['all', 'Tonight everybody comes', 'All together, no work done', 'b12 e-4 >fire:priest !fire:cheer', 'He tells it again. Nobody else had known it.'],
    ['kids', 'Let the children light it', 'New songs, a scorched guard post', 'b11 m-4 >fire:priest !fire:cheer', 'It is a very large fire. They are very proud.']
], ['b-3', 'He tells the story to the ashes.'], { need: 'belief' }),
v('low_b2', 'f49', 60, 205, 'with a key', 'I have the key to the temple. I come once a week, to dust the silence.', [
    ['bread', 'Bread after every song', 'Full benches, an emptier store', 'b12 e-5 >temple:bread !temple:cheer', 'At first they come for the bread.'],
    ['names', 'Read out the names', 'All remember, some weep', 'b11 p-3 honest >temple:priest', 'It takes four evenings. On the third they bring chairs.']
], ['b-3', 'She dusts the benches, and then the key.'], { need: 'belief' }),
v('low_trust', 'f38', 15, 205, 'from the well', 'I have heard three truths at the well today. All three were from you.', [
    ['aloud', 'Say it all aloud', 'They believe it, the guard blushes', 'b8 m-4 honest honest >market:priest', 'It is worse than the rumours, and people sleep better.'],
    ['fourth', 'Tell her a fourth', 'She is happy, the well is not', 'p7 b-5 hide >wells:bread', 'It is the best one so far. It is all over town by noon.']
], ['b-3', 'She shrugs, and makes up a fourth.'], { need: 'trust' }),
v('low_fair', 'f29', 15, 205, 'with a washing basket', 'I wash for the rich. What they throw away, we argue about.', [
    ['table', 'One table at harvest', 'All eat together, less to sell', 'p9 e-5 share share >market:bread !market:cheer', 'She sits beside her mistress, who passes the salt.'],
    ['wage', 'Double your wage', 'She is glad, and the other forty?', 'p7 b-3 share >houses:bread', 'By evening the other forty are standing here.']
], ['p-3', 'She carries the basket down the hill. It is full of leftovers.'], { need: 'fairness' }),
v('low_free', 'm26', 15, 205, 'who whispers', 'My cousin made a joke at the gate. Do you know where he is?', [
    ['find', 'Find him, let him go', 'People laugh again, guards sulk', 'p9 m-5 open open >watch:healer', 'He comes out thin, and tells the joke again. It is not even good.'],
    ['joke', 'What was the joke?', 'He tells it, and regrets it', 'm8 p-6 force >watch:guard', 'He tells it. Now two of them are missing.']
], ['p-3', 'He has never been here. He says so himself.'], { need: 'freedom' }),
v('low_tree', 'f61', 15, 205, 'with an empty cage', 'I am a bird catcher. There was one bird this spring, and I let it go, for company.', [
    ['plant', 'Plant a grove', 'Shade and birds, less barley', 'b9 e-5 spare spare >fields:priest', 'She sits in it, very still, with an open cage.'],
    ['song', 'Then paint birds', 'Pretty walls, bare hills', 'p7 b-3 >houses:builder', 'They are beautiful. They do not come when she whistles.']
], ['b-3', 'She whistles on the way home. Something almost answers.'], { need: 'nature' }),
v('high_e', 'f57', 20, 205, 'in a very good robe', 'I own nine robes, and I can wear one. Choosing has begun to tire me.', [
    ['give', 'Give eight away', 'Warm neighbours, cross dealers', 'p8 e-4 share >houses:bread', 'She meets herself eight times on the way to market.'],
    ['guard', 'Clothe the guards', 'A proud guard, a cooler hill', 'm8 e-4 >watch:guard', 'The night watch has never looked so good.']
], ['b-3', 'She goes home, and buys a tenth.'], { high: 'economy' }),
v('high_m', 'f36', 20, 205, 'and a boy with a wooden spear', 'My son plays guard with his sister. She has been in the jar since noon.', [
    ['fewer', 'Fewer guards in the lanes', 'Children play, corners are dark', 'p9 m-5 open >houses:guard', 'The sister comes out of the jar. She is the judge now.'],
    ['order', 'Order must be', 'Quiet lanes, a quiet girl', 'm7 p-5 force >houses:guard', 'The boy salutes. The jar says nothing.']
], ['p-3', 'One hears somebody knocking, inside a jar.'], { high: 'military' }),
v('high_p', 'm42', 20, 205, 'who breathes in', 'We are eleven in one room. We take turns with breathing out.', [
    ['out', 'Build outwards', 'Room for all, fewer trees', 'p7 b-4 fell build >houses:builder !houses:dust', 'He has a corner of his own now. He stands in it.'],
    ['new', 'Found a village upriver', 'New fields, empty chairs', 'e9 p-5 open >boats:builder', 'Forty go, with a fire in a pot. As it once began.']
], ['p-3', 'He goes home sideways, and holds his breath.'], { high: 'people' }),
v('high_b', 'f43', 20, 205, 'with two goats', 'My husband prays so much that the goats have begun to look at him. Somebody has to milk them.', [
    ['less', 'One holy day less', 'More milk, fewer songs', 'e9 b-5 >fields:bread', 'He milks them. He hums while he does it.'],
    ['let', 'Let him pray', 'A calm husband, cross goats', 'b7 e-5 >temple:priest', 'The goats have been seen in the temple.']
], ['e-3', 'She milks them herself. They look at her, too.'], { high: 'belief' }),
/* ---------- after the fall ---------- */
v('ash1', 'known', 0, 211, 'covered in ash', f => f.blame ? `You told ${f.blame[0]}: “${f.blame[1]}.” I have thought about it, while I dug out my door.` : 'You never came, when we were waiting. I have thought about it, while I dug out my door.', [
    ['mine', 'That was my mistake', 'They believe you again, guards mutter', 'b9 m-4 honest honest >fire:priest', 'He nods, and gives you the other end of the beam.'],
    ['river', 'It was the bad years', 'Heads up, and some look away', 'm9 b-3 hide >gate:builder', 'He looks at you, then at the river, and says nothing.']
], ['b-3', 'He puts the door up again. There is no house behind it yet.'], { after: true }),
v('ash2', 'm47', 0, 211, 'who digs', 'I am looking for my bed. I know where it was, only the rest is missing.', [
    ['long', 'One house for all', 'Warm and crowded, nothing to sell', 'p10 e-3 share build >houses:builder !houses:repair', 'They hang up blankets, and call them walls.'],
    ['own', 'Each his own house', 'They work hard, some alone', 'e10 p-3 >houses:builder !houses:repair', 'By winter there are nine houses. The tenth man has no roof yet.']
], ['p-3', 'He finds one leg of it, and goes on.'], { after: true }),
v('ash3', 'f39', 0, 211, 'on a black stone', 'The stones are still warm in the evening. The goats have already moved in.', [
    ['leave', 'Leave them as they are', 'Nobody forgets, the wall waits', 'b10 m-3 >fire:priest', 'Children learn to count on them.'],
    ['use', 'Use them for the wall', 'A quick wall, black hands', 'm10 b-3 >gate:builder !gate:repair', 'It is the ugliest wall on the river, and the best.']
], ['b-3', 'She stays there until it is cold.'], { after: true })
];

// What you said to somebody earlier is felt in a trouble: [trouble, voice, answer, how much it helps, what one sees of it]
export const ECHO = [
    ['lowriver', 'hekan1', 'deep', .25, 'Hekan’s pit is still full to the edge.'], ['lowriver', 'hekan1', 'field', -.12, 'Where the palms stood, the wind takes the earth.'], ['lowriver', 'dunet1', 'all', .12, 'They are used to eating from one pot.'], ['lowriver', 'wenra1', 'old', .08, 'The old songs have a verse for this.'], ['lowriver', 'dunet1', 'gone', -.05, 'The cook had asked for a little grain, once.'],
    ['strangers', 'karuf1', 'follow', .2, 'The family with the footprints speaks their language.'], ['strangers', 'karuf1', 'fence', -.08, 'They stand at the fence, and it leans.'], ['strangers', 'karuf2', 'train', .15, 'Karuf’s men stand still, and nobody pushes.'], ['strangers', 'karuf2', 'field', -.12, 'The guards are in the fields, with hoes.'], ['strangers', 'hekan2', 'all', .12, 'The pit belongs to everybody, so there is enough for a few more.'],
    ['fever', 'dunet2', 'heal', .25, 'Lamrit has prepared for this for forty years.'], ['fever', 'dunet2', 'ask', .2, 'Lamrit does both now, day and night.'], ['fever', 'dunet2', 'pot', -.12, 'Lamrit would have known more. She was stirring soup.'], ['fever', 'lamrit2', 'house', .15, 'There are beds, under painted grapes.'], ['fever', 'lamrit2', 'teach', .2, 'There is somebody in every lane who knows what to do.'], ['fever', 'lamrit2', 'guard', -.1, 'The beds are full of guards.'],
    ['thief', 'senbar1', 'read', .15, 'Everybody has heard the lists, and can count along.'], ['thief', 'senbar1', 'in', -.12, 'It was a cheerful list. Nobody wrote down what went out.'], ['thief', 'senbar2', 'cousin', -.2, 'The cousin has measured with his thumb inside for years.'], ['thief', 'senbar2', 'two', .2, 'The second one who counts has kept a list of his own.'], ['thief', 'imaru1', 'say', .15, 'The boy said it early. Half of it could still be saved.'], ['thief', 'imaru1', 'dream', -.15, 'The boy had told you.'],
    ['raiders', 'unnar2', 'wall', .25, 'Unnar’s wall is higher than their ladders.'], ['raiders', 'unnar2', 'hard', .12, 'Nobody at the gate asks why.'], ['raiders', 'unnar2', 'soft', .1, 'Half of the street stands at the gate, unasked.'], ['raiders', 'nakhu2', 'spear', .15, 'Nakhu’s sons hold the landing.'], ['raiders', 'nakhu1', 'road', -.1, 'Some of them ask for a table where they were once turned away.'], ['raiders', 'one_hat', 'bad', -.1, 'The town down the river has seen them, and told nobody.'], ['raiders', 'hekan3', 'dig', .1, 'Half of the grain is in Hekan’s rock.'],
    ['strike', 'mebru1', 'full', .25, 'Mebru’s full loaf is still spoken of.'], ['strike', 'mebru1', 'light', .15, 'The boys whom Mebru taught keep the peace.'], ['strike', 'mebru1', 'half', -.2, 'They have written “half is half” on a wall.'], ['strike', 'addur1', 'hire', -.15, 'Addur’s chair has a golden roof. They have counted the nails.'], ['strike', 'addur1', 'pay', .2, 'Some have a good wage to lose.'], ['strike', 'imaru3', 'all', .1, 'They have written down what they want. It is well spelled.'],
    ['fire', 'zerit2', 'move', .2, 'The kiln stands outside, where nothing can catch.'], ['fire', 'zerit2', 'burn', -.15, 'It began beside a kiln.'], ['fire', 'zerit2', 'night', -.12, 'The kiln was burning in secret, at night.'], ['fire', 'zerit3', 'down', .2, 'There is air between the houses, and the fire cannot jump it.'], ['fire', 'zerit3', 'well', .25, 'There is a well in every lane.'], ['fire', 'zerit3', 'roof', -.15, 'It climbs from the first house to the second, and to the third.'],
    ['highriver', 'hekan4', 'rock', .12, 'Hekan’s notches show how high it once came.'], ['highriver', 'tamrit1', 'count', .15, 'Somebody has watched it every single morning.'], ['highriver', 'tamrit1', 'tell', .15, 'The scribes have a plan. It is in the third drawer.'], ['highriver', 'tamrit1', 'old', -.12, 'The girl had told you about the steps.'], ['highriver', 'tamrit2', 'dyke', .2, 'Tamrit’s dyke is one hand higher than the water.'], ['highriver', 'tamrit2', 'trees', .12, 'The small palms hold the bank.'], ['highriver', 'mebru3', 'dyke', .25, 'Mebru’s dyke has no face, and it holds.'], ['highriver', 'mebru3', 'face', -.12, 'Your stone face looks over the water. It comes up to the chin.']
];

// What one overhears when somebody walks past: how the town is doing, said by those who live in it. Three steps down, one up.
export const HUM = {
    economy: { 1: ['My baker has begun to weigh the crumbs.', 'Three stalls today. Two of them sell baskets.', 'There is fish again. There is always fish again.'], 2: ['I boiled the belt. It was a good belt.', 'We eat on every second day, and talk about it on the other.', 'The mice have moved out.'], 3: ['There is nothing in the store but the scribe.', 'I dreamed of a loaf. I woke up chewing.'], up: ['I have had to loosen my belt.', 'They pay with oil now, and round it up.', 'My donkey is fatter than my uncle.'] },
    military: { 1: ['The guard at our corner is a coat on a stick.', 'I take the long way home now.', 'Our dog has got a promotion.'], 2: ['We sleep in turns.', 'Somebody has stolen the lock.', 'My brother walks me to the well. I am forty.'], 3: ['The gate is open. Nobody knows who should close it.', 'They come in and look at the prices. For our things.'], up: ['I left my door open for a week. Somebody tidied up.', 'There are more spears than spoons here.', 'The guards greet. One greets back quickly.'] },
    people: { 1: ['The house opposite is dark now, too.', 'We are five in one bed, and it is the best bed.', 'The healer was here. She looked, and said: hm.'], 2: ['We buried two on one day. We borrowed the spade.', 'One hears no children in our lane.', 'My neighbour has left. He has left the cat here.'], 3: ['I know everybody in our street. It is me.', 'The healer’s door is open, and nobody is inside.'], up: ['There is a baby in our house that nobody has claimed yet.', 'I cannot sleep for all the children. It is wonderful.', 'Three generations, one ladder.'] },
    belief: { 1: ['I went to the fire. There were four of us, and a goat.', 'I have forgotten the third verse. So has everybody.', 'They do not wish each other good evening any more.'], 2: ['My father asked what we are still doing here. I had no answer.', 'Somebody keeps his onions in the temple.', 'We did not sing for her. Nobody knew how it began.'], 3: ['What was this place called again?', 'Everybody sits at home, and is right.'], up: ['Yesterday even the baker sang.', 'My daughter tells me the old stories. She corrects me.', 'I do not know what they are singing, but I am crying.'] },
    trust: { down: ['They announced it, so it is not true.', 'I say it only to you. I say that to everybody.'], up: ['He said it, so I have already packed.', 'If it was wrong, they will say so. They always do.'] },
    fairness: { down: ['On the hill the dogs have names, and meat.', 'My mistress has a room only for her shoes.'], up: ['I sat beside the captain. He passes the salt like anybody.', 'Nobody here has two of anything. Except opinions.'] },
    freedom: { down: ['Speak more quietly. No, more quietly.', 'I have no opinion. Who is asking?'], up: ['He told the captain what he thinks. He is still here.', 'They come and go as if it were a market. It is one.'] },
    any: ['They say one can talk to you. I did not believe it.', 'My aunt was with you. Now she tells everybody how one sits there.', 'He says the river never comes twice. It comes every year.', 'Has somebody seen my goat? It is brown, and thinks it is clever.', 'I had a question for you, and then it was my turn, and I had forgotten it.', 'My grandfather knew this town when it was one fire.', 'They have named the lane after my neighbour. He is unbearable now.', 'If you want to know anything, ask the one who sells onions.', 'It smells of rain. It always smells of rain, and then it is the tanner.', 'I am only waiting here because everybody is waiting here.', 'The stairs were not so steep last year.', 'My son wants to be a ruler. I have told him that one has to sit a lot.', 'You look tired. My mother says that too, and she sees badly.', 'They have a new game. Whoever says “tradition” first has to drink.'],
    nature: { down: ['My children draw trees. They ask me whether they are right.', 'The wind had my field in its mouth today.'], up: ['One hears frogs again. All night.', 'I got lost behind the last houses. It was all green.'] }
};

// Smaller things that come back after some years, said by somebody who saw it: voice, answer, [years, text, effect].
export const LATER = {
    dunet1: { pay: [12, 'The guards have become fat. They blame Dunet, and pat her pot.', 'm3'] },
    wenra1: { own: [15, 'The children sing about your nose. It fits the tune very well.', 'p3 b-2'], work: [12, 'The rowers sing on land now, too. At night.', 'e3 p-2'] },
    hekan2: { guard: [12, 'The guard has lost the key to the pit. He has told everybody but you.', 'e-4'], all: [13, 'Everybody puts a handful into the pit now, and nobody says so.', 'e3'] },
    hekan3: { stone: [14, 'Somebody lays bread on the stone with the seven names, every autumn.', 'b3'] },
    wenra2: { school: [14, 'My boy sings while he hoes. The onions stand in time.', 'e3'], drum: [12, 'They drum at the gate all night. My hens have stopped laying.', 'p-3'] },
    karuf2: { water: [12, 'The old women have sewn caps for the guards. They have to wear them.', 'm3'] },
    orsit2: { own: [13, 'My aunt took the wrong path to the graves, and came back with a new friend.', 'p3'], one: [13, 'The weavers go to their graves at night, and turn the stones round.', 'b-3'] },
    hekan4: { teach: [16, 'My daughter says in how many days the river will come. She is right, too.', 'e3'] },
    wenra3: { lead: [14, 'Nobody over fifty can sing along any more. It is too high.', 'b-3'], travel: [13, 'In the next town they sing our songs, and buy our onions.', 'e3'] },
    senbar1: { all: [12, 'My mother is on a list, with one jar. She asks what for.', 'b-3'] },
    ruddek1: { palms: [14, 'Ruddek sells his glass in another town. He showed it to us, for a long time.', 'e-3'], share: [13, 'The fishers sell cedar on the side. It smells of perch.', 'e3'] },
    unnar1: { bread: [11, 'The guard who carried the bread knows every door. It opens before he knocks.', 'm3 p2'], sorry: [11, 'The guard and the man he hit sit on one bench. They do not talk much.', 'p3'] },
    yusrit2: { take: [12, 'The golden door has a guard of its own now.', 'm-3'], melt: [12, 'We still drink from the bowls that were a door.', 'p3'] },
    lamrit3: { write: [15, 'A boy healed his goat out of a book. It was a sheep, but it lived.', 'p3'], song: [13, 'My children boil everything three times. The cat hides.', 'p3'] },
    nakhu4: { field: [14, 'Nakhu’s field is the only one with a table in the middle.', 'p3'], speak: [13, 'Now everybody wants a word from you before a wedding.', 'm-2 b2'] },
    ruddek2: { well: [14, 'The servants from the hill stand in line with us. They bring the best gossip.', 'p3'], school: [14, 'The children come down the hill, and know better.', 'b3'] },
    imaru2: { show: [13, 'An old man found a mistake in the lists. It was his own jar. He brought it back.', 'e3'], alone: [12, 'One lamp burns all night in the house of lists. Nobody asks.', 'p-3'] },
    imaru3: { few: [13, 'The clerks write letters that only clerks can read.', 'b-3'], temple: [13, 'My son can write “river” in nine ways. He cannot write “rent”.', 'e-2 b2'] },
    addur2: { yes: [9, 'There is a child up there with a builder’s hands. It has hit the carpet.', 'p3'], no: [9, 'Addur’s daughter carries bricks in the lanes now, and sings.', 'p3 e-2'] },
    one_twins: { both: [16, 'The twins have opened a stall. One sells, and the other brings the bad luck.', 'e3'], temple: [16, 'The twin from the temple blesses the other one’s bread. It sells better.', 'e3'] },
    one_net: { together: [12, 'The two brothers have one net now, and argue about who cut the old one.', 'e3'] },
    one_snake: { store: [12, 'The snake in the store has had children.', 'p-3'], reeds: [12, 'The mice are back. They ask for nothing, and take it.', 'e-3'] },
    one_palm: { stays: [14, 'Children play under the old man’s palm. They greet his wife.', 'p2 b2'], cut: [13, 'The boat with the woman’s name has come back from the sea, with salt.', 'e3'] },
    one_loaf: { go: [16, 'The boy with the stolen loaf is a baker now. He always leaves one outside.', 'p3'], oven: [14, 'The baker on the corner counts every loaf. Somebody taught him early.', 'e3'], guard: [14, 'The boy they gave to the guard is a guard himself now. He is strict about bread.', 'm3 p-2'] },
    one_beer: { say: [12, 'The two brewers speak again. Against you.', 'p-2 b-1'], feast: [12, 'They have brewed the terrible beer again. It is a custom now.', 'b3'] },
    one_star: { fire: [14, 'My husband says it is only a star. He went to look at it all the same.', 'b3'] },
    one_letter: { read: [11, 'The scribe reads letters all morning, and cries by noon.', 'p2'], learn: [12, 'The old woman who learned to read writes for the whole lane. It costs one loaf.', 'b3'] },
    one_dog: { stays: [12, 'The dog at the gate has bitten a judge. People bring it bones.', 'p3'], store: [11, 'The dog in the store has got an assistant. It is a goose.', 'e3'] },
    one_mask: { loud: [12, 'They play your goose in the next town now, too.', 'b3'] },
    one_bones: { sell: [12, 'The bracelet has come back, on the arm of a stranger. She says it is old.', 'b-3'], show: [12, 'The children play at being the ones who were here before us.', 'b3'] }
};
