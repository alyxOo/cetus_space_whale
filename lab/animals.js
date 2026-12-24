// contact sheets of the animals. options: species=orca,dolphin shots=views,mouth,seeds,calf,stroke,roll skin=1024
// shots=together: all of them side by side in their true sizes, with a diver of 1.8 metres and a bar of 10 metres
import { camera, canvas, done, look, options, renderer, scene, shared, THREE } from './kit.js';
import { paintCube } from '../src/render/bake.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES_IDS, SPECIES } from '../src/data/species.js';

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
if (shots.includes('together')) {
  const METRE = 1 / 1.1;
  // [who, how far to the right, how high], all of them looking to the left
  const places = [
    ['bluewhale', 0, 8.6],
    ['spermwhale', -8.6, 2.6],
    ['humpback', 7.4, 2.6],
    ['whaleshark', -11.4, -2.6],
    ['orca', -3.2, -2.4, 'bull'],
    ['orca', 4, -2.4, 'cow'],
    ['narwhal', 12.2, -2.4, 'bull'],
    ['dolphin', -11.6, -6.6],
    ['hammerhead', -7.4, -6.6],
    ['manta', -2.9, -6.8],
    ['dolphin', 5.4, -6.6, 'calf'],
    ['humpback', 9.6, -6.6, 'calf'],
  ];
  // bulls and cows look different, the seed decides which one it is
  function find(name, who, seed) {
    const animal = createAnimal(name, { seed, skin: 512, age: who === 'calf' ? 'calf' : 'adult' });
    if ((who !== 'bull' && who !== 'cow') || animal.bull === (who === 'bull')) return animal;
    animal.dispose();
    return find(name, who, seed + 1);
  }
  const all = [];
  for (const [name, x, y, who] of places) {
    await new Promise((go) => setTimeout(go)); // twelve animals in one go take so long that the page would count as stuck
    const animal = find(name, who, +(options.seed ?? SPECIES[name].seed));
    // the flat manta leans over, so that its back shows
    animal.heading.setFromEuler(new THREE.Euler(0, -Math.PI / 2, name === 'manta' ? -0.95 : 0, 'YXZ'));
    animal.position.set(x, y, 0);
    animal.uniforms.uWave.value[1] = 0;
    all.push(animal.axes().place());
  }
  const bright = new THREE.MeshBasicMaterial({ color: 0xffd080 });
  const put = (geometry, x, y) => {
    const mesh = new THREE.Mesh(geometry, bright);
    mesh.position.set(x, y, 0);
    scene.add(mesh);
    return mesh;
  };
  put(new THREE.CapsuleGeometry(0.2 * METRE, 1.4 * METRE, 6, 12), 1.6, -6.6);
  put(new THREE.BoxGeometry(10 * METRE, 0.08, 0.08), -9.6, -8.6);
  camera.near = 1;
  look([0, 0.2, 90], [0, 0.2, 0], 12.4);
  const { snap } = await import('./kit.js');
  await snap('together');
  for (const animal of all)
    console.log(animal.species, animal.age, 'length', animal.length.toFixed(2), 'units', (animal.length * 1.1).toFixed(1), 'metres');
  all.forEach((animal) => animal.dispose());
  names.length = 0;
}
for (const name of names) {
  const start = performance.now();
  const animal = createAnimal(name, { seed: +(options.seed ?? SPECIES[name].seed), skin });
  animal.uniforms.uGlow.value = +(options.glow ?? 0);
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
done();
