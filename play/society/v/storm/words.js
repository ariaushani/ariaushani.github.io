// What happens in the storm, in words. Every trouble: [where, what one sees, what came of it gently, what came of it hard].
// {n} a name · {he} {He} {his} {him} · {y} the year of the old deed
export const PLACES = {
    wells: ['At the wells', 'the wells'], market: ['At the market', 'the market'], houses: ['In the lanes', 'the lanes'], fields: ['In the fields', 'the fields'], stores: ['At the stores', 'the stores'], boats: ['At the boats', 'the boats'],
    gate: ['At the gate', 'the gate'], temple: ['At the temple', 'the temple'], court: ['At the fire', 'the fire'], healers: ['At the healers', 'the healers'], school: ['At the school', 'the school']
};

// nature: man (hard leaves a grudge) · heart (hard only moves it on) · fast (it goes on while one is gentle) · sick · own (one of your own: gentle does not help) · work · guest
export const KINDS = {
    quarrel: { why: 'quarrels nobody ended', name: 'A quarrel', icon: 'people', dom: 'military', nature: 'man', time: 12, soft: 'Hear them both', hard: 'Drag them apart', sh: 'Then it is over.', hh: 'One of them remembers.' },
    smoke: { why: 'fires nobody put out', name: 'Smoke', icon: 'fire', dom: 'people', nature: 'fast', time: 11, soft: 'Save what is there', hard: 'Tear it down', sh: 'It burns on meanwhile.', hh: 'One roof less.' },
    fever: { why: 'the sick nobody visited', name: 'Fever', icon: 'health', dom: 'people', nature: 'sick', time: 14, soft: 'Sit with the sick', hard: 'Shut the door', sh: 'Then they get up.', hh: 'Not all come out.' },
    thief: { why: 'thieves nobody asked', name: 'A thief', icon: 'lock', dom: 'economy', nature: 'man', time: 12, soft: 'Ask why', hard: 'Beat the thief', sh: 'Then it is over.', hh: 'That is remembered.' },
    hunger: { why: 'the hungry nobody fed', name: 'Hunger', icon: 'food', dom: 'economy', nature: 'heart', time: 12, soft: 'Hand out bread', hard: 'Shut the doors', sh: 'Costs some bread.', hh: 'They stay hungry.' },
    grief: { why: 'mourners nobody joined', name: 'Mourners', icon: 'sad', dom: 'belief', nature: 'heart', time: 13, soft: 'Mourn with them', hard: 'Clear them away', sh: 'They see you came.', hh: 'It only moves next door.' },
    boat: { why: 'boats nobody met', name: 'One boat', icon: 'ships', dom: 'military', nature: 'man', time: 12, soft: 'Row out to it', hard: 'Drive it off', sh: 'Then one knows.', hh: 'It may come back.' },
    raid: { why: 'raiders nobody stopped', name: 'Raiders', icon: 'army', dom: 'military', nature: 'fast', time: 14, soft: 'Talk to them', hard: 'Block the way', sh: 'They use the time.', hh: 'That stops them.' },
    stranger: { why: 'strangers nobody spoke to', name: 'Strangers', icon: 'person', dom: 'people', nature: 'guest', time: 13, soft: 'Let them in', hard: 'Send them off', sh: 'They stay, and work.', hh: 'They do not go far.' },
    strike: { why: 'builders nobody heard', name: 'Nobody works', icon: 'tools', dom: 'economy', nature: 'heart', time: 14, soft: 'Sit down with them', hard: 'Fetch the sticks', sh: 'Then it is over.', hh: 'It only moves next door.' },
    water: { why: 'water nobody led away', name: 'Water', icon: 'water', dom: 'economy', nature: 'fast', time: 12, soft: 'Dig it a way round', hard: 'Dam it with trees', sh: 'It rises meanwhile.', hh: 'The trees are gone.' },
    dry: { why: 'wells nobody shared out', name: 'No water', icon: 'dry', dom: 'economy', nature: 'man', time: 12, soft: 'Share it out', hard: 'Put a guard on it', sh: 'Then it is over.', hh: 'The guard drinks first.' },
    rumour: { why: 'talk nobody answered', name: 'Talk', icon: 'talk', dom: 'belief', nature: 'man', time: 11, soft: 'Answer openly', hard: 'Silence them', sh: 'Then it is said.', hh: 'They whisper instead.' },
    guard: { why: 'guards nobody stopped', name: 'Your own guard', icon: 'coin', dom: 'military', nature: 'own', time: 10, soft: 'Have a word', hard: 'Take his stick', sh: 'He may not listen.', hh: 'Everybody sees it.' },
    roof: { why: 'people without a roof', name: 'No roof', icon: 'home', dom: 'people', nature: 'man', time: 12, soft: 'Build a room', hard: 'To the cousins', sh: 'Then it is mended.', hh: 'That is remembered.' },
    odd: { why: 'odd things nobody saw to', name: 'Something odd', icon: 'star', dom: 'belief', nature: 'light', time: 9, soft: 'Take your time', hard: 'Make an end of it', sh: 'It mostly ends well.', hh: 'Somebody is sad.' },
    crack: { why: 'walls nobody propped', name: 'A crack', icon: 'wall', dom: 'military', nature: 'work', time: 13, soft: 'Prop it up', hard: 'Pull it down', sh: 'Then it holds.', hh: 'Something is missing then.' }
};

