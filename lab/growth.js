// What grows on a world, on its real ground. Options: world (an id from the voyages, thetaCeti), or ground (a recipe) with radius and seed, night=1, sun (degrees above the horizon, else 35),
// views (separated by commas): wide, low, close, above, song. kind (which crop close looks at), h (units above the ground), turn (degrees round the spot), away
// (close: how many times its height away), song (seconds since it began), asleep=1, plain=1 (without glow), spot (another place, a number), count=1 (what is drawn)
import { buildBody, camera, done, draw, look, marks, options, renderer, scene, shared, waves } from './kit.js';
import { canvas } from '../src/render/stage.js';
import { v3 } from '../src/core/math.js';
import { createRandom } from '../src/core/random.js';
import { VOYAGES } from '../src/data/voyages.js';
import { dressPicture, drawPicture, resizePictures } from '../src/render/post.js';
import { createBody } from '../src/world/bodies.js';
import { createGrowth } from '../src/world/growth.js';
import { createSky } from '../src/world/sky.js';
import { SURFACES } from '../src/world/surfaces.js';
import { SAMPLES } from './worlds-samples.js';

const has = (name, usual) => Number(options[name] ?? usual);
const known = [...VOYAGES.cetus.bodies, ...VOYAGES.solar.bodies].find(({ id }) => id === (options.world ?? 'thetaCeti'));
const { ground } = options;
const invented = { id: ground, name: ground, surface: ground, radius: has('radius', 3750), at: v3(40000, 9000, -30000), tilt: 9, lean: 5 };
const spec = ground ? { ...invented, ...SAMPLES[ground], seed: has('seed', SAMPLES[ground]?.seed) } : known;
const R = spec.radius;
// quick=1: gentle hills instead of the real ones, which take longest to paint
if (options.quick)
  SURFACES[spec.surface].paint =
    `float rise(vec3 p){return .0035+.0045*gn(p*21.);}vec2 look(vec3 p,float h){return vec2(HIGH(${options.quick}+h*6.),.5+.5*gn(p*9.+4.));}`;
const began = performance.now();
const tell = (what) => console.log(what, ((performance.now() - began) / 1000).toFixed(1) + ' s');
createSky({}, scene);
tell('sky');
shared.uT.value = 40;
const place = { sunAt: shared.uSunP.value, parent: scene, awake: !options.asleep };
let body;
if (options.quick) {
  body = createBody({ spec: { ...spec, clouds: null }, maps: null }, { marks, waves, ...place });
  await body.paint();
} else body = await buildBody(spec, place);
const growth = createGrowth({ bodies: [body], waves, parent: scene });
tell('world');
while (await growth.openNext());
tell('plants');

/** a place where something grows: the best of many */
const random = createRandom(has('spot', 3));
const up = v3();
let best = -1;
for (let i = 0; i < 400; i++) {
  const d = random.ball().normalize();
  const spot = d.clone().multiplyScalar(R).add(body.position);
  const around = [0, 1, 2, 3].map((k) => body.floor(spot.clone().add(v3(k & 1 ? 60 : -60, k & 2 ? 60 : -60, 0))));
  const height = body.floor(spot);
  const flat = 1 - Math.min(1, (Math.max(...around, height) - Math.min(...around, height)) / 60);
  const share = height / body.highest;
  const score = flat * (share > 0.12 && share < 0.55 ? 1 : 0.1);
  if (score > best) [best] = [score, up.copy(d)];
}
// the sun, so high above the horizon there
const side = v3()
  .crossVectors(up, v3(0.2, 1, 0.1))
  .normalize();
const angle = ((options.night ? -40 : has('sun', 35)) * Math.PI) / 180;
const toSun = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
shared.uSunP.value.copy(body.position).addScaledVector(toSun, 5e6);
const faces = [0, 1, 2].flatMap((axis) => {
  const x = up.clone().applyQuaternion(body.group.quaternion.clone().invert()).getComponent(axis);
  return Math.abs(x) > 0.5 ? [axis * 2 + (x < 0 ? 1 : 0)] : [];
});
if (options.sharp !== '0') await body.finish(faces);
tell('sharp ground');

resizePictures({
  width: innerWidth,
  height: innerHeight,
  outWidth: innerWidth,
  outHeight: innerHeight,
  samples: 4,
  gasScale: 0.3,
  steps: 8,
});
dressPicture({ smooth: true, glow: 1, shafts: true, film: true, brightness: 1 });
const eye = v3();
const spot = up.clone().multiplyScalar(R).add(body.position);
const standOn = (p, h) => {
  const out = p.clone().sub(body.position).normalize();
  return out.multiplyScalar(R + Math.max(0, body.exactFloor(p)) + h).add(body.position);
};
async function see(name, from, at, fov = 56) {
  look(from.toArray(), at.toArray(), fov, up.toArray());
  camera.near = 0.3;
  camera.updateProjectionMatrix();
  eye.copy(from);
  for (let i = 0; i < 2; i++) {
    body.update(0.001, eye, shared.uT.value);
    waves.update(0);
    if (!i) growth.finish(eye);
    growth.update(0.001, eye);
  }
  renderer.info.autoReset = false;
  renderer.info.reset();
  if (options.plain) draw();
  else drawPicture({ clouds: [], rush: 0, crisp: 0 });
  if (options.count) {
    const shown = [];
    scene.traverse(
      (o) =>
        o.visible &&
        o.geometry?.getAttribute?.('aId') &&
        o.geometry.instanceCount &&
        shown.push([o.geometry.instanceCount, o.geometry.attributes.position.count]),
    );
    console.log(
      name,
      shown.map(([n, corners]) => `${n} x ${corners}`).join(', '),
      'corners',
      shown.reduce((sum, [n, corners]) => sum + n * corners, 0),
    );
  }
  await window.saveShot(
    `${spec.id}-${name}${options.night ? '-night' : ''}${options.asleep ? '-asleep' : ''}`,
    canvas.toDataURL('image/jpeg', 0.92),
  );
}
const turned = (degrees) => side.clone().applyAxisAngle(up, (degrees * Math.PI) / 180);
if (options.song) {
  waves.send(standOn(spot, 0), { strength: 1, reach: 700, speed: 190 });
  waves.update(+options.song);
}
const ahead = turned(has('turn', 60));
const views = {
  wide: () => see('wide', standOn(spot, has('h', 45)), standOn(spot.clone().addScaledVector(ahead, 260), 0)),
  low: () => see('low', standOn(spot, has('h', 14)), standOn(spot.clone().addScaledVector(ahead, 120), 12)),
  above: () => see('above', standOn(spot, has('h', 230)), standOn(spot.clone().addScaledVector(ahead, 150), 0)),
  /** one plant of a crop, the closest one to the spot */
  close: async () => {
    // the beds have to be there to know where it stands
    const from = standOn(spot, 10);
    body.update(0.001, from, 40);
    growth.finish(from);
    const plant = growth.closest(from, has('kind', 0));
    if (!plant) return console.log('nothing grows there');
    const { root, size } = plant;
    const to = root.clone().addScaledVector(up, size * has('high', 0.55));
    const eyeAt = to
      .clone()
      .addScaledVector(ahead, size * has('away', 1.5))
      .addScaledVector(up, size * has('h', 0.12));
    await see('close' + (options.kind ?? ''), eyeAt, to, 50);
  },
};
for (const view of (options.views ?? 'wide,low,close').split(',')) {
  await views[view]();
  tell(view);
}
done();
