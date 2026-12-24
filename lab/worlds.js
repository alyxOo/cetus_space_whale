// Every recipe for the ground, side by side. Options: only=ocean,ice  wake=0..1  sun=x,y,z
import { done, look, options, scene, shared, snap } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createBody } from '../src/world/bodies.js';
import { SURFACE_IDS } from '../src/world/surfaces.js';
import { SAMPLES } from './worlds-samples.js';

const ids = options.only ? options.only.split(',') : SURFACE_IDS;
const sun = options.sun ? options.sun.split(',').map(Number) : [-0.7, 0.35, 0.75];
shared.uSunP.value.set(...sun).multiplyScalar(1e6);
const columns = Math.ceil(Math.sqrt(ids.length * 1.78));
const rows = Math.ceil(ids.length / columns);
const R = 1200;
const started = performance.now();
for (const [i, id] of ids.entries()) {
  const at = v3(((i % columns) - (columns - 1) / 2) * R * 2.5, ((rows - 1) / 2 - Math.floor(i / columns)) * R * 2.5, 0);
  const t = performance.now();
  const body = await createBody(
    { id, name: id, at, radius: R, surface: id, ...SAMPLES[id] },
    { sunAt: shared.uSunP.value, parent: scene, awake: false },
  );
  body.wake = Number(options.wake ?? 1);
  body.wakeFrom.set(-0.5, 0.4, 0.8);
  body.update(0, v3(at.x, at.y, 60000), 3);
  body.update(0, v3(at.x, at.y, 60000), 3);
  console.log(
    id,
    Math.round(performance.now() - t) + ' ms',
    'highest',
    body.highest.toFixed(1),
    'ground',
    body.ground(v3(at.x, at.y, R)).toFixed(2),
  );
}
const distance = (Math.max(rows, columns / 1.78) * R * 2.5) / 2 / Math.tan((10 * Math.PI) / 180);
look([0, 0, distance], [0, 0, 0], 20);
await snap('all');
console.log('all', Math.round(performance.now() - started) + ' ms');
done();