export const TROUBLES = {
    quarrel: [
        ['wells', 'Two women pull at one jar. Both were first.', 'They carry the jar together now.', 'The jar is broken, and so is the peace.'],
        ['market', '{n} says the weights are false. The weigher rolls up his sleeves.', 'They weighed it again. Both had been right.', '{n} was dragged off with a bleeding nose.'],
        ['houses', 'Two brothers have drawn a line through their father\'s house.', 'They moved the line into the yard, for the goat.', 'The house has two doors now, and both stay shut.'],
        ['fields', '{n}\'s goat ate the neighbour\'s onions. The neighbour has the goat.', 'The goat gives milk to both houses now.', 'The goat went home. The neighbour did not greet.'],
        ['boats', 'Two fishermen, one net, and a knife on the plank.', 'One casts, one pulls. The knife cuts bread.', 'The net was burnt. Neither of them has fish.'],
        ['wells', '{n} has washed {his} donkey in the drinking water.', '{n} scrubs the trough, and the donkey watches.', 'The donkey was led away. {n} swore at everybody.'],
        ['gate', 'Two carts in one gate. Neither goes back.', 'They unloaded together, and both got through.', 'Both carts were pushed into the ditch.'],
        ['market', 'The potter and the weaver both want the place in the shade.', 'They share it by the hour. It works until noon.', 'Now nobody stands in the shade.'],
        ['houses', 'A wedding. The groom\'s mother has said something about the bride.', 'She said something nicer, later, and louder.', 'The drums stopped. The bride\'s uncles know who did it.'],
        ['court', '{n} wants {his} dead father\'s boat. So do {his} four sisters.', 'They row it in turns, and argue on land.', '{n} had the oars thrown after {him}.'],
        ['market', 'A man shouts that {n} sold him a blind ox.', '{n} took the ox back, and kept the yoke.', '{n} was beaten, and the ox walked into a wall.'],
        ['school', 'Two boys fight over a slate. Their fathers have come to help.', 'The boys made peace first.', 'The fathers were pulled apart by the ears.'],
        ['temple', 'Two families want the same step at the evening fire.', 'They sit closer now. It is warmer.', 'The step stays empty tonight.'],
        ['fields', 'Somebody has moved the border stone. {n} holds a shovel.', 'They measured it with a rope, one at each end.', 'The shovel was taken. The stone still stands wrong.']
    ],
    smoke: [
        ['houses', 'Smoke from {n}\'s roof. {He} only wanted to dry a fish.', 'The roof is black, and it holds.', 'The house is gone. The lane is standing.'],
        ['stores', 'A lamp has fallen into the straw beside the grain.', 'They beat it out with wet sacks.', 'The shed was pulled down. The grain smells of smoke.'],
        ['temple', 'A curtain has caught the evening light, and kept it.', 'The curtain is gone. The wall has a new colour.', 'They tore the porch away, with the swallows in it.'],
        ['market', 'The oil seller\'s cart burns, and rolls.', 'They stopped the wheels first, and then the fire.', 'They turned it over, with all the oil he had.'],
        ['boats', 'Somebody was cooking pitch. Now the pier is cooking.', 'Two planks lost. The boats are wet and well.', 'They cut the pier in half.'],
        ['houses', 'Two roofs smoke. A grandmother sits inside and will not move.', 'She came out when her chair did.', 'She was carried out, and saw it come down.'],
        ['school', 'The school burns. The children think it is a good day.', 'The slates are saved. The children are less glad.', 'The school is down. Lessons are under a tree.'],
        ['healers', 'Dry herbs burn behind the healers. It smells wonderful.', 'Half the herbs are saved, and nobody has a cough.', 'They pulled down the drying roof, and the bees left.'],
        ['houses', 'Sparks from the bread oven have found {n}\'s new roof.', 'Wet blankets, and a ladder made of neighbours.', 'The roof lies in the lane. The oven still bakes.'],
        ['fields', 'The stubble burns, and the wind has turned to the houses.', 'They wet a strip of earth. The fire stopped there.', 'They pulled down the barn in its way.'],
        ['gate', 'The guard has fallen asleep beside his torch.', 'He is awake now. He will be for years.', 'They pulled the hut down, and then found the guard.'],
        ['court', 'The scribe\'s shed smokes. All debts are written in there.', 'Every debt was saved. Few people cheered.', 'It was torn down. The debts burnt, and somebody sang.'],
        ['stores', '{n} wanted to smoke out the rats. Now the loft burns.', 'The loft is saved. So are the rats.', 'The loft is down. The rats moved to the temple.'],
        ['houses', 'The weaver\'s yarn has caught. It burns without a sound.', 'They carried out the loom, with the cloth still on it.', 'The loom went down with the roof.'],
        ['market', 'Three stalls share one awning. It is on fire.', 'They held a wet sail over it until it gave up.', 'All three stalls lie flat, and the shade is gone.'],
        ['temple', 'A roof beam glows. The singers have not noticed.', 'They noticed. They sang on, and carried water.', 'They pulled out the beam, and the roof sat down.'],
        ['wells', 'The rope house burns, and the wells need the rope.', 'They saved the rope, and wet it, and used it.', 'The rope house is down. One ties belts together now.']
    ],
    fever: [
        ['houses', '{n}\'s youngest is hot, and talks to the wall.', 'The child asked for soup. Then for a dog.', 'The door was nailed up. After three days it was quiet.'],
        ['boats', 'A boatman shivers in the sun, and wants to sail.', 'He slept for two days, and woke up rude.', 'He was pushed off in his boat, alone.'],
        ['wells', '{n} has fallen down at the trough, with a full jar.', 'Somebody carried the jar home, and somebody {n}.', 'They drew a rope round {him}, and waited.'],
        ['healers', 'The healer\'s own hands are shaking.', 'Her daughter knew the leaves. She had listened for years.', 'They locked the healer in with the sick.'],
        ['market', 'A girl lies under the bread table, burning hot.', 'Her name is {n}. She sells the bread now.', 'They burnt the table, and carried her out of town.'],
        ['temple', 'Eleven people cough in the evening song.', 'They sang apart, each from a roof.', 'The temple was shut, with some of them inside.'],
        ['houses', 'Five in one bed, and only the baby is well.', 'The baby went from house to house until they stood up.', 'They took the baby, and shut the door on four.'],
        ['school', 'Half the children are missing. The other half is red.', 'The school became a row of mats. All of them got up.', 'Every family was sent home, and locked in.'],
        ['fields', 'The reapers lie in the shade, and it is not noon.', 'They drank, slept, cursed the sun, and got up.', 'They were left there, inside a ring of ash.'],
        ['houses', '{n} has hung no cloth on the door. "It is nothing."', '{n} let them in when they stopped shouting.', 'They hung the cloth, and rolled a stone in front.'],
        ['gate', 'A guard sweats, and leans on his spear. The spear bends.', 'He lay down at last. Somebody else leaned for him.', 'He was sent out through his own gate.'],
        ['healers', 'There are more sick than mats.', 'Neighbours brought their beds, and slept on the floor.', 'They drew a line. Behind it nobody was visited.'],
        ['stores', 'The porters share one cup, and one cough.', 'Each has a cup now. One has a flower on it.', 'They were shut in the loft until it was over.'],
        ['wells', 'An old man says the water is sick. So is he.', 'They boiled it. He was right, and very pleased.', 'He was locked up. He had been right about the water.']
    ],
    thief: [
        ['market', 'A boy runs, with a loaf under his shirt.', 'Four smaller ones were waiting. The baker took him on.', 'He dropped the loaf. He did not cry.'],
        ['stores', '{n} comes out of the granary, fatter than {he} went in.', 'The grain was for {his} mother. She came and said sorry.', 'The grain ran out of {his} sleeves, all down the street.'],
        ['boats', 'Somebody unloads a boat that is not his.', 'He was owed it, it turned out. Half of it.', 'He will not tie a knot with that hand again.'],
        ['fields', '{n} milks other people\'s goats before dawn.', '{He} milks them for half now, and by daylight.', 'The goats went home, and {n} went home limping.'],
        ['houses', 'An old woman has eleven spoons, from eleven neighbours.', 'She likes them. They come to eat with her now.', 'They shook her until the spoons fell out.'],
        ['temple', 'The offering bowl is empty, and {n} has new sandals.', '{n} goes barefoot, and the bowl is full.', '{n} got the sandals round the ears.'],
        ['market', 'There is a thumb on the scales at {n}\'s stall.', 'The thumb was explained. The prices came down.', 'They broke the thumb.'],
        ['stores', 'There is sand in the grain. The porter looks at his feet.', 'He named the one who had ordered it.', 'He was beaten, and the one who ordered it watched.'],
        ['gate', 'A cart leaves at night, its wheels wrapped in cloth.', 'It was {n}\'s own bed. {He} was moving, and ashamed.', 'They burnt the cart. It had only been a bed.'],
        ['court', 'The seal of the granary is gone. So is the clerk.', 'He had swapped it for wine, and showed them where.', 'They found the clerk, and lost the seal.'],
        ['wells', '{n} sells water from the common well.', '{He} gives it away now, and talks more.', 'They held {his} head in what {he} was selling.'],
        ['boats', 'Fish vanish from the racks. The cat looks innocent.', 'It was the cat, and also {n}.', '{n} was beaten for what the cat did.'],
        ['houses', 'Somebody has dug into a grave behind the houses.', 'He put the beads back, while the widow watched.', 'They put him into it for a night.'],
        ['stores', 'A trail of grain leads from the stores up the hill.', 'It led to the tax man. He blushed, and paid.', 'They beat the man at the end of it. It was the wrong man.'],
        ['market', '{n} sells the same donkey for the third time.', 'All three owners ride it now, one after another.', '{n} was chased through the town, on foot.']
    ],
    hunger: [
        ['stores', 'Forty people with bowls, and one door.', 'The bowls went home full.', 'They left the bowls lying in front of the door.'],
        ['market', 'The baker has flour for one day, and a long queue.', 'He baked small loaves, and many.', 'The shutters are down. One hears the baker breathe.'],
        ['houses', '{n} is cooking soup from a belt.', 'Somebody brought an onion. Then everybody did.', 'The lane was sent indoors. The belt is finished.'],
        ['stores', 'A crowd sings at the granary. The song is about bread.', 'They got bread, and made a new last verse.', 'The song goes on in the houses, with other words.'],
        ['temple', 'Mothers sit on the temple steps, bowls upside down.', 'The bowls were turned over, one by one.', 'The steps were cleared. The bowls stayed.'],
        ['market', 'An egg costs a goat today. Thirty people look at the egg man.', 'He remembered yesterday\'s price.', 'He was walked home by guards, with his eggs.'],
        ['stores', 'They have brought their children, and put them in front.', 'The children ate first, and fell asleep on the sacks.', 'The doors were shut. Somebody\'s hand was in between.'],
        ['fields', 'The farmers are eating the seed.', 'They got bread for it, one basket for one.', 'The seed was taken out of their hands.'],
        ['boats', 'A grain boat lands, and the whole bank is waiting.', 'It was unloaded into four hundred aprons.', 'It was sent away again, full.'],
        ['houses', 'In the lower lane even the dogs are quiet.', 'Bread was brought at night, so that nobody had to ask.', 'A rope was drawn across the lane.'],
        ['court', '{n} has put {his} empty pot on your chair.', 'You filled it, and saw who came next.', 'The pot was thrown out. It rolled for a long time.']
    ],
    grief: [
        ['houses', '{n} lays two bowls on the table every evening. The lane has noticed.', 'Somebody sits there now, on most evenings.', 'The second bowl was taken away. {n} went to look for it.'],
        ['temple', 'They have lit a fire for the dead, and it is a very big fire.', 'They let it burn down, and told stories until it did.', 'It was put out with their own soup.'],
        ['market', 'A guard has cut down the blue cloth they hang out for {n}.', 'You hung it up again, and held the ladder too.', 'Now there is blue cloth on every roof.'],
        ['court', 'A father wants to know who was on watch that night.', 'You told him who. They have both been crying.', 'He was led away. Others ask it now, and louder.'],
        ['temple', 'They carry {n}, who was nine. Nobody says a word.', 'You walked behind them to the end. It was noticed.', 'Somebody stumbled, and the child lay in the dust.'],
        ['houses', 'A widow is crying, and the whole lane stands still.', 'By evening there were nine women, and some laughter.', 'She was led inside. Then the lane came out.'],
        ['boats', 'An empty boat has come home. The families stand in the water.', 'They lit a lamp for each, and let them float.', 'They were driven off the bank, and took the oars along.'],
        ['court', 'Somebody has put a small pair of sandals at your door.', 'You kept them. Everybody knows where they stand.', 'They were swept away. By noon there were thirty pairs.'],
        ['temple', 'The old singer is dead, and the last verse with her.', 'Everybody sang what they remembered. It was nearly all.', 'The mourners were sent home, and sang there.'],
        ['market', 'All stalls are shut today, for {n}. Nobody ordered it.', 'The market opened late that day, and gently.', 'The stalls were opened by force. Then things flew.'],
        ['gate', 'Seven guards are carried home on their shields.', 'You read out the names. You had learned them.', 'The road was cleared for carts. Stones flew after them.'],
        ['fields', 'They bury the old farmer in his field, against the rule.', 'The rule was about other fields, it was found.', 'They had to dig him up again. Everybody came to look.'],
        ['healers', 'They wait at the healers for somebody who will not come out.', 'Somebody sat down, and waited with them.', 'They were sent away, and stood in the next lane.'],
        ['wells', 'A mother asks everyone at the well if they have seen her boy.', 'The whole town walked the bank with her until dark.', 'She was sent home. Now the whole well is asking.'],
        ['school', 'One seat is empty. The children will not sit down either.', 'They planted a tree there, and argue who waters it.', 'They were made to sit. The parents stood up.']
    ],
    boat: [
        ['boats', 'One boat without a light. Somebody on it is humming.', 'A musician, lost. He stayed, and is still humming.', 'The humming stopped.'],
        ['boats', 'A boat drifts past. Something in it bleats.', 'Nine goats, and a girl who steers badly.', 'It drifted on, bleating.'],
        ['boats', 'A small boat, no light, and a child\'s voice, counting.', 'Three children. They had counted to eleven thousand.', 'The counting went on, further down the river.'],
        ['boats', 'A boat with something covered. The rower will not say what.', 'A clay oven, for his sister\'s wedding.', 'It sank, with the covered thing. It was an oven.'],
        ['boats', 'One man, one oar, and he calls a name.', 'Somebody\'s grandmother knew the name.', 'He rowed away backwards, still calling.'],
        ['boats', 'A boat lies in the reeds. Yesterday it was not there.', 'Two runaways, much in love, and very hungry.', 'It was burnt in the reeds. Somebody had lived in it.'],
        ['boats', 'A boat goes in circles. The man in it is asleep, or worse.', 'Asleep. He asked how far he had come.', 'It was pushed off with a pole, and circled on.']
    ],
    raid: [
        ['boats', 'Six boats, no lights, and the oars are wrapped in cloth.', 'They talked for a while. Meanwhile a seventh landed.', 'They met a row of shields, and turned.'],
        ['gate', 'Men with ladders. They say they are carpenters.', 'They came in to explain. A cart of grain is missing.', 'The ladders were kept. They are good ladders.'],
        ['fields', 'Riders in the grain. All the birds have gone up.', 'One of them talked. The others cut the field.', 'They found spears between the stalks.'],
        ['stores', 'Somebody has thrown a rope over the granary wall.', 'He explained himself well, and four sacks were gone.', 'The rope was cut at the right moment.'],
        ['boats', 'They stand on the pier already, and count our guards.', 'They counted to the end. Then they took the nets.', 'The pier was pulled from under them.'],
        ['houses', 'Strange boots in the lower lane. The dogs know it first.', 'They smiled, and took two goats along.', 'The dogs were first. Then everybody was.'],
        ['temple', 'They want the temple bowl, and have brought a sack for it.', 'They admired it for a long time, and took it.', 'The sack is ours now.'],
        ['gate', 'An arrow in the gate, with a polite letter.', 'The letters went to and fro. So did their scouts.', 'The next letter was less polite, and from further away.'],
        ['boats', 'Fires on the water, in a line, coming with the current.', 'Nobody answered. They landed at the lower end.', 'A chain of boats held them, and they burnt alone.'],
        ['wells', 'Four men pour something into the lower well.', 'They said it was salt. It was not.', 'They were made to drink first, and ran.'],
        ['market', 'Twelve buyers, no baskets, and every one has a knife.', 'They asked for prices, and paid none.', 'The stalls were pushed together, and they were inside.']
    ],
    stranger: [
        ['gate', 'A family, with one shoe between them.', 'They have a house now, and nine shoes.', 'They went along the wall, to look for a lower place.'],
        ['gate', 'Sixty people sit in the shade of the wall. It is narrow.', 'They got wood, and built their own shade.', 'At night one hears them on the other side.'],
        ['wells', 'Strangers at the well. They let our people go first.', 'On the third day somebody let them go first.', 'They were driven from the water, and left quietly.'],
        ['fields', 'They sleep between the furrows, and have stepped on nothing.', 'They know onions. One can taste it.', 'In the morning the field was empty, and trampled.'],
        ['gate', 'A woman asks if this is the town with the song.', 'She knew a second voice for it.', 'She was told no, and sang it while she walked away.'],
        ['market', 'They offer rings for bread. Wedding rings.', 'They got the bread, and kept the rings.', 'Somebody bought a cheap ring. Everybody saw it.'],
        ['houses', 'Nine strangers in {n}\'s stable. {n} says they are cousins.', 'By now they are.', 'The cousins were put out at night, and {n} with them.'],
        ['gate', 'A man with a broken oar asks for work on the boats.', 'He mends them better than we build them.', 'He left his oar leaning at the gate.'],
        ['boats', 'A raft full of people asks where it may land.', 'Here. They built a pier out of the raft.', 'It was pushed off with poles. Some held on to the poles.'],
        ['temple', 'Strangers pray at our fire, in other words.', 'The words were different. The fire did not mind.', 'They were led out. Some of ours went with them.'],
        ['fields', 'A blind man and a boy ask who needs a well.', 'He found water with his feet, in two days.', 'They dug one outside, for themselves.']
    ],
    strike: [
        ['healers', 'The healers have hung up their aprons. They have not slept.', 'They slept for two days. The town whispered.', 'They were fetched back. They bandage whoever, however.'],
        ['stores', 'The bakers bake one loaf. It is for themselves.', 'They ate it with you, and it was a good loaf.', 'The loaf was taken. The ovens went out.'],
        ['fields', 'Nobody has opened the ditch. They sit on the gate, all in a row.', 'It was about the seed. They got it back, and the ditch ran.', 'They were pushed in. The ditch was dry.'],
        ['court', 'The tools lie in a row. The builders sit behind them.', 'You sat down too. It was about the midday heat.', 'Nobody hit back. That was the frightening part.'],
        ['stores', 'The porters have put the sacks down, all at once.', 'The sacks are lighter now, by a quarter.', 'They lifted the sacks, and threw them into the river.'],
        ['fields', 'The reapers lie down. The grain can wait, they say, as they did.', 'They were paid, for last year as well.', 'The grain was cut by guards, and badly.'],
        ['boats', 'No ferry today. The ferrymen are swimming.', 'They row again, and have a day for swimming.', 'They were fished out with hooks.'],
        ['market', 'The weavers have hung one thread across the street.', 'It was untied together, over a meal.', 'The thread was cut. Next morning it was a rope.'],
        ['temple', 'The singers are silent. They want what the builders want.', 'They got it, and sang it.', 'They were made to stand there. Nobody can be made to sing.'],
        ['gate', 'The guards have put their shields down, and play dice.', 'Their pay came. They let you win once.', 'You sent guards against guards. Nobody knows who won.'],
        ['wells', 'The water carriers want to be carried, for once.', 'You carried one jar. They laughed, and took the rest.', 'The jars were broken over the question.'],
        ['houses', 'The brickmakers have walled up their own door.', 'One brick was taken out, and then there was talk.', 'The wall came down, on two of them.'],
        ['court', '{n} holds up a sandal with a hole. That is the whole speech.', 'It was a good speech. There is leather now.', 'It was answered with sticks. Now all hold up a sandal.']
    ],
    water: [
        ['fields', 'The bank is soft, and a wet line runs through the beans.', 'The water has its own lane now. The ducks use it.', 'Nine palms lie in the gap, and it holds.'],
        ['boats', 'The pier is under water, and the boats want to come in.', 'They were led behind the houses, where it is calm.', 'Palms were rammed in front. The bank is bare.'],
        ['houses', 'The river has come for {n}\'s chickens.', 'It was led round the yard. The chickens walked home.', 'The orchard lies in the lane, and stops it.'],
        ['wells', 'The well runs over, and it is brown.', 'It ran off through a ditch, and came back clear.', 'They stuffed it with trunks. It is no well any more.'],
        ['stores', 'There is water under the granary floor.', 'They dug until their hands bled. The grain is dry.', 'The last big tree holds up the wall.'],
        ['temple', 'The river stands on the second step, and waits.', 'It was shown a way round, and took the flowers.', 'The temple trees were felled for it.'],
        ['houses', 'Water in the lower lane. A cradle floats, and it is empty.', 'The child was on the roof. The water went round.', 'Everything went into the gap, the fig trees first.'],
        ['fields', 'The dyke hums. The old ones say it must not hum.', 'They opened it a little, where it did no harm.', 'Forty trunks lean against it, and it is quiet.'],
        ['market', 'There are fish in the market, and nobody brought them.', 'A gutter takes them home.', 'The shade trees lie across the street now.'],
        ['gate', 'The river has found the road, and comes by road.', 'They dug across it. One has to jump now.', 'The trees along the road became a dam.'],
        ['healers', 'The sick lie on tables. The tables begin to move.', 'The water was led off, before they had sailed far.', 'The herb garden was torn up for a dam.'],
        ['boats', 'A boat knocks at a door, with nobody in it.', 'The water left. The boat lies in a garden, with beans in it.', 'A whole row of palms went down within the hour.'],
        ['school', 'The children report that the yard has waves.', 'They dug the ditch themselves, and named it.', 'The tree they used to sit under is part of the dam.']
    ],
    dry: [
        ['houses', 'Three lanes have stopped washing. A fourth has stopped speaking to them.', 'One big tub for all, on the seventh day. It became a feast.', 'The tubs were taken. The smell stayed.'],
        ['healers', 'The healers wash their hands in sand.', 'Every house sent one cup. The sand is sand again.', 'They got a jar and a guard. He decides who is ill.'],
        ['wells', '{n} climbs down for the last bucket, for the third time today.', 'They lowered everybody\'s ropes, tied together. There was more, deeper.', 'The well was shut with a beam. {n} was already out.'],
        ['wells', 'The rope is not long enough any more.', 'One jar for each house. The tallest climbs down.', 'A guard sits on the lid. He is not thirsty.'],
        ['fields', '{n} waters one row at night, with other people\'s water.', 'The rows drink in turn now, by a stick in the sun.', '{n}\'s row was dug up, and the guard had a drink.'],
        ['wells', 'Two hundred jars, and a puddle.', 'It was shared with a spoon, and nobody laughed.', 'The strongest drank. The guard called it order.'],
        ['fields', 'The ditch is dry down here, and green up there.', 'They opened it together, and both got half.', 'The upper ones were chased off. A guard has the ditch.'],
        ['houses', '{n}\'s cow has lain down, and looks at everybody.', 'Each house gave a cup. The cow got up.', 'The cow was led away, to the guards\' kitchen.'],
        ['boats', 'The boats lie on mud. The fishermen walk to the fish.', 'They dug one channel, for all of them.', 'The last deep place has a guard now, and he fishes.'],
        ['market', 'Melons are sold by the slice, and the slices are thin.', 'They were cut thicker, and lasted all the same.', 'The melons were taken. The seller still has the knife.'],
        ['temple', 'They sing for water, and their voices crack.', 'Everybody brought a cup, and one went round.', 'The temple jar was locked away.']
    ],
    rumour: [
        ['stores', 'They count the sacks aloud, from outside, through a crack.', 'You opened the door, and they counted again, inside.', 'The crack was filled. They count from memory now.'],
        ['market', '{n} says the stores are empty, and says it loudly.', 'You showed {him} the stores. {He} counted aloud.', 'Nobody says it now. Everybody thinks it.'],
        ['temple', 'An old woman has dreamt that the river asks for you.', 'You asked what it wanted. She had not dreamt that far.', 'She was taken home. Others have dreamt it since.'],
        ['court', 'Somebody has painted you on a wall, with pig\'s ears.', 'You asked for smaller ears. People laughed, with you.', 'The wall was washed. Now the ears are everywhere.'],
        ['boats', 'The ferryman tells everybody that the next town has meat.', 'He rowed there to look. It was beans.', 'The ferry is quiet, and people leave on foot.'],
        ['wells', 'They say your cook eats for six.', 'The cook came to the well herself. She is very thin.', 'Two women were taken from the well. Their jars stayed.'],
        ['school', 'The teacher asks the children who chose you.', 'You came and told them. One child had more questions.', 'There is a new teacher. He asks nothing.'],
        ['houses', '{n} sells little clay men that look like you.', 'You bought one. It is not bad.', 'They were broken. The new ones have needles in them.'],
        ['temple', 'A man shouts that the dead are angry.', 'He was asked which of them. It was his mother.', 'He was dragged past the graves, and everybody looked.'],
        ['market', 'A puppet wears your hat, and falls into the river.', 'You lent them the hat. It was a better show.', 'The puppets were burnt, in front of the children.'],
        ['gate', 'People stand here with bundles. {n} told them to go.', '{n} was asked what {he} fears. The bundles went home.', 'The gate was shut in their faces.'],
        ['court', 'The scribe says the year is wrong, and so are you.', 'You counted it together. It was the scribe.', 'The scribe was silenced. The year is still wrong.']
    ],
    guard: [
        ['market', 'One of your guards eats at every stall, and pays at none.', 'He nodded, and took a fig.', 'He carries baskets now. The stalls count them.'],
        ['gate', 'Your guard holds out his hand, to everybody who wants in.', 'He put it away while you were there.', 'He went home without stick or belt. People clapped.'],
        ['wells', 'A guard lets people drink if they bow.', 'He says it was a joke. He is not laughing.', 'He fetched water for a month, for those who had bowed.'],
        ['houses', 'Two guards sit in {n}\'s house. It is theirs now, they say.', 'They moved to the next house.', 'They were walked out, through the whole lane.'],
        ['court', 'Your captain has given an order. You have not.', 'He said sorry, like somebody who can wait.', 'He gave back the staff. It was warm from his hand.'],
        ['boats', 'Guards take every tenth fish. You never asked for fish.', 'It is every twelfth now.', 'They had to put them back, one by one.'],
        ['stores', 'The guards have beaten a man, and cannot say what for.', 'They will try to remember, next time.', 'Two of them had to ask his pardon. They did it badly.']
    ],
    roof: [
        ['houses', '{n} sleeps under a cart. Your crew tore {his} roof down in year {y}.', 'The new room has a window. It looks away from the cart.', 'The cousins had no room either.'],
        ['wells', '{n} washes the children at the well. {His} house went in year {y}.', 'The whole lane built it, as it should have then.', '{n} left, with a door on {his} back.'],
        ['temple', '{n} lives on the temple steps, since the fire of year {y}.', '{He} has a wall again, and knocks on it, for joy.', 'The steps were swept, and {n} with them.'],
        ['market', '{n}\'s children draw a house in the dust. Theirs went in year {y}.', 'It has the round door that they drew.', 'They were told to draw somewhere else.']
    ],
    odd: [
        ['temple', 'There is a donkey in the temple. It will not say why.', 'It was led out backwards, with an onion and some dignity.', 'It was beaten out, and kicked over the lamp.'],
        ['houses', '{n}, six, sits on the roof and is a bird.', 'Somebody built {him} a nest, further down.', '{n} was shouted down, and is no bird any more.'],
        ['boats', 'Two old men bet who can stay under water longer.', 'They were pulled up together, so that nobody lost.', 'They were hauled out by the hair.'],
        ['market', 'A snake in the melon basket. The seller sits on the lid.', 'A boy sang to it. It left, perhaps because of that.', 'The melons were hacked to pieces, and so was the snake.'],
        ['wells', 'A rope, a bucket, and {n} at the lower end.', '{He} came up with the bucket that all had missed.', '{He} was pulled up too fast, and lost a tooth.'],
        ['school', 'The children have locked the teacher in. They have demands.', 'They got a free afternoon, and gave him back.', 'They were caned. The teacher was ashamed.'],
        ['fields', 'A bull stands on the path, and thinks.', 'A girl scratched his forehead. He moved over.', 'He was driven off with torches, through the beans.'],
        ['court', 'Somebody has left a baby here, with a note: "Yours now."', 'It got a name, and eleven aunts.', 'It was sent to the next town, with the note.'],
        ['temple', 'The drummer will not stop. It is the third night.', 'Somebody drummed for him, and he slept.', 'The drum was cut.'],
        ['houses', '{n} has painted {his} house blue. The lane is speechless.', 'They got used to it. Two more are blue now.', 'It was painted over at night, by order.'],
        ['fields', 'A farmer has married his neighbour\'s scarecrow. He seems happy.', 'They let him. In autumn he saw it himself.', 'It was burnt in front of him.']
    ],
    crack: [
        ['gate', 'The gate hangs on one hinge, and groans.', 'It hangs on three now, and only sighs.', 'It was knocked out. There is a hole where it was.'],
        ['stores', 'The granary wall has a belly.', 'They propped it with boat masts. It looks seasick, and stands.', 'It was pulled down. Half the grain lies outside.'],
        ['court', 'The big stair has a crack. Everybody uses it.', 'It was filled, and a child pressed a hand into it.', 'The stair is gone. One climbs.'],
        ['houses', '{n}\'s wall leans on the neighbour\'s. That one leans back.', 'Both were straightened, on the same day.', 'Both were pushed over.'],
        ['temple', 'A pillar has moved, by the width of a hand.', 'Forty people pushed it back, singing.', 'It was brought down, and took a second one along.'],
        ['boats', 'The pier bends when a child walks on it.', 'It has new legs, and does not notice children.', 'It was cut off. The boats lie in the mud.'],
        ['gate', 'The stones of the wall have moved into people\'s ovens.', 'Each house brought one back.', 'Nine ovens were broken up. It smells of cold bread.'],
        ['fields', 'The big water wheel has begun to walk.', 'They wedged it, and talked to it, and it turns.', 'It was chopped up. The fields are watered by hand.'],
        ['market', 'The market roof sags. The birds have already left.', 'It has four new posts, and the birds came back.', 'It was pulled down, over the market.']
    ]
};

