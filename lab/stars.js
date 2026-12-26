// A star that you can swim to, with its loops of fire, through the real picture: whole, from its ground, a loop from near, a song, and a loop that is torn.
// options: star=sun|mira|uvCeti  only=whole,loop,below,low,foot,song,torn,asleep,half  loop=0 (which of its loops)  far=1.1 (radii from the loop)
// side=25 (degrees beside the way through it)  time=40 (seconds)  detail=low|mid|high  calm=1  tag=x- (a word for the names of the pictures)
import { camera, canvas, done, look, marks, options, scene, shared, waves } from './kit.js';
import { cos, sin, v3 } from '../src/core/math.js';
import { VOYAGES } from '../src/data/voyages.js';
import { dressPicture, drawPicture, resizePictures } from '../src/render/post.js';
import { device } from '../src/render/stage.js';
import { createSky, prepareSky } from '../src/world/sky.js';
import { createStar } from '../src/world/star.js';
import { createSlicedSun, setLight } from '../src/world/sun.js';

if (options.detail) device.tier = options.detail;
if (options.calm) shared.uStill.value = 1;
const id = options.star ?? 'sun';
const voyage = Object.values(VOYAGES).find(({ bodies }) => bodies.some((spec) => spec.id === id));
const spec = voyage.bodies.find((other) => other.id === id);
const { width, height } = canvas;
resizePictures({ width, height, outWidth: width, outHeight: height, samples: 4, gasScale: 0.3, steps: 8 });
dressPicture({ smooth: true, glow: 1, shafts: true, film: true, brightness: 1 });
await prepareSky();
const { sun, sky } = voyage;
setLight({ position: sun.position, light: sun.light, tint: v3(...(sky.tint ?? [1, 1, 1])), haze: sky.haze ?? 3e-6 });
createSky(sky, scene);
if (sun.style === 'sliced') createSlicedSun(sun, scene);

const wanted = (options.only ?? 'whole,loop,below,low,song,torn').split(',');
const star = createStar(spec, { parent: scene, awake: !wanted.includes('asleep') && !wanted.includes('half'), marks, waves });
if (star.awake) star.wake = 1;
const { position, radius, loops } = star;
const eye = v3().copy(position);
eye.z += radius * 3.4;
function run(seconds, step = 1 / 30) {
  for (let t = 0; t < seconds; t += step) {
    shared.uT.value += step;
    waves.update(step);
    star.update(step, eye, shared.uT.value);
  }
}
async function see(name, from, at, { fov = 56, up = v3(0, 1, 0) } = {}) {
  eye.copy(from);
  look(from.toArray(), at.toArray(), fov, up.toArray());
  camera.near = 1;
  camera.updateProjectionMatrix();
  star.update(1e-4, eye, shared.uT.value);
  drawPicture({ clouds: [], rush: 0, crisp: 0 });
  await window.saveShot(`${id}-${options.tag ?? ''}${name}`, canvas.toDataURL('image/jpeg', 0.92));
}
shared.uT.value = Number(options.time ?? 40);
run(0.1);
const loop = loops.list[Number(options.loop ?? 0)];
const out = v3().subVectors(loop.place, position).normalize();
const through = loops.through(loop, v3());
const along = v3().crossVectors(through, out).normalize();
const angle = (Number(options.side ?? 25) * Math.PI) / 180;
/** a place so many radii before the loop, turned to the side, and so high above the ground */
const before = (far, high) =>
  v3()
    .copy(loop.place)
    .addScaledVector(through, cos(angle) * far * radius)
    .addScaledVector(along, sin(angle) * far * radius)
    .sub(position)
    .setLength(radius * (1 + high))
    .add(position);
const whole = v3()
  .copy(position)
  .addScaledVector(out, radius * 3.2)
  .addScaledVector(along, radius * 0.9)
  .addScaledVector(v3(0, 1, 0), radius * 0.4);
const far = Number(options.far ?? 1.1);

if (wanted.includes('asleep')) await see('asleep', whole, position);
if (wanted.includes('half')) {
  star.wakeFrom.copy(out);
  star.wake = 0.45;
  await see('half', whole, position);
}
if (wanted.includes('whole')) await see('whole', whole, position);
if (wanted.includes('loop')) await see('loop', before(far, 0.3), loop.place, { up: out });
if (wanted.includes('below'))
  await see(
    'below',
    before(far * 0.45, 0.06),
    v3()
      .copy(loop.place)
      .addScaledVector(out, radius * 0.05),
    { up: out },
  );
if (wanted.includes('low')) {
  const from = before(far * 0.3, (star.ground(eye) + 18) / radius);
  const ahead = v3().subVectors(loop.place, from).addScaledVector(out, -v3().subVectors(loop.place, from).dot(out));
  await see('low', from, v3().copy(from).addScaledVector(ahead.normalize(), 100).addScaledVector(out, 6), {
    up: v3().subVectors(from, position).normalize(),
  });
}
if (wanted.includes('foot')) {
  const foot = loops.footOf(loop, 1, v3());
  await see(
    'foot',
    v3()
      .copy(foot)
      .addScaledVector(out, radius * 0.16)
      .addScaledVector(through, radius * 0.1),
    foot,
    { up: along },
  );
}
if (wanted.includes('song')) {
  const from = before(far * 0.8, 0.24);
  const below = v3().subVectors(from, position).setLength(radius).add(position);
  for (let i = 0; i < 3; i++) {
    star.answer(below, from, { height: radius * 0.24, strength: 1, count: 14 });
    run(1.1);
  }
  await see(
    'song',
    from,
    v3()
      .copy(position)
      .addScaledVector(out, radius * 0.95),
    { up: out },
  );
}
if (wanted.includes('torn')) {
  star.snap(loop);
  let gone = 0;
  for (const time of [0.08, 0.5, 1.2, 2.4]) {
    run(time - gone);
    gone = time;
    await see(
      `torn-${time}`,
      before(far * 1.9, 0.55),
      v3()
        .copy(loop.place)
        .addScaledVector(out, radius * 0.35),
      { up: out },
    );
  }
}
done();
