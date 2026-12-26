// The light that throws shadows: the sun, or the moon at night near the ground. It follows the spot we look at and covers what can be seen from there.
import * as THREE from './lib/three.js';
import { R, clamp } from './globe.js';
import { shared as common } from './shared.js';

const SIZE = [0, 1024, 2048, 4096];                          // dots of the shadow picture, by quality

export function createLight({ shared = common, quality = 2 }) {
    const group = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, 1), sky = new THREE.HemisphereLight(0xffffff, 0x888888, 1), cam = sun.shadow.camera, map = SIZE[quality], x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), f = new THREE.Vector3();
    group.add(sun, sun.target, sky); sun.castShadow = quality > 0; if (map) sun.shadow.mapSize.set(map, map); sun.shadow.radius = quality > 2 ? 1.6 : 1.2;
    let last = 0;
    return {
        group, sun, sky,
        update(view) {
            const key = shared.uKey.value, dist = view.dist || 10, span = clamp(dist * 1.35, 2.2, 95), near = shared.uNear.value; shared.uShadowSpan.value = span;
            z.copy(key).normalize(); f.copy(shared.uFocus.value); x.set(0, 1, 0).cross(z); if (x.lengthSq() < .01) x.set(1, 0, 0).cross(z); x.normalize(); y.copy(z).cross(x);
            // Moves by whole dots of the shadow picture only, or the edges of shadows would crawl.
            const dot = span * 2 / (map || 1), a = f.dot(x) * R, b = f.dot(y) * R, at = sun.target.position.set(0, 0, 0).addScaledVector(x, Math.round(a / dot) * dot - a).addScaledVector(y, Math.round(b / dot) * dot - b).addScaledVector(f, view.floor || 0);
            sun.position.copy(at).addScaledVector(z, span + 30); sun.color.copy(shared.uSunColor.value); sun.up.copy(y);
            if (Math.abs(span - last) > span * .002) { cam.left = cam.bottom = -span; cam.right = cam.top = span; cam.near = .5; cam.far = 2 * span + 60; cam.updateProjectionMatrix(); last = span; }
            sun.shadow.normalBias = dot * 1.4; sun.shadow.bias = -.00035; sun.shadow.autoUpdate = near > .22; sun.shadow.intensity = clamp((near - .22) / .25, 0, 1);
            sky.color.copy(shared.uSky.value); sky.groundColor.copy(shared.uGround.value); sky.position.copy(f);
            sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
        },
        dispose() { sun.dispose(); sky.dispose(); }
    };
}