// What comes back, by what it was. The old deed is always named.
export const BACK = {
    quarrel: ['{n} is back, with two brothers. You had {him} dragged off in year {y}.', '{n} has waited since year {y}. This time {he} has brought a stick.', 'The fight you broke up in year {y} is here again. It has grown.', '{n} has not greeted anybody since year {y}. Today {he} shouts.'],
    thief: ['{n} steals in daylight now. After the beating of year {y}, what is left to fear?', '{n}, beaten in year {y}, has a gang by now.', '{n} shows everybody the scar. It is from you, from year {y}.', 'Every lock is broken, and nothing is missing. {n} remembers year {y}.'],
    rumour: ['What {n} was not allowed to say in year {y} is a song by now.', 'You shut one mouth in year {y}. Here are twelve.', 'They stand here and say nothing, very loudly. It began in year {y}.'],
    hunger: ['They stand at the doors that you shut in year {y}. With a beam.', 'The empty bowls of year {y} are back. There are stones in them.'],
    stranger: ['The ones you sent off in year {y} are back. They know the wall by now.', 'A boy you sent off in year {y} has grown up. He has brought rope.', 'They camp where you left them in year {y}. Tonight they burn our fence.'],
    boat: ['The boat you drove off in year {y} is back, with five others.', 'Somebody asks for a boat that vanished here in year {y}.'],
    dry: ['The guard you put here in year {y} sells the water by now.', '{n} went thirsty in year {y}. Today {he} has filled the well with stones.'],
    fever: ['{n} stands at the door you had shut in year {y}, and does not move.', 'They have opened the house of year {y}, and carry four people out.', '{n} asks what the key looked like, in year {y}.'],
    grief: ['{n} was sent away from a grave in year {y}. Today {he} has brought everybody.', 'The ones you cleared away in year {y} stand here again, and sing.'], strike: ['The tools lie in a row again. They still have the bruises of year {y}.', 'They worked badly since the sticks of year {y}. Today they do not work.'],
    guard: ['The guard you had a word with in year {y} has two friends now.', 'You only talked to him in year {y}. Now he sits on your chair.', 'In year {y} he took figs. Now he takes a goat.'],
    roof: ['{n} has come back from the cousins of year {y}. They have none.'],
    odd: ['{n} has not laughed since year {y}, and the children do not either.'],
    ends: { soft: ['{n} had wanted to be asked. That was all, and it took years.', 'You said that it had been wrong. The stick was put down.', 'They talked until dark, and then they ate.', '{n} cried, was embarrassed, and stayed.', 'It was old, and it was heavy, and now it is on the ground.', 'Nobody won. It is over.', '{n} had the whole speech ready, and needed half of it.', 'Somebody said sorry first. Nobody agrees who it was.', 'They crossed the old year out, together.', '{n} has kept the stick. It holds up beans now.', 'It took all evening. It would have taken less, back then.'], hard: ['It is quiet again, in the same way as then.', 'It was beaten apart, and each half has brothers.', 'Now there are two years to remember.', 'They went. They looked back.', 'It was the same stick as then. They knew it.', '{n} did not shout this time. {He} only looked.', 'They were sent home by the same people, in the same words.', 'It ended at once. Nobody would call it over.', '{n} went. Two others stayed standing, and then went too.', 'The place is empty. Somebody has left a stone on it.', 'It worked again. It works a little less each time.', 'A guard asked afterwards why it was always the same ones.', '{n} said the year aloud, and then nothing more.'] }
};
// Kindness comes back as well: somebody takes a trouble off your hands.
export const THANKS = {
    quarrel: '{n}, whom you heard out in year {y}, has already settled it.', thief: '{n}, whom you asked why in year {y}, has seen to it.', fever: '{n}, whom you sat with in year {y}, is already there.', hunger: 'Those who had your bread in year {y} have already come running.', grief: '{n}, whom you mourned with in year {y}, sits there already.',
    stranger: '{n}, who came here as a stranger in year {y}, has done it.', strike: 'The builders you sat with in year {y} have done it, unasked.', smoke: '{n}, whose house you saved in year {y}, was faster than you.', water: 'The ditch of year {y} takes care of it.', dry: '{n}, who got a fair cup in year {y}, has fixed it.', rumour: '{n}, whom you answered in year {y}, has explained it to everybody.', boat: '{n}, whom you fetched off the river in year {y}, has done it.', odd: '{n} remembers year {y}, grins, and does it.', crack: 'The masons of year {y} came by, and did it.', roof: '{n}, for whom you built in year {y}, has brought the whole lane.', guard: ''
};
export const LOST = {
    quarrel: ['There was a knife. {n} is gone.', '{n} did not get up again after the fight.', 'Two families are carrying somebody home. One is {n}.'], smoke: ['{n}\'s house is gone, and the two beside it.', 'The fire took the lane. {n} went back in for the cat.', 'In the morning {n} stood where the door had been.', '{n} got everybody out, and did not come out.'],
    fever: ['{n}\'s youngest is gone.', '{n} died before anybody came.', 'In {n}\'s house nobody opens any more.', '{n} was seven, and could whistle.'], thief: ['The store was emptied in one night, down to the broom.', '{n} saw it all, and nobody has seen {n} since.', 'They took the seed as well.'], hunger: ['{n} did not wake up. {He} weighed very little.', 'They broke the door down. {n} was behind it.', 'The old ones stopped eating first. {n} was one.'],
    grief: ['They walked away from the grave, and out of the town.', 'Nobody lit the evening fire. {n} used to do it.', 'The singers have gone with them.'], boat: ['In the morning the boat was empty. {n} had gone to look.', 'It carried fever, or arrows. Nobody can say, and {n} is gone.'], raid: ['They took the grain, and {n}\'s two girls.', '{n} held the pier alone. It was too long.', 'They were here all night. {n} counts what is left.'],
    stranger: ['They came over the wall. {n} stood on it.', 'Somebody froze outside our gate. Her name was {n}.', 'It ended with stones, and {n} was hit.'], strike: ['The builders have left. {n} took the plan along.', 'They broke their own tools, and then ours.', '{n} was the best of them, and is in the next town now.'], water: ['The river took {n}\'s field, and {n}.', 'The lower houses are gone. {n} was asleep.', 'It took the bank, the path, and {n}\'s goats.'],
    dry: ['The well has fallen in. {n} was down there.', '{n}\'s animals lie in a row.', 'They fought about a cup. {n} never drank it.'], rumour: ['By evening everybody believed it. Forty have left.', '{n} was believed, and the temple was empty.', 'They no longer argue with you. They pack.'], guard: ['Nobody stopped him. {n} tried to.', 'He has a house now. It used to be {n}\'s.'], roof: ['{n} got ill under the cart, and it was winter.'],
    odd: ['It went wrong, in the end. {n} does not laugh about it.', '{n} fell. It was not very high, but high enough.'], crack: ['It came down at noon. {n} was in the shade of it.', 'The wall fell at night, outwards. {n} was on it.', 'It fell on the market day.']
};

