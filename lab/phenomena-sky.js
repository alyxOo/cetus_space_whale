// What the landmarks look like from the worlds: beside a world, looking at a landmark.
// usage: node test/lab.mjs lab/phenomena-sky.js 640 360 'from=mira;tauCeti' 'to=m77;aurora' voyage=cetus
import { camera, done, options, shared, snap } from './kit.js';
import { aim, drawWorlds, paintSky, setUp } from './phenomena-kit.js';
import { v3 } from '../src/core/math.js';
paintSky();
const { world, phenomena } = setUp();
drawWorlds(world);
const from = (options.from ?? 'kaffaljidhma;mira;tauCeti;batenKaitos').split(';');
const to = (options.to ?? 'm77;miraTail;aurora;earendel').split(';');
const player = { position: camera.position, forward: v3(0, 0, 1), voice: 0 };
for (let i = 0; i < from.length; i++) {
  const body = world.bodies.find((b) => b.id === from[i]);
  const item = phenomena.list.find((o) => o.id === to[i]);
  const way = item.position.clone().sub(body.position).normalize();
  const side = v3()
    .crossVectors(way, v3(0, 1, 0))
    .normalize();
  const eye = body.position
    .clone()
    .addScaledVector(way, -body.radius * 1.9)
    .addScaledVector(side, body.radius * 1.75)
    .add(v3(0, body.radius * 0.5, 0));
  for (let t = 0; t < 1; t += 0.05) {
    shared.uT.value += 0.05;
    aim(eye, item.position, 56);
    phenomena.update(0.05, camera.position, player);
  }
  console.log(from[i], 'to', to[i], Math.round(eye.distanceTo(item.position)));
  await snap(from[i] + '-' + to[i]);
}
done();
