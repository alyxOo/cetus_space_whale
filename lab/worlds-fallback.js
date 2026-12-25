// What happens when a photograph cannot be loaded: the planet gets an invented ground instead
import { buildBody, done, look, scene, shared, snap } from './kit.js';
import { v3 } from '../src/core/math.js';
import { VOYAGES } from '../src/data/voyages.js';

await window.labExpects('404'); // the game says that a map is missing, and here that is as it should be
shared.uSunP.value.set(-0.7, 0.35, 0.75).multiplyScalar(1e6);
for (const [i, id] of ['earth', 'jupiter', 'mars', 'europa'].entries()) {
  const spec = { ...VOYAGES.solar.bodies.find((b) => b.id === id), at: v3((i - 1.5) * 3000, 0, 0), radius: 1200, map: 'missing' };
  const body = await buildBody(spec, { sunAt: shared.uSunP.value, parent: scene, awake: true });
  for (let k = 0; k < 2; k++) body.update(0.001, v3(0, 0, 20000), 3);
}
look([0, 0, 20000], [0, 0, 0], 20);
await snap('all');
done();
