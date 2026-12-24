// All landmarks of a voyage at once, with stand-ins for the worlds. usage: node test/lab.mjs lab/phenomena-all.js 640 360 voyage=cetus
import { camera, done, options, renderer, shared, snap } from './kit.js';
import { createPhenomena } from '../src/world/phenomena.js';
import { createConstellation } from '../src/world/constellation.js';
import { v3 } from '../src/core/math.js';
import { STARS } from '../src/data/constellation.js';
import { paintCube } from '../src/render/bake.js';

shared.uSky.value = paintCube(64, 'vec4 paint(vec3 d){return vec4(.08,.05,.2,1.);}', { uniforms: { uSeed: { value: v3() } } }).texture;
const voyage = { id: options.voyage ?? 'cetus', seed: +(options.seed ?? 3) };
const angle = { mercury: 0, venus: 1.1, earth: 2.1, mars: 3.2, jupiter: 4.2, saturn: 5.1, uranus: 0.4, neptune: 1.4 };
const solar = Object.entries({ mercury: 14000, venus: 20000, earth: 27000, mars: 34000, jupiter: 43000, saturn: 52000 }).map(([id, r]) => ({
  id,
  radius: r > 40000 ? 2600 : 1100,
  position: v3(Math.cos(angle[id]) * r, 0, Math.sin(angle[id]) * r),
  wake: 1,
}));
const jupiter = solar.find((b) => b.id === 'jupiter');
const world = {
  sun: { position: voyage.id === 'solar' ? v3() : v3(-100000, 40000, -60000), radius: 5000 },
  bodies:
    voyage.id === 'solar'
      ? [...solar, { id: 'io', radius: 300, position: jupiter.position.clone().add(v3(5200, 400, 0)), wake: 1 }]
      : Object.entries(STARS).map(([id, { at }]) => ({ id, position: at, radius: 1200, wake: 1 })),
};
if (voyage.id === 'solar') shared.uSunP.value.set(0, 0, 0);
const phenomena = createPhenomena(voyage, world);
const heard = [];
phenomena.on((event, { phenomenon }) => heard.push(event + ':' + phenomenon.id));
console.log(phenomena.list.map((p) => p.id).join(' '));
const player = { position: v3(), forward: v3(0, 0, 1), voice: 0 };
const eye = v3();
const flow = v3();
const calls = [];
for (const item of phenomena.list) {
  phenomena.update(0.01, eye.set(0, 0, 0), player);
  if (item.position.lengthSq() > 1e12) continue;
  const p = item.position.clone().add(v3(item.radius * 0.35, 30, 0));
  player.position.copy(p);
  for (let i = 0; i < 40; i++) {
    shared.uT.value += 0.05;
    phenomena.update(0.05, p, player);
  }
  flow.set(0, 0, 0);
  phenomena.current(p, flow);
  camera.position.copy(item.position).add(v3(item.radius * 1.2, item.radius * 0.5, item.radius * 1.2));
  camera.lookAt(item.position);
  camera.fov = 60;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  phenomena.update(0.001, camera.position, player);
  renderer.info.autoReset = false;
  renderer.info.reset();
  if (options.only ? item.id === options.only : options.shots) await snap(voyage.id + '-' + item.id);
  else (await import('./kit.js')).draw();
  calls.push(
    item.id +
      ' room ' +
      Math.round(phenomena.room(p)) +
      ' flow ' +
      flow.toArray().map(Math.round) +
      ' calls ' +
      renderer.info.render.calls +
      ' tris ' +
      Math.round(renderer.info.render.triangles / 1000) +
      'k',
  );
}
console.log(calls.join('\n'));
const hole = phenomena.list.find((p) => p.kind === 'wormhole');
if (hole) {
  const way = phenomena.portal(hole.position.clone(), v3(1, 0, 0));
  console.log(
    'portal leads to',
    way?.position.toArray().map(Math.round).join(),
    'again at once:',
    phenomena.portal(way.position, v3(1, 0, 0)),
  );
}
phenomena.shower();
for (let i = 0; i < 60; i++) {
  shared.uT.value += 0.05;
  phenomena.update(0.05, camera.position, { position: camera.position, forward: v3(-0.7, -0.2, -0.7), voice: 0 });
}
camera.lookAt(camera.position.clone().add(v3(-0.7, -0.2, -0.7)));
camera.updateMatrixWorld();
if (options.shots || options.only === 'meteors') await snap(voyage.id + '-meteors');
console.log('heard', heard.join(' '));
if (voyage.id === 'cetus') {
  const figure = createConstellation(world);
  for (const id of Object.keys(STARS)) figure.light(id, STARS[id].main ? 1 : 0.4);
  for (let i = 0; i < 16; i++) figure.line(i, 1);
  figure.figure(1);
  camera.position.set(0, 72000, 9000);
  camera.lookAt(0, 0, 2000);
  camera.updateMatrixWorld();
  phenomena.update(0.01, camera.position, player);
  await snap('figure');
  figure.dispose();
}
phenomena.dispose();
console.log('left in memory', JSON.stringify(renderer.info.memory));
done();
