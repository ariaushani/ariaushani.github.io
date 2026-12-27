// All content of all ages in one place.
import * as a1 from './age1.js'; import * as a2 from './age2.js'; import * as a3 from './age3.js'; import * as a4 from './age4.js'; import * as a5 from './age5.js'; import * as a6 from './age6.js'; import * as a7 from './age7.js'; import * as a8 from './age8.js';
import { LAWS, LEANINGS, TRADITIONS } from './lore.js'; import { events as ways } from './ways.js'; import { events as dangers } from './dangers.js'; import { events as rival } from './rival.js'; import { CALLINGS, events as callings } from './callings.js'; import { LANDGOALS, LANDMARKS } from './homelands.js'; import { events as trial, told } from './trial.js';
export { GOODS, goodsOf, inAge, nowGood, nowGoods } from './goods.js';
const files = [a1, a2, a3, a4, a5, a6, a7, a8];
export const AGES = files.map(f => f.age), BUILDS = {}, TECHS = {}, CHAPTERS = {}, EVENTS = {}, ENDINGS = {};
// How many people one worker stands for in each age.
export const PEOPLE = [1, 40, 400, 2000, 12000, 90000, 120000, 130000];
files.forEach((f, i) => {
    for (const k in f.builds || {}) BUILDS[k] = { id: k, age: i + 1, ...f.builds[k] }; for (const k in f.techs || {}) TECHS[k] = { id: k, age: i + 1, ...f.techs[k] }; CHAPTERS[i + 1] = f.chapters || [];
    for (const k in f.events || {}) EVENTS[k] = { id: k, ...f.events[k] }; TRADITIONS.push(...(f.traditions || [])); Object.assign(LAWS, f.laws || {}); Object.assign(ENDINGS, f.endings || {});
});
for (const more of [ways, dangers, rival, callings, trial]) for (const k in more) EVENTS[k] = { id: k, only: true, ...more[k] };
// What only one land has.
for (const k in LANDMARKS) { BUILDS[k] = { id: k, ...LANDMARKS[k] }; const t = TECHS[LANDMARKS[k].by]; t.opens = [...(t.opens || []), k]; } for (const g of LANDGOALS) { const all = (CHAPTERS[1].find(c => c.id === g.chapter) || CHAPTERS[1][2]).goals, at = all.findIndex(x => x.id === g.before); all.splice(at < 0 ? all.length : at, 0, g); }
CHAPTERS[1].find(c => c.id === 'longwinter').told = told;      // the way of the land
// How many ages are open. The last of them ends with a closing page instead of a new age; a game that is in a later one already goes on as before.
export const STORY = { ages: 2 };
// Which idea opens which building.
export const OPENS = {}; for (const id in TECHS) for (const k of TECHS[id].opens || []) (OPENS[k] ||= []).push(id);
// What only one calling builds, and what it never builds: also whatever none but its closed ideas would open.
for (const B of Object.values(BUILDS)) if (B.own) CALLINGS[B.own].own.push(B.id); for (const C of Object.values(CALLINGS)) C.shut.push(...Object.keys(OPENS).filter(k => BUILDS[k] && OPENS[k].every(i => C.ideas.includes(i))));
export { LAWS, LEANINGS, TRADITIONS };
