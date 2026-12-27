// The verses. Every one is a line somebody would really sing, somebody who brings it, what is seen when it is lost, and what comes of it years later.
// id | sign (the domain it rhymes by) | line | short | place in the town | what it feeds | how it ages | helps in | who brings it
// feeds: E M P B the domains, T trust, F fairness, R freedom, N nature.  ages: a the same always, v made for a village, t for a town, c for a city, g grows with the place.
// {f} and {m} become names.
const D = { E: 'economy', M: 'military', P: 'people', B: 'belief', T: 'trust', F: 'fairness', R: 'freedom', N: 'nature' };
export const AGES = { a: [1, 1, 1], v: [1.1, .75, .35], t: [.8, 1.1, .9], c: [.6, 1, 1.25], g: [.85, 1, 1.15] };
const feeds = t => Object.fromEntries(t.split(' ').map(p => [D[p[0]], +p.slice(1)])), domains = ['economy', 'military', 'people', 'belief'];
export const V = {};
function verse(id, sign, line, short, spot, food, ages, helps, who, bring, gone, late, grown, more = {}) {
    const all = feeds(food), d = {}, m = {}; for (const k in all) (domains.includes(k) ? d : m)[k] = all[k];
    V[id] = { id, sign: D[sign], line, short, spot, d, m, ages, helps: helps ? helps.split(' ') : [], who, bring, gone, late, grown, harms: [], ...more };
}

/* ---------- the first evening: forty people on a bank ---------- */

verse('wells', 'E', 'Dig until the sand is wet.', 'Dig deep', 'wells', 'E3 P1', 'a', 'lowriver fire', 'worker m62', 'An old digger comes in, muddy to the neck.',
    'The wells fall dry, one after another.', ['The women walk two hours for water now.', { people: -5 }], ['{m} dug all night, and came up wet and laughing.'], { mark: ['well', 'The first well. It has never been dry.'] });
verse('seed', 'E', 'Keep every seventh basket for seed.', 'Keep the seed', 'stores', 'E3', 'a', 'lowriver thief', 'worker f45', 'A woman sits on the last basket, and will not get up.',
    'The seed pit is open, and they bake from it.', ['They stood in the wet field with empty hands.', { economy: -6 }], ['The seventh baskets stand in a row. Nobody leans on them.'], { pay: ['trader', 'A trader wants the seventh baskets. He pays today.', { economy: 14 }, 'The trader left before the sowing.'] });
verse('watch', 'M', 'Two watch while others sleep.', 'Two watch', 'watch', 'M3', 'a', 'raiders fire', 'worker m44', 'A shepherd has lost six sheep, and counts them again.',
    'Nobody sits on the hill at night now.', ['Somebody came in the night, and took three goats.', { economy: -3, military: -3 }], ['Two friends have watched together for years. They have run out of stories.'], { mark: ['shield', 'On this hill two have always watched.'] });
verse('cover', 'M', 'Cover the fire before you sleep.', 'Cover the fire', 'houses', 'M2 P1', 'a', 'fire', 'worker m38', 'A man without eyebrows would like to say something.',
    'The fires burn all night now. It looks pretty.', ['A roof burnt. {f} saved the goat, and not the loom.', { people: -4 }], ['The wind turned in the night. Every hearth was covered, and nobody woke.']);
verse('salt', 'P', 'Wash the sick with salt water.', 'Salt water', 'healers', 'P3', 'a', 'fever', 'healer f50', 'A healer from the coast carries a heavy white bag.',
    'The bowls at the healers\' door are dry.', ['{f}\'s youngest cut his foot on a shell. They buried him in spring.', { people: -5 }], ['The healer\'s bowls are never empty, and her hands are always sore.'], { mark: ['jar', 'The white bowls of the first healers.'] });
verse('guest', 'P', 'Never lie to a guest.', 'Never lie', 'gate', 'P2 E1 T2', 'a', 'strangers thief', 'stranger m45', 'A boatman was cheated upstream, and tells it everywhere.',
    'The bench for guests at the gate is empty.', ['The boatmen stop further down now. They say our measures are odd.', { economy: -4, trust: -4 }], ['A boatman came back after eleven years, because of one true answer.', { economy: 3 }], { pay: ['trader', 'A merchant would like to tell the guests something less true.', { economy: 12 }, 'The guests have begun to count twice.'] });
