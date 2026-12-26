// how long it takes to make animals: the first of its kind builds the shape, the next ones only get a skin. options: kind (species, separated by commas)
import { done, options, renderer, shared } from './kit.js';
import { createAnimal } from '../src/life/animal.js';
import { startSky } from './life-sky.js';

startSky();
shared.uT.value = 1;
const gl = renderer.getContext();
const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
for (const species of (options.kind ?? 'humpback,dolphin,orca').split(','))
  for (const detail of ['low', 'high']) {
    const times = [];
    for (let i = 0; i < 4; i++) {
      const start = performance.now();
      const animal = createAnimal(species, { seed: 1, detail });
      const cpu = performance.now() - start;
      wait();
      times.push(`${cpu.toFixed(0)}+${(performance.now() - start - cpu).toFixed(0)}`);
      if (i === 3) console.log(species, detail, animal.triangles, 'triangles', times.join('  '), 'ms, processor + picture');
    }
  }
done();
