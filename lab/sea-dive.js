// Swims into a sea and leaps out of it with the real flight, the real camera and all that flies up, but without the rest of the game. A shell of ice it rams
// from above and then from below. Options:
//   voyage, only (id of a world), me (species), sun (sine of how high it stands, below 0 it is night), steep, sharp=0,
//   shots=before,splash,in,deep,floor,rising,leap,fountain,after,glide (which pictures), width of the picture as usual
//   with=orca (a group of them swims with you, and you have your calf, if your kind has any)
import { camera, canvas, done, options, scene, shared } from './kit.js';
import { advanceClock } from '../src/core/clock.js';
import { v3 } from '../src/core/math.js';
import { SPECIES } from '../src/data/species.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { createAnimal } from '../src/life/animal.js';
import { attend, settle } from '../src/life/groups.js';
import { createLife } from '../src/life/life.js';
import { createCamera } from '../src/play/camera.js';
import { createFlight } from '../src/play/flight.js';
import { createHappenings } from '../src/play/happenings.js';
import { drawPicture } from '../src/render/post.js';
import { resize, view as screen } from '../src/render/quality.js';
import { createEffects } from '../src/world/effects.js';
import { createWorld } from '../src/world/world.js';

const { only = 'diphda', me = 'humpback', sun = 0.7, steep = 1.1, name = `${only}-${me}` } = options;
const shots = (options.shots ?? 'splash,in,leap,fountain').split(',');
const DT = 1 / 60;
const voyage = VOYAGES[options.voyage ?? 'cetus'] ?? createEndless(Number(options.voyage));
voyage.bodies = voyage.bodies.filter((body) => body.id === only);
const world = await createWorld(voyage, { awake: [only] });
while (await world.openNext());
const [body] = world.bodies;
if (body.medium.clouds) body.medium.clouds.grown = 1;
const size = SPECIES[me].view;
shared.uSize.value = size;
resize();

const effects = createEffects();
const trails = effects.trails(4);
const silent = new Proxy({}, { get: () => () => {} });
const player = createAnimal(me, { seed: SPECIES[me].seed, detail: 'high', skin: true, parent: scene });
player.uniforms.uGlow.value = 1;
const trip = { world, rules: { voice: false } };
const happenings = createHappenings({ trip: () => trip, player: () => player, effects, trails, audio: silent, hud: silent });
const flight = (trip.flight = createFlight({ world, on: happenings.on }));
flight.take(player);
const view = (trip.view = createCamera({ world, flight, camera, screen }));

// the deepest of many places where the sun stands as high as it should
const toSun = v3().subVectors(world.sun.position, body.position).normalize();
let best = null;
let least = Infinity;
for (let i = 0; i < 6000; i++) {
  const [a, y] = [i * 2.39996, 1 - (2 * (i + 0.5)) / 6000];
  const d = v3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
  const deep = -body.floor(v3().copy(body.position).addScaledVector(d, body.radius)) / body.deep;
  const cost = Math.abs(d.dot(toSun) - Number(sun)) * 4 - Math.min(deep, 0.75);
  if (cost < least) [least, best] = [cost, d];
}
const spot = v3()
  .copy(body.position)
  .addScaledVector(best, body.radius + 34 * size ** 0.6);
// a little to the side of the sun, so that it lights the drops
const along = v3().copy(toSun).addScaledVector(best, -toSun.dot(best)).normalize().applyAxisAngle(best, 0.7);
flight.put(spot, v3().copy(spot).addScaledVector(along, 100));
view.jump();

let life = null;
if (options.with) {
  life = createLife(world, effects, silent, { phenomena: [] });
  for await (const step of life.prepare()) void step;
  life.setPlayer(player);
  const group = life.groups.find(({ species }) => species === options.with);
  group.centre
    .copy(spot)
    .addScaledVector(player.right, 30 * size)
    .addScaledVector(best, 6);
  group.goal.copy(group.centre).addScaledVector(along, 200);
  settle(group);
  attend(group, 'follow', 900);
  group.until = Infinity;
}

const way = v3();
const how = {
  mode: 'play',
  auto: false,
  singing: false,
  touch: false,
  steering: true,
  look: { x: 0, y: 0, zoom: 1, held: false },
  scene: 'go',
};
/** swims so steep for some seconds, or until something holds */
function swim(seconds, climb, { fast = false, until = () => false } = {}) {
  for (let t = 0; t < seconds && !until(); t += DT) {
    advanceClock(DT);
    const { up } = flight;
    way.copy(player.forward).addScaledVector(up, -player.forward.dot(up)).normalize().addScaledVector(up, climb).normalize();
    flight.step(DT, { ...flight.toward(way), fast });
    happenings.update(DT);
    player.speed = flight.speed;
    player.swim(DT, { yaw: flight.yaw, lift: flight.lift, fast: flight.fast, effort: flight.effort });
    player.place();
    life?.update(DT, player);
    world.update(DT, camera.position);
    effects.update(DT, { eye: camera.position, velocity: flight.velocity });
    trails.step(DT, player.tips);
    view.update(DT, how);
  }
}
async function snap(what) {
  if (!shots.includes(what)) return;
  drawPicture({ clouds: world.clouds, ...world.dive(camera.position), rush: 0, crisp: 0 });
  await window.saveShot(`${name}-${what}`, canvas.toDataURL('image/jpeg', 0.92));
  const eye = world.sunk(camera.position, body);
  console.log(what, 'animal', flight.sunk.toFixed(1), 'eye', eye.toFixed(1), 'speed', flight.speed.toFixed(0), flight.sea?.id ?? 'out');
}
for (let i = 0; i < 4; i++) trails.set(i, v3(0.05, 0.62, 1.05), 0.22 * size);
swim(0.5, 0);
if (options.sharp !== '0') await world.sharpen(player.position, [0, 1, 2, 3, 4, 5].slice(0, 6));
const deep = body.stuff === 'gas' ? body.deep : -body.floor(player.position);
console.log(only, 'deep', deep.toFixed(0));
await snap('before');
if (shots.includes('glide')) {
  swim(6, -0.35, { until: () => flight.altitude < 1 });
  swim(1.6, 0);
  await snap('glide');
}
const isIcy = !!body.ice;
const slope = isIcy ? -9 : -Number(steep);
const fast = isIcy;
if (isIcy) swim(5, 2, { fast, until: () => flight.altitude > 110 * size });
swim(12, slope, { fast, until: () => flight.sea });
swim(0.16, slope, { fast });
await snap('splash');
swim(3, slope, { until: () => world.sunk(camera.position, body) > 0 });
swim(0.3, slope);
await snap('in');
swim(2.4, slope * 0.6, { until: () => flight.sunk > deep * 0.6 });
await snap('deep');
swim(14, slope * 0.6, { until: () => flight.sunk > deep * 0.82 });
swim(1.5, -0.1);
await snap('floor');
const climb = isIcy ? 9 : 1.6;
swim(20, climb, { fast: true, until: () => flight.sunk < 16 * size - body.roof * 1.4 });
await snap('rising');
swim(12, climb, { fast: true, until: () => flight.sunk <= 0 });
swim(0.16, 1.3, { fast: true });
await snap('leap');
swim(0.35, 1, { fast: true });
await snap('fountain');
swim(0.7, 0.4);
await snap('after');
done();