verse('bowl', 'P', 'Everybody eats from one bowl.', 'One bowl', 'houses', 'P2 B1 F2', 'v', 'lowriver strangers strike', 'worker f36', 'Somebody has made a bowl that does not fit through the door.',
    'They eat at home now, behind shut doors.', ['{m} was ill for a week, and nobody noticed.', { people: -3, fairness: -4 }], ['Whoever comes late gets the crust. Everybody likes the crust.'], { harms: ['fever'], turn: 'chest', laugh: 'So many people, and one bowl. The last ones eat at dawn.' });
verse('dead', 'B', 'Carry the dead across the river.', 'Carry the dead', 'temple', 'B3 P1', 'a', 'fever', 'worker f56', 'A widow will not have her husband lie behind the goats.',
    'The white boat lies on land, and children play in it.', ['The water behind the graves tastes of something.', { people: -4, belief: -2 }], ['{f} rowed over, to tell her mother about the harvest.'], { mark: ['graves', 'The white houses of the dead, over the river.'], pay: ['trader', 'The ferryman wants the white boat for cattle. He pays in beef.', { economy: 12 }, 'The cattle do not like the boat.'] });
verse('fish', 'B', 'Throw the first fish back.', 'First fish back', 'boats', 'B1 N2', 'v', '', 'worker m52', 'A fisher thanks the river every morning, out loud.',
    'The first fish goes into the pan now.', ['The old fishers sit by empty nets.', { economy: -3, nature: -5 }], ['Strangers laugh about the first fish. Then they see the second one.'], { turn: 'month', laugh: 'There are ninety boats now. The first fish is always somebody else\'s.' });

/* ---------- the village ---------- */

verse('gate', 'P', 'Open to whoever knocks.', 'Open door', 'gate', 'P3 R2', 'a', 'strangers', 'stranger f30', 'A stranger with wet shoes knocks, and waits, and knocks.',
    'The door has a bolt now. It is a good bolt.', ['{f} knocked all night. In the morning they knew her. She was from here.', { people: -3, trust: -4 }], ['Half the children in the lane have a grandmother from somewhere else.', { people: 3 }], { harms: ['raiders'], pay: ['captain', 'The captain promises twenty more guards, if the door gets a bolt.', { military: 12 }, 'Twenty guards, and one bolt.'] });
verse('count', 'M', 'Count strangers before you greet them.', 'Count strangers', 'gate', 'M3 R-1', 'v', 'raiders', 'guard m35', 'The gatekeeper has eleven strangers today, and ten fingers.',
    'The gatekeeper waves everybody through, and yawns.', ['Nine came in, eight went out, and a silver bowl is missing.', { economy: -3, military: -2 }], ['The gatekeeper knows everybody by their walk.'], { harms: ['strangers'], turn: 'list', laugh: 'The gatekeeper has counted to nine hundred, and lost his place.' });
verse('drum', 'M', 'Three beats, and everybody runs.', 'Three beats', 'watch', 'M2 P1', 'v', 'raiders fire highriver', 'boy', 'A boy has found out how loud a goatskin can be.',
    'The drum hangs silent, and a hen sleeps in it.', ['They shouted, and half of the houses turned over in bed.', { military: -4 }], ['Somebody beat the drum for fun. They ran here first, and then after him.'], { turn: 'bells', laugh: 'Nobody hears the drum beyond the third lane.' });
verse('reed', 'E', 'Cut only where two grow.', 'Where two grow', 'fields', 'E2 N2', 'a', 'lowriver highriver', 'worker f40', 'A basket maker looks at the bare bank, and at his basket.',
    'They cut the bank clean. It is quick work.', ['The bank slid into the river, with {m}\'s beans on it.', { economy: -4, nature: -4 }], ['The reeds stand so thick that ducks get lost.', { nature: 3 }], { pay: ['trader', 'The boat builder wants all the reeds, and pays in boats.', { economy: 13 }, 'There are eight new boats, and a very bare bank.'] });
verse('strong', 'M', 'Who carries the spear eats first.', 'Spears eat first', 'guard', 'M4 F-2', 'g', 'raiders', 'guard m28', 'A guard is hungry, and he is holding a spear.',
    'The guards stand in the queue now, like everybody.', ['Two guards left, to find a place where they eat first.', { military: -4 }], ['The guards are getting round. The children at the end of the queue are not.', { fairness: -4 }], { harms: ['strike'], relief: true });
