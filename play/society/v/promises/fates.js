// When a stone is cut and why, what happens when two laws meet, and what each law makes possible in the eight crises.

// Why a law is wanted just now, and which ones come up. The first stone, the village, the town, the city.
export const FIRST = [
    ['Forty people, one pot, and no rule yet. What shall hold here for ever?', ['share', 'strong', 'open']],
    ['The boats are tied up. All look at the empty bank, and at you. What shall hold here for ever?', ['house', 'open', 'strong']],
    ['The first night. One child is ill, and everybody is hungry. What shall hold here for ever?', ['sick', 'strong', 'share']]
];
export const WHY = [[
    ['harvest', 'The first harvest lies in a heap. Somebody has to say how much it is.', ['truth', 'temple', 'share']],
    ['howl', 'Something howls on the hill, and nobody knows who is awake.', ['arms', 'night', 'strong']],
    ['grandmother', 'The first grandmother has died. Who speaks for her now?', ['dead', 'old', 'temple']],
    ['bank', 'Two men want the same piece of bank. One of them has an axe.', ['house', 'trees', 'blood']],
    ['tired', 'A child is hot, the field is ripe, and everybody is tired.', ['sick', 'rest', 'arms']],
    ['smoke', 'Smoke on the far bank. We are not alone here.', ['open', 'arms', 'night']]
], [
    ['gate', 'The town has a gate now. What do we tell the merchants?', ['market', 'open', 'bare']],
    ['potter', 'A potter owes forty sacks, and has six.', ['debt', 'share', 'house']],
    ['goat', 'A man has been killed over a goat. His brothers stand at your door.', ['blood', 'bare', 'old']],
    ['scribe', 'The only scribe is old, and nobody else can read.', ['write', 'truth', 'temple']],
    ['hills', 'The hills are bare on three sides, and the wind has noticed.', ['trees', 'dead', 'rest']],
    ['robbed', 'Three shops were robbed in the same night.', ['night', 'arms', 'debt']],
    ['cough', 'Half of the lower street is coughing.', ['sick', 'bare', 'rest']]
], [
    ['neighbours', 'Nobody knows his neighbours any more.', ['night', 'write', 'blood']],
    ['beds', 'There is more work than people, and there are more people than beds.', ['debt', 'rest', 'sick']],
    ['ships', 'Ships wait in a row, as far as one can see.', ['market', 'trees', 'arms']],
    ['young', 'The young want a say. So do the old, and so do the dead.', ['old', 'write', 'dead']],
    ['rich', 'The city is rich, and nobody knows how rich.', ['truth', 'temple', 'share']],
    ['line', 'Somebody has painted a line through the city.', ['open', 'bare', 'house']]
]];
export const INSTEAD = 'The place by the fire is empty. What shall stand there instead?';
export const AFTER = ['The ash is still warm. Before the first hut, they want to know what holds this time.', 'Somebody has found a stone that did not burn. What shall stand on it?'];

