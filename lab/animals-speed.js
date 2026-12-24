// how long 30 animals take per frame on the processor, and whether everything is given back afterwards
import { done, draw, look, renderer } from './kit.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { v3 } from '../src/core/math.js';

look([0, 10, 60], [0, 0, 0], 50);
const herd = Array.from({ length: 30 }, (_, i) => {
  const animal = createAnimal(SPECIES_IDS[i % 9], { seed: i, detail: i < 4 ? 'high' : 'low', skin: 256 });
  animal.position.set((i % 6) * 12 - 30, 0, -Math.floor(i / 6) * 16);
  animal.look = v3(0, 5, 0);
  return animal;
});
const frame = () =>
  herd.forEach((a) =>
    a
      .swim(1 / 60, { yaw: 0.3, fast: 0.5, effort: 0.2 })
      .axes()
      .place(),
  );
for (let i = 0; i < 200; i++) frame();
const start = performance.now();
for (let i = 0; i < 1000; i++) frame();
console.log('30 animals: ' + ((performance.now() - start) / 1000).toFixed(3) + ' ms per frame');
const bad = herd.filter(
  (a) => ![...a.mesh.matrixWorld.elements, ...a.mouth.toArray(), ...a.tips.flatMap((t) => t.toArray())].every(Number.isFinite),
);
console.log('not a number in', bad.length, 'animals');
draw();
const { memory, programs } = renderer.info;
console.log('programs', programs.length, 'textures', memory.textures, 'geometries', memory.geometries);
// a slow machine must see the same movement: ten long steps against many short ones
const [a, b] = [0, 1].map(() => createAnimal('orca', { seed: 5, skin: 128, detail: 'low' }));
for (let i = 0; i < 100; i++) a.swim(0.02, { yaw: 0.8, fast: 0.4 });
for (let i = 0; i < 10; i++) b.swim(0.2, { yaw: 0.8, fast: 0.4 });
console.log(
  'turn after 2 s:',
  a.uniforms.uTurn.value[0].toFixed(3),
  b.uniforms.uTurn.value[0].toFixed(3),
  'phase',
  a.uniforms.uWave.value[0].toFixed(2),
  b.uniforms.uWave.value[0].toFixed(2),
);
herd.concat(a, b).forEach((x) => x.dispose());
draw();
console.log('after dispose: textures', renderer.info.memory.textures);
done();