verse('old', 'B', 'The old sit nearest to the fire.', 'The old sit near', 'houses', 'B2 P2', 'v', '', 'worker f74', 'An old woman is cold, and knows four hundred stories.',
    'The old sit by the door now, where it draws.', ['{f} died this winter. Her stories were not written down.', { belief: -4 }], ['A child asked why the river bends. It took three evenings.'], { wise: 1, turn: 'alone', laugh: 'There are more old people than there is room at any fire.' });
verse('dance', 'B', 'Dance when the barley is in.', 'Dance at harvest', 'market', 'B4 E-1', 'a', 'strike', 'child f11', 'Somebody taps a jar with a spoon. Three people get up.',
    'The barley comes in, and everybody goes to bed.', ['{m} and {f} live side by side, and have never spoken.', { belief: -4 }], ['Seven children were born, nine months after the harvest.', { people: 3 }], { feast: true, pay: ['steward', 'The steward says dancing costs four days of work. He has counted.', { economy: 12 }, 'Four more days of work. People do them slowly.'] });
verse('birth', 'P', 'Nobody gives birth alone.', 'No birth alone', 'houses', 'P3', 'a', 'fever', 'midwife f40', '{f} heard her neighbour through the wall, and went.',
    'The midwife\'s lamp stays dark at night.', ['{f} was found in the morning, and her child with her.', { people: -6 }], ['The midwife cannot cross the market. Everybody has somebody to show her.', { people: 2 }]);
verse('oath', 'B', 'Say it aloud before the river.', 'Say it aloud', 'court', 'B2 T2', 'v', 'thief strike', 'worker m50', 'Two men remember the same field differently.',
    'Promises are made indoors now, and quietly.', ['Two brothers remember one promise. One is wrong, and both have knives.', { trust: -5 }], ['{m} stood before the river, opened his mouth, and gave the cow back.', { trust: 3 }], { turn: 'sworn', laugh: 'The river is an hour away now. People promise at home, and shrug.' });
verse('notch', 'E', 'Cut the water\'s height in stone.', 'Mark the water', 'boats', 'E2 B1', 'g', 'lowriver highriver', 'child f10', 'A girl has put a stick in the river every morning.',
    'Moss grows over the marks at the landing.', ['The river came higher than anybody could remember. That was the trouble.', { economy: -4 }], ['They look at the stone now, before they look at the sky.'], { mark: ['stone', 'The water stone, with a line for every year.'] });
verse('debt', 'P', 'A debt dies with the debtor.', 'Debts die too', 'court', 'P2 F2 E-1', 'a', 'strike', 'child f4', '{f} is four years old, and owes eleven sacks.',
    'The debts are read out at the funeral now.', ['{m}\'s children work in another man\'s field.', { fairness: -5, people: -2 }], ['The lender asks {m} every morning how he feels.']);
verse('son', 'E', 'The son pays what his father owed.', 'Sons pay', 'court', 'E4 F-2', 'g', 'thief', 'trader m55', 'The lender is patient. He has met your children.',
    'The lender burns his list. It makes a small warm fire.', ['Nobody lends a sack to an old man any more.', { economy: -4 }], ['A boy of nine works off a donkey that died before he was born.', { fairness: -4, trust: -2 }], { harms: ['strike'], relief: true });
verse('goat', 'E', 'Share the goat, keep the skin.', 'Share the goat', 'market', 'E2 P1 F1', 'v', 'lowriver strangers', 'worker m33', 'One hunter, nine neighbours, one goat.',
    'Everybody eats his own goat, and nobody says when.', ['{f} has smelled next door\'s roast for three days.', { fairness: -5 }], ['There was a quarrel about who shares first. It was the good kind.'], { turn: 'profit', laugh: 'One goat, six hundred neighbours. Each of them has had a look at it.' });
verse('sling', 'M', 'Every child learns the sling.', 'Learn the sling', 'guard', 'M3', 'v', 'raiders', 'child m9', 'A boy has hit the pot, the door, and his uncle.',
    'The children throw stones at frogs now.', ['The jackals sit closer to the houses than last year.', { military: -3, economy: -2 }], ['{f} hit a jackal at a hundred steps. She says two hundred.'], { turn: 'summer', laugh: 'The young have never seen a jackal. They sling at jars.' });
