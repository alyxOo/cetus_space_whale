// contact sheets of the animals. options: species=orca,dolphin shots=views,mouth,seeds,calf,stroke,roll skin=1024
import { camera, canvas, done, look, options, renderer, shared, snap, THREE } from './kit.js';
import { paintCube, drawPass, FLAT } from '../src/render/bake.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES_IDS, SPECIES } from '../src/data/species.js';
import { v3 } from '../src/core/math.js';

const names = (options.species ?? SPECIES_IDS.join()).split(',');
const shots = (options.shots ?? 'views').split(',');
const skin = +(options.skin ?? 1024);
shared.uSunP.value.set(options.sunx ?? 60000, 70000, options.sunz ?? 50000);
shared.uSky.value = paintCube(
  64,
  'vec4 paint(vec3 d){return vec4(sqrt(mix(vec3(.02,.02,.09),vec3(.30,.06,.22),smoothstep(-.4,.9,d.y+.3*d.x))),1.);}',
).texture;
renderer.setClearColor(0x0a0a1c, 1);

/* a sheet of small pictures in one shot */
const W = innerWidth;
const H = innerHeight;
const copy = document.createElement('canvas');
const pen = copy.getContext('2d');
async function sheet(name, columns, rows, cells) {
  copy.width = 1440;
  copy.height = (copy.width / columns / (W / H)) * rows;
  const w = copy.width / columns;
  const h = copy.height / rows;
  const { draw } = await import('./kit.js');
  for (let i = 0; i < cells.length; i++) {
    cells[i]();
    draw();
    pen.drawImage(canvas, (i % columns) * w, Math.floor(i / columns) * h, w, h);
  }
  await window.saveShot(name, copy.toDataURL('image/jpeg', 0.9));
}
const settle = (animal, how = {}, seconds = 2) => {
  for (let t = 0; t < seconds; t += 1 / 30) animal.swim(1 / 30, how);
  animal.axes().place();
};
for (const name of names) {
  const start = performance.now();
  const animal = createAnimal(name, { seed: +(options.seed ?? 3), skin });
  settle(animal);
  const L = animal.length;
  const reach = name === 'manta' ? 1.75 : name === 'narwhal' ? 1.3 : 1;
  const D = L * 1.5 * reach;
  const mid = name === 'narwhal' ? [0, 0, L * 0.12] : [0, 0, -L * 0.06];
  const view =
    (x, y, z, k = 1, at = mid) =>
    () =>
      look([at[0] + x * D * k, at[1] + y * D * k, at[2] + z * D * k], at, 40);
  console.log(
    name,
    'triangles',
    animal.triangles,
    'girth',
    animal.girth.toFixed(2),
    'depth',
    animal.depth.toFixed(2),
    Math.round(performance.now() - start) + ' ms',
  );
  if (shots.includes('views'))
    await sheet(name + '-views', 3, 2, [
      view(1, 0.05, 0),
      view(0.02, 1, 0.01),
      view(0.02, -1, 0.01),
      view(0.12, 0.08, 1, 0.75),
      view(0.72, 0.3, 0.72, 0.85),
      view(-0.6, 0.38, -0.8, 0.9),
    ]);
  if (shots.includes('mouth')) {
    animal.gape = 1;
    animal.pouch = 0.8;
    settle(animal);
    const at = [0, -L * 0.03, L * (name === 'manta' ? 0.35 : 0.34)];
    await sheet(name + '-mouth', 3, 2, [
      view(1, 0.0, 0.1),
      view(0.3, -0.1, 0.55, 0.62, at),
      view(0.02, 0.0, 0.62, 0.6, at),
      view(0.5, 0.12, 0.25, 0.7, at),
      view(-0.5, -0.4, 0.3, 0.8, at),
      view(0.45, 0.45, 0.45, 0.75, at),
    ]);
    animal.gape = 0;
    animal.pouch = 0;
    settle(animal);
  }
  if (shots.includes('stroke')) {
    const cells = [];
    for (let i = 0; i < 9; i++)
      cells.push(() => {
        for (let t = 0; t < 8; t++) animal.swim(1 / 60, { fast: 0.6, effort: 0.5, yaw: i > 5 ? 0.9 : 0 });
        animal.axes().place();
        view(0.75, 0.35, i > 5 ? 0.5 : 0.35)();
      });
    await sheet(name + '-stroke', 3, 3, cells);
  }
  if (shots.includes('roll')) {
    animal.turnOver(1, 1);
    const cells = [];
    for (let i = 0; i < 9; i++)
      cells.push(() => {
        for (let t = 0; t < 14; t++) animal.swim(1 / 60, { fast: 0.2, effort: 0 });
        animal.axes().place();
        view(0.75, 0.3, 0.45)();
      });
    await sheet(name + '-roll', 3, 3, cells);
    animal.turnOver(1, -1);
    settle(animal, {}, 6);
  }
  if (shots.includes('calf') && SPECIES[name].kind === 'mammal') {
    const calf = createAnimal(name, { seed: 8, age: 'calf', skin });
    calf.position.set(-(animal.girth + calf.girth * 1.15), -animal.depth * 0.55, L * 0.02);
    settle(calf);
    await sheet(name + '-calf', 3, 2, [
      view(-1, 0.1, 0.1),
      view(-0.6, 0.35, 0.7, 0.8),
      view(-0.4, -0.5, 0.5, 0.8),
      view(-0.45, 0.1, 0.25, 0.8, [calf.position.x, calf.position.y, calf.position.z + 0.6]),
      view(0.05, 1, 0),
      view(-0.2, 0.2, 1, 0.8),
    ]);
    calf.dispose();
  }
  animal.dispose();
  if (shots.includes('seeds')) {
    const cells = [];
    for (const seed of [11, 24, 57]) {
      let one;
      cells.push(() => {
        one = createAnimal(name, { seed, skin });
        settle(one);
        view(0.8, 0.35, 0.3, 0.9)();
      });
    }
    // one at a time, so they do not cover each other
    const { draw } = await import('./kit.js');
    copy.width = 1440;
    copy.height = (480 / (W / H)) * 2;
    let i = 0;
    for (const seed of [11, 24, 57]) {
      const one = createAnimal(name, { seed, skin });
      settle(one);
      for (const [k, v] of [view(0.85, 0.3, 0.3, 0.9), name === 'manta' ? view(0.05, -1, 0, 0.8) : view(-0.8, -0.35, 0.4, 0.9)].entries()) {
        v();
        draw();
        pen.drawImage(canvas, i * 480, (k * copy.height) / 2, 480, copy.height / 2);
      }
      i++;
      one.dispose();
    }
    await window.saveShot(name + '-seeds', copy.toDataURL('image/jpeg', 0.9));
  }
}
void [camera, snap, THREE, drawPass, FLAT, v3];
done();
