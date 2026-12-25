// A geyser, a volcano, a fountain of light or a whirl of dust on a real or invented world, close by: at rest, as it begins to blow, in full power and dying down.
// options: world=diphda (its id in data/voyages/), number=0 (which of its vents), far=90 (units from it), above=14, sun=0.7 (1 over it, 0 at the horizon,
// -0.5 night), times=-0.5,1.2,4,20 (seconds after it begins), side=0 (degrees round it), aim=0.42 (how high up on it you look), sharp=1 (the ground in detail)
import { buildBody, canvas, done, look, options, scene, shared, waves } from './kit.js';
import { cos, sin, v3 } from '../src/core/math.js';
import { VOYAGES } from '../src/data/voyages.js';
import { drawPicture, resizePictures } from '../src/render/post.js';
import { createSky } from '../src/world/sky.js';
import { createVents } from '../src/world/vents.js';

const id = options.world ?? 'diphda';
const voyage = Object.values(VOYAGES).find(({ bodies }) => bodies.some((spec) => spec.id === id));
const spec = { ...voyage.bodies.find((other) => other.id === id), at: v3() };
createSky(voyage.sky, scene);
resizePictures({
  width: innerWidth,
  height: innerHeight,
  samples: 4,
  gasScale: 0.5,
  outWidth: innerWidth,
  outHeight: innerHeight,
  steps: 20,
});

const body = await buildBody(spec, { sunAt: v3(1e6, 0, 0), parent: scene, awake: true });
const vents = createVents({ voyage, bodies: [body], waves, parent: scene });
const eye = v3(0, body.radius * 1.2, 0);
const step = (dt) => {
  shared.uT.value += dt;
  body.update(dt, eye, shared.uT.value);
  waves.update(dt);
  vents.update(dt, eye);
};
step(0.01);
const began = performance.now();
while (!vents.list.length && performance.now() - began < 20000) await new Promise((go) => setTimeout(go, 50));
console.log(id, vents.list.length + ' vents', vents.list.map((vent) => `${vent.kind} ${vent.high.toFixed(0)}`).join(', '));
const vent = vents.list[Number(options.number ?? 0)];
step(0.01);

// where you stand, and where the sun does
const { up, place } = vent;
const aside = v3(0, 0, 1).cross(up).normalize();
const ahead = up.clone().cross(aside);
const angle = (Number(options.side ?? 0) * Math.PI) / 180;
const way = aside.clone().multiplyScalar(cos(angle)).addScaledVector(ahead, sin(angle));
const high = Number(options.sun ?? 0.7);
const sunward = up
  .clone()
  .multiplyScalar(high)
  .addScaledVector(aside.clone().multiplyScalar(0.55).addScaledVector(ahead, 0.83), Math.sqrt(Math.max(0, 1 - high * high)));
shared.uSunP.value.copy(sunward).multiplyScalar(1e6);
eye
  .copy(place)
  .addScaledVector(way, Number(options.far ?? 90))
  .addScaledVector(up, Number(options.above ?? 14));
const ground = body.ground(eye) + body.radius + 6;
if (eye.length() < ground) eye.setLength(ground);
if (options.sharp) await body.finish();
for (let i = 0; i < 30; i++) step(0.05);

vent.next = shared.uT.value + 6;
for (const time of (options.times ?? '-0.5,1.2,4,20').split(',').map(Number)) {
  const goal = vent.began > 0 ? vent.began + time : vent.next + time;
  for (let i = 0; i < 4000 && shared.uT.value < goal; i++) step(Math.min(0.05, goal - shared.uT.value + 1e-4));
  const at = place.clone().addScaledVector(up, vent.high * Number(options.aim ?? 0.42));
  look(eye.toArray(), at.toArray(), 60, up.toArray());
  drawPicture({ clouds: [], plumes: vents.clouds(eye), rush: 0, crisp: 0 });
  await window.saveShot(`${id}-${options.number ?? 0}-${time}`, canvas.toDataURL('image/jpeg', 0.92));
}
done();