verse('names', 'B', 'Say the names of the dead.', 'Say their names', 'temple', 'B3 T1', 'g', 'fever fire', 'child f7', 'A small girl asks what her grandfather was called.',
    'The evenings are shorter. The names are left out.', ['They dug up a stone with a name, and nobody knew whose.', { belief: -5 }], ['It takes until midnight now. They bring cushions.'], { mark: ['tablets', 'The wall with the names.'], pay: ['steward', 'The builder needs the wall with the names. He offers forty houses.', { people: 13 }, 'Forty houses. The oldest woman walks round them.'] });
verse('sunset', 'M', 'A quarrel ends at sunset.', 'Quarrels end', 'court', 'M2 P1 T1', 'a', 'strangers strike', 'worker m44', 'Two neighbours have not spoken since the thing with the fence.',
    'They quarrel by lamplight now, with witnesses.', ['The thing with the fence is now about {m}\'s nose.', { military: -3, trust: -3 }], ['They shouted until the sun touched the hill. Then somebody asked about supper.']);

/* ---------- the town ---------- */

verse('scale', 'E', 'One weight for rich and poor.', 'One weight', 'market', 'E2 F2 T1', 't', 'thief strike', 'worker f58', 'A widow has looked at the merchant\'s weight. It is hollow.',
    'There are two kinds of weights again. One is hollow.', ['{f} paid for ten loaves, and carried home eight.', { fairness: -5, trust: -3 }], ['One merchant has moved away. He says it is the air.', { trust: 3 }], { pay: ['trader', 'The grain dealer gives forty sacks, if nobody sings this again.', { economy: 14 }, 'Forty sacks. Two of them are sand.'] });
verse('wall', 'M', 'Every family brings one stone.', 'Bring one stone', 'gate', 'M3 B1', 't', 'raiders highriver', 'captain m44', 'The captain draws a line in the sand, round everything.',
    'People take their stones back. They make good doorsteps.', ['There is a hole in the wall, as wide as a cart.', { military: -5 }], ['{f} shows everybody her stone. It is the third from the left.'], { wall: 1, mark: ['circle', 'The wall. Every stone in it has a family.'] });
verse('cloth', 'P', 'A cloth on the sick one\'s door.', 'Cloth on doors', 'houses', 'P3 R-1', 't', 'fever', 'healer f38', 'A healer has walked into four fevers without knowing.',
    'All the doors look the same again.', ['The baker coughed for a week, and sold bread.', { people: -5 }], ['Children run past the doors with a cloth. Somebody always leaves soup.']);
verse('write', 'E', 'What is owed is written down.', 'Write it down', 'court', 'E3 T1 B-1', 'g', 'thief', 'scribe m40', 'The scribe has a new reed, and knows who owes whom.',
    'The scribe\'s shelf is firewood now.', ['Everybody remembers exactly what the others owe him.', { economy: -4, trust: -3 }], ['The jar with the lists is taller than the scribe.']);
verse('signs', 'B', 'Every child learns ten signs.', 'Ten signs', 'school', 'B2 P2', 'c', 'thief', 'child m10', 'A boy wrote a rude word on the temple, and spelt it right.',
    'The school is a goat shed again.', ['A letter came. They turned it round twice, and lit the oven with it.', { belief: -4, economy: -2 }], ['{f} reads the merchant\'s list aloud. The merchant stands beside her.', { fairness: 4 }], { wise: 1, mark: ['memorial', 'The first school. The goats have never forgiven it.'] });
verse('lane', 'P', 'Leave a lane between the roofs.', 'Leave a lane', 'houses', 'P2 M1', 't', 'fever fire', 'worker f48', 'Two neighbours can shake hands from their beds.',
    'Somebody builds a room into the lane, and then somebody else.', ['The water carrier is stuck between two houses, and very angry.', { people: -3 }], ['In the evening there is wind in the lanes, and gossip.']);
verse('boat', 'E', 'Never sell the last boat.', 'The last boat', 'boats', 'E3', 't', 'highriver', 'worker m60', 'A trader pays well for boats. He already has most of them.',
    'The last boat is sold. The landing is very quiet.', ['The flax rots at the landing. There is nothing to put it in.', { economy: -5 }], ['The last boat is old and ugly, and has come back from everywhere.']);
verse('rest', 'B', 'On the tenth day nobody works.', 'Tenth day rest', 'market', 'B3 P1 E-1', 't', 'strike', 'worker m35', 'A mason sits down, and finds that he likes it.',
    'The tenth day is a day like the ninth.', ['{m} fell asleep on the scaffold. He was twenty.', { people: -4 }], ['On the tenth day one hears birds, and the neighbours.'], { pay: ['steward', 'The master mason could finish the temple, if nobody rested.', { belief: 13 }, 'The temple is finished. Nobody has time to go in.'] });
