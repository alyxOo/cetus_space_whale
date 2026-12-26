// A graphics card that paints the heights a test asks for, and real worlds and flights on it: seas with a floor, clouds of giants, shells of ice.
import { Group, Vector3 } from 'three';
import { createAnimal } from './bodies.mjs';
import { SPECIES } from '../src/data/species.js';
import { createFlight } from '../src/play/flight.js';

const { renderer } = await import('../src/render/stage.js');
const { createBody } = await import('../src/world/bodies.js');
const { createMarks } = await import('../src/world/bodies/marks.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createSurvey } = await import('../src/world/survey.js');
const { SURFACES } = await import('../src/world/surfaces.js');

export const DT = 1 / 60;
export const R = 3000;

/** direction of a pixel on each side of a cube map, as OpenGL defines it. u, v: -1 to 1 */
const SIDES = [
  (u, v) => [1, -v, -u],
  (u, v) => [-1, -v, u],
  (u, v) => [u, 1, v],
  (u, v) => [u, -1, -v],
  (u, v) => [u, -v, 1],
  (u, v) => [-u, -v, -1],
];
const card = { paint: () => 0.5, isBusy: false, target: null };
Object.assign(renderer, {
  setRenderTarget(target) {
    card.target = target;
  },
  render() {},
  compileAsync: async () => {},
  async readRenderTargetPixelsAsync({ width: size }, x, y, w, h, pixels, side) {
    card.isBusy = true;
    if (card.target?.isWebGLCubeRenderTarget) throw new TypeError('three.js cannot go back to a cube map after it has read something');
    const d = new Vector3();
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        d.set(...SIDES[side](((x + i + 0.5) / size) * 2 - 1, ((y + j + 0.5) / size) * 2 - 1)).normalize();
        const red = card.paint(d) * 255;
        pixels[(j * w + i) * 4] = Math.round(red);
        // below the sea the second channel says what is lost in the first, see surfaces.js
        pixels[(j * w + i) * 4 + 1] = red < 127 ? Math.round(255 * (red - Math.round(red) + 0.5)) : 128;
      }
    return pixels;
  },
});
globalThis.requestAnimationFrame ??= (go) => void setImmediate(go);
const answers = () => new Promise((go) => setImmediate(go));

/** a place over the ground, so many units to the right of the north pole and above it, seen from there */
export function at(x, y, height = 0) {
  const place = new Vector3(x, y, 0);
  return place.setZ(Math.sqrt(R * R - place.lengthSq())).setLength(R + height);
}

/**
 * A world of radius R around the origin, with its sharp surface there. solid(x, y): how high its solid ground is so many units to the right of its north pole
 * and above it, below 0 in a sea. Under a shell of ice that is its floor
 */
export async function openWorld(surface, solid = () => 0, { awake = true, ...more } = {}) {
  const spec = {
    id: 'pond',
    name: 'Pond',
    at: new Vector3(),
    radius: R,
    surface,
    tilt: 0,
    lean: 0,
    ink: Array(6).fill('#808080'),
    ...more,
  };
  const recipe = SURFACES[surface];
  const [high, deep] = [(recipe.lift ?? 0) * R, (spec.deep ?? recipe.deep) * R];
  // the other way round than solid() in relief.js
  const redOf = (height) =>
    recipe.shell
      ? 0.5 + (height / deep + 0.72) / 0.56
      : height > 0
        ? 0.5 + 0.5 * (height / high) ** 0.8
        : 0.5 - 0.5 * (-height / deep) ** 0.8;
  card.paint = (d) => Math.min(1, Math.max(0, redOf(d.z > 0 ? solid(d.x * R, d.y * R) : -deep * 0.8)));
  const around = { sunAt: new Vector3(1e6, 0, 0), parent: new Group(), awake, marks: createMarks(), waves: createWaves() };
  const body = createBody({ spec, maps: null }, around);
  await body.paint();
  const world = { voyage: { edge: 1e9 }, bodies: [body], clouds: [], ...createSurvey([body], []) };
  const update = async (eye, dt = DT) => {
    body.stream(eye.length() / R - 1, true);
    body.update(dt, eye, 0);
    if (card.isBusy) await answers();
    card.isBusy = false;
  };
  for (let i = 0; i < 400; i++) await update(at(0, 0, 30));
  return { body, world, update };
}

/** an animal in that world, and a list of what it goes through: { what, body, speed, at }. at: seconds. more: who else hears of it, see createFlight() */
export function swimmer({ world }, species, from, ahead, more = {}) {
  const animal = createAnimal(species, { seed: SPECIES[species].seed, detail: 'low', parent: new Group() });
  const heard = [];
  const clock = { t: 0 };
  const note = (what) => (body, speed) => heard.push({ what, body, speed, at: clock.t });
  const on = new Proxy({ plunge: note('plunge'), breach: note('breach'), ...more }, { get: (known, name) => known[name] ?? (() => {}) });
  const flight = createFlight({ world, on });
  flight.take(animal);
  flight.put(from, ahead);
  return {
    animal,
    flight,
    heard,
    clock,
    /** units above the radius */
    get height() {
      return animal.position.length() - R;
    },
    /** one step. way: the direction it wants to swim in */
    step(way, how = {}) {
      this.steer({ ...flight.toward(way), ...how });
    },
    /** the same with a stick */
    steer(stick) {
      flight.step(DT, stick);
      animal.speed = flight.speed;
      animal.swim(DT, flight);
      animal.place();
      clock.t += DT;
    },
  };
}
