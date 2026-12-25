// A whole voyage, one picture of each world. Options: voyage=cetus|solar|3 (endless seed)  only=earth,moon  view=whole,near,low,start,map  asleep=1
// For near and low: side and up move you round the lit side, ahead=-1 looks the other way, at=latitude,longitude,heading puts you over a place on the map,
// heading in degrees from north, and sharp=0 leaves out the fine ground of a visit
import { camera, done, look, options, scene, shared, snap, THREE } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { globe } from '../src/world/bodies.js';
import { createWorld } from '../src/world/world.js';

const voyage = VOYAGES[options.voyage ?? 'cetus'] ?? createEndless(Number(options.voyage));
const only = options.only?.split(',');
if (only) voyage.bodies = voyage.bodies.filter((b) => only.includes(b.id));
const t = performance.now();
const world = await createWorld(voyage, { awake: options.asleep ? [] : voyage.bodies.map((b) => b.id) });
while (await world.openNext()); // the game shows the first three and paints the others behind the title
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
if (views.includes('map')) {
  const wide = Math.max(...world.bodies.map(({ position }) => Math.hypot(position.x, position.z)));
  // from up there a world is no more than a dot, so a ball in one of its colours stands round it
  const balls = world.bodies.map(({ position, radius, spec }) => {
    const shape = new THREE.SphereGeometry(Math.max(radius * 1.2, wide * 0.015));
    const ball = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: spec.ink?.[1] ?? '#ffd080' }));
    ball.position.copy(position);
    return ball;
  });
  scene.add(...balls);
  await see('map-' + voyage.id, v3(0, wide * 1.9, wide * 1.1), v3(0, 0, wide * 0.1), 50);
  scene.remove(...balls);
}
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
      let turn = null; // how the world is turned right now
      world.group.traverse((o) => (turn ??= o.children.length && o.position.equals(body.position) ? o.quaternion : null));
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
