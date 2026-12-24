// a school of each kind, close and from afar, with something large swimming through one of them
import { done, look, options, scene, shared, snap, THREE } from './kit.js';
import { createShoals, SHOAL_KINDS } from '../src/life/shoals.js';
import { createGhost } from '../src/life/steering.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(-60000, 30000, 40000);
const world = { bodies: [], clouds: [], altitude: () => 100 };
const shoals = createShoals(world, scene);
const whale = createGhost('humpback');
const at = new THREE.Vector3();
for (const kind of options.kind ? options.kind.split(',') : SHOAL_KINDS) {
  shoals.list.forEach((s) => {
    s.place = s.kind === kind && s.n === 0 ? { position: at.clone(), radius: 100 } : null;
    if (s.place) {
      s.centre.set(0, 0, 0);
      s.goal.set(0, 0, 60);
      s.heading.set(0, 0, 1);
      s.change = 1e9;
      s.shown = 1;
      s.ball = s.ballGoal = s.spec.shape === 1 || s.spec.shape === 2 ? 1 : 0;
    }
  });
  const eye = new THREE.Vector3(0, 0, 0);
  whale.position.set(-4, 0, -10);
  for (let i = 0; i < 12; i++) {
    shared.uT.value += 1 / 30;
    shoals.update(1 / 30, eye, options.whale ? [whale] : []);
  }
  const s = shoals.list.find((o) => o.place);
  const c = s.centre;
  const r = s.radius;
  look([c.x + r * 2.1, c.y + r * 0.35, c.z + r * 1.1], [c.x, c.y, c.z], 44);
  await snap(kind);
  if (options.close) {
    const d = s.spec.size;
    look([c.x + r * 0.7 + d * 4, c.y + d, c.z + d], [c.x + r * 0.3, c.y, c.z - r * 0.1], 40);
    await snap(kind + '-close');
  }
}
done();
