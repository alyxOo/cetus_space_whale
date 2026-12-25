// close looks at heads and skins, from 5 units or less: head, eye, blowhole, flank and belly on one sheet. options: species=, seed=, skin=, age=, glow=
import { camera, canvas, done, draw, look, options, renderer, shared } from './kit.js';
import { paintCube } from '../src/render/bake.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { v3 } from '../src/core/math.js';

camera.near = 0.03;
const names = (options.species ?? SPECIES_IDS.join()).split(',');
shared.uSunP.value.set(60000, 70000, 50000);
shared.uSky.value = paintCube(
  64,
  'vec4 paint(vec3 d){return vec4(sqrt(mix(vec3(.02,.02,.09),vec3(.30,.06,.22),smoothstep(-.4,.9,d.y+.3*d.x))),1.);}',
).texture;
renderer.setClearColor(0x0a0a1c, 1);
const sheet = document.createElement('canvas');
sheet.width = 1440;
sheet.height = 540;
const pen = sheet.getContext('2d');
for (const name of names) {
  const animal = createAnimal(name, {
    seed: +(options.seed ?? SPECIES[name].seed),
    skin: +(options.skin ?? 2048),
    age: options.age ?? 'adult',
  });
  animal.look = v3(animal.length * 2, animal.length * 0.3, animal.length * 1.2);
  animal.uniforms.uGlow.value = +(options.glow ?? 0);
  for (let t = 0; t < 60; t++) animal.swim(1 / 30, {});
  animal.blow = 1;
  for (let t = 0; t < 10; t++) animal.swim(1 / 30, {});
  animal.axes().place();
  const L = animal.length;
  const eye = animal.eyePosition(0);
  const hole = animal.blowholes[0] ?? animal.mouth;
  const cells = [
    [[eye.x + L * 0.3, eye.y + L * 0.05, eye.z + L * 0.1], [eye.x, eye.y, eye.z - L * 0.02], 40], // head from the side
    [[eye.x + L * 0.05, eye.y + L * 0.006, eye.z + L * 0.012], [eye.x, eye.y, eye.z], 40], // eye
    [[hole.x + L * 0.05, hole.y + L * 0.14, hole.z - L * 0.05], [hole.x, hole.y, hole.z], 40], // blowhole
    [[L * 0.3, L * 0.12, -L * 0.05], [0, 0, -L * 0.08], 40], // flank
    [[L * 0.1, -L * 0.36, L * 0.16], [0, 0, L * 0.12], 40], // throat and belly
    [[L * 0.05, L * 0.05, L * 0.75], [0, -L * 0.02, L * 0.3], 34], // from in front
  ];
  cells.forEach(([from, at, fov], i) => {
    look(from, at, fov);
    draw();
    pen.drawImage(canvas, (i % 3) * 480, Math.floor(i / 3) * 270, 480, 270);
  });
  await window.saveShot(name + (options.age ? '-' + options.age : ''), sheet.toDataURL('image/jpeg', 0.92));
  animal.dispose();
}
done();
