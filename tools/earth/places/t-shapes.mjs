import { NEAR, FAR, shape } from '/home/user/ariaushani.github.io/play/earth/places-shapes.js';
for (const [far, o] of [[false, NEAR], [true, FAR]]) console.log(Object.keys(o).map(k => `${k} ${shape(k, far).index.count / 3}`).join(', '));
