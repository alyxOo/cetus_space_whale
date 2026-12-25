// Stars, and a ring from outside and inside. Options: only=mira,uv,sun,ring,inside,outrun  natural=1 (the sky of the solar system). For the real rings see lab/worlds-voyage.js
import { buildBody, done, look, options, scene, shared, snap } from './kit.js';
import { v3 } from '../src/core/math.js';
import { createSky } from '../src/world/sky.js';
import { createStar } from '../src/world/star.js';
import { createSlicedSun } from '../src/world/sun.js';
import { ringPoint } from '../src/world/rings.js';
import { SAMPLES } from './worlds-samples.js';

createSky({ natural: Number(options.natural ?? 0) }, scene);
const wanted = (options.only ?? 'mira,uv,sun,ring,inside,outrun').split(',');
const eye = v3();
const see = async (body, name, from, at, fov = 46, time = 30) => {
  look(from, at, fov);
  eye.set(...from);
  shared.uT.value = time;
  for (let i = 0; i < 2; i++) body?.update(0.001, eye, time);
  await snap(name);
};
const stars = {
  mira: { id: 'mira', name: 'Mira', at: v3(), radius: 2600, ink: ['#5a0c18', '#ff5a24', '#ffc870', '#ffe0a8'], seed: 3 },
  uv: {
    id: 'uv',
    name: 'UV Ceti',
    at: v3(),
    radius: 700,
    ink: ['#6a1010', '#ff4a30', '#ffa080', '#ffe0d0'],
    grain: 1.4,
    seed: 5,
    flares: 22,
  },
  sun: {
    id: 'sun',
    name: 'The Sun',
    at: v3(),
    radius: 5000,
    ink: ['#c04a08', '#ffa028', '#ffe8a0', '#fffbe8'],
    grain: 1.9,
    calm: 0.85,
    seed: 7,
  },
};
for (const id of ['mira', 'uv', 'sun'])
  if (wanted.includes(id)) {
    const spec = stars[id];
    const star = createStar(spec, { parent: scene, awake: true });
    const R = spec.radius;
    await see(star, id + '-whole', [0, 0, R * 3.4], [0, 0, 0], 46, id === 'uv' ? 22.6 : 30);
    await see(star, id + '-near', [0, R * 0.55, R * 1.12], [-R * 0.5, R * 0.9, 0], 60);
    if (id === 'mira') {
      star.wake = 0.45;
      star.awake = false;
      star.wakeFrom.set(-0.4, 0.5, 0.8);
      await see(star, 'mira-half', [0, 0, R * 3.4], [0, 0, 0]);
    }
    star.dispose();
  }
if (wanted.includes('ring') || wanted.includes('inside')) {
  shared.uSunP.value.set(-0.8, 0.35, 0.45).multiplyScalar(1e6);
  const R = 3000;
  const body = await buildBody(
    {
      id: 'menkar',
      name: 'Menkar',
      at: v3(),
      radius: R,
      surface: 'bands',
      ...SAMPLES.bands,
      tilt: 26,
      lean: 15,
      ring: { profile: 'own', seed: 5, inner: 1.38, outer: 2.4 },
    },
    { sunAt: shared.uSunP.value, parent: scene, awake: true },
  );
  if (wanted.includes('ring')) {
    await see(body, 'ring-whole', [R * 1.2, R * 1.5, R * 5], [0, 0, 0]);
    await see(body, 'ring-shadow', [R * 2.2, R * 0.9, -R * 2.6], [0, 0, 0], 60);
  }
  if (wanted.includes('inside')) {
    const p = ringPoint(body, 0.13, 0.5);
    p.addScaledVector(body.ring.axis, 46);
    await see(body, 'ring-inside', p.toArray(), [0, R * 0.25, 0], 60);
  }
  body.dispose();
}
if (wanted.includes('outrun')) {
  const p = v3(-100000, 40000, -60000);
  shared.uSunP.value.copy(p);
  createSlicedSun({ position: p, radius: 30500 }, scene);
  await see(null, 'outrun', [0, 0, 0], [-1, 0.4, -0.6], 60);
}
done();