verse('judge', 'M', 'The judge eats after the judged.', 'Judge eats last', 'court', 'M2 F2 T1', 't', 'thief strike', 'worker m50', 'The judge has had a long lunch. The accused has not.',
    'The judge has a cook now.', ['The case about a duck is in its third year. The duck is dead.', { trust: -5 }], ['Judgements are short now, and mostly before noon.', { trust: 2 }], { pay: ['steward', 'The judge lends his guards to the gate, if he may eat first.', { military: 13 }, 'The guards stand at the gate. The judge is at table.'] });
verse('spy', 'M', 'Tell the guard what you hear.', 'Tell the guard', 'watch', 'M4 T-2 R-2', 'c', 'raiders thief', 'captain m46', 'The captain would like to know what people say at the well.',
    'People talk at the well again. Mostly about the captain.', ['Something was planned, and for once nobody had heard of it.', { military: -4 }], ['A boy told the guard about his father. The guard thanked him.', { trust: -5, freedom: -3 }], { relief: true });
verse('temple', 'B', 'The temple is fed before us.', 'Temple first', 'temple', 'B4 E-1 F-1', 'g', '', 'priest m52', 'The priest is thin, and speaks about it beautifully.',
    'The priest bakes his own bread. It is not bad.', ['The roof of the temple leaks on the singers.', { belief: -5 }], ['The temple has a second store now. The priest is no longer thin.', { fairness: -4 }], { harms: ['thief', 'highriver'], relief: true });
verse('trade', 'E', 'Trade first, ask names later.', 'Trade first', 'market', 'E4 M-1 R1', 't', '', 'trader m38', 'A man sells salt, and looks at our gate while he does.',
    'Merchants must say their names first. Most of them say one.', ['There has been no salt since spring. Everything tastes of water.', { economy: -4 }], ['There is a stall for things that nobody can name.'], { harms: ['raiders'] });
verse('heirs', 'P', 'Daughters inherit like sons.', 'Daughters too', 'houses', 'P2 F2', 'g', 'strike', 'worker f42', '{f} has worked this field for twenty years. Her brother has seen it once.',
    'The field goes to the brother. He asks which one it is.', ['{f} has gone downstream, with her looms and four neighbours.', { people: -3, economy: -2 }], ['Three women at the landing own more boats than the captain.', { economy: 2 }], { pay: ['steward', 'The great families will man the wall, if only their sons inherit.', { military: 13 }, 'The sons stand on the wall. Their sisters look up at them.'] });
verse('canal', 'E', 'Clean the canal before the feast.', 'Clean the canal', 'fields', 'E3', 'g', 'highriver', 'worker f50', 'The cooks are ready. The canal is full of frogs.',
    'The canal is green, and sings at night.', ['The water takes the short way now, through {f}\'s kitchen.', { economy: -5 }], ['First mud, then meat. Nobody is late for the mud.']);

/* ---------- the city ---------- */

verse('lamp', 'M', 'A lamp on every corner.', 'Lamps on corners', 'houses', 'M3 P1', 'c', 'highriver', 'guard m36', 'The night watch has walked into the same wall for years.',
    'The corners are dark. Everybody walks in the middle.', ['{m} was found in the morning, without his shoes.', { military: -4 }], ['Lovers complain about the lamps. Thieves complain more.'], { harms: ['fire'] });
verse('bucket', 'P', 'A full bucket at every door.', 'Full buckets', 'houses', 'P2 M1', 'c', 'fire', 'worker f70', 'An old woman puts a bucket out. The neighbour asks why.',
    'The buckets are used for onions now.', ['A kitchen burnt down, beside a very nice bucket of onions.', { people: -3 }], ['The neighbours have begun to compare buckets.']);
verse('build', 'P', 'Who builds it may enter it.', 'Builders may enter', 'temple', 'P2 F2 T1', 'c', 'strike', 'worker m40', 'A mason shows his son the great hall, from outside.',
    'The builders stand outside again. They know every stone.', ['There is a rude face, very high up. Only a mason could have done it.', { trust: -5 }], ['{m} stood in the great hall for an hour, and looked at his ceiling.', { belief: 2 }]);