// The nine waves: which trouble leads, where, and what people say beforehand.
export const WAVES = [
    { lead: 'quarrel', at: ['wells', 'houses'], says: 'Forty people, one well. It will be the wells and the lanes.' },
    { lead: 'dry', rest: 'The other wells ran dry.', at: ['wells', 'fields'], says: 'The river is slow this year. Watch the wells and the fields.' },
    { lead: 'stranger', rest: 'The others sat in the dust.', at: ['gate', 'wells'], says: 'There is dust on the road. It will be the gate.' },
    { lead: 'fever', rest: 'At the others nobody opened the door.', at: ['houses', 'healers'], says: 'Somebody coughs in every lane. It will be the houses and the healers.' },
    { lead: 'thief', rest: 'The others were emptied.', at: ['stores', 'market'], says: 'The scribe looks at nobody. It will be the stores and the market.' },
    { lead: 'raid', rest: 'The others were robbed.', at: ['boats', 'gate'], says: 'Fires far out on the river. It will be the boats and the gate.' },
    { lead: 'strike', rest: 'At the others the tools stayed down.', at: ['court', 'fields'], says: 'The builders are eating slowly. It will be the fire and the fields.' },
    { lead: 'smoke', rest: 'The others burnt.', at: ['houses', 'market'], says: 'Everything is dry as bread. It will be the lanes and the market.' },
    { lead: 'water', rest: 'The others are under water.', at: ['fields', 'houses'], says: 'The river is at the last mark. It will be the fields and the lanes.' }
];

