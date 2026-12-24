// One school of each kind over time, from close and from the middle distance.
// options: kind, seconds (before the first picture), shots (how many), every (seconds between them), ball=1 (a turning ball), whale=1 (something large
// swims through again and again), close=1 (also from close by), far=1 (also from far away), fps
import { done, look, options, scene, shared, snap, THREE } from './kit.js';
import { createShoals, SHOAL_KINDS } from '../src/life/shoals.js';
import { settle } from '../src/life/school.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(-60000, 30000, 40000);
// far out, where the numbers are rough
const home = new THREE.Vector3(120000, 3000, -90000);
const world = { bodies: [], clouds: [], altitude: () => 100 };
const shoals = createShoals(world, scene);
const { seconds = 8, shots = 3, every = 0.5, fps = 30 } = options;
const whale = {
  position: new THREE.Vector3(),
  forward: new THREE.Vector3(1, 0, 0.3).normalize(),
  length: 12.6,
  girth: 1.44,
  depth: 1.36,
  speed: 42,
};
const shape = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x223344 }));
shape.scale.set(whale.girth, whale.depth, whale.length / 2);
shape.visible = false;
scene.add(shape);
const eye = new THREE.Vector3();
const spent = [];
for (const kind of options.kind ? options.kind.split(',') : SHOAL_KINDS) {
  for (const s of shoals.list) {
    s.place = s.kind === kind && s.n === 0 ? { position: home, radius: 400 } : null;
    if (!s.place) {
      s.shown = 0;
      continue;
    }
    s.centre.copy(home);
    s.heading.set(0, 0, 1);
    s.goal.set(0, 0, 80).add(home);
    s.change = 1e9;
    s.shown = 1;
    s.ball = s.ballGoal = options.ball ? 1 : 0;
    settle(s);
  }
  const s = shoals.list.find((o) => o.place);
  const c = s.centre;
  let time = 0;
  const run = (span) => {
    for (let t = 0; t < span; t += 1 / fps) {
      time += 1 / fps;
      shared.uT.value += 1 / fps;
      if (s.goal.distanceTo(c) < 25) s.goal.set(Math.cos(time * 0.4) * 60, 8, Math.sin(time * 0.4) * 60).add(c);
      if (options.whale) whale.position.copy(c).addScaledVector(whale.forward, ((time % 4) - 2.2) * whale.speed);
      const start = performance.now();
      shoals.update(1 / fps, eye, options.whale ? [whale] : []);
      spent.push(performance.now() - start);
    }
  };
  eye.copy(c).add(new THREE.Vector3(10, 3, 0));
  run(Number(seconds));
  shape.visible = !!options.whale;
  shape.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), whale.forward);
  const r = Math.max(s.radius, s.spec.shape === 'stream' && !options.ball ? s.long * 0.75 : 0);
  for (let i = 0; i < Number(shots); i++) {
    if (i) run(Number(every));
    shape.position.copy(whale.position);
    const at = (x, y, z) => {
      eye.set(x, y, z).add(c);
      look(eye.toArray(), c.toArray(), 44);
    };
    at(r * 2.1, r * 0.5, r * 1.1);
    run(1 / fps);
    await snap(`${kind}-${i}`);
    if (options.close) {
      at(r * 0.75, r * 0.12, r * 0.3);
      run(0.5); // the closest ones get their fine shapes within a few steps
      at(r * 0.75, r * 0.12, r * 0.3);
      run(1 / fps);
      await snap(`${kind}-${i}-close`);
    }
    if (options.far) {
      at(150, 20, 60);
      run(1 / fps);
      await snap(`${kind}-${i}-far`);
    }
  }
  spent.sort((a, b) => a - b);
  console.log(
    `${kind}: ${s.crowd.n} fish, ${(spent.reduce((a, b) => a + b, 0) / spent.length).toFixed(2)} ms a frame at ${fps} frames a second, slowest ${spent.at(-1).toFixed(1)}`,
  );
  spent.length = 0;
}
done();
