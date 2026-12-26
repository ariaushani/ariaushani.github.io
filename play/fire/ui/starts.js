// The lands a people can begin in, and the signs of their weather and ground.
import { LAND, STARTS } from '../data/earth.js';
export const LANDS = STARTS.map(id => LAND[id]);
export const SIGNS = { cold: ['winter', 'Hard winters'], mild: ['spring', 'Mild'], dry: ['dry', 'Dry'], hot: ['summer', 'Hot'], wet: ['rain', 'Rain'], desert: ['dry', 'Desert'] };
export const GROUND = { plains: 'plains', forest: 'forest', hills: 'hills', mountains: 'mountains', steppe: 'steppe', desert: 'desert', jungle: 'jungle', tundra: 'tundra' };
