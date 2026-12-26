// The Sun and what goes round it, with the real numbers. R: radius in m · mu: pull, in m³/s² · g: weight at the ground, Earth = 1 · around, dist (km), year (days): what it circles, how far off and how long one lap takes · day: hours · air: { rho (kg/m³ at the ground), H (m), top (m) } · soi: how far its pull rules, m · low: the height of a low, safe orbit, m.
// `belt` is Ceres, the largest thing in the asteroid belt: the only one there that is round.
export const BODIES = {
    sun: { name: 'The Sun', R: 6.957e8, mu: 1.32712e20, g: 28, colour: '#ffd27a', says: 'Everything here goes round it, and all our power came from it once.' },
    mercury: { name: 'Mercury', R: 2.4397e6, mu: 2.2032e13, g: .38, around: 'sun', dist: 57.9e6, year: 88, day: 4222, colour: '#a59b90', says: 'Hot enough by day to melt lead. Colder than any winter by night.' },
    venus: { name: 'Venus', R: 6.0518e6, mu: 3.24859e14, g: .91, around: 'sun', dist: 108.2e6, year: 224.7, day: 2802, air: { rho: 65, H: 15900, top: 2.5e5 }, colour: '#e8cf9a', says: 'As big as Earth, and as hot as an oven under its clouds. A warning.' },
    earth: { name: 'Earth', R: 6.371e6, mu: 3.986004e14, g: 1, around: 'sun', dist: 149.6e6, year: 365.25, day: 24, air: { rho: 1.225, H: 7600, top: 1.4e5 }, soi: 9.24e8, low: 2.5e5, colour: '#5f9fe0', says: 'The one with the fire in the middle.' },
    moon: { name: 'The Moon', R: 1.7374e6, mu: 4.9028e12, g: .166, around: 'earth', dist: 384400, year: 27.32, day: 708.7, soi: 6.61e7, low: 1e5, colour: '#b9bcc2', says: 'Three days away. You weigh a sixth there. No air, no sound, and ice that never saw the Sun.' },
    mars: { name: 'Mars', R: 3.3895e6, mu: 4.28284e13, g: .378, around: 'sun', dist: 227.9e6, year: 687, day: 24.66, air: { rho: .02, H: 11100, top: 1.25e5 }, soi: 5.77e8, low: 2.5e5, colour: '#d2714a', says: 'A day like ours, a year twice as long, thin air, red dust, and the highest mountain anybody knows.' },
    belt: { name: 'Ceres', the: 'Ceres, in the asteroid belt', R: 4.697e5, mu: 6.2634e10, g: .029, around: 'sun', dist: 414e6, year: 1681, day: 9.07, soi: 7.7e6, low: 5e4, colour: '#8f8a84', says: 'The largest stone in the belt: a small round world, a quarter of it ice. You could jump over a house.' },
    jupiter: { name: 'Jupiter', R: 6.9911e7, mu: 1.26687e17, g: 2.53, around: 'sun', dist: 778.5e6, year: 4331, day: 9.93, colour: '#d9b48a', says: 'Heavier than all the other planets together, with a storm on it that is older than most countries.' },
    europa: { name: 'Europa', R: 1.5608e6, mu: 3.2027e12, g: .134, around: 'jupiter', dist: 671000, year: 3.55, day: 85.2, soi: 9.7e6, low: 1e5, colour: '#d8cdb8', says: 'A moon of Jupiter, smooth as an egg. Under the ice lies more water than in all of Earth\'s seas.' },
    saturn: { name: 'Saturn', R: 5.8232e7, mu: 3.79312e16, g: 1.07, around: 'sun', dist: 1432e6, year: 10747, day: 10.7, colour: '#e3cf9c', says: 'The one with the rings. They are ice, and hardly thicker than a house.' },
    uranus: { name: 'Uranus', R: 2.5362e7, mu: 5.79394e15, g: .89, around: 'sun', dist: 2867e6, year: 30589, day: 17.2, colour: '#a9dbe0', says: 'It rolls round the Sun lying on its side.' },
    neptune: { name: 'Neptune', R: 2.4622e7, mu: 6.83653e15, g: 1.14, around: 'sun', dist: 4515e6, year: 59800, day: 16.1, colour: '#5b7fe0', says: 'So far out that the Sun is only a very bright star.' }
};
// Where a town can stand, and what its ground is like for sim/land.js.
export const WORLDS = {
    moon: { name: 'The Moon', at: 'on the Moon', site: { name: 'By the southern crater', land: 'hills', climate: 'moon', river: false }, far: 0, base: ['Lantern', 'First Dust', 'Southlight', 'Tinder', 'Cold Harbour'] },
    mars: { name: 'Mars', at: 'on Mars', site: { name: 'The red valley', land: 'mountains', climate: 'mars', river: false }, far: 1, base: ['Ember', 'Redwater', 'Longday', 'Second Dawn', 'Rust'] },
    belt: { name: 'Ceres', at: 'on Ceres', site: { name: 'The bright spot', land: 'hills', climate: 'belt', river: false }, far: 2, base: ['Pebble', 'Anvil', 'Small Hours', 'Brightspot', 'Halfway'] },
    europa: { name: 'Europa', at: 'on Europa', site: { name: 'The thin ice', land: 'plains', climate: 'europa', river: false }, far: 3, base: ['Undersea', 'Stillwater', 'Deep Lamp', 'Farshore', 'Hush'] }
};
