// One world seen from three distances. Options: only=ocean  views=whole,near,low  sharp=0|1  wake=0..1  sun=x,y,z  radius=1200  sky=0 (without a sky).
// For low: x, y (where you are), dx (to the side that you look at), height (in radii). For real planets see lab/worlds-voyage.js
import { buildBody, done, look, options, scene, shared, snap } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createSky } from '../src/world/sky.js';
import { SAMPLES } from './worlds-samples.js';

const R = Number(options.radius ?? 1200);
if (options.sky !== '0') createSky({}, scene);
for (const id of (options.only ?? 'ocean').split(',')) {
  const sun = options.sun ? options.sun.split(',').map(Number) : [-0.75, 0.3, 0.6];
  shared.uSunP.value.set(...sun).multiplyScalar(1e6);
  const t = performance.now();
  const spec = { id, name: id, at: v3(), radius: R, surface: id, tilt: 0, lean: 0, ...SAMPLES[id] };
  const body = await buildBody(spec, { sunAt: shared.uSunP.value, parent: scene, awake: false });
  body.wake = Number(options.wake ?? 1);
  body.wakeFrom.set(-0.2, 0.2, 0.9);
  if (options.sharp !== '0') await body.finish([4]);
  const eye = v3();
  const see = async (name, from, at, fov, up) => {
    look(from, at, fov, up);
    eye.set(...from);
    for (let i = 0; i < 2; i++) body.update(0.001, eye, 40);
    await snap(id + '-' + name);
  };
  const views = {
    whole: () => see('whole', [R * 0.4, R * 0.5, R * 3.2], [0, 0, 0], 46),
    near: () => see('near', [0, R * 0.25, R * 1.32], [-R * 0.25, R * 0.42, R * 0.6], 60),
    // low over the ground, looking to the horizon
    low: () => {
      const d = v3(Number(options.x ?? 0.05), Number(options.y ?? -0.12), 1).normalize();
      const ground = R + body.ground(d.clone().multiplyScalar(R));
      const from = d.clone().multiplyScalar(ground + R * Number(options.height ?? 0.03));
      return see('low', from.toArray(), [from.x + R * Number(options.dx ?? -0.35), from.y + R * 0.35, from.z - R * 0.085], 60, d.toArray());
    },
  };
  for (const view of (options.views ?? 'whole,near,low').split(',')) await views[view]();
  console.log(id, Math.round(performance.now() - t) + ' ms');
  body.dispose();
}
done();
