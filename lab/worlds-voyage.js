// A whole voyage: every world whole, in one contact sheet per nine. Options: voyage=cetus|solar|3 (endless seed)  only=earth,moon  view=whole|near|low|start|map
import { camera, done, look, options, shared, snap } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { globe } from '../src/world/bodies.js';
import { createWorld } from '../src/world/world.js';

const voyage = VOYAGES[options.voyage ?? 'cetus'] ?? createEndless(Number(options.voyage));
const only = options.only?.split(',');
if (only) voyage.bodies = voyage.bodies.filter((b) => only.includes(b.id));
const t = performance.now();
const world = await createWorld(voyage, { awake: options.asleep ? [] : voyage.bodies.map((b) => b.id) });
console.log(voyage.name, voyage.bodies.length, 'worlds in', Math.round(performance.now() - t), 'ms');
shared.uT.value = 40;
const eye = v3();
const see = async (name, from, at, fov, up) => {
  look(from.toArray(), at.toArray(), fov, up);
  eye.copy(from);
  for (const body of world.bodies) for (let i = 0; i < 2; i++) body.update(0.001, eye, 40);
  await snap(name);
};
const views = (options.view ?? 'whole').split(',');
if (views.includes('start')) await see('start-' + voyage.id, world.start.position, world.start.lookAt, 60);
if (views.includes('map')) await see('map-' + voyage.id, v3(0, 95000, 60000), v3(0, 0, 0), 50);
for (const body of world.bodies) {
  if (!views.some((v) => ['whole', 'near', 'low'].includes(v))) break;
  const R = body.radius;
  let ahead0 = null;
  const L = v3().copy(world.sun.position).sub(body.position).normalize();
  if (L.lengthSq() < 0.5) L.set(0, 0.2, 1).normalize();
  // stand where a good part of the lit side is seen
  const side = v3()
    .crossVectors(L, v3(0, 1, 0))
    .normalize();
  const d = L.clone()
    .multiplyScalar(0.62)
    .addScaledVector(side, 0.72)
    .add(v3(0, 0.28, 0))
    .normalize();
  if (views.includes('whole'))
    await see('whole-' + body.id, body.position.clone().addScaledVector(d, R * (body.ring ? 5 : 3)), body.position, 50);
  if (views.includes('near') || views.includes('low')) {
    if (options.sharp !== '0') await body.finish();
    const e = L.clone()
      .multiplyScalar(0.7)
      .addScaledVector(side, Number(options.side ?? 0.55))
      .add(v3(0, Number(options.up ?? 0.2), 0))
      .normalize();
    if (options.at) {
      // above a place on the map: at=latitude,longitude,heading in degrees from north
      const [lat, lon, heading = 0] = options.at.split(',').map(Number);
      const turn = world.group.children.find((c) => c.position.equals(body.position) && c.children.length)?.quaternion;
      e.copy(globe(lat, lon)).applyQuaternion(turn);
      const north = globe(89.9, 0).applyQuaternion(turn);
      side
        .crossVectors(north, e)
        .normalize()
        .applyAxisAngle(e, (-heading * Math.PI) / 180);
      ahead0 = v3().crossVectors(e, side).normalize();
    }
    const ahead =
      ahead0?.clone().multiplyScalar(Number(options.ahead ?? 1)) ??
      v3()
        .crossVectors(side, e)
        .normalize()
        .multiplyScalar(Number(options.ahead ?? 1));
    if (views.includes('near'))
      await see(
        'near-' + body.id,
        body.position.clone().addScaledVector(e, R * 1.3),
        body.position
          .clone()
          .addScaledVector(e, R * 0.9)
          .addScaledVector(ahead, R * 0.55),
        60,
        e.toArray(),
      );
    if (views.includes('low')) {
      const p = body.position.clone().addScaledVector(e, R);
      const h = R + body.ground(p) + Math.max(18, R * 0.03);
      await see(
        'low-' + body.id,
        body.position.clone().addScaledVector(e, h),
        body.position
          .clone()
          .addScaledVector(e, h - R * 0.02)
          .addScaledVector(ahead, R * 0.3),
        60,
        e.toArray(),
      );
    }
  }
}
console.log(
  'room at start',
  world.room(world.start.position).toFixed(0),
  'nearest',
  world.nearest(world.start.position).name,
  'camera',
  camera.position.toArray().map(Math.round).join(),
);
done();
