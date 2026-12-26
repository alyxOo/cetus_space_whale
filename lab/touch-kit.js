// An animal on the ground of one world, as in the game: the real flight, what flies up and what stays behind, through the real picture. For lab/touch.js and
// lab/ice.js, which say what it does there. Their options:
// at=iotaCeti  voyage=cetus|solar|3 (an endless sky)  species=humpback  high=14 (degrees of the sun above the horizon)
// toward=110 (degrees between its way and the sun)  round=0 (degrees, another place on the world)  asleep=1 (nobody has woken it)  detail=low|mid|high
// on=water (over the sea)  only=cloud,sheet (nothing else flies up)  tag=x- (a word for the names of the pictures)  sharp=0
import { camera, canvas, options, scene, shared } from './kit.js';
import { advanceClock } from '../src/core/clock.js';
import { v3 } from '../src/core/math.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { SPECIES } from '../src/data/species.js';
import { createAnimal } from '../src/life/animal.js';
import { prepareSkins } from '../src/life/skins.js';
import { createCamera } from '../src/play/camera.js';
import { createFlight } from '../src/play/flight.js';
import { createGrounds } from '../src/play/happenings/grounds.js';
import { createStarfire } from '../src/play/happenings/stars.js';
import { dressPicture, drawPicture, resizePictures } from '../src/render/post.js';
import { device } from '../src/render/stage.js';
import { createBody, fetchLooks, prepareWeather } from '../src/world/bodies.js';
import { createMarks } from '../src/world/bodies/marks.js';
import { createWaves } from '../src/world/bodies/waves.js';
import { createEffects } from '../src/world/effects.js';
import { createSky, prepareSky } from '../src/world/sky.js';
import { createStar } from '../src/world/star.js';
import { createSlicedSun, setLight } from '../src/world/sun.js';
import { createSurvey } from '../src/world/survey.js';

const { at = 'iotaCeti', voyage: name = 'cetus', species = 'humpback', high = 14, toward = 110, round = 0 } = options;
if (options.detail) device.tier = options.detail;
const DT = 1 / 60;
export const degrees = (x) => (Number(x) * Math.PI) / 180;
export const pause = (ms = 0) => new Promise((go) => setTimeout(go, ms));
const began = performance.now();
export const tell = (what) => console.log(((performance.now() - began) / 1000).toFixed(1).padStart(6), what);

/* ---------- the sky and one world ---------- */
const voyage = VOYAGES[name] ?? createEndless(Number(name));
const spec = { ...voyage.bodies.find((b) => b.id === at) };
const { width, height } = canvas;
resizePictures({ width, height, outWidth: width, outHeight: height, samples: 4, gasScale: 0.3, steps: 8 });
dressPicture({ smooth: true, glow: 1, shafts: true, film: true, brightness: 1 });
await prepareSky();
setLight({
  position: voyage.sun.position,
  light: voyage.sun.light,
  tint: v3(...(voyage.sky.tint ?? [1, 1, 1])),
  haze: voyage.sky.haze ?? 3e-6,
});
createSky(voyage.sky, scene);
if (voyage.sun.style === 'sliced') createSlicedSun(voyage.sun, scene);
const marks = createMarks();
const waves = createWaves();
const around = { sunAt: voyage.sun.position, parent: scene, awake: !options.asleep, marks, waves };
if (options.asleep) spec.sleeps = true;
await prepareWeather();
export const body = spec.kind === 'star' ? createStar(spec, around) : createBody(await fetchLooks(spec), around);
await body.paint();
tell('painted');

/** where the sun stands as high as it should, and on a side of the cube where all that can be seen has its sharp ground */
export const sun = v3().copy(voyage.sun.position).sub(body.position).normalize();
const across = v3()
  .crossVectors(sun, v3(0, 1, 0))
  .normalize();
const up = v3();
let side = 0;
for (let i = 0; i < 72; i++) {
  across.applyAxisAngle(sun, i ? degrees(5) : degrees(round));
  up.copy(sun)
    .multiplyScalar(Math.sin(degrees(high)))
    .addScaledVector(across, Math.cos(degrees(high)));
  if (!body.own) break;
  const d = body.own.inward(up.clone());
  const [x, y, z] = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)];
  const most = Math.max(x, y, z);
  side = most === x ? (d.x > 0 ? 0 : 1) : most === y ? (d.y > 0 ? 2 : 3) : d.z > 0 ? 4 : 5;
  const middle = Math.max(...[x, y, z].map((c) => (c === most ? 0 : c))) / most;
  const isLand =
    options.on === 'water'
      ? body.floor(up.clone().multiplyScalar(body.radius).add(body.position)) < -3
      : body.floor(up.clone().multiplyScalar(body.radius).add(body.position)) >= 0;
  if (middle < 0.62 && isLand) break;
}
if (options.sharp !== '0') await body.finish([side]);
tell('sharp');

export const world = {
  ...{ voyage: { ...voyage, edge: 1e12 }, bodies: [body], clouds: [], marks, waves, sun: { position: shared.uSunP.value } },
  ...createSurvey([body], []),
};
await prepareSkins(species);

