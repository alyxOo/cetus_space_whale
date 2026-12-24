// The solar wind from far away, from beside a stream and from inside it, then what belongs to the planets, the belt and the edge of it all.
// usage: node test/lab.mjs lab/phenomena-solar.js 640 360
import { camera, done, options, shared, snap } from './kit.js';
import { aim, drawWorlds, paintSky, setUp } from './phenomena-kit.js';
import { v3 } from '../src/core/math.js';

options.voyage = 'solar';
paintSky();
const { world, phenomena } = setUp();
drawWorlds(world);
const player = { position: camera.position, forward: v3(0, 0, 1), voice: 1 };
const find = (id) => phenomena.list.find((o) => o.id === id);
async function show(name, from, target, fov) {
  for (let t = 0; t < 1.5; t += 1 / 20) {
    shared.uT.value += 1 / 20;
    aim(from, target, fov);
    phenomena.update(1 / 20, camera.position, player);
  }
  await snap(name);
}
// a place on a stream, 95 000 units from the Sun
phenomena.update(1e-3, v3(67000, 0, 67000), player);
const stream = find('solarWind').position.clone();
const out = stream.clone().setY(0).normalize();
const beside = (across, high) =>
  stream
    .clone()
    .addScaledVector(v3(-out.z, 0, out.x), across)
    .add(v3(0, high, 0));
await show('wind-above', v3(40000, 260000, 200000), v3());
await show('wind-100000', beside(60000, 80000), stream);
await show('wind-60000', beside(45000, 40000), stream);
await show('wind-30000', beside(24000, 18000), stream);
await show('wind-inside', beside(0, 60), stream.clone().addScaledVector(out, 9000));

const near = (id, x, y, z) =>
  find(id)
    .position.clone()
    .add(v3(x, y, z).multiplyScalar(find(id).radius));
await show('torus', near('ioTorus', 5, 3, 5), world.bodies.find((b) => b.id === 'jupiter').position);
await show('polar', near('earthAurora', 1.1, 1.2, 1.4), find('earthAurora').position);
await show('hexagon', near('hexagon', 0.6, 1.6, 0.6), find('hexagon').position);
phenomena.update(1e-3, v3(-130000, 0, 90000), player);
await show('belt', near('belt', 0, 0.1, 0), near('belt', 1, 0, 1));
await show('edge', near('heliopause', 0.1, 0.1, -0.2), near('heliopause', -1, 0.6, 0));
done();