// What can be kept from a year. good: what for · price: what it takes at once · mark: what it leaves in the town
export const KEEPS = {
    crew: { label: 'A fourth crew', hint: 'Two more hands. Eats bread.', icons: ['-economy'], dom: 'military', price: { economy: -7 }, said: '{n} leads it, and is nineteen.', mark: ['stone', 'The stone bench of the fourth crew.'] },
    nobeat: { label: '"Nobody is beaten here"', hint: 'Market, wells: only gently, but quicker.', icons: ['-military'], dom: 'people', price: { military: -4 }, moods: { freedom: 10, trust: 6 }, said: 'It is cut into a stone at the market. Children read it aloud.', mark: ['law', 'A stone at the market: Nobody is beaten here.'] },
    wall: { label: 'A wall with a gate', hint: 'Gate and lanes wait longer. Less free.', icons: ['+military', '-freedom'], dom: 'military', price: { military: 6, economy: -4 }, moods: { freedom: -10 }, said: 'It is white, and it stands. One sees less of the sunset.', mark: ['shield', 'The white wall, with one gate.'] },
    friend: { label: 'A friend across the river', hint: 'Comes once a storm. Wants grain.', icons: ['-economy'], dom: 'belief', price: { economy: -5 }, said: '{n} from the other bank has your word, and you have {his}.', mark: ['boat', 'A stone boat, for the people on the other bank.'] },
    buckets: { label: 'Water at every door', hint: 'Fires stand still. Much carrying.', icons: ['-people'], dom: 'people', price: { people: -4 }, said: 'Every house has a full jar at the door. The frogs are pleased.', mark: ['jar', 'A full jar at every door.'] },
    drum: { label: 'A drum on the watch', hint: 'You hear trouble early. Bad sleep.', icons: ['-people'], dom: 'military', price: { people: -4 }, said: '{n} drums. {He} has good eyes, and no rhythm.', mark: ['bell', 'The old alarm of the watch.'] },
    judge: { label: 'A judge under the tree', hint: 'Fights leave no grudge. Guards sulk.', icons: ['-military'], dom: 'belief', price: { military: -5 }, moods: { fairness: 10 }, said: '{n} sits there, listens, and yawns at lies.', mark: ['tree', 'The tree under which one was heard.'] },
    herbs: { label: 'A house of herbs', hint: 'Fever takes half as long. Costs bread.', icons: ['-economy'], dom: 'people', price: { economy: -5 }, said: '{n} has forty jars, and knows what is in thirty.', mark: ['garden', 'The herb garden, with a low gate.'] },
    feast: { label: 'A feast after each storm', hint: 'People help at first. Eats bread.', icons: ['+belief', '-economy'], dom: 'belief', price: { belief: 5, economy: -4 }, said: 'They dance. The next day everybody is slow, and friendly.', mark: ['table', 'The long table beside the fire.'] },
    sticks: { label: 'Longer sticks', hint: 'Hard ends the next one too. More fear.', icons: ['+military', '-freedom'], dom: 'military', price: { military: 6 }, moods: { freedom: -14 }, said: 'They are very long. One sees them from far away, and is meant to.', mark: ['post', 'The rack where the long sticks stood.'] },
    ears: { label: 'Ears in every lane', hint: 'Trouble waits longer. Trust falls.', icons: ['-trust'], dom: 'military', price: {}, moods: { trust: -16, freedom: -6 }, said: 'You know everything now. People have begun to talk about the weather.', mark: ['obelisk', 'A stone with a listening hole.'] },
    elders: { label: 'The old women go first', hint: 'Gentle calms the next places. Eats bread.', icons: ['-economy'], dom: 'belief', price: { economy: -4 }, said: 'They walk slowly, and nobody dares to shout in front of them.', mark: ['circle', 'The ring of stones where the old women sat.'] },
    lanes: { label: 'Straight lanes', hint: 'Half as far to run. Nine houses fall.', icons: ['-people'], dom: 'economy', price: { people: -7 }, said: 'One can see from the gate to the river. It is draughty.', mark: ['pillar', 'The straight street, which was nine houses once.'] },
    granary: { label: 'A second granary', hint: 'Calling costs no bread. Draws thieves.', icons: ['-nature'], dom: 'economy', price: { economy: 4 }, moods: { nature: -10 }, said: 'Forty trees went into it, and the mice have moved in.', mark: ['oven', 'The second granary, with the big oven.'] },
    open: { label: 'The gate stays open', hint: 'Strangers help. Raiders walk in, too.', icons: ['+freedom', '-military'], dom: 'people', price: { military: -6, people: 5 }, moods: { freedom: 14 }, said: 'The gate was given to a farmer. It is a good table.', mark: ['olive', 'The gateway without a gate.'] },
    names: { label: 'The song of names', hint: 'Mourners stay calm. Long evenings.', icons: ['+belief', '-economy'], dom: 'belief', price: { belief: 5, economy: -4 }, said: 'Whoever is gone is sung once a year. It takes longer each time.', mark: ['memorial', 'The place where the names are sung.'] },
    runners: { label: 'Children run with news', hint: 'People help much sooner. They want figs.', icons: ['-economy'], dom: 'people', price: { economy: -4 }, said: 'They know everything first, and get half of it right.', mark: ['hands', 'Small hands in the plaster of the school.'] },
    reeds: { label: 'Reeds along the bank', hint: 'Slower water, less land, hidden boats.', icons: ['+nature', '-economy'], dom: 'economy', price: { economy: -4 }, moods: { nature: 14 }, said: 'Nobody may cut them. The birds have heard about it.', mark: ['garden', 'The belt of reeds, higher than a man.'] },
    peace: { label: 'Put the sticks away', hint: 'People talk to you again. Guards sulk.', icons: ['+freedom', '-military'], dom: 'belief', price: { military: -8 }, moods: { freedom: 12, trust: 8 }, said: 'They were burnt on the square. For a while nobody knew what to do with their hands.', mark: ['hero', 'The guard without a stick.'] }
};
export const LAST = {
    dead: { label: 'The names of the lost', hint: 'All will read whom nobody reached.', said: 'It is a long stone. People touch it as they pass.', mark: ['tablets', 'A stone with the names of those whom nobody reached.'] },
    crews: { label: 'The names of the crews', hint: 'All will read who came running.', said: 'They found the letters too small, and were very proud.', mark: ['statue', 'The crews, in stone, out of breath.'] },
    deeds: { label: 'What you did, all of it', hint: 'The hard days too.', said: 'It was cut as it was. Some lines are read more quietly.', mark: ['white', 'A stone that says what was done, gently and hard.'] },
    tree: { label: 'Nothing. A tree instead', hint: 'Shade for whoever comes later.', said: 'It is as high as a child. So is the child who planted it.', mark: ['tree', 'The tree that was planted when it was over.'] }
};
export const CALMS = ['The first silence', 'The second silence', 'A quiet evening', 'The doors open again', 'Nobody counts today', 'The river is only a river', 'Somebody hammers', 'It smells of wet ash', 'The water goes'];
export const ASKS = ['What do we keep from this year?', 'What stays, now that it is quiet?', 'What shall be different next time?', 'What do we take along?', 'What do we hold on to?', 'What would have helped?', 'What do we make of it?', 'What will the next ones need?', 'What shall be cut into the stone?'];
export const FEAR = [
    ['When your crews come round the corner, people step aside.', 'A mother calls her children in. It is only your crew.', 'The market is quieter when somebody of yours walks through it.'],
    ['The baker had seen it long ago. He did not dare to tell you.', 'Nobody has seen anything, they all say, and look at their shoes.', 'You hear of things late now, and never from the one it happened to.'],
    ['Nobody calls for help any more. The guards say that is a good sign.', 'They would rather let it burn than call you.', 'It is so quiet that one hears the guards eating.']
];
export const FEARLESS = ['Somebody has waved at one of your crews.', 'People tell you things again. Some of them are even true.', 'A child has asked a guard for the way.', 'Somebody has complained to your face. It is a good sign.'];
export const HELP = ['They have begun to help each other, without being asked.', 'Buckets, bread and blankets, and nobody has given an order.', 'You come round the corner, and somebody is already there.', 'Today the whole town has two hands more.', 'They wave you on. This one they can do themselves.', 'Three neighbours, one ladder, and nobody asked for a guard.', 'The children carry water. They say it is a game.', 'Somebody has hung up a pot, for whoever helps.', 'The fishermen have fetched the weavers, and the weavers the bakers.', 'Whoever has a door has opened it.', 'It has become rude not to help.'];
export const CALLED = ['Everybody came, with ladles and ladders. It was over before dark.', 'They all came again. Some had left their supper on the fire.', 'They came, a little slower, and one asked if it was the last time.', 'They came. They looked at you, and then at each other.', 'They came, because the neighbours came.', 'They came with open shirts and grey faces.', 'Fewer came, and it was just enough.', 'They came. Nobody sang on the way home.', 'Once more, the whole town, in the middle of the night.'];
// The second beginning: what is better this time, by what was remembered.
export const AGAIN = {
    economy: 'They still know how to store grain. Calling everyone costs no bread now.', military: 'They still keep watch. Every trouble waits longer now.', people: 'They still know the herbs. Whoever is ill gets up sooner now.', belief: 'They still know the song. They help each other much sooner now.',
    trust: 'They believe each other now. Fear grows slowly here.', freedom: 'There is no lock left here. Fear grows slowly now.', fairness: 'They share, and so they have friends. One comes in every storm.', running: 'Every way takes one second now.', asking: 'Whatever is done gently ends sooner now.'
};
