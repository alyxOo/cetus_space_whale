// The food and how it is eaten, with the real animal and the real feeding. options:
// me: species, humpback by default. food: what it eats, a kind from src/world/swarms/habits.js, the first of its own by default
// what: free (swarms as they swim), close (three single animals), song (the ball before the nose of a singer), gulp (a series of pictures through one mouthful),
//   rest (a gate and a rock). view: side, player or both, for song and gulp
// for gulp: shots, every (seconds between them), begin (seconds after the mouth has opened), song=1 (it has called a ball before)
// far: how far out in space, 150000 by default
import { camera, done, draw, look, options, scene, shared, snap, THREE } from './kit.js';
import { advanceClock } from '../src/core/clock.js';
import { SPECIES } from '../src/data/species.js';
import { createAnimal } from '../src/life/animal.js';
import { createFeeding } from '../src/play/feeding.js';
import { createGates } from '../src/world/gates.js';
import { createSwarms } from '../src/world/swarms.js';
import { createRocks } from '../src/world/rocks.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(-600000, 500000, 200000);
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const far = Number(options.far ?? 150000); // far out in space, where the numbers are rough
const bodies = [
  { id: 'a', kind: 'planet', position: v(far, -3700, 0), radius: 3600, ring: null },
  { id: 'b', kind: 'planet', position: v(far, 2000, 45000), radius: 3600, ring: null },
];
const world = {
  voyage: { main: ['a', 'b'] },
  bodies,
  clouds: [],
  nearest: (p) => bodies.reduce((m, b) => (b.position.distanceTo(p) - b.radius < m.position.distanceTo(p) - m.radius ? b : m)),
  altitude: (p, b) => p.distanceTo(b.position) - b.radius,
  room: (p) => world.altitude(p, world.nearest(p)),
};
const silent = new Proxy({}, { get: () => () => 0 });
const { me = 'humpback', what = 'free', view = 'both', shots = 8, every = 0.15, begin = 0.05 } = options;
const spec = SPECIES[me];
const { food = Object.keys(spec.eats)[0] } = options;
const s = spec.view;
shared.uSize.value = s;
const swarms = createSwarms(world, scene);
swarms.pixels = innerHeight / Math.tan((28 * Math.PI) / 180) / 2;
swarms.setPrey({ [food]: 1 }, s);
const singles = swarms.singlesOf(food);
const animal = createAnimal(me, { seed: spec.seed, detail: 'high', skin: 1024, parent: scene });
const flight = { boost: 0, speed: 0, velocity: v(0, 0, 0) };
const feeding = createFeeding({ swarms, effects: silent, audio: silent, onFill() {} });
feeding.take(animal);
const start = v(far, 60, 0);
animal.position.copy(start);
animal.place();

