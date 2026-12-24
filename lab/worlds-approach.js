// Swims toward a world like in the game: checks streaming, the ground under the swimmer, free space, waking and cleaning up
import { done, look, renderer, scene, shared, snap } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { createWorld } from '../src/world/world.js';

const small = (voyage, ids) => ({ ...voyage, bodies: voyage.bodies.filter((b) => ids.includes(b.id)) });
const before = { ...renderer.info.memory };
let world = await createWorld(small(VOYAGES.cetus, ['diphda', 'barnacle', 'menkar']), {
  onProgress: (k) => k === 1 && console.log('loaded'),
});
const body = world.bodies[0];
const sun = v3().copy(world.sun.position).sub(body.position).normalize();
const d = v3()
  .copy(sun)
  .multiplyScalar(0.5)
  .add(v3(0.35, 0.3, 0.7))
  .normalize();
const eye = v3();
let sharpAt = 0;
let lowest = Infinity;
for (let i = 0; i < 260; i++) {
  const h = 8 * Math.exp(-i / 42) + 0.03;
  const ground = body.ground(eye.copy(body.position).addScaledVector(d, body.radius));
  eye.copy(body.position).addScaledVector(d, body.radius * (1 + h) + ground);
  shared.uT.value += 1 / 60;
  world.update(1 / 60, eye);
  lowest = Math.min(lowest, world.altitude(eye, body));
  if (!sharpAt && world.bodies[0].spec && i > 40) sharpAt = i;
}
console.log(
  'lowest altitude',
  lowest.toFixed(1),
  'room',
  world.room(eye).toFixed(1),
  'nearest',
  world.nearest(eye).name,
  'ground here',
  body.ground(eye).toFixed(1),
  'of',
  body.highest.toFixed(1),
);
const up = v3().copy(eye).sub(body.position).normalize();
const ahead = v3()
  .crossVectors(up, v3(0, 0, 1))
  .normalize();
look(eye.toArray(), v3().copy(eye).addScaledVector(ahead, 100).addScaledVector(up, -8).toArray(), 60, up.toArray());
await snap('landed');
console.log('sharp', world.bodies.map((b) => b.uniforms?.uSharpen.value.toFixed(2)).join(' '));
// waking
body.wakeFrom.copy(up);
for (const wake of [0.1, 0.3]) {
  body.wake = wake;
  world.update(1 / 60, eye);
  await snap('wake-' + wake * 100);
}
console.log('in use', JSON.stringify(renderer.info.memory), 'programs', renderer.info.programs.length);
world.dispose();
console.log('before', JSON.stringify(before), 'after', JSON.stringify(renderer.info.memory), 'children', scene.children.length);
const sky = createEndless(4);
world = await createWorld(small(sky, sky.main.slice(0, 2)), { awake: sky.main });
eye.copy(world.start.position);
world.update(1 / 60, eye);
look(world.start.position.toArray(), world.start.lookAt.toArray(), 60);
await snap('endless');
world.dispose();
console.log('after the second', JSON.stringify(renderer.info.memory));
done();
