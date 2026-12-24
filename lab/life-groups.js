// How a wild group swims, seen as the player sees it, a few moments one after the other.
// options: them, me, mood, shape, count, young, seconds before the first picture, every seconds, shots, zoom, high (how far above), side, low (1: less detail)
import { camera, done, look, options, renderer, scene, shared, snap, THREE } from './kit.js';
import { advanceClock } from '../src/core/clock.js';
import { createAnimal } from '../src/life/animal.js';
import { createCalf } from '../src/life/calf.js';
import { attend, begin, createGroup, createScene, isBound, settle, updateGroup } from '../src/life/groups.js';
import { SOCIAL } from '../src/life/social.js';
import { spinBody } from '../src/life/steering.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(-90000, 70000, 60000);
const them = options.them ?? 'dolphin';
const me = options.me ?? 'humpback';
const number = (key, usual) => Number(options[key] ?? usual);
const body = { id: 'p', kind: 'planet', position: new THREE.Vector3(0, -1300, 0), radius: 1200 };
const world = { altitude: (p, b) => p.distanceTo(b.position) - b.radius };
const events = new Proxy({}, { get: () => () => {} });
const stage = createScene(world, events);
stage.planet = body;
const player = createAnimal(me, { seed: 4, detail: options.low ? 'low' : 'high' });
player.position.set(0, 0, 0);
const calf = SOCIAL[me].calf ? createCalf(player, createAnimal(me, { seed: 57, age: 'calf', detail: 'low' }), { seed: 57 }) : null;
const count = number('count', SOCIAL[them].cast[1]);
const group = createGroup({
  species: them,
  count,
  young: SOCIAL[them].calf ? number('young', count > 1 ? 1 : 0) : 0,
  home: { position: body.position, radius: 1200, body },
  seed: number('seed', 5),
  makeBody: (species, o) => createAnimal(species, { detail: options.low || o.age === 'calf' ? 'low' : 'high', ...o }),
});
const mood = options.mood ?? 'travel';
const bound = ['follow', 'curious', 'drive', 'hunt'].includes(mood);
if (!bound) begin(group, mood, 1e9);
if (options.shape) group.shape = options.shape;
group.centre.set(0, 0, 40);
group.goal.set(0, 0, 900);
group.heading.identity();
group.axes();
settle(group);
if (bound) attend(group, mood, 1e9);
group.until = 1e9;
const dt = 1 / 30;
let t = 0;
function step(seconds) {
  for (let i = 0; i < seconds * 30; i++) {
    t += dt;
    advanceClock(dt);
    const yaw = 0.16 * Math.sin(t * 0.3);
    if (isBound(group)) {
      player.speed += (42 - player.speed) * 0.05;
      spinBody(player, yaw * dt, 0, 0);
    } else {
      // you swim beside them at a distance and look over
      player.position.copy(group.middle).addScaledVector(group.right, -60);
      player.speed = 0;
    }
    player.lean = -yaw * 0.5;
    player.swim(dt, { yaw, fast: 0.15 });
    player.position.addScaledVector(player.forward, player.speed * dt);
    player.place();
    calf?.update(dt, {});
    stage.eye.copy(player.position);
    stage.follow(dt, player, calf?.animal ?? null);
    group.restless = 50;
    updateGroup(group, dt, stage);
  }
}
step(number('seconds', 14));
for (let k = 0; k < number('shots', 4); k++) {
  if (k) step(number('every', 2.5));
  const zoom = number('zoom', 1);
  if (isBound(group)) {
    const f = player.forward;
    const L = player.length * zoom;
    const { x, y, z } = player.position;
    if (options.side) look([x + L * 1.9, y + L * 0.5, z + L * 0.2], [x, y, z + L * 0.1], 55);
    else look([x - f.x * L * 1.75 + L * 0.25, y + L * 0.5, z - f.z * L * 1.75], [x + f.x * L, y, z + f.z * L], 60);
  } else {
    const c = group.middle;
    const r = (group.wide + group.L * 0.6) * zoom;
    const { forward: f, right: s } = group;
    const at = number('high', 0.25);
    look([c.x + (s.x * 1.5 + f.x * 0.55) * r, c.y + r * at * 1.6, c.z + (s.z * 1.5 + f.z * 0.55) * r], [c.x, c.y, c.z], 50);
  }
  await snap([them, mood, ...(bound ? [me] : []), k].join('-'));
}
void camera;
void renderer;
void scene;
done();