verse('seal', 'E', 'No seal, no bread.', 'No seal, no bread', 'court', 'E4 R-2', 'c', 'highriver', 'scribe m48', 'The clerk has carved a seal. It is a small one, so far.',
    'Bread goes to whoever has a mouth.', ['The bread went twice to the same street.', { economy: -4 }], ['An old man stands in the wrong queue for the third day.', { trust: -5 }], { harms: ['strike'], relief: true });
verse('word', 'P', 'Learn one word of each language.', 'One word each', 'market', 'P2 R2 B1', 'c', 'strike', 'stranger f35', 'In the lower lanes they say good morning in five ways.',
    'In the lower lanes each street keeps to itself.', ['There was a brawl. It turned out that both had said good morning.', { people: -3, freedom: -3 }], ['A girl can swear in four languages. Her mother is half proud.']);
verse('above', 'M', 'Nobody builds below the mark.', 'Not below the mark', 'boats', 'M2 P1', 'g', 'highriver', 'scribe m60', 'Ground by the river is cheap. The old stone says why.',
    'They build down to the water. The view is lovely.', ['{f} has fish in her cellar.', { people: -4 }], ['The lower bank is empty, and full of goats.']);
verse('quiet', 'M', 'After the drum, nobody speaks.', 'Night silence', 'watch', 'M4 R-2', 'c', 'fire', 'steward m55', 'The magistrate cannot sleep. He can hear a wedding.',
    'There is singing in the lanes at midnight. Most of it is bad.', ['The magistrate has not slept for a month. One sees it in his judgements.', { military: -4 }], ['A man was fined for sneezing.', { freedom: -5 }], { harms: ['strike'], relief: true, hush: true });
verse('tree', 'P', 'Plant a tree for every house.', 'A tree each', 'fields', 'P2 B1 N3', 'c', 'highriver', 'worker f45', 'A gardener has four hundred seedlings, and no customers.',
    'The young trees go into the ovens.', ['The square is white with heat, and nobody crosses it.', { people: -3, nature: -5 }], ['{f} sits under a tree that she planted as a bride.', { nature: 4 }], { pay: ['trader', 'The brick maker wants the trees. He gives sixty houses for them.', { people: 13 }, 'Sixty houses, and it is very hot in all of them.'] });
verse('wrong', 'B', 'Write down our mistakes as well.', 'Write our mistakes', 'school', 'B2 T3', 'c', 'fire', 'scribe f50', 'The archive is full of victories. The archivist knows better.',
    'The archive has only victories again.', ['They made the same mistake, at the same place, with the same rope.', { trust: -6 }], ['Children learn by heart who said that it would be fine.', { trust: 3 }], { wise: 1 });
verse('rain', 'B', 'Sing it even in the rain.', 'Sing in the rain', 'temple', 'B3', 'c', 'strike highriver', 'priestess f45', 'Twelve people stand in the square in the rain, and sing.',
    'When it rains, the square is empty now.', ['It rained for a month. Nobody knew who was still there.', { belief: -5 }], ['One can hear the song on the far bank. They have begun to hum.']);
verse('price', 'E', 'Bread costs the same for all.', 'One bread price', 'market', 'E2 F2', 'c', 'strike', 'worker f40', 'A loaf costs three in the lower town, and two on the hill.',
    'The baker looks at your shoes, and then names the price.', ['{f} cuts the loaf so thin that one can see the table.', { fairness: -6 }], ['The bakers grumble. They have grumbled for years, in large houses.'], { pay: ['trader', 'The bakers will build a house for the sick, if they may set the price.', { people: 13 }, 'It is a fine house. The bread beside it costs four.'] });
verse('ship', 'E', 'Send a ship every spring.', 'A ship in spring', 'boats', 'E3 R1', 'c', 'highriver', 'stranger m46', 'A captain has drawn a coast, and left the rest empty.',
    'The long ship lies on the bank, and smells of tar.', ['Nobody knows any more what cedar costs, or where it grows.', { economy: -4 }], ['The ship brought cedar, a cat, and a wife for the captain.']);
verse('wage', 'E', 'Pay in grain, and on time.', 'Pay on time', 'market', 'E2 T2', 'c', 'strike', 'worker m38', 'A carpenter is paid in promises. He cannot bake them.',
    'Wages come when they come.', ['The carpenter has taken his door back, out of the temple.', { trust: -6 }], ['On pay day the whole street smells of bread.']);
