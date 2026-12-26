// little balls must sit on the mouth, the blowholes, the eyes and the fin tips while the animal bends, turns and rolls.
// options: species=, detail=low (the coarse version)
import { canvas, done, draw, look, options, renderer, scene, shared, THREE } from './kit.js';
import { paintCube } from '../src/render/bake.js';
import { add } from '../src/render/material.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { v3 } from '../src/core/math.js';

shared.uSunP.value.set(60000, 70000, 50000);
shared.uSky.value = paintCube(
  64,
  'vec4 paint(vec3 d){return vec4(sqrt(mix(vec3(.02,.02,.09),vec3(.30,.06,.22),smoothstep(-.4,.9,d.y+.3*d.x))),1.);}',
).texture;
renderer.setClearColor(0x0a0a1c, 1);
const sheet = document.createElement('canvas');
sheet.width = 1440;
sheet.height = 810;
const pen = sheet.getContext('2d');
const names = (options.species ?? SPECIES_IDS.join()).split(',');
const balls = [];
const ball = (colour) => {
  const m = add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: colour, depthTest: false })), 9);
  balls.push(m);
  return m;
};
const at = v3();
names.forEach((name, i) => {
  const animal = createAnimal(name, { seed: 3, detail: options.detail ?? 'high', skin: 512 });
  animal.heading.setFromEuler(new THREE.Euler(0.3, 0.5, 0));
  animal.position.set(40, 5, -7);
  animal.turnOver(1, 1);
  for (let t = 0; t < 75; t++) animal.swim(1 / 60, { yaw: 0.9, lift: 0.3, fast: 0.6, effort: 0.8 });
  animal.gape = 0.4;
  for (let t = 0; t < 10; t++) animal.swim(1 / 60, { yaw: 0.9, lift: 0.3, fast: 0.6, effort: 0.8 });
  animal.lean = 0.4;
  animal.axes().place();
  balls.splice(0).forEach((b) => scene.remove(b));
  const L = animal.length;
  const put = (p, colour) => {
    const b = ball(colour);
    b.position.copy(p);
    b.scale.setScalar(L * 0.012);
  };
  put(animal.mouth, 0xffff00);
  animal.blowholes.forEach((p) => put(p, 0x00ff00));
  [0, 1].forEach((k) => put(animal.eyePosition(k, at), 0xffffff));
  animal.tips.forEach((p, k) => put(p, [0xff0000, 0x00ffff, 0xff00ff, 0x4080ff][k]));
  const c = animal.position;
  const D = L * (name === 'manta' ? 2.1 : name === 'narwhal' ? 1.8 : 1.45);
  look([c.x + D * 0.75, c.y + D * 0.55, c.z + D * 0.55], [c.x, c.y, c.z], 40);
  draw();
  pen.drawImage(canvas, (i % 3) * 480, Math.floor(i / 3) * 270, 480, 270);
  console.log(name, animal.triangles, 'triangles, tips', animal.tips.map((p) => p.distanceTo(c).toFixed(1)).join(' '));
  animal.dispose();
});
await window.saveShot(options.detail ?? 'high', sheet.toDataURL('image/jpeg', 0.92));
done();
