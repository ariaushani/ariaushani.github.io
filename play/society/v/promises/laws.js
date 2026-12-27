// The laws: what each one says, what it does by itself in a village, a town and a city, and how life tests it.
// by: 'e-5 p4' is Economy -5, People +4 (m Military, b Belief; t trust, f fairness, o freedom, n nature).
const Q = (who, text, keep, bend, other) => ({ who, text, keep, bend, other });
// An answer: [what one does, what it costs or touches, by, what came of it, [years later, what, by]]

export const LAWS = {
open: { text: 'Nobody is turned away.', gist: 'More hands. More mouths.', ask: 'And if three hundred come?', spot: 'gate', domain: 'people',
    works: ['p.28 e.14 m-.1 o.1', 'p.2 e.12 m-.18 o.12', 'p.04 e-.2 m-.24 b-.08 o.12'],
    does: [['A new man shows them how to knot better nets.', 'The soup is thinner than last week.'], ['The new weaver is better than the old one.', 'Four families share the house by the gate.'], ['At the well one hears nine languages.', 'People sleep on the stairs, and on the wall.']],
    built: ['Shipbuilders from the delta have moved here. They had the stone read to them twice.', 'e6 p4', 'The lamp at the gate, lit for whoever comes late'],
    end: ['The town of strangers', 'Nobody here is from here. When somebody knocks, they open first and ask later.'],
    tests: [[
        Q('f31 stranger Hennuta', 'Hennuta stands outside with six children. The store holds just enough for us.', ['Make room', 'Thinner soup for all.', 'e-5 p5', 'Her smallest fell asleep in the grain.', [16, 'The smallest of Hennuta\'s six steers the ferry now.', 'e6']], ['Send them on', 'Full bowls here.', 'e4 p-3', 'She did not argue. Everybody watched her go.', [14, 'Hennuta\'s eldest is a captain now, down the river. He remembers this gate.', 'm-6']]),
        Q('m40 stranger Raskem', 'Raskem wants to come in. His hand carries the mark of a thief.', ['Let him in', 'Somebody must watch him.', 'm-5 p3', 'He sleeps in the boat shed. So far, nothing is missing.', [12, 'A thief was caught last night. Raskem knew where to look.', 'm7']], ['Not him', 'Quiet nights.', 'm3 b-3', 'He read the stone once more, slowly, and walked on.'])
    ], [
        Q('f55 stranger Umreth', 'A whole village comes, goats and all. Its old enemies are not far behind.', ['Let them in', 'Hands, goats, and enemies.', 'p6 e3 m-8', 'By evening the goats stood in the temple.', [12, 'Umreth\'s goats have paid for the new temple roof. Nobody mentions it there.', 'b6']], ['Turn them round', 'No goats, no enemies.', 'm4 p-4', 'They went back the way they had come. One goat stayed.'], ['The far bank', 'Costs grain. Keeps them apart.', 'e-7 p2', 'They wave across. Nobody is quite sure how they mean it.'])
    ], [
        Q('m45 military Gammuk', 'Two thousand more since spring. They build huts on the roofs of huts.', ['Keep it open', 'The wells run low.', 'e-7 m-4 p3', 'One can cross the lower town now without touching the ground.', [8, 'A roof gave way under the new huts. Eleven people lived on it.', 'p-5']], ['Shut it until harvest', 'Room to breathe.', 'e5 m3 b-4', 'The line outside already has its own baker.'])
    ]],
    again: Q('m36 military Ebirru', 'Ebirru keeps the gate. There was an exception once, so may he shut it when it rains?', ['It stays open', 'A wet gatekeeper.', 'm-3 p4', 'He stands there with a reed mat on his head.'], ['When it rains', 'A dry gatekeeper, wet people.', 'm4 p-5', 'It has rained remarkably often since.']) },

share: { text: 'Everybody eats the same.', gist: 'No envy. No hurry, either.', ask: 'And who will get up at three to bake?', spot: 'stores', domain: 'people',
    works: ['p.22 b.14 e-.04 f.16', 'p.2 b.08 e-.16 f.16', 'p.18 e-.32 m-.08 f.16'],
    does: [['Nobody looks into anybody else\'s bowl.', 'The best hunter has slept in today.'], ['The potter\'s widow eats like the judge.', 'Nobody wants the hard work. It pays the same.'], ['Even by the harbour nobody begs.', 'Half the city stands in line with a bowl.']],
    built: ['People leave their doors open at mealtimes. One just sits down.', 'b5 p5', 'The long table by the stores'],
    end: ['The same bowl', 'Rich visitors find it dull here. They also find that nobody is hungry.'],
    tests: [[
        Q('m28 economy Hamiro', 'Hamiro digs twice as much as the others. He asks for a second bowl.', ['The same bowl', 'Fair. He digs slower.', 'e-5 b3 p2', 'Hamiro ate, thanked you, and sat down.'], ['A second bowl', 'A faster canal, and envy.', 'e6 b-4', 'By evening eleven others were the strongest, too.']),
        Q('f50 people Sobrine', 'Three ducks for sixty people. Sobrine, the cook, asks how one shares a duck.', ['Soup for everybody', 'A hint of duck.', 'p4 m-4', 'Everybody swears that there was some in theirs.'], ['Give the hunters theirs', 'Proud hunters, many watching.', 'm5 p-5', 'They ate behind the reeds. One could smell it.', [10, 'Only three people still hunt. They bring home exactly three ducks.', 'e-5']])
    ], [
        Q('m44 economy Padik', 'Padik bakes less every month. Everybody gets the same, so why get up at three?', ['The same for all', 'Less bread for everybody.', 'e-6 p4', 'At noon there was half a loaf each. Exactly half.'], ['Pay by the loaf', 'More bread, new envy.', 'e7 p-4', 'The bakery is lit at two now.', [13, 'Padik has bought the second bakery. And the third.', 'e3 p-6 f-6']], ['Take turns baking', 'Everybody bakes. Some badly.', 'e-3 b4 p-2', 'One knows by the crust whose turn it was.'])
    ], [
        Q('f60 economy Tarreth', 'A street on the hill has walled in its kitchens. Behind the wall it smells of roast.', ['Open the kitchens', 'The hill will not forget.', 'e-7 m-3 p6', 'Tarreth handed out the roast herself, and smiled with her teeth.'], ['Smell nothing', 'Quiet money, loud stomachs.', 'e6 p-7', 'Everybody eats the same. Some eat it twice.', [9, 'Children sell places at the hill wall now, for smelling.', 'p-4 b-3']])
    ]],
    again: Q('f48 people Hesuna', 'There was one exception. This morning forty people have a reason why they are one, too.', ['No more', 'Forty long faces.', 'e-4 b4', 'They went, one after the other, and each looked back.'], ['Hear them all', 'Forty small favours.', 'e4 p-6', 'In the end everybody got a little more than everybody else.']) },

strong: { text: 'The strong eat first.', gist: 'Good guards. Thin children.', ask: 'And what do the others eat?', spot: 'watch', domain: 'military',
    works: ['m.3 e.12 p-.14 f-.14', 'm.26 e.04 p-.22 f-.16', 'm.22 p-.32 b-.12 f-.18'],
    does: [['The guards are broad, and the jackals stay away.', 'A thin boy watches how others eat.'], ['Nobody picks a fight with this town.', 'Some mothers put water in the milk.'], ['The parade takes all morning.', 'In the lower town they boil leather.']],
    built: ['Boys lift stones in the evening, so that they may eat first one day.', 'm8', 'The lifting stone, worn smooth by hands'],
    end: ['Shoulders', 'They are the tallest people on the river. Nobody asks what became of the small ones.'],
    tests: [[
        Q('f22 people Luneth', 'One goat is left. The guards are hungry, and Luneth has a child of two days.', ['The guards first', 'Strong arms, a weak child.', 'm5 p-6', 'Luneth sang that night until she had no voice.', [10, 'Luneth\'s child never learned to run.', 'p-4 b-3']], ['Luneth first', 'A child lives. Hungry guards.', 'p5 m-4', 'The guards chewed reed, and looked at the stone.', [18, 'Luneth\'s child carries the gate bar alone now.', 'm7']]),
        Q('m35 military Osren', 'It was a thin week. The guards eat first, and that was already the meal.', ['Let them finish', 'Full guards, empty bowls.', 'm5 p-6', 'Behind them stood forty people with clean bowls.'], ['Half for the rest', 'Soup for all, grumbling guards.', 'p5 m-5', 'Osren counted the beans on his plate, aloud.'])
    ], [
        Q('m50 military Habbur', 'Habbur is the strongest man in town. He eats for four, and is drunk by noon.', ['He eats first', 'The strongest stays yours.', 'm4 e-5 p-2', 'He fell asleep in the soup. Nobody dared to move it.'], ['Take his plate', 'Cheers, and an angry Habbur.', 'p6 m-4', 'He looked at you for a long time.', [9, 'Habbur left at night, with nine guards and the good spears.', 'm-6']])
    ], [
        Q('f38 economy Zerit', 'The guards sell their first places to the rich. The line is long, and very well dressed.', ['First is first', 'Rich guards, thin children.', 'm5 e3 p-8', 'Zerit has eaten three times today, and is not strong.'], ['Children to the front', 'Angry guards.', 'p7 m-7', 'The line is shorter now. So are the people in it.'])
    ]],
    again: Q('m63 people Demhur', 'Once somebody else ate first. The ferryman, the cook and the singer ask: why not they?', ['Only the strong', 'Firm guards, a cold singer.', 'm4 p-4', 'The singer has made a song about it. It is short.'], ['Let them', 'Merry tables, hungry guards.', 'p4 m-6', 'The guards came last. There was soup.']) },

house: { text: 'Who builds a house owns the ground.', gist: 'Many houses. Not for all.', ask: 'And when there is no ground left?', spot: 'houses', domain: 'economy',
    works: ['e.28 p.12 b-.08 f-.06', 'e.28 b-.1 p-.04 f-.12', 'e.24 p-.26 m-.04 f-.16'],
    does: [['Everybody is building. One hears it until dark.', 'Two brothers quarrel about a hand of mud.'], ['A third street has grown by itself.', 'There is no free bank left to land a boat.'], ['The houses on the hill have gardens on the roof.', 'Nine people pay rent for one room.']],
    built: ['Since a house is safe here, people have begun to build in stone.', 'e7 p3', 'The first stone house. Somebody believed the law'],
    end: ['A thousand doors', 'Everybody owns a door here, or pays for one. The locks are famous.'],
    tests: [[
        Q('m33 economy Karuf', 'Karuf has built his hut right on top of the spring. So the spring is his.', ['It is his', 'Water has a price now.', 'e5 p-6', 'Karuf takes one egg for a jug. He says he is sorry about it.', [11, 'Karuf\'s eggs have become a henhouse, and then a street.', 'e4 p-5']], ['Open the spring', 'Free water, an angry builder.', 'p5 e-5', 'Karuf carried his hut away, wall by wall.']),
        Q('f58 people Weshule', 'The flood took Weshule\'s house. Her neighbour has already built on the place.', ['He built it', 'Weshule sleeps by the fire.', 'e4 b-5', 'He has offered her a corner, for rent.'], ['Give it back', 'A roof for Weshule.', 'b4 p2 e-5', 'The neighbour left her his door. It fitted nowhere else.'])
    ], [
        Q('f47 economy Meskrit', 'Meskrit has built on eleven plots. Ten of the houses are empty, and rather beautiful.', ['She built them', 'Fine streets, crowded huts.', 'e6 p-6', 'At night one lamp is lit in eleven houses.', [14, 'There are no plots left. People pay to sleep on Meskrit\'s stairs.', 'p-6']], ['Open the empty ones', 'Ten families get a roof.', 'p7 e-7', 'Meskrit watched them carry in their pots.'])
    ], [
        Q('m52 economy Dagru', 'The new canal must go through Dagru\'s kitchen. He asks for the price of a palace.', ['Pay the palace', 'A canal, and no money.', 'e-8 p4 b2', 'Dagru wept as he moved out, all the way to his palace.'], ['Through the kitchen', 'Water for all, nervous owners.', 'e6 b-6', 'Since then people sleep with one hand on the wall.'], ['Dig around him', 'Longer, later, less water.', 'e-4 p-3', 'On the map the canal has a nose now. It is called Dagru.'])
    ]],
    again: Q('m55 economy Menkor', 'Since one house did not count, Menkor sleeps in his doorway. A neighbour wants his garden.', ['It is Menkor\'s', 'He goes back to bed.', 'e4 p-3', 'He slept for two days.'], ['Give her half', 'A garden, and a fence.', 'p4 e-6', 'Everybody is building fences now, and nobody houses.']) },

temple: { text: 'What the temple keeps, nobody counts.', gist: 'Good songs. Quiet questions.', ask: 'And when it keeps more than you do?', spot: 'temple', domain: 'belief',
    works: ['b.32 p.04 e-.08', 'b.3 e-.18 t-.04', 'b.26 e-.34 t-.1 f-.08'],
    does: [['They sing before sowing. It is a good evening.', 'The temple has a second store now.'], ['The temple feeds the pilgrims.', 'Your scribe has less to write every year.'], ['The evening song can be heard in the desert.', 'The temple lends you your own grain.']],
    built: ['People bring the temple what they would never bring you.', 'b6 e3', 'The temple store with the shut door'],
    end: ['The house nobody counted', 'The temple can be seen for a day\'s walk. What is in it, nobody has ever said.'],
    tests: [[
        Q('m60 belief Penthor', 'Somebody saw Penthor, the priest, carry two sacks home at night.', ['Nobody counts', 'The songs go on. Questions, too.', 'b5 e-5', 'Penthor sang very well that evening. Perhaps a little loudly.'], ['Count the sacks', 'You will know. He will, too.', 'e5 b-6', 'It was barley for the graves. Not a grain was missing.', [9, 'Penthor has taught the children every song but one. He says you know why.', 'b-4']]),
        Q('f45 belief Hadrune', 'The temple asks for one basket in ten. Hadrune says thank you in advance.', ['One in ten', 'Fed singers, thinner stores.', 'b6 e-6', 'The baskets went in. The singing got better.'], ['One in thirty', 'Fuller store, shorter songs.', 'e5 b-6', 'The evening song has two verses now instead of six.'])
    ], [
        Q('m39 economy Sabuk', 'The temple store is the largest house in town. Sabuk, the scribe, asks what is in it.', ['Leave the door shut', 'A calm temple, a thin store.', 'b5 e-7', 'One hears mice behind the door. They sound well fed.'], ['Open the door', 'Grain, and an insult.', 'e8 b-8', 'There was more in it than in all your stores together.'])
    ], [
        Q('f66 belief Theshra', 'Every third field belongs to the temple. Its farmers pay nothing, and sing beautifully.', ['Let them sing', 'Everybody else pays for it.', 'b6 e-9', 'The other farmers have begun to learn the songs.'], ['Tax them, too', 'A full store, cold priests.', 'e9 b-9', 'They paid, in the smallest grains they could find.'], ['Ask for a gift', 'Some grain, a lot of bowing.', 'e4 b-2 m-5', 'They gave with both hands, so that everybody could see it.'])
    ]],
    again: Q('f54 economy Nilute', 'The temple was looked into once. Nilute is at its door again, with a longer list.', ['Not again', 'Peace at the altar.', 'b5 e-4', 'She rolled up her list. It took a while.'], ['Let her count', 'More grain, fewer gifts.', 'e6 b-7', 'People bring their gifts after dark now, and only small ones.']) },

truth: { text: 'Every count is read aloud.', gist: 'No lies. No secrets, either.', ask: 'And when it is a bad count?', spot: 'court', domain: 'belief',
    works: ['b.16 e.14 p-.04 t.2', 'e.14 b.08 m-.08 t.2', 'e.14 p.06 b.06 m-.18 t.2'],
    does: [['Somebody found a mistake, and it was put right.', 'After the count nobody could sleep.'], ['Merchants pay at once. They know what is there.', 'The neighbours know your stores by heart.'], ['A beggar corrected the tax, and was right.', 'Every thief knows which store is full.']],
    built: ['People no longer ask the merchants what is true. They ask here.', 'e5 b5', 'The reading stair, where every count is heard'],
    end: ['Read aloud', 'Every evening somebody climbs the stair and says how things are. They have got used to it.'],
    tests: [[
        Q('m41 economy Rensu', 'Grain for forty days, harvest in sixty. Rensu asks how loudly he should read that.', ['Loudly', 'Fear tonight. Nobody is fooled.', 'p-5 b-2 m2', 'Nobody slept. In the morning they all went fishing.', [7, 'They still know where the fish stood in that hungry summer.', 'e7']], ['Say sixty', 'A calm night.', 'p4 b2', 'They even danced a little.', [6, 'On day forty one everybody could count for themselves.', 'p-7 b-5']]),
        Q('m44 people Nuharo', 'Your brother Nuharo has eaten from the seed. It is on the list, third line.', ['Read the third line', 'Shame at your own table.', 'b-3 m4 p-2', 'Nuharo eats by himself now. He digs well, though.'], ['Skip a line', 'Peace at home.', 'p3 b2', 'Rensu looked at you for one moment longer than he had to.', [10, 'Rensu\'s wife told her sister. Now everybody knows the third line.', 'b-8']])
    ], [
        Q('m48 stranger Tovrek', 'Merchants sit in the front row when the stores are read out. Tovrek writes it down.', ['Read on', 'They know what you need.', 'e-6 b4', 'Salt was dearer the next morning. Exactly as much as you could pay.'], ['Read it after dark', 'Better prices, some feel fooled.', 'e6 b-5', 'Eleven people came, with lamps, and wished to know why.'])
    ], [
        Q('f36 military Kesset', 'Kesset has found nine cracks in the wall. Half the listeners are not from here.', ['Nine cracks', 'Everybody knows. Raiders, too.', 'm-7 b3 p2', 'By evening sixty masons had come by themselves.', [8, 'The masons of that evening never left. The wall has no cracks now.', 'm8']], ['Say it is fine', 'Calm tonight. Nine cracks, still.', 'b2 p3', 'Kesset read it out, and looked at her feet.', [9, 'The wall fell at the fourth crack. Kesset stood under it.', 'm-10 p-3']])
    ]],
    again: Q('m45 economy Wadjen', 'One count was not quite true. Wadjen asks whether this one should sound better, too.', ['Read what is there', 'A hard evening.', 'p-4 b4', 'It was quiet for a while, and then somebody nodded.'], ['A little better', 'Another calm evening.', 'p4 b-6', 'People listened, and then went home and counted for themselves.']) },

arms: { text: 'Every house gives one guard.', gist: 'Full watch. Empty fields.', ask: 'And the house with only one son?', spot: 'watch', domain: 'military',
    works: ['m.34 e-.1', 'm.32 e-.12 p-.06 o-.04', 'm.28 p-.2 e-.14 o-.1'],
    does: [['There are two awake on the hill tonight.', 'A field waits for a man who is on watch.'], ['The watch changes without a word.', 'The potter\'s wheel stands still on watch days.'], ['The wall is never empty.', 'There is a guard in every conversation.']],
    built: ['Every child knows which night is its house\'s night.', 'm8', 'The wall of spears, one for every house'],
    end: ['One from every house', 'Every family has a spear over the door, and a chair that is empty at night.'],
    tests: [[
        Q('f49 people Merule', 'Merule has one son. Her field must be cut, and it is her turn to give a guard.', ['He stands guard', 'Her field stays uncut.', 'm4 e-5', 'From the hill he can see his mother cutting.'], ['Let him cut', 'Bread for her, a gap here.', 'e4 m-5', 'He worked all day without looking up.', [9, 'Nineteen houses have only one son now. Some of them have three.', 'm-5']]),
        Q('m24 military Pihuro', 'Pihuro says that he would only hurt himself with a spear. Everybody believes him.', ['He carries one', 'A guard, of a kind.', 'm3 p-4', 'He hurt himself. And the man beside him.'], ['Let him cook', 'Better soup, one guard less.', 'p4 m-4', 'The soup is so good that the night watch comes early.'])
    ], [
        Q('f42 economy Sheruna', 'The rich houses send a servant to stand guard. The servants have houses, too.', ['Their own sons', 'A fair watch, cold rich houses.', 'm4 p3 e-7', 'Sheruna\'s son asked who usually opens the gate for him.'], ['A servant will do', 'Quiet money, tired servants.', 'e5 p-6', 'There is not one rich name on the watch list.', [12, 'The gate stood open last night. The servant was on watch for three houses.', 'm-8']])
    ], [
        Q('m37 military Addur', 'Ten thousand houses, ten thousand guards. They must be fed, and they are bored.', ['One from each', 'Strong, hungry, everywhere.', 'm6 e-8', 'There are two guards beside every baker now.', [8, 'The bored guards have begun to ask people where they are going.', 'p-5 b-3 o-8']], ['Send half home', 'Full fields, a thinner wall.', 'e7 m-7', 'They threw their spears on a heap. Children took them.'])
    ]],
    again: Q('f45 people Hemmit', 'One house was let off. Eleven mothers stand here now, and each has a very weak son.', ['They all go', 'A full watch, eleven mothers.', 'm5 p-5', 'The weak sons carried their spears quite well.'], ['Let the eleven go', 'Soft hearts, a soft watch.', 'p4 m-7', 'By evening all the sons were weak.']) },

debt: { text: 'Who owes works until it is paid.', gist: 'Great works. Tired people.', ask: 'And if he dies before it is paid?', spot: 'market', domain: 'economy',
    works: ['e.26 p-.08 f-.08', 'e.32 p-.18 f-.14', 'e.28 p-.28 m-.06 b-.06 f-.2'],
    does: [['The canal is a little longer. Somebody owed.', 'A boy works for his father\'s lost goat.'], ['The new road was paid for with old debts.', 'Some have stopped counting the years.'], ['Palaces grow quickly when nobody is paid.', 'At night one hears hammers in the debtors\' street.']],
    built: ['Lenders come from far away. They say that one is paid here.', 'e8', 'The wall of knots, one for every debt paid'],
    end: ['Paid', 'The roads are straight and the quays are wide. Ask who built them, and people look away.'],
    tests: [[
        Q('m19 economy Yanubo', 'Yanubo borrowed a net, and lost it. The owner wants him for a whole summer.', ['One summer', 'The net is paid.', 'e5 p-4', 'He mended nets until autumn. He is good at it now.'], ['Just a new net', 'He is free. Lenders frown.', 'p4 e-5', 'Nobody has lent anybody a net since.'])
    ], [
        Q('f8 child Ibbeth', 'Ibbeth\'s father died owing nine years. She is eight, and stands at the lender\'s door.', ['She works it off', 'The books are right.', 'e6 p-8', 'They gave her a small broom.', [18, 'Ibbeth has paid everything. She does not greet anybody.', 'p-4 b-4']], ['Debts die, too', 'She goes home. Lenders grumble.', 'p6 e-6', 'She ran all the way.', [18, 'Ibbeth keeps the town\'s books now. There is no child in them.', 'e7']])
    ], [
        Q('m58 economy Harkoth', 'Every fourth person here is working off something. Harkoth owns most of the books.', ['Owed is owed', 'Great works, quiet hatred.', 'e8 p-9', 'The new quay is finished. Nobody sang while building it.'], ['Strike old debts', 'Free people, closed lenders.', 'p8 e-9', 'Harkoth watched them break the tablets, and counted.'])
    ]],
    again: Q('m23 economy Nesharo', 'Somebody was let off once. Nesharo would like to know how one does that.', ['One pays', 'Good books, tired hands.', 'e4 p-4', 'He asked how long. He is still counting.'], ['Let him off', 'A happy man, worried lenders.', 'p4 e-6', 'The lenders have moved their benches indoors.']) },

sick: { text: 'The sick come first.', gist: 'Fewer graves. Less grain.', ask: 'And when everybody coughs?', spot: 'healers', domain: 'people',
    works: ['p.3 e-.06', 'p.3 e-.14', 'p.26 e-.24 m-.06'],
    does: [['The old digger is up again, and digs.', 'The healer\'s own field is full of weeds.'], ['Fewer small graves this year.', 'A third of the grain goes to the healers.'], ['People come to the city to get well.', 'Everybody has a cough, and a place in line.']],
    built: ['People come here from three days away, to lie down.', 'p6 b4', 'The house with the white cloths'],
    end: ['The healing town', 'People come on stretchers and leave on foot. Some stay, and become healers.'],
    tests: [[
        Q('f37 people Tabrith', 'The harvest is ripe, and six lie ill. Tabrith needs twelve hands to nurse them.', ['Nurse them', 'Grain stays in the field.', 'p5 e-6', 'Five got up again. The birds had a good year.'], ['First the field', 'Full stores, worse nights.', 'e5 p-6', 'The grain is dry and safe. Two beds are empty.']),
        Q('m71 people Djadik', 'Old Djadik has been ill for two years. Mostly at mealtimes.', ['He eats first', 'He enjoys it.', 'e-4 b3', 'He blessed the soup, with a weak hand and a full mouth.'], ['Lift the blanket', 'A laugh, and a doubt.', 'e4 p-3', 'Djadik can walk. He can even run.', [8, 'Somebody lay ill for three days, and told nobody. She had heard about Djadik.', 'p-6']])
    ], [
        Q('m29 economy Ettur', 'Since the sick come first, one hears a great deal of coughing outside the bakery.', ['Whoever coughs, first', 'A slow line, no questions.', 'e-6 p4', 'The healthy have learned to cough politely.'], ['The healer decides', 'Faster. Some are sent off.', 'e5 p-4', 'She looked at forty tongues before breakfast.', [10, 'One of the forty tongues was grey. The healer had been tired.', 'p-6']])
    ], [
        Q('f44 people Isuthe', 'The last copper. Isuthe wants knives for the healers, the guards want spears.', ['Knives', 'Lives saved, an unsure gate.', 'p7 m-7', 'She cut out a stone the size of an egg. He kept it.'], ['Spears', 'A safe gate, blunt knives.', 'm7 p-7', 'Isuthe sharpened the old ones until nothing was left of them.'], ['Take the temple doors', 'Copper for both. Belief pays.', 'b-9 p4 m4', 'One can see in from the street now. It is smaller than people thought.'])
    ]],
    again: Q('m40 economy Qennor', 'Once the sick had to wait. Qennor, the baker, asks whether that could be every morning.', ['The sick first', 'Late bread.', 'e-4 p4', 'The bakers stood behind them, with folded arms.'], ['Every morning', 'Early bread, long pain.', 'e5 p-6', 'The sick come later now. Some do not come.']) },

old: { text: 'The oldest have the last word.', gist: 'Few quarrels. Slow answers.', ask: 'And when they are asleep?', spot: 'court', domain: 'belief',
    works: ['b.24 p.1 e-.02', 'b.22 p.04 e-.1', 'b.16 e-.2 m-.14'],
    does: [['The oldest knew where the water would stand.', 'They are still talking.'], ['A quarrel ended before it began. She just looked at them.', 'The young speak when nobody is listening.'], ['They remember the last three floods.', 'The answer will come. The question was from spring.']],
    built: ['Somebody has carried a chair to the fire for the oldest. Nobody else sits on it.', 'b7', 'The empty chair by the fire'],
    end: ['The long talk', 'Nothing has been decided in a hurry here for two hundred years.'],
    tests: [[
        Q('m76 belief Zosren', 'Zosren wants to sow when his star rises. The river has already fallen.', ['Wait for the star', 'Late seed, calm evenings.', 'b5 e-6', 'The star was late, too.'], ['Sow now', 'Early seed, hurt elders.', 'e6 b-5', 'Zosren sat in the field the whole day, in the way.']),
        Q('f80 belief Nofrine', 'Two people want to part. Nofrine has the last word, and she is asleep.', ['Wait', 'Two angry evenings.', 'b4 p-4', 'She woke up and said: yes, of course, and who are you?'], ['Settle it now', 'Quick, and a little rude.', 'p4 b-5', 'They divided the pots. Nofrine asked where the noise had gone.'])
    ], [
        Q('m79 belief Atherun', 'The new gate is finished, and very good. Atherun says that it brings bad luck.', ['Take it down', 'Happy elders, no gate.', 'b5 m-8', 'They carried it off in pieces. Nothing unlucky happened, all week.'], ['Leave it', 'A gate, and sulking.', 'm6 b-6', 'Atherun uses the gap beside it.'])
    ], [
        Q('f82 belief Hensa', 'The youngest in the council is eighty one. They are still on last year\'s matter.', ['Let them finish', 'Everything waits.', 'b5 e-7', 'Hensa said that there was something in it, on both sides.', [8, 'Last year\'s matter is settled now. It was about this year\'s dam.', 'm-6 e-3']], ['Decide without them', 'It moves. They will hear.', 'e7 b-7', 'The matter took as long as an egg.'])
    ]],
    again: Q('m21 people Otamu', 'The oldest were passed over once. Young Otamu has seven more ideas.', ['Ask the oldest', 'Slow, and settled.', 'b4 e-4', 'They liked one of the seven. It was theirs, from before.'], ['Hear the seven', 'Fast, and a little wild.', 'e5 b-6', 'Three of them worked. One of them is still burning.']) },

trees: { text: 'Nobody cuts a tree by the water.', gist: 'Shade. No timber.', ask: 'And what are the boats made of?', spot: 'fields', domain: 'belief',
    works: ['b.12 p.08 e-.08 n.2', 'b.12 p.12 e-.08 n.2', 'p.2 b.14 e-.05 n.22'],
    does: [['The bank holds, and the boats lie in the shade.', 'They burn dung, because wood is not allowed.'], ['The well by the trees is always cool.', 'Every beam has to come from far away.'], ['In the heat the whole city sits on the bank.', 'The rich build around the trees, very closely.']],
    built: ['Children have given the trees names. One is called Grandmother.', 'p5 b4', 'A sycamore called Grandmother'],
    end: ['Under the trees', 'The oldest trees on the river stand here. Everybody knows who did not cut them.'],
    tests: [[
        Q('m34 economy Luhmek', 'The boats rot, says Luhmek. The only straight trunks stand by the water.', ['Let them stand', 'Fewer fish this year.', 'e-6 b4 n3', 'He patched the boats with skin. They smell, but they float.'], ['Fell five', 'Five good boats.', 'e6 b-4 n-8', 'They float like ducks.', [12, 'Where Luhmek felled the five, the bank has slid into the river.', 'e-7']]),
        Q('f46 people Itune', 'A tree has fallen on Itune\'s roof. By itself, she says, on a calm night.', ['Nobody touches it', 'Itune sleeps under a tree.', 'p-4 b4', 'She has hung her pots in it.'], ['Cut it up', 'Firewood, and ideas.', 'p4 b-4 n-4', 'On the next calm night three more fell.'])
    ], [
        Q('m51 stranger Werhen', 'Werhen builds ships. He offers forty sacks for the old sycamores.', ['Not for sale', 'Forty sacks less.', 'e-6 b4 n3', 'He asked whether you had understood the number.'], ['Sell them', 'Forty sacks, a bare bank.', 'e9 b-6 n-10', 'One of the stumps had three hundred rings.', [13, 'Without the sycamores the well by the bank has turned salty.', 'p-7']])
    ], [
        Q('m57 economy Gerruk', 'The bank is the last green place. Judge Gerruk would like a house there, a small one.', ['Nobody builds there', 'Shade for all, a cold judge.', 'p5 m-6 n3', 'Gerruk has never been so exact about your papers.'], ['One small house', 'A friend at court.', 'm5 p-6 n-6', 'It has three floors.', [8, 'All the judges live on the bank now. They have put up a fence.', 'p-5 b-4']])
    ]],
    again: Q('m31 economy Semnur', 'Wood was taken once, so the path is there already. Semnur has sharpened his axe.', ['Put it away', 'No timber.', 'e-4 b4 n3', 'He split a melon with it, and went home.'], ['Use the path', 'Timber, and too much sun.', 'e6 b-4 n-9', 'The path is a road now.']) },

rest: { text: 'Every tenth day, nobody works.', gist: 'Weddings. Less grain.', ask: 'And who tells the river?', spot: 'fire', domain: 'people',
    works: ['b.16 p.16 e-.12 t.04', 'b.14 p.16 e-.14', 'b.14 p.18 e-.24'],
    does: [['Day ten. Somebody has brought a drum.', 'The weeds do not know what day it is.'], ['On day ten fathers find out what their children can do.', 'Merchants came on day ten, and went on.'], ['One day in ten one can hear the city breathe.', 'A ship waited a day, and sailed elsewhere.']],
    built: ['On day ten one hears the river. Most weddings are on that day.', 'b5 p5', 'The dancing floor by the river'],
    end: ['Day ten', 'One day in ten the whole city is quiet. Ships wait outside, and listen.'],
    tests: [[
        Q('f40 economy Betrun', 'The river rises early. Betrun\'s grain lies cut on the low field, and it is day ten.', ['Nobody works', 'Wet grain, a quiet day.', 'e-6 b5', 'They sat on the bank, and watched it float.'], ['Bring it in', 'Dry grain, no songs.', 'e5 b-6', 'They were finished by dusk. Nobody had brought a drum.']),
        Q('m26 people Imaru', 'Imaru\'s roof is half done, and tomorrow is day ten. He asks whether hammering counts.', ['It counts', 'One night under the stars.', 'p-4 b4', 'It was a clear night. The goats came in, too.'], ['Not if he hums', 'A roof. And other hummers.', 'p4 b-5', 'He hummed very loudly.', [9, 'On the last day ten the whole street was humming.', 'b-6']])
    ], [
        Q('f33 economy Renneth', 'The next town weaves on day ten. Its cloth arrives first, and is cheaper.', ['Let it arrive', 'Poorer weavers, full evenings.', 'e-6 p4 b2', 'Renneth sells less, and knows what her children sing.'], ['Weavers may work', 'More cloth. Others will ask.', 'e7 p-5', 'Renneth\'s loom was the only sound in town.'])
    ], [
        Q('m62 people Kerrem', 'On day ten nobody empties the pits. It is a large city, and it is summer.', ['Hold your nose', 'Rest for all, and a smell.', 'p-6 b5', 'One could rest well, with a cloth over the face.'], ['Empty the pits', 'Clean air. Some never rest.', 'p6 b-6', 'Kerrem\'s people were told last. They were not asked.', [7, 'Kerrem\'s people are sitting in front of the pits. They want a day ten, too.', 'e-6']])
    ]],
    again: Q('f29 economy Daneth', 'Some worked on day ten before. Daneth asks whether all could, just until harvest.', ['Nobody', 'Less grain, full evenings.', 'e-4 b5', 'She sat down, visibly against her will.'], ['Until harvest', 'More grain, no evening.', 'e6 b-7', 'It is always until some harvest.']) },

blood: { text: 'Blood pays for blood.', gist: 'Few fights. Long hatred.', ask: 'And when does it stop?', spot: 'court', domain: 'military',
    works: ['m.26 b.02 p-.04', 'm.24 p-.14 b-.06', 'm.16 p-.24 b-.14 t-.06'],
    does: [['Two men let their stones fall, and walked away.', 'A boy practises with a knife, for his uncle.'], ['Nobody raises a hand in the market.', 'The same two families. Another funeral.'], ['The judges are quick.', 'There is a man one can hire for it.']],
    built: ['Two families met at the stone, and put down their knives. They had done the sum.', 'm7 p3', 'A broken knife, set into the wall'],
    end: ['The even town', 'Nobody strikes first here. Everybody remembers the sums.'],
    tests: [[
        Q('f52 people Yeshet', 'Abbun\'s spear slipped on the hunt, and Yeshet\'s son is dead. She has read the stone twice.', ['Abbun pays', 'Two graves, and order.', 'm5 p-7', 'Yeshet went home. It was not what she had thought it would be.'], ['It was the spear', 'He lives. She will not forget.', 'p5 m-4', 'Abbun has not touched a spear since.', [12, 'Abbun was found in the reeds this morning. Yeshet has a second son.', 'p-5 b-5']])
    ], [
        Q('m64 people Nemrek', 'It began with a goat. Nemrek\'s family has nine graves now, the others have eight.', ['Make it even', 'Order, of a kind.', 'm5 p-7', 'It is even now. Somebody has bought a new goat.'], ['It ends here', 'Peace, if they keep it.', 'p6 m-5', 'Nemrek spat, and shook hands, in that order.'])
    ], [
        Q('f39 people Ushet', 'Your best general has killed Ushet\'s brother, a man from nowhere. She points at the stone.', ['He pays', 'One law for all. No general.', 'b5 p5 m-10', 'The soldiers stood very straight, and looked at nobody.'], ['Not this one', 'A strong army, a silent square.', 'm5 b-6 p-4', 'Ushet sits by the stone every day now.', [7, 'Four hundred sit beside Ushet now. The general takes another street.', 'b-5 m-4']])
    ]],
    again: Q('f56 people Feshet', 'Somebody was let go once. Feshet asks the same for her brother, who is also very sorry.', ['He pays', 'Order, and one more grave.', 'm5 p-5', 'Feshet brought him a clean shirt.'], ['Let him go', 'A sister weeps for joy.', 'p4 m-7', 'People have begun to settle such things themselves.']) },

dead: { text: 'The dead keep their place.', gist: 'None forgotten. Less room.', ask: 'And when there are more of them than of us?', spot: 'temple', domain: 'belief',
    works: ['b.28 p.04 e-.04', 'b.26 e-.12 p-.04', 'b.24 e-.18 p-.18'],
    does: [['Somebody tells the first three what has happened today.', 'A good field stays empty.'], ['On the feast day families eat beside their graves.', 'The road goes round the graves, and round again.'], ['Nobody here is forgotten.', 'A grave has more room than a family.']],
    built: ['A family came back after thirty years, because the grave was still there.', 'b6 p4', 'The garden of the first three'],
    end: ['The town of both', 'The living and the dead have streets here, side by side. Both are swept.'],
    tests: [[
        Q('m43 economy Huyam', 'The best soil lies where the first three are buried. They were not large people, says Huyam.', ['Plough around them', 'A small, crooked field.', 'e-5 b5', 'The field has three islands. Somebody puts flowers there.'], ['Move them', 'A straight field, a bad feeling.', 'e6 b-7', 'They were carried very gently, and nobody looked up.']),
        Q('f36 people Lebnit', 'Lebnit\'s family is leaving. They want to take their grandfather along, and he is dead.', ['He stays', 'They go without him.', 'b4 p-4', 'They left him one sandal, so that he could follow.'], ['Let them carry him', 'One opened grave.', 'p4 b-5', 'He was lighter than they had expected.'])
    ], [
        Q('m47 economy Shurrem', 'The graves have reached the market. Every family has plans for one more.', ['The market moves', 'Longer ways, quiet dead.', 'e-7 b5', 'The onions are sold by the river now. The grandmothers stay.'], ['Move the newest', 'Room for trade.', 'e7 b-8', 'They moved eleven. Shurrem sells onions there, and sells few.'])
    ], [
        Q('f30 people Tumirit', 'The dead have more streets than the living. Tumirit has four children, and no room.', ['The dead keep them', 'The living squeeze together.', 'p-8 b5', 'Tumirit walks there in the evening, to look at the houses.'], ['Let her move in', 'Homes among graves.', 'p8 b-7', 'She greets the neighbours every morning. It is very quiet.', [9, 'Tumirit\'s people look after the graves better than anybody did before.', 'b6']])
    ]],
    again: Q('m59 economy Nofruk', 'A grave was opened once. Nofruk has drawn a road now, and it is very straight.', ['Around the graves', 'A long way round.', 'e-4 b4', 'The road has a bend. People bow there, out of habit.'], ['Straight on', 'A fast road.', 'e6 b-7', 'The carts go quickly there. The drivers do not look to the side.']) },

write: { text: 'Every child learns to write.', gist: 'Slow at first. Then clever.', ask: 'And what will they write about you?', spot: 'school', domain: 'people',
    works: ['p.08 e-.1', 'e.1 p.14 m-.04', 'e.26 p.18 b-.04 m-.1'],
    does: [['A child has written its own name. Everywhere.', 'The goats run free. The goatherd is at school.'], ['A child has read a contract to her father.', 'The goats run free. The goatherd is at school.'], ['One can ask any child for the way, in writing.', 'Everybody has read the tax, and has an opinion.']],
    built: ['A girl has written down what her grandmother says. All of it.', 'b5 p5', 'The wall of names, in children\'s hands'],
    end: ['The town that wrote it down', 'Much of what is known about this river was written here, by children.'],
    tests: [[], [
        Q('m27 economy Isudek', 'It is harvest. Eighty children sit in the shade, and draw birds.', ['Let them draw', 'Late harvest, clever children.', 'e-6 p4', 'Some of them were very good birds.', [20, 'One of the bird drawers has found a mistake in the tax. In your favour.', 'e9']], ['Into the field', 'Grain in, an empty school.', 'e6 p-4', 'By evening they had forgotten the sign for heron.'])
    ], [
        Q('f17 people Miratu', 'Everybody can write now. This morning there was a poem about you on the gate.', ['Leave it there', 'It rhymes, unfortunately.', 'p5 b2 m-6', 'By evening there was a second verse.'], ['Wash it off', 'Order, and a careful silence.', 'm5 p-6', 'Miratu writes only lists now. They are very strange lists.', [7, 'Somebody has understood Miratu\'s lists. They are about you.', 'b-4 m-3']])
    ]],
    again: Q('m50 economy Harwen', 'The school had to give way once. Harwen has ninety more uses for children.', ['Back to school', 'Fewer hands, more signs.', 'e-4 p4', 'Harwen signed the order himself. With a cross.'], ['Use them', 'Busy fields, an empty school.', 'e5 p-7', 'The teacher is cutting onions now.']) },

night: { text: 'Nobody goes out after dark.', gist: 'Safe nights. Silent ones.', ask: 'And the midwife?', spot: 'watch', domain: 'military',
    works: ['m.26 b-.06 o-.12', 'm.26 b-.14 e-.06 o-.16', 'm.24 e-.18 b-.16 o-.2'],
    does: [['Nothing is missing this morning.', 'They used to sing at night.'], ['The locks have rusted. Nobody needs them.', 'Lovers have learned to walk on roofs.'], ['One can hear a cat cross the square.', 'The city is awake for half a day only.']],
    built: ['People sleep with open windows. It is very quiet.', 'm6 p4', 'The night lamp on the watch tower'],
    end: ['The quiet town', 'After sunset one hears only water. Some call it peace.'],
    tests: [[
        Q('f61 people Beshet', 'A child is coming, and the sun has just gone. Beshet, the midwife, lives at the other end.', ['Wait for dawn', 'A long night.', 'm4 p-7', 'They called to each other over the roofs until morning.'], ['Run', 'The midwife comes.', 'p5 m-4', 'It is a girl. They have named her after the hour.']),
        Q('m38 economy Inkor', 'Fish bite best at night. Inkor mentions this every morning.', ['He sleeps', 'Fewer fish, safe boats.', 'm4 e-5', 'Inkor dreams of fish. He mentions this as well.'], ['Let him fish', 'Full nets, lights on the water.', 'e5 m-5', 'He came back with ninety fish, and an escort of cats.'])
    ], [
        Q('m53 economy Bakaro', 'Bakaro was caught outside at three in the morning. Bread, he says, does not bake itself.', ['Bread at noon', 'A late breakfast for all.', 'm4 e-6', 'By ten it was very quiet in town, and not from peace.'], ['Bakers may walk', 'Warm bread, white sleeves.', 'e5 m-4', 'The first loaf was left at the guard post.', [8, 'Half the town has flour on its sleeves after dark.', 'm-6']])
    ], [
        Q('f25 military Uneshe', 'Every night the guards bring in two hundred people. Most were on their way home.', ['Into the cells', 'Empty streets, full cells.', 'm6 p-7', 'Uneshe asked who locks up, once everybody is inside.'], ['Walk them home', 'Kind guards, busy thieves.', 'p6 m-7', 'It takes all night. The guards have learned many names.'])
    ]],
    again: Q('m20 people Ruddek', 'Some may walk at night already. Ruddek is in love, at the other end of town.', ['He waits', 'A safe night, a long one.', 'm4 p-4', 'He howled a little.'], ['Let him run', 'A happy fool, a longer list.', 'p4 m-6', 'The list of those who may walk is longer than the night.']) },

market: { text: 'Nobody pays to trade here.', gist: 'Full stalls. A poor quay.', ask: 'And who will mend the quay?', spot: 'market', domain: 'economy',
    works: ['e.2 p.04', 'e.32 m-.12 p.04 o.1', 'e.28 m-.22 b-.1 o.1'],
    does: [['Somebody is selling pepper. Nobody knows what it is for.', 'Some come with goods, and leave with others.'], ['Somebody is selling pepper. Nobody knows what it is for.', 'Some come with goods, and leave with others.'], ['One can buy ice here, for a short while.', 'Nobody mends the quay. It belongs to nobody.']],
    built: ['Somebody has opened a shop with nothing but blue beads. It is full.', 'e8', 'The blue shop'],
    end: ['The great market', 'Everything in the world has once been sold here. Almost everything.'],
    tests: [[], [
        Q('m46 economy Kemaro', 'The merchants use the quay for nothing. The potters built it, and Kemaro is a potter.', ['Nobody pays', 'Full stalls, poor potters.', 'e4 p-6', 'Kemaro asked what a quay costs. Somebody laughed.'], ['One jar in fifty', 'A mended quay, fewer ships.', 'p5 e-6', 'Two ships turned round. The others counted their jars.'])
    ], [
        Q('m49 stranger Rushek', 'Rushek has set up a stall by the well. He sells people.', ['Everybody may trade', 'He sells. Everybody sees it.', 'e7 p-7 b-6', 'He had sold all by evening. It was very quiet at the well.', [10, 'The people Rushek sold have built the new quay. Nobody likes to walk on it.', 'b-6']], ['Not this stall', 'They go free. Traders mutter.', 'p6 b3 e-7', 'Nineteen people stood there, and did not know where to go.'])
    ]],
    again: Q('f43 economy Zayule', 'One trader was treated differently. Zayule has a list of others she does not like.', ['Everybody trades', 'Full stalls, no favours.', 'e4 p-3', 'She bought something from each of them. She was furious.'], ['Read her list', 'Quieter, and emptier.', 'p3 e-6', 'By evening the list was longer than the market.']) },

bare: { text: 'No weapon inside the wall.', gist: 'Calm streets. Soft guards.', ask: 'And when others have one?', spot: 'gate', domain: 'people',
    works: ['p.14 b.1 m-.1 t.08', 'p.2 b.1 m-.1 t.1', 'p.2 b.1 m-.24 t.1'],
    does: [['Two men shouted all morning, and then ate together.', 'The guards had to talk to a jackal.'], ['Two men shouted all morning, and then ate together.', 'The guards had to talk to a jackal.'], ['Children play where others would fight.', 'The guards are very polite to robbers.']],
    built: ['A stranger laid his sword down at the gate, and forgot to fetch it.', 'p5 b5', 'The heap of swords at the gate, rusted together'],
    end: ['The unarmed town', 'Two hundred years without a blade inside the wall. Visitors keep touching their belts.'],
    tests: [[], [
        Q('m32 military Jedruk', 'Jedruk asks what he is supposed to guard with. He has brought a ladle.', ['A ladle, then', 'Calm streets, brave guards.', 'p5 m-7', 'He has stopped two thieves with it. They were surprised.'], ['Spears at the gate', 'A real guard, sharper quarrels.', 'm6 p-5', 'The ladle hangs in the guard room, in a place of honour.'])
    ], [
        Q('f41 people Keshune', 'The cooks, the butchers and the barbers have a question about knives.', ['None', 'Long beards, whole onions.', 'e-6 p4', 'Keshune bit through a rope today. She sent you the rope.'], ['One for each trade', 'Sharp work, sharp nights.', 'e6 m-6', 'By noon everybody had a trade.', [7, 'There are eleven thousand barbers in the city now.', 'm-6']])
    ]],
    again: Q('m48 stranger Ankheb', 'Some carry a blade already. Ankheb says that his is only for bread.', ['No blade', 'Torn bread.', 'e-3 p4', 'He tore it, with a look.'], ['For bread only', 'One small knife. More follow.', 'm4 p-6', 'It is rather long for bread.']) }
};
export const IDS = Object.keys(LAWS);
