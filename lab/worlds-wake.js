// A world falls asleep and wakes: three moments. Options: only=ocean
import { done, look, options, scene, shared, snap } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createBody } from '../src/world/bodies.js';
import { createSky } from '../src/world/sky.js';
import { SAMPLES } from './worlds-samples.js';

createSky({}, scene);
shared.uSunP.value.set(-0.75, 0.3, 0.6).multiplyScalar(1e6);
const R = 1200;
for (const id of (options.only ?? 'ocean,lava').split(',')) {
  const body = await createBody(
    { id, name: id, at: v3(), radius: R, surface: id, ...SAMPLES[id] },
    { sunAt: shared.uSunP.value, parent: scene, awake: false },
  );
  body.wakeFrom.set(-0.1, 0.1, 0.9);
  const eye = v3(R * 0.4, R * 0.5, R * 2.7);
  look(eye.toArray(), [0, 0, 0], 50);
  for (const wake of [0, 0.4, 0.75]) {
    body.wake = wake;
    body.hum = wake ? 0 : 0.8;
    for (let i = 0; i < 2; i++) body.update(0.001, eye, 40);
    await snap(id + '-' + wake * 100);
  }
  body.dispose();
}
done();
