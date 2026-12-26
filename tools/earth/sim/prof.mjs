import { fakeWorld } from './fake-world.mjs';
import * as sim from '/home/user/ariaushani.github.io/play/earth/sim.js';
const world = fakeWorld(), state = sim.newGame({ world, me: 'DEU', seed: 7 }); for (let i = 0; i < 2000; i++) sim.step(state);
