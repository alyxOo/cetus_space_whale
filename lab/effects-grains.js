// What flies up from a ground, one kind beside the other: sand, dust, water, snow and splinters of ice, half a second after they were thrown up.
// options: after (seconds), night (1: the sun is below the ground)
import { done, look, options, shared, snap, THREE } from './kit.js';
import { createEffects } from '../src/world/effects.js';
import { v3 } from '../src/core/math.js';
import { createRandom } from '../src/core/random.js';
import { add, createMaterial } from '../src/render/material.js';

const effects = createEffects();
const random = createRandom(7);
const base = v3(30000, 2000, -20000); // far from the origin, as in the game
shared.uSunP.value.copy(base).add(v3(-90000, options.night ? -40000 : 50000, 60000));
const floor = add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    createMaterial({
      vs: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fs: 'varying vec3 vW;void main(){vec3 L=normalize(uSunP-vW);SOLID(vec3(.20,.17,.15)*(uSunlight*max(L.y,0.)+.12));}',
    }),
  ),
);
floor.rotation.x = -Math.PI / 2;
floor.position.copy(base);
const at = (x, y, z) => v3(x, y, z).add(base);
const down = v3(0, -22, 0);
const KINDS = [
  { kind: 'grain', count: 90, colour: v3(0.72, 0.5, 0.28), size: [0.08, 0.2], speed: 11 },
  { kind: 'cloud', count: 14, colour: v3(0.62, 0.46, 0.32), size: [1.5, 3.2], speed: 7 },
  { kind: 'drop', count: 110, colour: v3(0.55, 0.8, 0.95), size: [0.1, 0.34], speed: 13 },
  { kind: 'flake', count: 80, colour: v3(0.85, 0.9, 1), size: [0.12, 0.26], speed: 12 },
  { kind: 'chip', count: 50, colour: v3(0.6, 0.85, 1), size: [0.2, 0.55], speed: 12 },
];
KINDS.forEach(({ kind, count, colour, size, speed }, i) => {
  effects.grains(count, { kind, fall: kind === 'cloud' ? down.clone().multiplyScalar(0.1) : down }, () => [
    random
      .ball()
      .multiplyScalar(0.8)
      .add(at((i - 2) * 13, 0.6, 0)),
    random
      .ball()
      .multiplyScalar(speed * 0.5)
      .add(v3(0, speed * random.span(0.4, 1), 0)),
    2.4,
    colour,
    random.span(...size),
  ]);
});
look([base.x, base.y + 9, base.z + 40], [base.x, base.y + 3.5, base.z], 50);
const after = +(options.after ?? 0.5);
shared.uT.value += after;
await snap(options.night ? 'night' : 'day');
shared.uT.value += 0.7;
await snap(options.night ? 'night-later' : 'later');
done();