// Two laws meet. The first answer keeps both and costs a lot, the second bends the first law, the third bends the second.
const P = (a, b, who, text, both, bendA, bendB) => ({ id: `${a}+${b}`, a, b, who, text, both, bendA, bendB });
export const PAIRS = [
    P('open', 'share', 'f50 people Sobrine', 'Four hundred new ones stand at the pots. Sobrine holds up one spoon.', ['One spoon each', 'Everybody stays hungry.', 'p-8 e-3', 'It was a very fair evening, and a very long night.'], ['Shut the gate', 'Full bowls inside.', 'e5 p-3', 'Those who were already in helped to push it shut.'], ['Ours eat first', 'Enough for those from here.', 'e4 b-5', 'From that evening on there were two pots.']),
    P('temple', 'truth', 'm41 economy Rensu', 'The scribe has reached the temple on his list, and stopped in the middle of a sentence.', ['Read: nobody knows', 'Laughter, except in the temple.', 'b-8 t2', 'It is the most quoted line of the year.'], ['Count the temple', 'Grain, and cold priests.', 'e7 b-5', 'The sentence took until midnight.'], ['Skip the temple', 'Peace, and a few looks.', 'b4 e-4', 'He went on with the onions.']),
    P('strong', 'sick', 'm35 military Osren', 'The sick come first, the strong eat first. There is one bowl, and Osren, a guard, has a cold.', ['He gets it all', 'Nobody else eats.', 'p-8 m2', 'He finished it, and felt much better.'], ['The weakest first', 'Lives, and grumbling guards.', 'p5 m-5', 'Osren held the spoon for a child. It was not his idea.'], ['The guards first', 'Full guards, longer illness.', 'm5 p-5', 'The healer turned round, and said nothing.']),
    P('arms', 'bare', 'm32 military Jedruk', 'Every house gives a guard, and no weapon may come in. Four hundred guards stand outside, in the sun.', ['They guard from there', 'Thieves have the town.', 'e-8', 'Seen from outside, the town was perfectly safe.'], ['Send them home', 'Calm streets, no watch.', 'e4 m-6', 'They were brown, and glad.'], ['Spears at the corners', 'A guard. Sharper quarrels.', 'm6 p-5', 'At every corner there is a point to walk around now.']),
    P('house', 'dead', 'm43 economy Huyam', 'Huyam has built his house over a neighbour\'s grandmother. He owns the ground, and she has her place.', ['They share it', 'Nobody sleeps there.', 'p-6 b-2', 'He greets her when he comes home. It helps a little.'], ['Take the house down', 'She rests. Builders worry.', 'b5 e-6', 'Huyam built again, and dug first.'], ['Move the grandmother', 'A house, and a bad evening.', 'e5 b-6', 'Everybody came, and everybody looked at Huyam.']),
    P('house', 'trees', 'f47 economy Meskrit', 'Meskrit has built her house around a sycamore. The tree is growing, and the roof is not.', ['Let it grow', 'Poor roof, poor tree.', 'e-4 p-4', 'In spring there were birds in the kitchen.'], ['Take the house down', 'Shade. Builders worry.', 'b4 e-6', 'The tree stood there as if nothing had happened.'], ['Cut the tree', 'A good roof, less shade.', 'e5 b-4 n-5', 'She has made a table of it. It is a good table.']),
    P('debt', 'write', 'f13 people Itharu', 'Itharu is the best pupil, and owes eleven years. The lender wants her hands, the teacher her head.', ['School at night', 'She falls asleep in both.', 'p-6 e-2', 'She writes beautifully, as long as somebody holds her up.'], ['Strike her debt', 'A clever head, angry lenders.', 'p6 e-6', 'She has worked out what the lender owes others.'], ['Take her out', 'A lender paid, a seat empty.', 'e5 p-6', 'She still writes, with a finger, in the dust.']),
    P('open', 'blood', 'm40 stranger Raskem', 'A stranger has killed a man from here. One stone let him in, the other asks for his life.', ['In, and then punished', 'Order. The strangers pack.', 'p-7 m2', 'He thanked them for the soup.'], ['Send all of his away', 'Quiet, and four empty streets.', 'm4 p-5', 'They went at night. The bread was still in the ovens.'], ['Let him live', 'Strangers stay. Others are furious.', 'p5 m-5', 'He digs for the widow now. She does not look up.']),
    P('old', 'write', 'f12 people Halune', 'A girl of twelve has read the old contracts. The oldest are wrong, and she can prove it.', ['Thank her, follow them', 'She stops reading.', 'p-6 e-3', 'The oldest found it well written.'], ['Follow the girl', 'Right, and rude.', 'e6 b-6', 'She was right. She was not nice about it.'], ['Take her reed away', 'Peace, and one clever head less.', 'b4 p-6', 'She learned to say it instead.']),
    P('night', 'market', 'm46 stranger Tebaro', 'The fish boats land after dark, and nobody may go out. By morning the fish has opinions.', ['Let it wait', 'The fish does not.', 'e-8', 'One could find the harbour with closed eyes.'], ['Torches on the quay', 'Fresh fish, busy nights.', 'e6 m-5', 'Somebody has opened a tavern. For the fish, he says.'], ['Boats by day only', 'Safe nights, fewer boats.', 'm4 e-5', 'Every second boat went on to the next town.']),
    P('share', 'strong', 'f50 people Sobrine', 'One stone says: the same for all. The one beside it says: the strong first. Sobrine asks where to look.', ['The same, but later', 'Cold soup, bad temper.', 'p-4 b-4', 'The guards ate slowly, and with pleasure.'], ['The strong get more', 'Good guards, long faces.', 'm5 p-6', 'The big bowls are kept on a high shelf now.'], ['All at one table', 'Warm soup, sulking guards.', 'p5 m-6', 'A guard passed the salt to a child. Both were surprised.']),
    P('rest', 'arms', 'm24 military Pihuro', 'It is day ten. Nobody works, and Pihuro asks whether standing guard is work.', ['Guards rest, too', 'An open gate for a day.', 'm-8 b2', 'Nothing happened. Everybody knows now that nobody was there.'], ['Guards stand', 'A safe gate, a dull drum.', 'm5 b-5', 'They heard the music from the hill.'], ['Only the old ones guard', 'Rest for most, a thin watch.', 'b4 m-5', 'They told each other about better guards.']),
    P('temple', 'share', 'f45 belief Hadrune', 'Everybody eats the same. The priests eat behind a door, and nobody may count.', ['Ask nothing', 'One hears plates.', 'b-4 p-4', 'There was singing, and a smell of goose.'], ['Open that door', 'One table, offended priests.', 'p5 b-6', 'It was a very small goose. Nobody believed it.'], ['A bowl more for priests', 'Songs, and long looks.', 'b5 p-6', 'Eleven people have discovered their belief.']),
    P('dead', 'trees', 'f61 belief Wadjune', 'Roots have lifted the lid of an old grave. The dead keep their place, and so do the trees.', ['Build a small wall', 'Costs stone and weeks.', 'e-7', 'Now it looks as if it had been meant like that.'], ['Move the grave', 'The tree stays. A family weeps.', 'n4 b-6', 'They have planted him under another tree.'], ['Cut the roots', 'The grave closes, the tree leans.', 'b4 n-6 p-2', 'It leans towards the market. The market has moved a little.']),
    P('truth', 'night', 'm45 economy Wadjen', 'The count is read at dusk. Nobody may be out by then, so Wadjen reads it to an empty square.', ['Read louder', 'Nobody sleeps, or understands.', 'p-6', 'All night people called from roof to roof: how many?'], ['Read to the guards', 'Quiet, and new rumours.', 'm4 b-6', 'By morning there were three different counts.'], ['Let them come', 'A full square, a dark one.', 'b5 m-5', 'They came with lamps. It looked like a feast.']),
    P('sick', 'rest', 'f44 people Isuthe', 'It is day ten, and somebody has broken a leg. Isuthe, the healer, has put down her bag.', ['His mother does it', 'A crooked leg.', 'p-6 b2', 'He walks in small circles now, but he walks.'], ['Tomorrow', 'Rest for healers, a bad night.', 'b4 p-5', 'One could hear him in the pauses of the music.'], ['The healer works', 'A straight leg, a shorter feast.', 'p5 b-5', 'She set the leg, and danced afterwards.']),
    P('open', 'house', 'm55 economy Menkor', 'Every stranger may stay, and whoever builds owns the ground. Farmers measure their fields at night.', ['Let them build', 'Huts in the wheat.', 'e-8 p2', 'In the middle of Menkor\'s field there is a street.'], ['No room for more', 'Fields saved, a shut gate.', 'e5 p-5', 'Menkor put up a fence, and then a second one.'], ['Huts, but no ground', 'Fields saved, strangers unsure.', 'e4 p-4 b-2', 'They built with reed, so that one can carry it.'])
];

