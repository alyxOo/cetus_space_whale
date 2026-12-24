// All landmarks of a voyage at once: what they do to a swimmer inside them and what they cost to draw. With shots=1 also a picture of each.
// usage: node test/lab.mjs lab/phenomena-all.js 640 360 voyage=cetus shots=1
import { camera, done, draw, options, renderer, shared, snap } from './kit.js';
import { aim, drawWorlds, paintSky, setUp } from './phenomena-kit.js';
import { createConstellation } from '../src/world/constellation.js';
import { v3 } from '../src/core/math.js';
import { STARS } from '../src/data/constellation.js';

const { voyage, world, phenomena } = setUp();
if (options.shots) {
  paintSky();
  drawWorlds(world);
}
const heard = new Set();
phenomena.on((event, { phenomenon }) => heard.add(event + ':' + phenomenon.id));
const player = { position: v3(), forward: v3(0, 0, 1), voice: 0 };
const flow = v3();
renderer.info.autoReset = false;
for (const item of phenomena.list) {
  phenomena.update(0.01, voyage.start.position, player);
  if (item.kind === 'meteors') continue;
  player.position.copy(item.position).add(v3(item.radius * 0.35, 30, 0));
  for (let i = 0; i < 40; i++) {
    shared.uT.value += 0.05;
    phenomena.update(0.05, player.position, player);
  }
  phenomena.current(player.position, flow.set(0, 0, 0));
  const room = phenomena.room(player.position);
  aim(item.position.clone().add(v3(1.2, 0.5, 1.2).multiplyScalar(item.radius)), item.position);
  phenomena.update(0.001, camera.position, player);
  if (options.shots) await snap(voyage.id + '-' + item.id);
  renderer.info.reset();
  draw();
  const { calls, triangles } = renderer.info.render;
  console.log(
    `${item.id}: free space ${Math.round(room)}, current ${flow.toArray().map(Math.round)}, all landmarks together ${calls} calls, ${Math.round(triangles / 1000)}k triangles`,
  );
}
const hole = phenomena.list.find((p) => p.kind === 'wormhole');
if (hole) {
  const way = phenomena.portal(hole.position.clone(), v3(1, 0, 0));
  const back = phenomena.portal(way.position, v3(1, 0, 0));
  console.log('the tunnel leads', Math.round(way.position.distanceTo(hole.position)), 'units away. Back again at once:', back);
}
phenomena.shower();
for (let i = 0; i < 60; i++) {
  shared.uT.value += 0.05;
  phenomena.update(0.05, camera.position, { position: camera.position, forward: v3(-0.7, -0.2, -0.7), voice: 0 });
}
if (options.shots) {
  aim(camera.position.clone(), camera.position.clone().add(v3(-0.7, -0.2, -0.7)));
  await snap(voyage.id + '-meteors');
}
console.log('heard', [...heard].join(' '));
if (voyage.id === 'cetus' && options.shots) {
  // the finale: the figure in the sky with everything in it
  const figure = createConstellation(world);
  for (const id of Object.keys(STARS)) figure.wake(id, true);
  figure.finale(20);
  aim(v3(0, 324000, 40000), v3(0, 0, 9000), 60);
  phenomena.update(0.01, camera.position, player);
  await snap('figure');
  figure.dispose();
}
phenomena.dispose();
console.log('left in memory', JSON.stringify(renderer.info.memory));
done();