/* ---------- the animal ---------- */
export const animal = createAnimal(species, { seed: SPECIES[species].seed, detail: 'high', skin: 1024, parent: scene });
animal.uniforms.uGlow.value = 1;
export const size = animal.spec.view;
shared.uSize.value = size;
const effects = createEffects();
if (options.only) {
  // one kind of what flies up, for a closer look
  const { grains } = effects;
  effects.grains = (count, look, make) => options.only.split(',').includes(look.kind) && grains(count, look, make);
}
const silent = new Proxy({}, { get: () => () => 0 });
const trip = { world, view: null, flight: null };
const grounds = createGrounds({ trip: () => trip, player: () => animal, effects, audio: silent });
const fire = createStarfire({ trip: () => trip, player: () => animal, effects, audio: silent, hud: silent });
const quiet = { get: (known, key) => known[key] ?? (() => {}) };
export const flight = (trip.flight = createFlight({ world, on: new Proxy({ ...grounds.on, ...fire.on }, quiet) }));
const screen = { width, height, tall: false };
export const view = (trip.view = createCamera({ world, flight, camera, screen }));
flight.take(animal);
const start = up.clone().multiplyScalar(body.radius).add(body.position);
start.addScaledVector(up, body.exactGround(start) + 14 * size);
const ahead = v3().copy(sun).addScaledVector(up, -sun.dot(up)).normalize().applyAxisAngle(up, degrees(toward));
flight.put(start, start.clone().addScaledVector(ahead, 1000));
animal.heading.setFromRotationMatrix(new (await import('three')).Matrix4().lookAt(ahead, v3(), up));
animal.axes();
view.jump();

const how = {
  mode: 'play',
  auto: false,
  singing: false,
  touch: false,
  steering: true,
  look: { x: 0, y: 0, zoom: 1, held: false },
  scene: 'go',
};
const eyes = v3().copy(start);
function step(stick) {
  advanceClock(DT);
  flight.step(DT, { x: 0, y: 0, ...stick });
  grounds.update(DT);
  fire.update(DT);
  animal.speed = flight.speed;
  animal.swim(DT, { yaw: flight.yaw, lift: flight.lift, fast: flight.fast, effort: flight.effort, touch: flight.touch });
  animal.place();
  marks.update(DT, eyes);
  waves.update(DT);
  body.update(DT, eyes, shared.uT.value);
  effects.update(DT, { velocity: flight.velocity });
  view.update(DT, how);
  eyes.copy(camera.position);
}
/** lets time pass. stick: what steers it, or a function of the seconds that tells it. each(): after every step */
export async function swim(time, stick, each = () => {}) {
  let n = 0;
  for (let t = 0; t < time; t += DT) {
    step(typeof stick === 'function' ? stick(t) : stick);
    each(t);
    if (options.roll && Math.abs(animal.turnedGoal - animal.turned) < 0.9 && flight.touch.strength > 0.5) animal.turnOver(1, 1);
    if (n++ % 15 === 0) await pause(20);
  }
}

/* ---------- the pictures ---------- */
const PLACES = {
  // to the right, up and ahead of the animal, for a humpback: where the camera stands and where it looks
  side: [
    [21, 5, 4],
    [0, 1, -4],
  ],
  front: [
    [8, 5, 24],
    [0, 0, -6],
  ],
  trail: [
    [3, 7, -4],
    [0, -3, -34],
  ],
  close: [
    [8.5, 1.6, 5],
    [0, -0.6, 0],
  ],
  above: [
    [6, 34, -26],
    [0, 0, -14],
  ],
  belly: [
    [6.5, -0.2, 7],
    [0, -1, 0],
  ],
  far: [
    [70, 26, -40],
    [0, 0, -30],
  ],
};
/** draws what the camera sees where it stands now */
export async function saveView(name) {
  camera.near = 0.3 * size;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  for (let i = 0; i < 2; i++) {
    marks.update(0, camera.position);
    body.update(0.0001, camera.position, shared.uT.value);
    await pause(20);
  }
  drawPicture({ clouds: [], rush: 0, crisp: 0 });
  await window.saveShot(`${at}-${species}-${options.tag ?? ''}${name}`, canvas.toDataURL('image/jpeg', 0.92));
  tell(name);
}
/** a picture from one of those places, or from the camera of the game. when: a word more for its name */
export async function shoot(shot, when = '') {
  if (shot !== 'chase') {
    const [from, to] = PLACES[shot];
    const out = v3().copy(animal.position).sub(body.position).normalize();
    const way = v3().copy(animal.forward).addScaledVector(out, -animal.forward.dot(out)).normalize();
    const right = v3().crossVectors(way, out);
    const spot = ([x, y, z], p = v3()) =>
      p
        .copy(animal.position)
        .addScaledVector(right, x * size)
        .addScaledVector(out, y * size)
        .addScaledVector(way, z * size);
    spot(from, camera.position);
    const low = world.exactAltitude(camera.position, body);
    if (low < 0.7 * size) camera.position.addScaledVector(out, 0.7 * size - low);
    camera.up.copy(out);
    camera.lookAt(spot(to));
    camera.fov = 52;
  }
  await saveView(`${when}${shot}`);
}
// the heights around the eye are read back from the graphics card, which takes its time here
for (let i = 0; i < 400 && (i < 12 || body.exactGround(start) === body.ground(start)); i++) {
  body.update(0.05, start, 0);
  await pause(100);
}
tell(`the ground is ${body.exactGround(start).toFixed(2)} high here, and ${body.ground(start).toFixed(2)} in the coarse map`);

/** the sun goes down behind the horizon, and the world stays where it is */
export function letNightFall() {
  const out = v3().copy(animal.position).sub(body.position).normalize();
  const low = v3().copy(sun).addScaledVector(out, -sun.dot(out)).normalize().multiplyScalar(-1).addScaledVector(out, -0.5);
  shared.uSunP.value.copy(low.normalize().multiplyScalar(6e5)).add(body.position);
}