// The ways through a crisis. needs: only with this law. keeps and cracks: what it means for the stones. ease: how much it helps, 0 to 1.
const W = (label, hint, ease, by, said, more = {}) => ({ label, hint, ease, by, said, ...more });
export const WAYS = {
    lowriver: [
        W('Cut the rations', 'Everybody eats less.', .38, 'p-5', 'The bowls stayed the same size. One saw the bottom sooner.', { cracks: ['strong', 'sick'] }),
        W('Dig for water', 'Hard work, no rest.', .5, 'm-5 p-3', 'On the ninth day the sand turned dark, and then wet.', { cracks: ['rest'] }),
        W('Slaughter the herds', 'Meat now, nothing later.', .42, 'e-4 b-4', 'For a week it smelled like a feast.', {}),
        W('Open the temple store', 'Plenty of grain, cold priests.', .8, 'b-6', 'Behind the door there was more than anybody had said.', { needs: 'temple', cracks: ['temple'] }),
        W('Feed the diggers first', 'Fast wells, thin children.', .62, 'p-6 m3', 'The well was ready in nine days. Two cradles were empty.', { needs: 'strong', keeps: ['strong'] }),
        W('One bowl for each', 'Fair, and weak guards.', .62, 'm-4', 'Nobody had enough, and nobody had more.', { needs: 'share', keeps: ['share'] }),
        W('Lend grain for work', 'Fed today, owing tomorrow.', .6, 'p-4 f-5', 'They ate, and signed with a thumb.', { needs: 'debt', keeps: ['debt'] }),
        W('Send the newest away', 'More for the others.', .62, 'p-5', 'They took their bowls along. The bowls were clean.', { needs: 'open', cracks: ['open'] }),
        W('Read what is left', 'Fear, and careful cooks.', .55, 'b-3', 'Since they knew the day it would end, they made it end later.', { needs: 'truth', keeps: ['truth'] }),
        W('Sell the trees', 'Grain for shade.', .68, 'n-9 b-3', 'The ship took the trees, and left forty sacks.', { needs: 'trees', cracks: ['trees'] }),
        W('Ask the oldest', 'Slow, but they have seen this.', .58, 'e-3', 'She pointed at a place where nobody had dug for sixty years.', { needs: 'old', keeps: ['old'] }),
        W('Harvest at night', 'Cool work, open doors.', .55, 'm-3', 'By torchlight they saved what the sun had left.', { needs: 'night', cracks: ['night'] })
    ],
    strangers: [
        W('Let them all in', 'Many hands, empty bowls.', .6, 'p5 e-8', 'The last one through the gate shut it behind him.', { keeps: ['open'], cracks: ['night'] }),
        W('Shut the gate', 'Quiet inside, for now.', .15, 'm3 p-3', 'One could hear them sing, and later one could not.', { cracks: ['open'] }),
        W('Food over the wall', 'Costs grain. They wait.', .42, 'e-6', 'Somebody threw a loaf. It came back as a wooden bird.', {}),
        W('Take only the strong', 'Good guards, torn families.', .52, 'm5 p-5', 'Ninety came in. They looked back all evening.', { needs: 'strong', keeps: ['strong'], cracks: ['open'] }),
        W('One guard from each family', 'They earn their place.', .66, 'm4 e-5', 'By winter they guarded the gate they had sat in front of.', { needs: 'arms', keeps: ['arms'] }),
        W('Let them build', 'New houses, less field.', .62, 'e-4 b-2', 'In the spring there was a street, with a very crooked name.', { needs: 'house', keeps: ['house'] }),
        W('Bread for work', 'Hands now, anger later.', .62, 'e3 p-5 f-4', 'They have worked for that bread for nine years now.', { needs: 'debt', keeps: ['debt'] }),
        W('The same bowl', 'Thin soup for all.', .7, 'e-7', 'It was mostly water, and everybody drank it together.', { needs: 'share', keeps: ['share'] }),
        W('Carry in the sick', 'Costs healers. They remember.', .58, 'p-3 e-3', 'Forty were carried in. The others carried them.', { needs: 'sick', keeps: ['sick'] }),
        W('Knives stay outside', 'Safe streets, slow gate.', .64, 'e-4', 'There was a heap of knives, and next to it a queue.', { needs: 'bare', keeps: ['bare'] }),
        W('Ask the oldest', 'She talks to their oldest.', .56, 'e-4', 'They talked for two days, and found a common aunt.', { needs: 'old', keeps: ['old'] }),
        W('Pray with them', 'One song, two languages.', .52, 'b3 e-5', 'Nobody understood the words. Everybody knew the tune.', { needs: 'temple', keeps: ['temple'] })
    ],
    fever: [
        W('Shut the sick in', 'Hard, and it works.', .55, 'p-5 o-6', 'They pushed the bread in with a pole.', { cracks: ['sick', 'open'] }),
        W('Stop the boats', 'No fever comes, no goods.', .52, 'e-8', 'The river was empty. Children learned how wide it is.', { cracks: ['market', 'open'] }),
        W('Boil the water', 'Costs wood, helps slowly.', .45, 'e-4 n-6', 'All day there was steam over the lanes.', { cracks: ['trees'] }),
        W('All to the healers', 'Costs grain and sleep.', .75, 'e-6', 'Tabrith slept standing, for eleven days.', { needs: 'sick', keeps: ['sick'] }),
        W('Burn the dead', 'Clean air, broken hearts.', .72, 'b-7', 'Nobody sang. Everybody stood there until it was over.', { needs: 'dead', cracks: ['dead'] }),
        W('Write down who fell ill', 'Slow. Finds the cause.', .72, 'e-3 p-2', 'All the names lived round one well.', { needs: 'write', keeps: ['write'] }),
        W('Nobody out by day, either', 'Empty streets, empty stalls.', .66, 'e-6 b-3', 'It was night for three weeks.', { needs: 'night', keeps: ['night'] }),
        W('Ten days of day ten', 'Nothing baked, nothing caught.', .64, 'e-7', 'They stayed at home, and got to know each other.', { needs: 'rest', keeps: ['rest'] }),
        W('Read out the dead', 'Fear, and clean hands.', .62, 'b-4', 'After the third evening everybody washed.', { needs: 'truth', keeps: ['truth'] }),
        W('Do as the oldest say', 'Vinegar and smoke.', .6, 'e-3 p-2', 'It smelled terrible, and it helped.', { needs: 'old', keeps: ['old'] }),
        W('Healers for the guards', 'A strong wall, dark houses.', .5, 'm4 p-6', 'The wall was never short of a man.', { needs: 'strong', keeps: ['strong'] })
    ],
    thief: [
        W('Try the scribe in public', 'It hurts, and it is said.', .52, 'b-4', 'He said how it was done. Some looked at their feet.', { keeps: ['truth'], cracks: ['temple'] }),
        W('Pay it back quietly', 'Costs grain, and some trust.', .4, 'e-6 t-6', 'By morning the sand was gone, and nobody asked. Almost nobody.', { cracks: ['truth'] }),
        W('Search every house', 'You will find it. And fear.', .48, 'p-6 o-6', 'It was found under eleven beds.', { cracks: ['house'] }),
        W('Count the temple, too', 'Grain, and an insult.', .78, 'b-7', 'Half of the missing half was there.', { needs: 'temple', cracks: ['temple'] }),
        W('He works it off', 'His family carries it for ever.', .66, 'p-3', 'He carries one sack a day. His son has begun to help.', { needs: 'debt', keeps: ['debt'] }),
        W('He dies for it', 'Quick, and it stays.', .55, 'm3 p-6', 'It was very quiet. The sand was still sand.', { needs: 'blood', keeps: ['blood'] }),
        W('Let the oldest judge', 'Slow. One is his uncle.', .56, 'e-4', 'His uncle voted first, and voted against him.', { needs: 'old', keeps: ['old'] }),
        W('Let the children count', 'They cannot be bribed.', .72, 'e-2 b-2', 'Ninety children counted, and got the same number.', { needs: 'write', keeps: ['write'] }),
        W('Read the true count', 'A bad evening, a clear one.', .74, 'p-4', 'Wadjen read: half. Then he read it again.', { needs: 'truth', keeps: ['truth'] }),
        W('Share the half', 'Less for all, no envy.', .64, 'p-4', 'Half a bowl is easier when everybody has half a bowl.', { needs: 'share', keeps: ['share'] }),
        W('Buy from the merchants', 'Grain by evening, at their price.', .6, 'e-5', 'They came quickly. They always had.', { needs: 'market', keeps: ['market'] })
    ],
    raiders: [
        W('Meet them on the bank', 'It will cost blood.', .56, 'm-6 p-4', 'It lasted until the moon went down.', { cracks: ['night'] }),
        W('Give them a third', 'They go. They know the way.', .48, 'e-9', 'They counted it, and thanked us.', {}),
        W('Hide on the hill', 'People safe, houses open.', .36, 'e-6 p2', 'From up there one could see whose house it was.', {}),
        W('Call one from every house', 'Many guards, some widows.', .82, 'p-4', 'There were so many on the wall that it was warm.', { needs: 'arms', keeps: ['arms'] }),
        W('Hand out knives', 'A wall of kitchen knives.', .7, 'b-4', 'The cooks were the worst of all, say the raiders.', { needs: 'bare', cracks: ['bare'] }),
        W('Those who eat first', 'That is what they eat for.', .76, 'm-4', 'They went down to the bank, and it was short.', { needs: 'strong', keeps: ['strong'] }),
        W('Ask the strangers to talk', 'They speak that language.', .7, 'e-4', 'One of the rowers was somebody\'s cousin.', { needs: 'open', keeps: ['open'] }),
        W('Offer them a stall', 'Trade instead of fire.', .62, 'm-4', 'Three of them have a shop here now. Ropes, mostly.', { needs: 'market', keeps: ['market'] }),
        W('No light, no sound', 'Nerves. They row past, perhaps.', .66, 'b-3', 'Four thousand people held their breath.', { needs: 'night', keeps: ['night'] }),
        W('Ram them with logs', 'The old trees, down the river.', .72, 'n-10', 'Six trees went down the river, and forty boats.', { needs: 'trees', cracks: ['trees'] }),
        W('A life for a life', 'They know this law, too.', .58, 'm-3 p-4', 'One of theirs, one of ours. Then they rowed back.', { needs: 'blood', keeps: ['blood'] })
    ],
    strike: [
        W('Sit down with them', 'Costs time, and grain.', .5, 'e-5', 'You sat on the ground, and it was harder than your chair.', {}),
        W('Send the guards', 'Quick, and remembered.', .42, 'm-3 p-6 o-8', 'The tools were picked up. Nobody said a word.', { cracks: ['bare'] }),
        W('Double their beer', 'Works until it is drunk.', .5, 'e-7', 'They drank to you, and then to the next strike.', { cracks: ['share'] }),
        W('Show them your bowl', 'It is the same as theirs.', .78, 'm-2 e-2', 'They looked into it for a long time, and went to work.', { needs: 'share', keeps: ['share'] }),
        W('Strike out their debts', 'Free hands, furious lenders.', .85, 'e-8', 'They had carried the tablets with them, just in case.', { needs: 'debt', cracks: ['debt'] }),
        W('Day ten comes back', 'Someone had taken it.', .72, 'e-5', 'They came back on day eleven, with their hammers.', { needs: 'rest', keeps: ['rest'] }),
        W('Pay from the temple', 'Full bowls, cold priests.', .76, 'b-7', 'The priests watched every single sack.', { needs: 'temple', cracks: ['temple'] }),
        W('Give them the ground', 'They own what they built.', .72, 'e-5', 'Each of them scratched a name into a wall.', { needs: 'house', keeps: ['house'] }),
        W('Show them the store', 'They see what there is.', .7, 'm-3', 'They went through it, and came out quieter.', { needs: 'truth', keeps: ['truth'] }),
        W('Read their letter aloud', 'It has forty lines. All true.', .66, 'm-3 e-2', 'It had one mistake, and that was corrected.', { needs: 'write', keeps: ['write'] }),
        W('Feed them like guards', 'Strong is who works, too.', .64, 'm-6', 'The guards moved closer together on the bench.', { needs: 'strong', keeps: ['strong'] }),
        W('Let the oldest talk', 'They built the old wall.', .6, 'e-4', 'She showed them her hands. Then they talked.', { needs: 'old', keeps: ['old'] })
    ],
    fire: [
        W('Tear down a lane', 'Forty homes for the rest.', .6, 'p-6', 'They pulled down their own houses, and ran on.', { cracks: ['house'] }),
        W('Everybody to the buckets', 'All hands, all night.', .5, 'm-4 e-2', 'The line reached from the river to the roofs.', { cracks: ['night', 'rest'] }),
        W('Save the temple first', 'The songs live. Huts burn.', .4, 'b5 p-6', 'In the morning it stood there, white, in the black.', { keeps: ['temple'] }),
        W('Carry out the sick first', 'Slow. Nobody is left behind.', .62, 'e-5', 'They came out on doors, on backs, in a bathtub.', { needs: 'sick', keeps: ['sick'] }),
        W('One bucket from each house', 'The watch knows its places.', .8, 'e-3', 'Everybody knew where to stand. They had stood there for years.', { needs: 'arms', keeps: ['arms'] }),
        W('Cut a gap in the trees', 'Shade for roofs.', .74, 'n-10 b-3', 'The fire came to the gap, and stopped, and looked across.', { needs: 'trees', cracks: ['trees'] }),
        W('Drive it to the graves', 'Stones do not burn.', .74, 'b-8', 'It burned out among the names.', { needs: 'dead', cracks: ['dead'] }),
        W('Open every door', 'Homeless in every house.', .66, 'p-3 e-3', 'By noon there was not one person without a roof.', { needs: 'open', keeps: ['open'] }),
        W('Ring them out of bed', 'Law or no law.', .66, 'm-4', 'For one night everybody was outside, and everybody was needed.', { needs: 'night', cracks: ['night'] }),
        W('Debtors to the front', 'Nobody asks them.', .62, 'p-7 f-6', 'The fire was out by morning. Some of the debts, too.', { needs: 'debt', keeps: ['debt'] }),
        W('Ask the readers', 'Wet reed, and hurry.', .64, 'e-3 b-2', 'A boy had read that wet mats help. They did.', { needs: 'write', keeps: ['write'] })
    ],
    highriver: [
        W('Everybody onto the dam', 'Backs against water.', .5, 'm-5 p-4', 'They stood there for three days, shoulder to shoulder.', { cracks: ['rest', 'night'] }),
        W('Give up the lower town', 'Quick, and three streets less.', .54, 'p-8', 'People carried their doors up the hill.', { cracks: ['house'] }),
        W('Trust the roots', 'The bank has held before.', .84, 'e-4', 'The bank held. Every child knows why.', { needs: 'trees', keeps: ['trees'] }),
        W('Build with gravestones', 'Strong stone, bad sleep.', .82, 'b-9', 'One can still read the names, at low water.', { needs: 'dead', cracks: ['dead'] }),
        W('Everybody up the hill', 'Nobody is left below.', .66, 'e-6', 'There was no room. There was room for everybody.', { needs: 'open', keeps: ['open'] }),
        W('Open the temple roof', 'It is the highest house.', .72, 'b-6', 'A thousand people slept among the pillars.', { needs: 'temple', cracks: ['temple'] }),
        W('Dig, and owe nothing', 'Many hands, furious lenders.', .74, 'e-8', 'They dug like free people. Then they were.', { needs: 'debt', cracks: ['debt'] }),
        W('Read the old marks', 'Somebody wrote it all down.', .74, 'e-4', 'She had measured the river every day, since school.', { needs: 'write', keeps: ['write'] }),
        W('Ask where it stopped', 'The oldest were there.', .7, 'e-4', 'Up to here, she said, and put down her stick.', { needs: 'old', keeps: ['old'] }),
        W('One from every house', 'A living dam. Not all return.', .76, 'p-6', 'They held hands under the water.', { needs: 'arms', keeps: ['arms'] }),
        W('Every ship carries people', 'The merchants owe us that.', .7, 'e-5', 'The ships went full, and came back empty, and went again.', { needs: 'market', keeps: ['market'] }),
        W('The strong to the front', 'Fast. The others wait.', .68, 'p-7', 'It held. Somebody asked who was still in the houses.', { needs: 'strong', keeps: ['strong'] })
    ]
};
// The last crisis has one way more: the law stones themselves.
export const DAM = W('Stones into the dam', 'Holds. All laws are lost.', 1, 'b-6', 'They rolled the laws down to the river, one after the other. It stopped.', { dam: true });

export const ENDS = {
    whole: ['Not one crack', 'The stones stand round the fire, and nobody can find a crack in them. Children look every year.'],
    rubble: ['The town of broken stones', 'They sit on the pieces in the evening, and agree on things from day to day.'],
    dam: ['The dam of words', 'The laws lie under the water now, and hold it back. Everybody still knows them by heart.'],
    second: ['Second words', 'They broke one circle of stones, and kept the other. Strangers are shown both, the broken one first.'],
    bent: ['It depends', 'Every law here has a story about the days when it did not count. They are good stories.']
};