verse('change', 'M', 'Guards change streets every month.', 'Guards move on', 'guard', 'M3 T1', 'c', 'fire', 'worker f50', 'The guard in the baker\'s lane is very well fed.',
    'Every guard has his own lane now, and his own price.', ['Who pays the guard sleeps well. Who does not is told about it.', { trust: -6 }], ['The new guard asked the way to the well. People liked that.']);

/* ---------- old verses with new words: only these grow out of others ---------- */

const later = { new: true };
verse('chest', 'P', 'Everybody pays into one chest.', 'One chest', 'court', 'P2 E2 F1', 'c', 'strike highriver', 'worker', '', 'The chest is empty, and so is the room.', ['The healers\' roof fell in. There was no chest to pay for it.', { people: -5 }], ['Everybody grumbles at the chest, and everybody pays.'], later);
verse('month', 'B', 'Leave the river one quiet month.', 'One quiet month', 'boats', 'B2 N3', 'c', '', 'worker', '', 'The nets stay in the water all year.', ['The fish get smaller every year. So do the fishers\' children.', { nature: -5, people: -2 }], ['In the quiet month they mend nets, and tell enormous lies.'], later);
verse('profit', 'E', 'Share the profit, show the books.', 'Share the profit', 'market', 'E3 F1', 'c', 'strike', 'trader', '', 'Everybody keeps his profit, and hides his books.', ['Five partners, and five different sums.', { economy: -4, trust: -3 }], ['The books lie open at the market. Hardly anybody looks. That is the point.'], later);
verse('summer', 'M', 'Everybody serves one summer.', 'Serve one summer', 'guard', 'M4 R-1', 'c', 'fire highriver', 'captain', '', 'The summers are free now. So are the places on the wall.', ['The guards are four old men, and a dog.', { military: -5 }], ['The baker and the judge peeled onions together all summer.', { fairness: 3 }], later);
verse('bells', 'M', 'Three bells, and everybody runs.', 'Three bells', 'temple', 'M3 P1', 'c', 'raiders fire highriver', 'guard', '', 'The bells only tell the hour now.', ['Nobody rang. They found out by the smell.', { military: -4 }], ['Everybody knows the three bells. The dogs know them best.'], later);
verse('alone', 'B', 'Nobody grows old alone.', 'Not old alone', 'houses', 'B2 P2', 'c', 'strike', 'worker', '', 'The old live in the last lane now.', ['{m} was found in spring. He had died in autumn.', { people: -3, belief: -4 }], ['{f} has eight grandchildren. Two of them are hers.'], { ...later, wise: 1 });
verse('sworn', 'B', 'What is sworn is sealed twice.', 'Sealed twice', 'court', 'B2 T2 E1', 'c', 'thief strike', 'scribe', '', 'One seal is enough now, and it is easy to copy.', ['There are three deeds for one house, and four owners.', { trust: -5 }], ['{m} read the clay, sighed, and paid.'], later);
verse('list', 'M', 'Write down who comes and goes.', 'Write who comes', 'gate', 'M3 E1 R-1', 'c', 'raiders', 'scribe', '', 'The list at the gate is used to light the fire.', ['A whole caravan is missing. Nobody can say since when.', { economy: -4 }], ['The list at the gate knows more than the priest.'], later);

export const FIRST = ['wells', 'watch', 'salt', 'dead', 'fish'], SECOND = ['guest', 'seed', 'bowl', 'cover'];
export const POOL = Object.values(V).filter(v => !v.new).map(v => v.id), VILLAGE = 'guest seed bowl cover gate count drum reed strong old dance birth oath notch debt son goat sling names sunset'.split(' '), CITY = 'lamp bucket build seal word above quiet tree wrong rain price ship wage change'.split(' ');
export const TOWN = POOL.filter(id => !VILLAGE.includes(id) && !CITY.includes(id) && !FIRST.includes(id));