/** the camera of the player, as in play/camera.js */
const eye = v(0, 0, 0);
function player() {
  const back = 22 * s;
  eye
    .copy(animal.position)
    .addScaledVector(animal.right, back * 0.92 * 0.3)
    .addScaledVector(animal.up, 5.2 * s + back * 0.14)
    .addScaledVector(animal.forward, -back);
  const at = eye.clone().addScaledVector(animal.forward, 60).addScaledVector(animal.up, -9.9);
  look(eye.toArray(), at.toArray(), 56);
}
function side(wide = Number(options.wide ?? 13)) {
  const at = animal.mouth.clone().addScaledVector(animal.forward, 2.5 * s);
  const from = at
    .clone()
    .addScaledVector(animal.right, wide * s)
    .addScaledVector(animal.up, 1.2 * s)
    .addScaledVector(animal.forward, 3 * s);
  eye.copy(from);
  look(from.toArray(), at.toArray(), 50);
}
const spent = [];
/** time passes. speed: how fast it swims, toward: a point it turns to */
function step(dt, { speed = 42 * s ** 0.7, toward = null, singing = false, eats = true } = {}) {
  advanceClock(dt);
  flight.boost *= Math.exp(-dt * 0.42);
  flight.speed = speed * (1 + flight.boost);
  if (toward) {
    const way = toward.clone().sub(animal.position).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(animal.forward, way);
    animal.heading.premultiply(new THREE.Quaternion().slerp(q, Math.min(1, dt * 3)));
  }
  animal.axes();
  flight.velocity.copy(animal.forward).multiplyScalar(flight.speed);
  animal.position.addScaledVector(flight.velocity, dt);
  feeding.step(dt, { animal, flight, singing });
  animal.swim(dt, { fast: 0.3 });
  animal.place();
  if (view === 'side') side();
  else player();
  const t = performance.now();
  swarms.update(dt, eye, eats ? feeding.hunter : null);
  spent.push(performance.now() - t);
}
const DT = 1 / 60;
for (let i = 0; i < 90; i++) step(DT, { speed: 0 });
/** a full swarm straight ahead, so far away */
function meet(distance) {
  const swarm = swarms.list
    .filter((o) => o.left)
    .sort((a, b) => a.center.distanceTo(animal.position) - b.center.distanceTo(animal.position))[0];
  animal.position.copy(swarm.center).add(v(0, 0, -distance));
  animal.heading.identity();
  animal.axes();
  animal.place();
  return swarm;
}
async function picture(name) {
  if (view !== 'side') {
    player();
    await snap(`${name}-player`);
  }
  if (view !== 'player') {
    side();
    await snap(`${name}-side`);
  }
}
if (what === 'free') {
  const swarm = meet(300);
  for (const distance of [260, 90, 45, 14]) {
    animal.position.copy(swarm.center).add(v(0, 0, -distance * s ** 0.6));
    animal.place();
    for (let i = 0; i < 90; i++) step(DT, { speed: 0, eats: false });
    player();
    await snap(`${me}-${food}-${distance}`);
  }
}
if (what === 'close') {
  const swarm = meet(300);
  animal.position.copy(swarm.center).add(v(0, 0, -14 * s ** 0.6));
  animal.place();
  for (let i = 0; i < 120; i++) step(DT, { speed: 0, eats: false });
  const { crowd } = singles.wild;
  const { size } = singles.habit;
  // their places are counted from a point close by, which stands in the shaders as seen from the camera
  player();
  draw();
  const base = v(0, 0, 0);
  scene.traverse(({ visible, material }) => visible && material?.uniforms?.uFrom && base.copy(material.uniforms.uFrom.value));
  base.add(camera.position);
  camera.near = 0.02;
  for (const k of [0, 1, 2]) {
    const i = Math.floor((crowd.n * (k + 0.5)) / 3);
    const at = v(crowd.x[i], crowd.y[i], crowd.z[i]).add(base);
    const nose = v(crowd.hx[i], crowd.hy[i], crowd.hz[i]);
    const across = v(0, 1, 0).cross(nose).normalize();
    const from = at.clone().addScaledVector(across, size * 1.7);
    from.addScaledVector(v(0, 1, 0), size * [0.3, 1.4, 0.1][k]).addScaledVector(nose, size * [0.9, 0.2, -0.3][k]);
    look(from.toArray(), at.toArray(), 50);
    await snap(`${me}-${food}-close-${k}`);
  }
}
if (what === 'song') {
  meet(70 * s ** 0.6);
  for (let i = 0; i < 60 * 1; i++) step(DT, { speed: 12 * s ** 0.7, singing: true });
  await picture(`${me}-${food}-song-0`);
  for (let i = 0; i < 60 * 3; i++) step(DT, { speed: 12 * s ** 0.7, singing: true });
  await picture(`${me}-${food}-song-1`);
  console.log(`${me}: herded ${swarms.herded}, animals in the ball ${singles.ball.crowd.n}`);
}
if (what === 'gulp') {
  const swarm = meet(75 * s ** 0.6);
  const song = options.song ? 60 * 2.6 : 0;
  for (let i = 0; i < song; i++) step(DT, { speed: 14 * s ** 0.7, singing: true });
  let n = 0;
  while (animal.gape < 0.4 && n++ < 600) step(DT, { toward: song ? null : swarm.center });
  const before = feeding.eaten;
  let time = 0;
  for (let k = 0; k < Number(shots); k++) {
    const goal = Number(begin) + k * Number(every);
    while (time < goal) {
      step(DT, { toward: song ? null : swarm.center });
      time += DT;
    }
    await picture(`${me}-${food}-gulp-${k}`);
    const { wild, ball, stream } = singles;
    console.log(
      `${time.toFixed(2)} s: mouth ${feeding.mouth}, open ${animal.uniforms.uJaw.value[0].toFixed(2)}, in reach ${swarms.inReach}, eaten ${feeding.eaten - before}, animals wild ${wild.crowd.n} ball ${ball.crowd.n} stream ${stream.crowd.n}`,
    );
  }
}
if (what === 'rest') {
  const gates = createGates(world, scene);
  gates.update(1, eye);
  const rocks = createRocks(world, scene);
  for (let i = 0; i < 900; i++) rocks.update(1 / 30, eye, v(0, 0.2, 1).normalize());
  const g = gates.list[0];
  look(
    g.position
      .clone()
      .addScaledVector(g.direction, -90)
      .add(v(20, 10, 0))
      .toArray(),
    g.position.toArray(),
    50,
  );
  await snap('gate');
  const near = (a, b) => a.position.distanceTo(eye) - b.position.distanceTo(eye);
  const [rock] = rocks.list.filter(({ radius, grown }) => radius && grown === 1).sort(near);
  look(v(-3, 1.2, -1.5).multiplyScalar(rock.radius).add(rock.position).toArray(), rock.position.toArray(), 50);
  await snap('rock');
}
spent.sort((a, b) => a - b);
console.log(
  `${me} ${food} ${what}: costs ${(spent.reduce((a, b) => a + b, 0) / spent.length).toFixed(2)} ms a frame, the slowest hundredth ${spent[Math.floor(spent.length * 0.99)].toFixed(1)}; eaten ${feeding.eaten}`,
);
done();
