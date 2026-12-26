// Below the surface of a sea, or in the clouds of a giant, with the whole picture as in the game. Options:
//   voyage=cetus|solar|3  only=diphda  views=ahead,up,down,floor,edge (which way the eye looks)  sink=0.2 (how deep the eye is, as a share of the depth there)
//   sun=0.8 (sine of how high it stands, below 0 it is night)  me=humpback|dolphin|none  time=40  far=22 (units behind the animal, for a humpback)
//   shallow=1 (near a coast)  sharp=0 (without the fine ground)  name=... (of the pictures)
//   hole=30 (under a shell of ice: units ahead of the animal to a hole in it, for a humpback)  wide=20 (its radius in units)
import { camera, canvas, done, look, options, scene, shared, THREE } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createRandom } from '../src/core/random.js';
import { SPECIES } from '../src/data/species.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { createAnimal } from '../src/life/animal.js';
import { drawPicture } from '../src/render/post.js';
import { resize } from '../src/render/quality.js';
import { createWorld } from '../src/world/world.js';

const { only = 'diphda', me = 'humpback', views = 'ahead,up,down', sink = 0.2, sun = 0.8, time = 40, far = 22, name = only } = options;
const voyage = VOYAGES[options.voyage ?? 'cetus'] ?? createEndless(Number(options.voyage));
voyage.bodies = voyage.bodies.filter((body) => body.id === only);
shared.uT.value = Number(time);
const t = performance.now();
const world = await createWorld(voyage, { awake: [only] });
while (await world.openNext());
const [body] = world.bodies;
if (body.medium.clouds) body.medium.clouds.grown = 1;
const R = body.radius;

/** a place on it where the sun stands as high as asked for, and where the sea is as deep as it should be */
function findPlace() {
  const random = createRandom(Number(options.seed ?? 5));
  const toSun = v3().subVectors(world.sun.position, body.position).normalize();
  let best = null;
  let least = Infinity;
  const p = v3();
  for (let i = 0; i < 6000; i++) {
    const d = random.ball(v3()).normalize();
    const off = Math.abs(d.dot(toSun) - Number(sun));
    const deep = -body.floor(p.copy(body.position).addScaledVector(d, R)) / body.deep;
    const cost = off * 3 + Math.abs(deep - (options.shallow ? 0.12 : 0.7));
    if (cost < least) [least, best] = [cost, d];
  }
  return best;
}
const up = findPlace();
const under = v3().copy(body.position).addScaledVector(up, R);
if (options.sharp !== '0') {
  let turn = null; // how the world is turned right now
  world.group.traverse((o) => (turn ??= o.children.length && o.position.equals(body.position) ? o.quaternion : null));
  const d = up.clone().applyQuaternion(turn.clone().invert());
  const [x, y, z] = [d.x, d.y, d.z].map(Math.abs);
  const face = x >= y && x >= z ? (d.x > 0 ? 0 : 1) : y >= z ? (d.y > 0 ? 2 : 3) : d.z > 0 ? 4 : 5;
  await body.finish([face]);
}
const depth = body.stuff === 'gas' ? body.deep : -body.floor(under);
console.log(only, 'radius', R, 'deep', body.deep.toFixed(0), 'here', depth.toFixed(0), 'in', Math.round(performance.now() - t), 'ms');

const toSun = v3().subVectors(world.sun.position, under).normalize();
const ahead = v3()
  .copy(toSun)
  .addScaledVector(up, -toSun.dot(up))
  .normalize()
  .applyAxisAngle(up, Number(options.turn ?? 0.6));
const right = v3().crossVectors(ahead, up).normalize();
const size = me === 'none' ? 1 : SPECIES[me].view;
shared.uSize.value = size;
const animal = me === 'none' ? null : createAnimal(me, { seed: SPECIES[me].seed, detail: 'high', skin: true, parent: scene });
const eye = v3();
const at = v3();
const place = (deep, x, y, z) =>
  v3()
    .copy(under)
    .addScaledVector(up, -deep + y * size)
    .addScaledVector(right, x * size)
    .addScaledVector(ahead, z * size);
if (animal) {
  animal.uniforms.uGlow.value = 1;
  animal.position.copy(place(Number(sink) * depth, 0, 0, 0));
  animal.heading.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right.clone().negate(), up, ahead));
  animal.speed = 40 * size ** 0.7;
  animal.axes();
  for (let i = 0; i < 40; i++) animal.swim(1 / 30, { yaw: 0.1, lift: 0, fast: 0.3, effort: 0.3 });
  animal.place();
}
resize();
/** name of the picture, where the eye is and what it looks at: to the right, above and before the animal, for a humpback */
const VIEWS = {
  ahead: [-7, 5, -far, 3, 0, 20],
  side: [far, 2, 4, 0, 0, 2],
  up: [-5, -12, -16, 0, 8, 6],
  down: [6, 16, -14, 0, -10, 12],
  floor: [-7, 5, -far, 0, -8, 10],
  edge: [-7, 3, -far, 0, 3, 30],
  sun: [2, -3, far, 0, 3, -10],
  hole: [-10, -16, -far * 0.6, 0, 26, 24],
  above: [-7, 5, -far, 3, 0, 20], // with a sink below 0
};
if (options.hole && body.ice) {
  body.ice.open(place(0, 0, 0, Number(options.hole)).sub(body.position), Number(options.wide ?? 20));
  for (let i = 0; i < 100; i++) body.ice.update(0.03);
}
for (const view of views.split(',')) {
  const [x, y, z, ax, ay, az] = VIEWS[view];
  eye.copy(place(Number(sink) * depth, x, y, z));
  at.copy(place(Number(sink) * depth, ax, ay, az));
  look(eye.toArray(), at.toArray(), 56, up.toArray());
  camera.near = 0.6 * size;
  camera.updateProjectionMatrix();
  for (let i = 0; i < 2; i++) world.update(0.001, eye);
  drawPicture({ clouds: world.clouds, ...world.dive(eye), rush: 0, crisp: 0 });
  await window.saveShot(`${name}-${view}`, canvas.toDataURL('image/jpeg', 0.92));
  console.log(view, 'sunk', world.sunk(eye, body).toFixed(1), 'above the floor', world.clearance(eye, body).toFixed(1));
}
done();