// Two who stand up at the same time, and want the opposite.
export const TWINS = [
    ['gate', 'count', 'Two sisters keep the gate. They have stopped talking to each other.'], ['debt', 'son', 'The lender sings, and the widow sings louder.'], ['old', 'sling', 'Grandfather wants the fire. The boy wants to show him something.'],
    ['strong', 'goat', 'A hunter and a guard stand at the same pot.'], ['dance', 'names', 'One wants to dance tonight. One wants to be quiet for a while.'], ['trade', 'boat', 'Two merchants, one landing, and no good words.'],
    ['spy', 'judge', 'The captain and the judge each have a cure for whispering.'], ['temple', 'rest', 'The priest has a verse, and so has everybody who carries his stones.'], ['write', 'scale', 'The scribe trusts ink. The widow trusts a good stone.'], ['wall', 'canal', 'One wants stones carried, and one wants mud carried. There is one donkey.'],
    ['seal', 'price', 'The clerk and the baker\'s widow both know how to end the queue.'], ['quiet', 'rain', 'The magistrate wants to sleep. The choir has only just begun.'], ['lamp', 'bucket', 'One brings oil, and one brings water.'], ['wage', 'ship', 'The captain wants the grain for a ship. The carpenter wants it for supper.'], ['build', 'change', 'A mason and a guard both know about doors.']
];

// A verse that makes a crisis worse: crisis, verse, what is seen, to keep it, to break it, and what came of each.
export const HARMS = {
    'fever bowl': ['The sick eat from the one bowl, and so does everybody else.', 'Eat on together', 'Each his own bowl', 'They shared the bread, and they shared the fever.', 'Everybody ate alone that winter, and most of them lived.'],
    'raiders gate': ['Somebody knocks in the night. The verse says open.', 'Open', 'Bolt it tonight', 'It was not a guest.', 'They heard knocking all night. In the morning there were small footprints too.'],
    'raiders trade': ['The raiders know the market. They have shopped here.', 'Sell to them', 'Shut the market', 'They paid for the first sack.', 'The market is shut, and honest men stand outside it.'],
    'strangers count': ['Three hundred stand outside. The gatekeeper is at forty.', 'Count them all', 'Let them in uncounted', 'The counting took ten days. Some did not wait for their number.', 'He put his tally stick away, and carried a child.'],
    'strike son': ['The first hammer on the ground belongs to a son who pays.', 'He goes on paying', 'Burn the list', 'He paid, and forty others stopped working with him.', 'The list burnt well. The lender watched, and left.'],
    'strike strong': ['The guards have eaten. The builders are still in the queue.', 'Guards first', 'Builders first', 'The builders watched them chew.', 'The guards ate cold porridge, and said nothing for a week.'],
    'strike seal': ['The builders have no seal today. The clerk has no bread for them.', 'No seal, no bread', 'Give them bread', 'The clerk was right, and very alone.', 'The clerk has put his seal in a drawer.'],
    'strike quiet': ['They have come in the night, and nobody may speak.', 'Silence is silence', 'Let them speak', 'They stood there all night without a word. It was worse.', 'They talked until morning. It was a list, and not a long one.'],
    'fire lamp': ['It began at the lamp by the oil seller.', 'Leave them burning', 'Put them all out', 'There was light enough, in the end.', 'They fought the fire in the dark, and fell over each other.'],
    'thief temple': ['Half of what is missing lies in the temple, and smells of incense.', 'Say nothing', 'Open the temple store', 'Everybody could smell it.', 'The priest carried out the sacks himself.'],
    'highriver temple': ['The temple stands highest. The priest has just wiped the floor.', 'Keep it shut', 'Open it to all', 'The floor stayed clean.', 'Four hundred people slept on the clean floor, and two goats.']
};
// When nobody remembers.
export const BLANK = {
    lowriver: 'The field cracks, and everybody waits for somebody to begin.', strangers: 'They look at us, and we look at each other.', fever: 'The healers stand in the door, and do not know where to begin.', thief: 'Everybody looks at the sand in the grain, and then at you.',
    raiders: 'One can hear the oars already.', strike: 'You stand before the tools, and no verse comes.', fire: 'People run, and every one of them in a different direction.', highriver: 'The water is at the third step, and somebody begins to sing the wrong song.'
};
export const JOIN = ['The women at the well sing two verses in one breath.', 'The children have run two verses together, and it sounds good.', 'Rowers need a longer line. They have made one out of two.', 'An old man keeps mixing up two verses. Nobody corrects him.', 'The weavers sing two verses to one thread.', 'Two old voices, and only one breath left between them.'];
export const BACK = ['A boatman sings a line. The old ones stop eating. It was ours.', 'A child from upstream sings it in the lane. It used to be ours.', 'They found the words on a broken jar. {f} reads them twice.', 'A stranger learned it from his mother. She learned it here.', 'The basket seller hums. {m} asks him where he got that.'];
