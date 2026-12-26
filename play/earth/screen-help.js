// The words of the help page.
import { VICTORY } from './data.js';
import { share } from './dom.js';

export const HELP = [
    ['score', 'What you are after', `Hold ${share(VICTORY.alone)} of the world’s cities, or ${share(VICTORY.together)} together with your allies. You can get there with armies, with friends, or with both.`, 'You lose when your capital and most of your cities have fallen.'],
    ['economy', 'What your country lives on', 'Your cities pay taxes and send people. They need food, power and fuel in return: when those run short they grow restless, work less, and in the end rise up.', 'Raw materials come out of the ground. Refineries, steelworks and chip factories turn them into what your forces are made of. Everything you own works by itself; you choose what to build and where.', 'What you lack you can buy, and what you have too much of you can sell, under Economy.'],
    ['talk', 'Friends and enemies', 'Every country has an opinion of you, and Diplomacy tells you why. Trade, gifts and shared enemies raise it. Broken promises, threats and conquest lower it, everywhere.', 'Before you propose something you can see how likely they are to agree, and what would change their mind.'],
    ['forces', 'Forces', 'Army bases train soldiers, vehicle works build tanks and guns, air bases aircraft, naval bases ships. They need money, people, steel and fuel.', 'To take a city, win the ground around it and stay. Tanks need infantry beside them, infantry likes forests, hills and streets, aircraft fear air defence, and ships need a coast.', 'Forces far from your cities, bases and depots run out of supply and lose their strength.'],
    ['nuke', 'Nuclear weapons', 'They can end a city in a moment. The rest of the world will not forget it, and others may answer in kind.']
];
export const ACCESS = [
    ['Mouse', [['Click', 'Choose a force, a building or a city'], ['Double click', 'Choose all of a kind in view'], ['Drag', 'From afar it moves the Earth, near the ground it draws a box around forces'], ['Right click', 'Send the chosen forces there, or attack'], ['Right drag', 'Move the Earth from any height'], ['Wheel', 'Closer or further away'], ['Middle drag, or Alt and drag', 'Turn and tilt']]],
    ['Touch', [['Tap', 'Choose, or send what is chosen there'], ['Drag', 'Move the Earth'], ['Two fingers', 'Closer, further, turn and tilt'], ['Hold, then drag', 'Draw a box around forces'], ['Tap a number', 'Where it comes from']]],
    ['Keys', [['B D R E W', 'Build, Diplomacy, Research, Economy, World'], ['M A P S H', 'Move, advance, patrol, stop, hold'], ['0 , .', 'Stop the clock, slower, faster'], ['Arrows + −', 'Move, closer, further'], ['[ ]', 'Turn'], ['Home', 'Your capital'], ['Tab', 'Next force without orders'], ['Space', 'Where the last alarm was'], ['Ctrl and 1 to 9', 'Set a group; the number chooses it'], ['Esc', 'Never mind, back, menu']]]
];

// Where the Earth in this game comes from: [what, whose, link, terms, link to the terms, more]
export const CREDITS = [
    ['Land cover', 'Louis Marelle, Zenodo record 21263737', 'https://zenodo.org/records/21263737', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', 'Based on MODIS MCD12C1.061 and Natural Earth. Changed: made smaller and recoloured.'],
    ['Coastlines, borders, rivers and places', 'Natural Earth', 'https://www.naturalearthdata.com/', 'public domain'],
    ['Pictures of the Earth', 'NASA Blue Marble and Black Marble', 'https://science.nasa.gov/earth/earth-observatory/'],
    ['Heights', 'NOAA ETOPO 2022', 'https://www.ncei.noaa.gov/products/etopo-global-relief-model'],
    ['Textures and trees', 'Poly Haven', 'https://polyhaven.com/', 'CC0'],
    ['Flags', 'flag-icons', 'https://github.com/lipis/flag-icons', 'MIT'],
    ['Drawing', 'three.js', 'https://threejs.org/', 'MIT']
];
export const NOTICE = 'Borders are simplified and take no side. Population, economy and arms are rounded estimates.';
