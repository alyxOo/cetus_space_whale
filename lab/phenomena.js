// Shows one landmark from several sides. The places in `at` are counted from its middle, in units of the map: x,y,z and if you like the angle of the lens and x,y,z to look at.
// usage: node test/lab.mjs lab/phenomena.js 640 360 id=m77 at='9000,4200,5200;1500,120,700,70,0,0,0' voyage=cetus t=7
// t: seconds before the first picture, voice=1: you sing, name: a word for the names of the pictures
import { camera, done, options, shared, snap } from './kit.js';
import { aim, drawWorlds, paintSky, setUp } from './phenomena-kit.js';
import { v3 } from '../src/core/math.js';

paintSky();
const { world, phenomena } = setUp();
drawWorlds(world);
const id = options.id ?? 'm77';
const item = phenomena.list.find((o) => o.id === id);
const views = (options.at ?? '9000,4200,5200;3000,900,1200;900,260,300').split(';').map((s) => s.split(',').map(Number));
const player = { position: camera.position, forward: v3(0, 0, 1), voice: +(options.voice ?? 0) };
const there = (x, y, z) => item.thing.group.localToWorld(v3(x, y, z));
const seconds = +(options.t ?? 7);
for (const [n, [x, y, z, fov, tx = 0, ty = 0, tz = 0]] of views.entries()) {
  for (let t = 0; t < (n ? 0.5 : seconds); t += 1 / 20) {
    shared.uT.value += 1 / 20;
    aim(there(x, y, z), there(tx, ty, tz), fov);
    phenomena.update(1 / 20, camera.position, player);
  }
  await snap(`${id}-${options.name ?? ''}${n}`);
}
done();
