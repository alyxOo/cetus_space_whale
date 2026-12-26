// Every animal with its mouth wide open, from the side and from the front, with marks where the food goes in and where it disappears.
// options: kind (species, separated by commas), marks=0, detail=low|mid|high, gape=0.3 (how far it is open, up to 1), near=2 (so many times closer),
//   pouch=0.8 (how full the throat is), from=below
import { done, look, options, scene, shared, snap, THREE } from './kit.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { mouthOf } from '../src/play/feeding.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(60000, 50000, 60000);
const ball = (color, r) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color }));
  scene.add(mesh);
  return mesh;
};
const marks = [ball(0x00ff66, 1), ball(0xffee00, 1), ball(0xff3300, 1)];
for (const species of options.kind ? options.kind.split(',') : SPECIES_IDS) {
  const animal = createAnimal(species, { seed: 4, detail: options.detail ?? 'high', parent: scene });
  animal.gape = Number(options.gape ?? 1);
  animal.pouch = Number(options.pouch ?? 0);
  for (let i = 0; i < 90; i++) {
    shared.uT.value += 1 / 30;
    animal.swim(1 / 30, { fast: 0.2 });
  }
  animal.axes();
  animal.place();
  const s = SPECIES[species].view;
  const gate = new THREE.Vector3();
  const throat = new THREE.Vector3();
  const wide = mouthOf(animal, gate, throat);
  marks.forEach((m, i) => {
    m.visible = options.marks !== '0';
    m.position.copy([animal.mouth, gate, throat][i]);
    m.scale.setScalar(0.12 * s);
  });
  const g = gate;
  const far = (9 * s) / Number(options.near ?? 1);
  look([g.x + far, g.y + far * 0.05, g.z + far * 0.1], [g.x, g.y, g.z - 1.5 * s], 46);
  await snap(species + '-side');
  look([g.x + far * 0.35, g.y + far * 0.1, g.z + far * 0.95], [g.x, g.y, g.z - 1.5 * s], 46);
  await snap(species + '-front');
  if (options.from === 'below') {
    look([g.x + far * 0.25, g.y - far * 0.6, g.z + far * 0.75], [g.x, g.y, g.z - 1.2 * s], 46);
    await snap(species + '-below');
  }
  console.log(
    species,
    'opening',
    wide.toFixed(2),
    'units wide, gate',
    gate.distanceTo(animal.mouth).toFixed(2),
    'from the lip, throat',
    throat.distanceTo(gate).toFixed(2),
    'behind it',
  );
  animal.dispose();
}
done();
