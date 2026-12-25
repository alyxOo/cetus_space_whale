// the companions of whale shark, manta and hammerhead, or of any other host. options: kind (species, separated by commas)
import { done, look, options, scene, shared, snap } from './kit.js';
import { createEscorts } from '../src/life/escorts.js';
import { createAnimal } from '../src/life/animal.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(-50000, 60000, 60000);
const escorts = createEscorts(scene);
for (const species of (options.kind ?? 'whaleshark,manta,hammerhead').split(',')) {
  const host = createAnimal(species, { seed: 3, detail: 'low' });
  host.speed = 30;
  escorts.attach(host);
  for (let i = 0; i < 40; i++) {
    shared.uT.value += 1 / 30;
    host.gape = species === 'manta' ? 0.7 : 0.3;
    host.swim(1 / 30, { yaw: 0, lift: 0 });
    host.place();
    escorts.update(1 / 30, host.position);
  }
  const L = host.length;
  look([L * 0.62, -L * 0.28, L * 0.95], [0, -L * 0.03, L * 0.12], 42);
  await snap(species);
  look([L * 0.3, -L * 0.1, L * 0.75], [0, -L * 0.03, L * 0.42], 38);
  await snap(species + '-head');
  escorts.release(host);
  host.dispose();
}
done();
