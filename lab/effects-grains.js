// What flies up from a ground, one kind beside the other, a moment after it was thrown up and once more a little later.
// options: only=cloud,sheet,grain  near=1 (from close above)  after (seconds), night (1: the sun is below the ground), back (1: against the sun), size (1 is a humpback), high (degrees of the sun)
import { done, look, options, shared, snap, THREE } from './kit.js';
import { createEffects } from '../src/world/effects.js';
import { linear, v3 } from '../src/core/math.js';
import { createRandom } from '../src/core/random.js';
import { add, createMaterial } from '../src/render/material.js';

const effects = createEffects();
const random = createRandom(7);
const base = v3(30000, 2000, -20000); // far from the origin, as in the game
const size = Number(options.size ?? 1);
shared.uSize.value = size;
const high = ((options.night ? -20 : Number(options.high ?? 18)) * Math.PI) / 180;
const from = options.back ? -1 : 0.35;
shared.uSunP.value.copy(base).add(v3(-0.7, Math.tan(high), from).multiplyScalar(1e5));
const floor = add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    createMaterial({
      vs: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fs: 'varying vec3 vW;void main(){vec3 L=normalize(uSunP-vW);SOLID(vec3(.55,.24,.075)*(.85+.3*VOL(vW*.02).g)*(uSunlight*max(L.y,0.)*.8+vec3(.06,.05,.10)));}',
    }),
  ),
);
floor.rotation.x = -Math.PI / 2;
floor.position.copy(base);
const at = (x, y, z) => v3(x, y, z).multiplyScalar(size).add(base);
const sand = linear('#e09a58');
const KINDS = [
  { kind: 'cloud', count: 9, colour: sand, size: [1.1, 2], speed: 7, seconds: 3, fall: 2 },
  { kind: 'sheet', count: 12, colour: sand, size: [1, 1.7], speed: 9, seconds: 1.1 },
  { kind: 'grain', count: 90, colour: sand, size: [0.04, 0.1], speed: 11 },
  { kind: 'plume', count: 10, colour: linear('#a8a4a0'), size: [0.9, 1.7], speed: 6, seconds: 4, fall: 4 },
  { kind: 'flake', count: 90, colour: v3(0.85, 0.9, 1), size: [0.05, 0.13], speed: 14 },
  { kind: 'chip', count: 50, colour: linear('#a8d8ff'), size: [0.12, 0.42], speed: 12 },
  { kind: 'leaf', count: 40, colour: linear('#d8507c'), size: [0.18, 0.4], speed: 16, seconds: 3.4 },
  { kind: 'spark', count: 60, colour: v3(1, 0.6, 0.2), size: [0.035, 0.07], speed: 14, seconds: 1.4 },
  { kind: 'drop', count: 110, colour: v3(0.55, 0.8, 0.95), size: [0.05, 0.2], speed: 13 },
].filter(({ kind }) => !options.only || options.only.split(',').includes(kind));
KINDS.forEach(({ kind, count, colour, size: [small, large], speed, seconds = 2.4, fall = 22 }, i) => {
  effects.grains(count, { kind, fall: v3(0, -fall * size, 0) }, () => [
    random
      .ball()
      .multiplyScalar(1.1 * size)
      .add(at((i - (KINDS.length - 1) / 2) * 11, 0.6, 0)),
    random
      .ball()
      .multiplyScalar(speed * 0.45)
      .add(v3(0, speed * random.span(0.35, 1), 0))
      .multiplyScalar(size),
    seconds * random.span(0.7, 1),
    colour,
    random.span(small, large) * size,
  ]);
});
const wide = KINDS.length * 5.2 + 6;
if (options.near) look(at(0, 7, 13).toArray(), at(0, 0.5, 0).toArray(), 40);
else look(at(0, 6, wide).toArray(), at(0, 3, 0).toArray(), 40);
shared.uT.value += +(options.after ?? 0.45);
const name = (options.night ? 'night' : options.back ? 'back' : 'day') + (options.tag ?? '');
await snap(name);
shared.uT.value += 0.7;
await snap(name + '-later');
done();
