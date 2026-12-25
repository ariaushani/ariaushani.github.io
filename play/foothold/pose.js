// How people stand, walk, work, fight and fall. A pose is a row of numbers (`N` of them) blended between a few written stances;
// `solve` then turns the row into one matrix a part. Hands are told where to be and the arms follow, so a hand never leaves what it holds.
// Machines bring their own motion: a model with `move` is asked directly.
import { clamp, hash, smooth } from './util.js';

const { sin, cos, abs, max, min, floor, sqrt, atan2, asin, PI } = Math, TAU = PI * 2, RAD = PI / 180;

// ——— The row ———
// Hands are in cubes from the middle of the chest at shoulder height, +x to the unit's own left. HAND is the hand with the weapon, OFF the other one.
// Angles: pitch lifts what points forward, yaw turns to the unit's left, roll tips the top to its right. A weapon's pitch is against the level ground, however far the body leans.
const HAND = 0, AIM = 3, OFF = 6, BOTH = 9, LEAN = 10, TWIST = 11, TILT = 12, SHIFT = 13, LOOK = 16, LEFT = 19, RIGHT = 22, CAPE = 25, SHOW = 26, PULL = 27, GUARD = 28, N = 29;
const angles = new Set([AIM, AIM + 1, AIM + 2, LEAN, TWIST, TILT, LOOK, LOOK + 1, LOOK + 2, LEFT, LEFT + 1, RIGHT, RIGHT + 1, CAPE, GUARD]);
// both: 1 puts the other hand on the weapon's second grip. left/right: leg forward, leg out, foot lifted. show: 0 hides what is thrown. pull: how far a bow is drawn. shield: which way it faces.
const PLACES = { hand: HAND, aim: AIM, off: OFF, both: BOTH, lean: LEAN, twist: TWIST, tilt: TILT, shift: SHIFT, look: LOOK, left: LEFT, right: RIGHT, cape: CAPE, show: SHOW, pull: PULL, shield: GUARD };
const row = (what, from) => {
    const r = from ? Float32Array.from(from) : new Float32Array(N);
    for (const k in what) [what[k]].flat().forEach((v, i) => { r[PLACES[k] + i] = angles.has(PLACES[k] + i) ? v * RAD : v; });
    return r;
};
const mix = (out, a, b, t) => { for (let i = 0; i < N; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };
const copy = (out, a) => { for (let i = 0; i < N; i++) out[i] = a[i]; return out; };

// A motion is a list of [time, row, 'hard'?]; 'hard' arrives at full speed, as a blow does. Before the first and after the last it holds still.
const film = (...frames) => ({ times: Float32Array.from(frames, f => f[0]), rows: frames.map(f => f[1]), hard: frames.map(f => f[2] === 'hard') });
const show = (out, { times, rows, hard }, t) => {
    let i = 1;
    while (i < times.length && t >= times[i]) i++;
    if (i === times.length || t <= times[0]) return copy(out, rows[t <= times[0] ? 0 : i - 1]);
    const u = (t - times[i - 1]) / (times[i] - times[i - 1]);
    return mix(out, rows[i - 1], rows[i], hard[i] ? u * u : smooth(u));
};

// ——— Stances ———
const stand = row({ hand: [-6.4, -6.4, .6], aim: [90, 0, 0], off: [6.4, -6.4, .6], left: [0, 3, 0], right: [0, -3, 0], cape: -7, show: 1, shield: 84 });
const braced = row({ left: [24, 4, 0], right: [-22, -5, 0], shift: [0, -.9, .3], cape: -14 }, stand);
const S = {};                                                                   // by the way a weapon is held: {rest, walk, swing: [weapon arm, other arm], hit}
{
    // One hand, brought down from the shoulder.
    const rest = row({ hand: [-6.2, -2.8, 4.4], aim: [122, -8, 0], off: [6.4, -5.9, 1.6] }, stand), ready = row({ hand: [-6.3, -.4, 4], aim: [108, -6, 0], off: [4.4, -2.6, 5], lean: 9, twist: -14 }, braced);
    const back = row({ hand: [-6, 5, -1.6], aim: [160, -10, 0], off: [4.6, -1, 5.6], lean: 0, twist: -32, look: [2, 4, 0] }, ready);
    const blow = row({ hand: [-2.6, -2.4, 6.6], aim: [-12, 8, 0], off: [6.8, -4.4, -1.6], lean: 24, twist: 24, shift: [0, -1.7, 2], left: [36, 4, 0], right: [-36, -5, 0], look: [6, 0, 0], cape: -34 }, ready);
    const after = row({ hand: [1.6, -4.2, 5], aim: [-14, 46, 0], lean: 27, twist: 38 }, blow);
    S.club = { rest, walk: row({ hand: [-6.3, -3.4, 4], aim: [112, -8, 0], off: [6.4, -6.2, .8] }, rest), swing: [.12, 1], hit: film([0, ready], [.05, back], [.12, blow, 'hard'], [.22, after], [.34, after], [.62, ready]) };
}
{
    // A heavy axe in both hands.
    const rest = row({ hand: [-6.8, -2.6, 3.8], aim: [90, 0, 0], off: [6.2, -5.4, 2.4] }, stand), ready = row({ hand: [-4.4, -2.6, 4.4], aim: [98, 14, 0], both: 1, lean: 8, twist: -14 }, braced);
    const back = row({ hand: [-3, 4.4, .6], aim: [156, 0, 0], both: 1, lean: -7, twist: -24, shift: [0, .4, -.6], look: [2, 4, 0] }, ready);
    const blow = row({ hand: [-1.4, -2.6, 6.4], aim: [-4, 6, 0], both: 1, lean: 26, twist: 16, shift: [0, -2, 2.4], left: [40, 4, 0], right: [-38, -5, 0], look: [8, 0, 0], cape: -40 }, ready);
    const after = row({ hand: [0, -2.8, 5.6], aim: [-4, 34, 0], lean: 28, twist: 28 }, blow);
    S.axe = { rest, walk: row({ hand: [-5.4, -2, 4.4], aim: [114, 0, 0], off: [6.4, -6.2, .8] }, rest), swing: [.1, 1], hit: film([0, ready], [.05, back], [.12, blow, 'hard'], [.22, after], [.36, after], [.66, ready]) };
}
{
    // A great sword: upright beside its owner at rest, swept across in a fight.
    const rest = row({ hand: [-6.8, -4.6, 3.6], aim: [81, 0, 0], off: [6.2, -5.2, 2.6] }, stand), ready = row({ hand: [-5, -1.6, 4.2], aim: [72, -12, 0], both: 1, lean: 8, twist: -18 }, braced);
    const back = row({ hand: [-6.4, 2.2, -.4], aim: [58, -118, 40], both: .9, lean: -3, twist: -44, look: [2, 6, 0] }, ready);
    const blow = row({ hand: [-1, -1.8, 6.8], aim: [-4, 14, 84], both: 1, lean: 20, twist: 22, shift: [0, -1.8, 2.2], left: [38, 4, 0], right: [-36, -5, 0], look: [5, 0, 0], cape: -40 }, ready);
    const after = row({ hand: [4, -2.8, 4.6], aim: [-10, 76, 96], lean: 20, twist: 44 }, blow);
    S.sword = { rest, walk: row({ hand: [-6, -3.6, 4], aim: [126, -6, 0], off: [6.4, -6.2, .8] }, rest), swing: [.1, 1], hit: film([0, ready], [.05, back], [.12, blow, 'hard'], [.2, after], [.34, after], [.64, ready]) };
}
{
    // Spear over the rim of a shield.
    const rest = row({ hand: [-6.9, -3.8, 3.4], off: [6.2, -4.8, 1.8], shield: 78 }, stand), ready = row({ hand: [-6.2, .2, 1.2], aim: [-5, 14, 0], off: [2.8, -3.2, 5.2], shield: 12, lean: 10, twist: -20 }, braced);
    const back = row({ hand: [-6, .8, -2.8], aim: [-6, 22, 0], twist: -34, lean: 6 }, ready);
    const blow = row({ hand: [-4.4, -.4, 7.4], aim: [-8, -16, 0], off: [4.6, -3.4, 4.4], twist: 24, lean: 20, shift: [0, -1.8, 2.6], left: [40, 4, 0], right: [-38, -5, 0], look: [6, 0, 0], cape: -36 }, ready);
    S.spear = { rest, walk: row({ hand: [-6.6, -3, 3], aim: [72, 0, 0], off: [5.8, -4.2, 3], shield: 56 }, rest), swing: [.2, .15], hit: film([0, ready], [.05, back], [.12, blow, 'hard'], [.24, blow], [.56, ready]) };
}
{
    // A sling, whirled overhead between shots (see `whirl`).
    const rest = row({ hand: [-6.7, -3.6, 2.6], aim: [-88, 0, 0], off: [6.3, -6, 1.2] }, stand), ready = row({ hand: [-4.4, 5.8, .4], aim: [6, 0, 0], off: [3.8, -.6, 6.2], lean: 2, twist: -20, look: [3, 0, 0] }, braced);
    const back = row({ hand: [-5, 5, -2.6], aim: [20, -170, 0], twist: -34, lean: -4 }, ready), blow = row({ hand: [-3.8, 2.6, 6.2], aim: [-2, 4, 0], off: [6.6, -3, -1.6], twist: 22, lean: 17, shift: [0, -1.3, 1.8], left: [34, 4, 0], right: [-32, -5, 0], show: 0 }, ready);
    const after = row({ hand: [1.4, -4, 5.4], aim: [-40, 30, 0], twist: 34, lean: 22 }, blow), load = row({ hand: [-3, -3, 4.8], aim: [-70, 0, 0], off: [-1, -4.6, 5], twist: -4, look: [-14, 0, 0], show: .6 }, ready);
    S.sling = { rest, walk: row({ hand: [-6.5, -4.4, 2.2] }, rest), swing: [.5, 1], hit: film([0, back], [.1, blow, 'hard'], [.22, after], [.38, after], [.62, load], [.95, ready]), whirl: [.8, 1.1] };
}
{
    // A bow. The weapon hand is the left one; the right one draws.
    const rest = row({ hand: [6.8, -4.6, 2.6], aim: [-24, 10, -8], off: [-6.4, -6.2, .8], show: 0 }, stand);
    const drawn = row({ hand: [10.6, .6, 4.6], aim: [2, 70, 0], off: [-1, 1, 3], both: 1, pull: 9, twist: -66, lean: 2, look: [0, 0, 3], left: [26, 8, 0], right: [-20, -10, 0], shift: [0, -.6, 0], show: 1 }, stand);
    const loose = row({ pull: 0, both: 0, off: [-4.6, 1.8, -.4], aim: [-6, 71, 0], show: 0 }, drawn), fetch = row({ hand: [9.2, -1.8, 4.2], off: [-3.8, 4, -3.2], aim: [-16, 62, 0], twist: -46, look: [-3, -8, 0] }, loose);
    const nock = row({ hand: [8.6, -2.6, 5], aim: [-20, 58, 0], both: 1, pull: 0, twist: -48, look: [-9, 4, 0] }, drawn);
    S.bow = { rest, walk: row({ aim: [-34, 6, -6] }, rest), swing: [.25, 1], hit: film([0, drawn], [.07, drawn], [.1, loose, 'hard'], [.32, loose], [.58, fetch], [.62, row({ show: 0 }, fetch)], [.82, row({ show: 1 }, nock)], [1.16, drawn]) };
}
{
    // Something thrown, taken from a bag at the left hip.
    const rest = row({ hand: [-6.3, -4.8, 2.8], aim: [20, 0, 0] }, stand), ready = row({ hand: [-6.2, -1.6, 3.4], aim: [40, 0, 0], off: [4.6, -1.4, 5.4], twist: -20, lean: 2 }, braced);
    const back = row({ hand: [-6, 4.8, -3.4], aim: [120, 0, 0], off: [3.4, 1.4, 6], twist: -40, lean: -9, shift: [0, -.4, -.8] }, ready), blow = row({ hand: [-4, 4.6, 5], aim: [10, 0, 0], off: [6.6, -3.6, -1], twist: 18, lean: 17, shift: [0, -1.3, 2], left: [36, 4, 0], right: [-34, -5, 0], cape: -30 }, ready);
    const after = row({ hand: [.6, -4.6, 5.6], aim: [-40, 20, 0], twist: 32, lean: 24, show: 0 }, blow), dip = row({ hand: [3.4, -6.2, 3], aim: [-30, 40, 0], off: [6.2, -5, 1.4], twist: 10, look: [-18, 14, 0], show: 0 }, ready);
    S.throw = { rest, walk: row({ hand: [-6.3, -5.4, 2] }, rest), swing: [.7, 1], hit: film([0, back], [.1, blow, 'hard'], [.11, row({ show: 0 }, blow)], [.24, after], [.4, after], [.78, dip], [.8, row({ show: 1 }, dip)], [1.2, ready], [1.75, back]) };
}
// Long guns: butt to the shoulder, body half turned. `kick` is how hard they jump back.
const gun = (rest, walk, kick, more = {}, load) => {
    const aim = row({ hand: [-3.6, -.7, 4.4], aim: [0, 34, 0], both: 1, twist: -34, lean: 5, look: [-2, 0, 7], left: [24, 6, 0], right: [-22, -8, 0], shift: [0, -.9, .2], ...more }, stand);
    const jolt = Float32Array.from(aim), back = (more.aim ? more.aim[1] : 34) * RAD;
    jolt[HAND] -= sin(back) * 1.8 * kick; jolt[HAND + 2] -= cos(back) * 1.8 * kick; jolt[AIM] += .2 * kick; jolt[LEAN] -= .13 * kick; jolt[SHIFT + 2] -= .8 * kick; jolt[LOOK] += .06 * kick;
    return { rest, walk, swing: [0, 0], hit: film([0, aim], [.085, aim], [.12, jolt, 'hard'], [.2 + .16 * kick, aim], ...(load ? load(aim) : [])) };
};
S.musket = gun(row({ hand: [-6.5, -4.4, 2.8], off: [6.3, -6.1, 1] }, stand), row({ hand: [-5.6, -3.4, 3.8], aim: [112, 0, 0], off: [6.4, -6.3, .6] }, stand), 1.15, {}, aim => {
    // Butt down, two strokes of the ramrod, and up again.
    const upright = row({ hand: [-3, -4.4, 5], aim: [84, 10, 0], both: 0, off: [-1.4, 1.4, 5], twist: -16, lean: 8, look: [-12, 6, 0] }, aim), down = row({ off: [-2, -2, 5.2] }, upright);
    return [[.62, upright], [.76, down], [.88, upright], [1, down], [1.32, aim]];
});
S.musket.swing = [.08, 1];
S.rifle = gun(row({ hand: [-4.4, -4.8, 4.2], aim: [36, 64, 0], both: 1 }, stand), row({ hand: [-4, -4.4, 4.6], aim: [30, 58, 0], both: 1 }, stand), .6);
// An officer's gun: muzzle up beside the shoulder until it is needed.
S.officer = { ...S.rifle, swing: [.1, 1], rest: row({ hand: [-6.2, -3.4, 4], aim: [72, 0, 0], off: [6.2, -5.4, 2.2] }, stand), walk: row({ hand: [-6.2, -4.2, 3.6], aim: [66, 6, 0], off: [6.4, -6.2, .8] }, stand) };
S.rail = gun(row({ hand: [-4.8, -5.6, 4], aim: [38, 62, 0], both: 1 }, stand), row({ hand: [-4.4, -4.6, 4.4], aim: [42, 54, 0], both: 1 }, stand), 1.7, { hand: [-4, -1, 3.8], shift: [0, -1.5, .2], left: [32, 7, 0], right: [-28, -9, 0], lean: 8 });
S.auto = gun(row({ hand: [-5.4, -4.8, 2.8], aim: [16, 46, 0], both: 1 }, stand), row({ hand: [-5.2, -4.6, 3], aim: [12, 40, 0], both: 1 }, stand), .34, { hand: [-5.6, -3.7, 2.4], aim: [0, 20, 0], twist: -20, lean: 7, look: [0, 0, 0], left: [28, 9, 0], right: [-26, -10, 0], shift: [0, -1.4, 0] });
S.auto.shake = 1;
{
    // A pistol at arm's length, the other hand behind the back.
    const rest = row({ hand: [-6, -3, 4.2], aim: [78, 0, 0], off: [3, -5.4, -3.4], tilt: 1 }, stand), aim = row({ hand: [-10.2, .2, 5.4], aim: [0, -46, 0], off: [4, -5.2, -3.6], twist: 46, look: [0, 0, 4], left: [-18, 8, 0], right: [22, -6, 0], shift: [0, -.4, 0] }, stand);
    const jolt = row({ hand: [-9.6, 2, 4.8], aim: [34, -46, 0], lean: -4 }, aim), cock = row({ hand: [-7.6, .4, 3.6], aim: [52, -40, 0], look: [-5, -6, 0] }, aim);
    S.pistol = { rest, walk: row({ hand: [-6.1, -4.4, 3.6], aim: [64, 0, 0], off: [6.4, -6.2, .6] }, rest), swing: [.2, .9], hit: film([0, aim], [.085, aim], [.13, jolt, 'hard'], [.36, aim], [.6, cock], [.92, aim]) };
}
{
    // A staff that throws light: upright at rest, levelled to strike.
    const rest = row({ hand: [-7, -2, 3.8], off: [6.2, -5, 2.2] }, stand), aim = row({ hand: [-6.2, -2.8, 3], aim: [0, 10, 0], off: [4.4, .4, 6], twist: -12, lean: 6 }, braced);
    const jolt = row({ hand: [-6.2, -2, .6], aim: [9, 12, 0], lean: -3, twist: -22, cape: -30 }, aim), thrust = row({ hand: [-5.8, -2.6, 5.4], twist: 4, lean: 10 }, aim);
    S.staff = { rest, walk: row({ hand: [-6.7, -1.8, 3.4], aim: [78, 0, 0], off: [6.4, -6.2, .8] }, rest), swing: [.12, 1], hit: film([0, aim], [.07, thrust], [.13, jolt, 'hard'], [.42, aim]) };
}
S.none = { rest: stand, walk: stand, swing: [1, 1], hit: S.club.hit };          // workers: tools come out when there is work
// Looking out of the unit's own eyes: where hands wait for a blow (the ones not listed simply take aim), and blows that cross the middle of the view (`inside`).
// The same timing as from outside, so chips and sparks still fly when the tool lands.
let hewn, felled;                                                               // [struck, raised]: from overhead, and from the side
{
    const upright = row({ hand: [-5.4, -3, 5], aim: [64, 14, 0], off: [5, -4.6, 4] }, stand);
    S.club.eyes = S.none.eyes = upright;
    S.axe.eyes = S.sword.eyes = row({ hand: [-4.6, -3.4, 5], aim: [58, 16, 0], both: 1 }, upright);
    S.spear.eyes = row({ hand: [-5, -2, 2.6], aim: [8, 6, 0], off: [4.6, -3.6, 6], shield: 14 }, upright);
    S.sling.eyes = row({ hand: [-4.6, -1.4, 5], aim: [-50, 40, 0], off: [-1, -3.6, 7.4] }, upright);
    S.throw.eyes = row({ hand: [-4.6, -2.4, 6], aim: [30, 0, 0], off: [5, -4, 5] }, upright);
    hewn = [row({ hand: [-1.8, -1, 8], aim: [14, 10, 0], twist: 8, lean: 3 }, upright), row({ hand: [-5.4, 1.2, 5.4], aim: [92, 12, 0], twist: -8 }, upright)];
    felled = [row({ hand: [-2.4, -.8, 7.6], aim: [12, 16, 70], both: 1, twist: 8, lean: 3 }, upright), row({ hand: [-6, .8, 5.6], aim: [46, -22, 44], both: 1, twist: -10 }, upright)];
    const swung = (wait, [struck, raised], across) => film([0, wait], [.05, raised], [.12, struck, 'hard'], [.24, across], [.34, across], [.62, wait]);
    S.club.inside = S.none.inside = swung(upright, hewn, row({ hand: [1, -2.4, 7], aim: [-4, 34, 0], twist: 14 }, hewn[0]));
    S.axe.inside = swung(S.axe.eyes, hewn, row({ hand: [1, -2.4, 7], aim: [-2, 30, 0], both: 1, twist: 14 }, hewn[0]));
    S.sword.inside = swung(S.axe.eyes, felled, row({ hand: [3.4, -2, 6.6], aim: [6, 62, 88], twist: 16 }, felled[0]));
}

// ——— Work ———
// Each job runs round once in STROKE seconds (some take several). The tool lands on whole seconds, when the chips should fly.
export const STROKE = 1;
const JOBS = {};
{
    const wide = row({ left: [16, 5, 0], right: [-16, -6, 0], shift: [0, -.8, 0] }, stand);
    const chopped = row({ hand: [-1.6, -2.6, 6.2], aim: [4, 22, 74], both: 1, twist: 20, lean: 13, look: [-2, -6, 0] }, wide), raised = row({ hand: [-6.8, 1.2, -1], aim: [38, -112, 60], both: 1, twist: -46, lean: 2, look: [0, 18, 0] }, wide);
    JOBS.tree = { tool: 'axe', film: film([0, chopped], [.16, row({ aim: [0, 26, 74] }, chopped)], [.62, raised], [.74, raised], [1, chopped, 'hard']) };
    const struck = row({ hand: [-1.6, -3.4, 6.2], aim: [-26, 6, 0], both: 1, lean: 28, shift: [0, -1.4, -.6], look: [6, 0, 0] }, wide), high = row({ hand: [-2.4, 5.2, .6], aim: [142, 4, 0], both: 1, lean: -7, shift: [0, .2, -.6], look: [-8, 0, 0] }, wide);
    JOBS.ore = JOBS.crystal = { tool: 'pick', film: film([0, struck], [.14, row({ hand: [-1.6, -3, 6], aim: [-21, 6, 0] }, struck)], [.64, high], [.76, high], [1, struck, 'hard']) };
    const dug = row({ hand: [-2.8, -2.8, 5], aim: [-42, 14, 0], both: 1, lean: 24, twist: -10, look: [-6, 0, 0] }, wide), pulled = row({ hand: [-3.4, -3.8, 2], aim: [-54, 14, 0], lean: 12, twist: -22 }, dug), lifted = row({ hand: [-3.2, -1.2, 4], aim: [8, 12, 0], lean: 5, twist: -14 }, dug);
    JOBS.farm = { tool: 'hoe', film: film([0, dug], [.42, pulled], [.72, lifted], [1, dug, 'hard']) };
    const nailed = row({ hand: [-3.2, -2.6, 6.6], aim: [-6, 10, 0], off: [2.8, -3, 6.4], lean: 14, twist: 6, look: [-6, 0, 0] }, wide), cocked = row({ hand: [-5.8, 1.6, 3.2], aim: [112, 0, 0], twist: -14, lean: 8 }, nailed);
    JOBS.build = { tool: 'hammer', film: film([0, nailed], [.05, nailed], [.3, cocked], [.5, nailed, 'hard'], [.55, nailed], [.8, cocked], [1, nailed, 'hard']) };
    const picked = row({ hand: [-3, -.4, 7], off: [1.6, -4.6, 5], lean: 16, look: [-6, 0, 0] }, wide), swapped = row({ hand: [-1.6, -4.6, 5], off: [3, .4, 7], lean: 12, look: [2, 0, 0] }, wide);
    JOBS.berry = { tool: '', rounds: 2, film: film([0, picked], [.2, picked], [.85, swapped], [1.2, swapped], [2, picked]) };
    // The same jobs from inside.
    const inside = ([struck, raised]) => film([0, struck], [.16, struck], [.6, raised], [.76, raised], [1, struck, 'hard']);
    JOBS.tree.inside = inside(felled); JOBS.ore.inside = JOBS.farm.inside = inside(hewn);
    JOBS.build.inside = film([0, hewn[0]], [.06, hewn[0]], [.3, hewn[1]], [.5, hewn[0], 'hard'], [.56, hewn[0]], [.8, hewn[1]], [1, hewn[0], 'hard']);
    const read = row({ hand: [-3.4, -3.4, 5.4], aim: [34, 0, 0], off: [3.6, -3.4, 5.4], look: [-26, 0, 0], lean: 3 }, stand), turned = row({ off: [.6, -2, 5.6], look: [-27, -7, 0] }, read), glance = row({ look: [6, 12, 0] }, read);
    JOBS.library = { tool: 'book', rounds: 6, film: film([0, read], [2, row({ look: [-24, 9, 0] }, read)], [2.4, turned], [2.8, read], [4.6, read], [5, glance], [5.5, glance], [6, read]) };
}
// What a worker carries sits in both arms, or on the shoulder if it is long.
const armful = row({ hand: [-3.8, -5.2, 5], off: [3.8, -5.2, 5], lean: -5 }, stand), shouldered = row({ hand: [-5.4, .4, 5.6], off: [6.4, -6.2, .8], lean: 5, tilt: -4, look: [0, 4, -4] }, stand);
const fallen = row({ hand: [-9, 3.6, 2], aim: [40, -90, 0], off: [9, 3.2, 2.4], both: 0, left: [14, 14, 0], right: [-8, -18, 0], look: [16, 12, 8], cape: -4, show: 1, shield: 60 }, stand);

// ——— Joining the parts ———
// Every joint's frame: three directions and a place, twelve numbers each, in cubes. The last two are the whole unit and whatever is in the weapon hand.
const F = new Float64Array(12 * 32), UNIT = 31, HELD = 30, V = new Float64Array(3), W = new Float64Array(3);
// Turn a point: roll first, then pitch, then yaw. The answer is left in V.
const turned = (x, y, z, pitch, yaw, roll) => {
    const sp = sin(pitch), cp = cos(pitch), sy = sin(yaw), cy = cos(yaw), sr = sin(roll), cr = cos(roll), a = cr * x - sr * y, b = sr * x + cr * y, c = cp * z - sp * b;
    V[0] = cy * a + sy * c; V[1] = cp * b + sp * z; V[2] = cy * c - sy * a;
};
// Stand frame k at a point of frame `up`, turned, stretched along its own y by `long`, and drawn `big` times its size (0 hides it).
const place = (k, up, x, y, z, pitch, yaw, roll, long = 1, big = 1) => {
    const f = k * 12, u = up * 12;
    for (let i = 0; i < 4; i++) {
        let a = x, b = y, c = z, s = big;
        if (i < 3) { turned(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0, pitch, yaw, roll); a = V[0]; b = V[1]; c = V[2]; if (i === 1) s *= long; } else s = 1;
        for (let j = 0; j < 3; j++) F[f + i * 3 + j] = (F[u + j] * a + F[u + 3 + j] * b + F[u + 6 + j] * c) * s + (i === 3 ? F[u + 9 + j] : 0);
    }
};
// Point a limb that hangs down from one place at another. It slides a little and stretches a little, which looks like an elbow and keeps the hand where it is needed.
// W is left holding where the hand came to.
const reach = (k, up, x, y, z, tx, ty, tz, length, give, least, most, thick = 1) => {
    const dx = tx - x, dy = ty - y, dz = tz - z, far = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, a = dx / far, b = dy / far, c = dz / far;
    const slide = clamp((far - length) * give, -1.6, 1.4), long = clamp((far - slide) / length, least, most), end = slide + length * long;
    place(k, up, x + a * slide, y + b * slide, z + c * slide, atan2(c, -b), 0, asin(clamp(a, -1, 1)), long / thick, thick);
    W[0] = x + a * end; W[1] = y + b * end; W[2] = z + c * end;
};

const KIND = { body: 1, head: 2, legL: 3, legR: 4, armL: 5, armR: 6, weapon: 7, cape: 8, flag: 9, halo: 10, shield: 11, shot: 12, cord: 13, tool: 14, load: 15 };
const LOADS = ['food', 'wood', 'metal', 'insight'];
// What the solver needs to know about a model, worked out once and kept on it.
const rigOf = model => {
    const { parts } = model, find = name => parts.findIndex(p => p.name === name), lefty = model.hold === 'bow', body = find('body'), arm = parts[find('armR')], tools = {}, loads = {};
    LOADS.forEach(r => { loads[r] = model.load ? find(model.load[r]) : -1; });
    ['axe', 'pick', 'hoe', 'hammer', 'book'].forEach(t => { tools[t] = find(t); });
    const kind = parts.map((p, i) => Object.values(loads).includes(i) ? KIND.load : Object.values(tools).includes(i) ? KIND.tool : KIND[p.name.replace(/[AB]$/, '')] || 0);
    return model.rig = {
        lefty, loads, tools, kind, body, hold: S[model.hold] || S.none, up: parts.map(p => p.on ? find(p.on) : UNIT), main: find(lefty ? 'armL' : 'armR'), other: find(lefty ? 'armR' : 'armL'), weapon: find('weapon'),
        length: arm.reach, size: arm.reach / 6.5, hip: parts[body].at[1], chest: arm.at[1] - parts[body].at[1]
    };
};

const FOOT = [0, 0, 0];
// Turn a row into matrices.
const solve = (model, rig, r, out, o) => {
    const { parts } = model, { kind, up, body, main, other, chest, size, length } = rig, B = parts[body].at, hips = r[TWIST] * .5, ch = cos(hips), sh = sin(hips);

    place(body, UNIT, B[0] + r[SHIFT], B[1] + r[SHIFT + 1], B[2] + r[SHIFT + 2], -r[LEAN], r[TWIST], r[TILT], o.breath);
    // Arms: the weapon hand first, then the other, which may follow the weapon.
    const m = parts[main].at, q = parts[other].at, yaw = r[AIM + 1], pitch = r[AIM] + r[LEAN] * cos(yaw), roll = r[AIM + 2], held = o.tool >= 0 ? parts[o.tool] : rig.weapon >= 0 ? parts[rig.weapon] : null;
    reach(main, body, m[0] - B[0], chest, m[2] - B[2], r[HAND] * size, chest + r[HAND + 1] * size, r[HAND + 2] * size, length, .4, .7, 1.4);
    const hx = W[0], hy = W[1], hz = W[2], both = held && held.fore ? clamp(r[BOTH], 0, 1) : 0;
    place(HELD, body, hx, hy, hz, pitch, yaw, roll);
    let ox = r[OFF] * size, oy = chest + r[OFF + 1] * size, oz = r[OFF + 2] * size;
    if (both > 0) {
        turned(held.fore[0], held.fore[1], held.fore[2] - r[PULL], pitch, yaw, roll);
        ox += (hx + V[0] - ox) * both; oy += (hy + V[1] - oy) * both; oz += (hz + V[2] - oz) * both;
    }
    reach(other, body, q[0] - B[0], chest, q[2] - B[2], ox, oy, oz, length, .4, .7, 1.5);
    for (let k = 0; k < parts.length; k++) {
        const p = parts[k], x = p.at[0], y = p.at[1], z = p.at[2], side = kind[k] === KIND.legL ? LEFT : RIGHT;
        switch (kind[k]) {
            case KIND.body: case KIND.armL: case KIND.armR: break;
            case KIND.legL: case KIND.legR: {
                // A leg grows shorter, as if it bent at the knee, until its heel or its toe rests on the ground instead of in it.
                const top = y + r[SHIFT + 1] + r[side + 2], sole = p.pivot[1], tip = r[side] > 0 ? p.pivot[2] : p.grid.d - p.pivot[2], bent = clamp((top - abs(sin(r[side])) * tip) / (sole * cos(r[side]) * cos(r[side + 1])), .55, 1);
                place(k, UNIT, r[SHIFT] + ch * x, top, z + r[SHIFT + 2] - sh * x, r[side], hips, r[side + 1], bent + (1 - bent) * o.down);
                break;
            }
            case KIND.head: place(k, body, x - B[0], y - B[1], z - B[2], r[LOOK] + r[LEAN] * .85, r[LOOK + 1] - r[TWIST] * .94, r[LOOK + 2] - r[TILT] * .8); break;
            case KIND.weapon: place(k, HELD, 0, 0, 0, 0, 0, 0); break;
            case KIND.tool: place(k, HELD, 0, 0, 0, 0, 0, 0, 1, k === o.tool ? 1 : 0); break;
            case KIND.shot: place(k, HELD, x - held.at[0], y - held.at[1], z - held.at[2] - r[PULL], 0, 0, 0, 1, clamp(r[SHOW], 0, 1)); break;
            case KIND.cord: reach(k, HELD, x - held.at[0], y - held.at[1], z - held.at[2], held.fore[0], held.fore[1], held.fore[2] - r[PULL], p.reach, 0, 0, 9, .45); break;
            case KIND.shield: place(k, body, W[0], W[1], W[2], 0, r[GUARD], 0); break;
            case KIND.load: place(k, body, x - B[0], y - B[1], z - B[2], 0, 0, 0, 1, k === o.load ? o.full : 0); break;
            default: {
                const base = up[k], a = base === UNIT ? FOOT : parts[base].at, dx = x - a[0], dy = y - a[1], dz = z - a[2];
                if (kind[k] === KIND.cape) place(k, base, dx, dy, dz, r[CAPE] - .03 * o.wind, 0, .02 * o.wind);

                else if (kind[k] === KIND.flag) place(k, base, dx, dy, dz, 0, .16 * o.gust - r[TWIST] * .3, 0);
                else if (kind[k] === KIND.halo) place(k, base, dx, dy + .35 * o.wind, dz, 0, o.spin, 0);
                else place(k, base, dx, dy, dz, 0, 0, 0);
            }
        }
    }
    const s = 1 / model.per;
    for (let k = 0; k < parts.length; k++) {
        const f = k * 12, a = k * 16, pin = parts[k].pivot, px = pin[0], py = pin[1], pz = pin[2];
        for (let j = 0; j < 3; j++) {
            out[a + j] = F[f + j] * s; out[a + 4 + j] = F[f + 3 + j] * s; out[a + 8 + j] = F[f + 6 + j] * s;
            out[a + 12 + j] = (F[f + 9 + j] - F[f + j] * px - F[f + 3 + j] * py - F[f + 6 + j] * pz) * s;
        }
        out[a + 3] = out[a + 7] = out[a + 11] = 0; out[a + 15] = 1;
    }
};

// ——— Moving ———
// How far a leg swings at a speed, and how many tiles one whole round of the walk covers: move `phase` on by distance / stride(speed) and feet don't skate.
const swingOf = speed => .68 * clamp((speed || 2.3) / 2.3, .5, 1.3);
export const stride = speed => 1.75 * sin(swingOf(speed));
const walk = (r, rig, s, swing) => {
    const a = (s.phase || 0) * TAU, amp = clamp((s.speed || 2.3) / 2.3, .5, 1.3), step = sin(a), pass = cos(a), swung = swingOf(s.speed), arm = .7 * amp * step * (rig.lefty ? -1 : 1);
    r[LEFT] += swung * step; r[RIGHT] -= swung * step;
    r[LEFT + 2] += max(0, pass) * 1.4 * amp; r[RIGHT + 2] += max(0, -pass) * 1.4 * amp;
    // The hips drop as the legs open, sway over the foot on the ground, and the shoulders turn against them.
    r[SHIFT + 1] -= .75 * rig.hip * (1 - cos(swung * step)) - .3 * abs(pass); r[SHIFT] -= .42 * pass; r[TILT] += .035 * pass; r[TWIST] += .15 * amp * step; r[LEAN] += .03 + .09 * amp;
    r[HAND + 1] += swing[0] * 6.4 * (1 - cos(arm)); r[HAND + 2] += swing[0] * 6.4 * sin(arm); r[OFF + 1] += swing[1] * 6.4 * (1 - cos(arm)); r[OFF + 2] -= swing[1] * 6.4 * sin(arm);
    r[HAND + 1] += (1 - swing[0]) * .3 * abs(step); r[AIM] += .04 * step;
    r[CAPE] -= .22 * amp + .07 * sin(a * 2 + .8);
};
// Where somebody chooses to look in their nth stretch of standing about: mostly straight ahead.
const glance = (n, seed) => { const h = hash(n, floor(seed * 997)); return h < .4 ? 0 : (h - .7) * 2.5; };
const idle = (r, rig, time, seed, calm) => {
    const shift = .55 * sin(time * .42), plant = shift / rig.hip;
    // Stand on one foot and then the other, feet staying put.
    r[SHIFT] += shift; r[LEFT + 1] -= plant; r[RIGHT + 1] -= plant; r[TILT] += shift * .035;
    if (calm) return;
    // Every few seconds, look somewhere else, or back ahead.
    const n = time / 2.9, i = floor(n), was = glance(i - 1, seed), turn = was + (glance(i, seed) - was) * smooth((n - i) * 6);
    r[LOOK + 1] += turn; r[LOOK] += .05 * sin(time * .7) - abs(turn) * .08; r[TWIST] += turn * .16;
};

const STILL = [0, 0], ONE = [0, 1], EASE = .16;                                 // how far the arms swing with a load in both, or on one shoulder; and the seconds it takes to go from one doing to the next
const now = new Float32Array(N), before = new Float32Array(N), air = { breath: 1, wind: 0, gust: 0, spin: 0, tool: -1, load: -1, full: 1, down: 0 };
// The row for one kind of doing, t seconds in.
const act = (r, rig, s, anim, t, load, time) => {
    const { hold } = rig, seed = s.seed || 0, job = anim === 'build' ? JOBS.build : anim === 'gather' ? JOBS[s.job] || JOBS.tree : null;
    if (anim === 'attack') {
        show(r, s.eyes && hold.inside || hold.hit, t);
        if (hold.whirl && t > hold.whirl[1]) r[AIM + 1] = (t - hold.whirl[1]) * TAU * 2.4;
        if (hold.shake) { const k = (1 - smooth((t - .22) / .14)) * sin(t * 88); r[HAND + 2] -= .5 * abs(k); r[AIM] += .035 * k; r[LEAN] -= .02 * abs(k); }
        if (s.eyes && !hold.inside) { r[LEAN] *= .25; r[SHIFT + 1] *= .3; r[HAND + 1] += .8; }
        if (s.moving) walk(r, rig, s, STILL);
    } else if (job) {
        show(r, s.eyes && job.inside || job.film, t % ((job.rounds || 1) * STROKE));
    } else if (s.eyes) {
        // Seen from inside: what you hold is up where you can see it, and sways a little as you go.
        copy(r, hold.eyes || hold.hit.rows[0]);
        if (anim === 'walk') { const a = (s.phase || 0) * TAU; r[HAND] += .5 * sin(a); r[HAND + 1] -= .45 * abs(cos(a)); r[AIM] += .02 * sin(a * 2); r[AIM + 2] += .03 * sin(a); }
    } else {
        copy(r, load >= 0 ? (load === rig.loads.wood ? shouldered : armful) : anim === 'walk' ? hold.walk : hold.rest);
        if (anim === 'walk') walk(r, rig, s, load >= 0 ? (load === rig.loads.wood ? ONE : STILL) : hold.swing); else idle(r, rig, time, seed, load >= 0);
    }
    const lift = .2 * sin(time * 1.9);
    r[HAND + 1] += lift; r[OFF + 1] += lift;
    return job;
};
// s: {line, anim, t (seconds into it), phase (0-1 round of the walk), seed, speed, carry (a resource, or {res, n}), dead (0-1), job} and, if you have them:
// now (a clock that runs on through every anim, so breath and cloth never jump), was (the anim before this one, to ease out of it), moving (walk while attacking), eyes (hands as seen from inside the unit).
export function pose(model, s, out) {
    const { parts } = model;
    if (!out || out.length < parts.length * 16) out = new Float32Array(parts.length * 16);
    if (model.move) { model.move(s, out); return out; }
    const rig = model.rig || rigOf(model), t = max(0, s.t || 0), seed = s.seed || 0, time = (s.now ?? t) + seed * 41, dead = clamp(s.dead || 0, 0, 1), busy = s.anim === 'gather' || s.anim === 'build' || s.anim === 'attack', o = air;
    const res = s.carry ? s.carry.res || s.carry : '', load = !dead && rig.loads[res] >= 0 && s.carry.n !== 0 ? rig.loads[res] : -1;
    const job = act(now, rig, s, s.anim, t, load, time);
    if (s.was && s.was !== s.anim && t < EASE) { act(before, rig, s, s.was, t + 1, load, time); mix(now, before, now, smooth(t / EASE)); }
    o.breath = 1 + .012 * sin(time * 1.9); o.wind = sin(time * 1.3); o.gust = sin(time * 2.7 + 1) + (s.anim === 'walk' ? .6 * sin(time * 7) : 0); o.spin = time * .7;
    o.tool = job ? job.tool ? rig.tools[job.tool] : -1 : s.anim === 'attack' || s.eyes ? rig.tools.axe : -1;
    o.load = busy ? (s.job === 'berry' && s.anim === 'gather' ? rig.loads.food : -1) : load; o.full = s.carry && s.carry.n ? .72 + .28 * min(1, s.carry.n / 10) : 1;
    o.down = min(1, dead * 5);
    let nod = 0, spin = 0, rise = 0;
    if (dead) {
        // Knees go, then the whole body, faster and faster; a small bounce; then the ground takes it.
        const down = min(1, dead / .4), bounce = dead > .4 && dead < .54 ? sin((dead - .4) / .14 * PI) * .09 : 0, luck = hash(floor(seed * 9973), 3), back = luck < .62 ? 1 : -1;
        mix(now, now, fallen, smooth(dead / .3));
        nod = back * (down * down * PI / 2 - bounce); spin = (luck * 7 % 1 - .5) * 1.5 * down;
        rise = 3 * sin(abs(nod)) - 10 * smooth((dead - .64) / .36);
    }
    F.fill(0, UNIT * 12); F[UNIT * 12] = F[UNIT * 12 + 4] = F[UNIT * 12 + 8] = 1;
    place(HELD, UNIT, 0, rise, 0, nod, spin, 0);
    for (let i = 0; i < 12; i++) F[UNIT * 12 + i] = F[HELD * 12 + i];
    solve(model, rig, now, out, o);
    return out;
}

// For looking out of a unit's eyes: pose it with `eyes: true`, draw only these parts, and look from `offset` (tiles, in the unit's own space) towards +z.
// The point is a little behind the head, further for long guns, which keeps the arms clear of the near plane and the sights in view.
const LONG = [-1, 3.4, -7], VIEW = { none: [0, 2.8, -3.2], musket: LONG, rifle: LONG, officer: LONG, rail: LONG, auto: [-1, 1.6, -6], bow: [0, 2.4, -7], pistol: [0, 2.2, -5], staff: [0, 1.6, -4.5] };
const HANDS = ['armR', 'armL', 'weapon', 'shot', 'shield', 'cordA', 'cordB', 'axe', 'pick', 'hoe', 'hammer', 'book'];
export function grip(model) {
    if (model.grip) return model.grip;
    const head = model.parts.find(p => p.name === 'head'), [x, y, z] = VIEW[model.hold] || VIEW.none;
    return model.grip = head && !model.move ? { parts: model.parts.filter(p => HANDS.includes(p.name)).map(p => p.name), offset: [x / model.per, (head.at[1] + y) / model.per, z / model.per] } : { parts: [], offset: [0, model.height, 0] };
}
