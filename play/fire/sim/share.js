// Prices and gifts that fit the town: a share of what it has, or of what its stores could hold. { good: 'food', share: -.2 } costs a fifth of the food, { good: 'food', share: .2 } brings a fifth of an ordinary store.
//   For a price: never less than a share of a store that is well filled for its kind, so that an empty store is no way out, and never more than a share of a full one.
import { cap, home } from './town.js';
const USUAL = { food: .7, wood: .75, stone: .75, hides: .45, bricks: .5, coin: .3, cloth: .4, bronze: .25 };
export const share = (s, g, k) => { const T = home(s), room = cap(s, T, g), usual = room * (USUAL[g] || .5); return Math.max(2, Math.round(Math.abs(k) * (k > 0 ? usual : Math.min(room, Math.max(T.goods[g] || 0, usual * .45))))); };
export const paid = (s, effects) => (effects || []).map(e => e.share ? { good: e.good, add: Math.sign(e.share) * share(s, e.good, e.share) } : e);
