// What a building likes beside it, and what it does not. By the family of the building, so that it stays true when it grows into something better.
//   what: the kinds or families it looks for (or water: true) · range: how far, from middle to middle · max: how many of them count · by: a share of what it makes · feel: spirits, for each of them
// A building can name one of its own with `near` (see the kiln).
const SMOKE = ['kiln', 'metal', 'tools', 'forge'];
export const BESIDE = {
    forage: [{ what: ['store', 'larder'], name: 'a store', range: 8, by: .15 }], hunt: [{ what: ['store', 'larder'], name: 'a store', range: 8, by: .15 }], fish: [{ what: ['store', 'larder'], name: 'a store', range: 8, by: .15 }], wood: [{ what: ['store'], name: 'a store', range: 8, by: .15 }],
    farm: [{ water: true, name: 'water', range: 5, by: .2 }, { what: ['herds'], name: 'a pasture', range: 8, by: .15 }],
    herds: [{ what: ['farm'], name: 'a field', range: 8, by: .15 }],
    learn: [{ what: ['home'], name: 'homes', range: 7, max: 3, by: .06 }, { what: SMOKE, name: 'smoke and hammering', range: 7, by: -.15 }],
    market: [{ what: ['home'], name: 'homes', range: 8, max: 4, by: .05 }, { what: ['harbour', 'carts'], name: 'a landing or a cart yard', range: 9, by: .15 }],
    home: [{ what: ['learn', 'faith', 'health', 'park'], name: 'a place to meet', range: 7, max: 2, feel: .5 }, { what: SMOKE, name: 'smoke and hammering', range: 6, max: 2, feel: -1 }]
};
