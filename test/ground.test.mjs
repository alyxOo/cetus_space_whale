// The ground that is touched is the one that is drawn: an animal gets down into narrow rivers, and no part of it into banks, walls and small islands.
// Real worlds and real animals, only the graphics card is a stand-in that paints what a test asks for.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { createAnimal, shapeOf } from './bodies.mjs';
import { SPECIES } from '../src/data/species.js';
import { createFlight } from '../src/play/flight.js';

const { renderer } = await import('../src/render/stage.js');
const { createBody } = await import('../src/world/bodies.js');
const { createCloseUp, readHeights } = await import('../src/world/bodies/heights.js');
const { createMarks } = await import('../src/world/bodies/marks.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createSurvey } = await import('../src/world/survey.js');
const { SURFACES } = await import('../src/world/surfaces.js');

const DT = 1 / 60;
const R = 3000;
const SPEC = {
  id: 'pond',
  name: 'Pond',
  at: new Vector3(),
  radius: R,
  surface: 'eyeball',
  tilt: 0,
  lean: 0,
  ink: Array(6).fill('#808080'),
};
const HIGHEST = SURFACES[SPEC.surface].lift * R;
const NORTH = new Vector3(0, 0, 1);
const [COARSE, SHARP] = [256, 1024]; // pixels along the edge of a side, see createRelief()

/** direction of a pixel on each side of a cube map, as OpenGL defines it. u, v: -1 to 1 */
const SIDES = [
  (u, v) => [1, -v, -u],
  (u, v) => [-1, -v, u],
  (u, v) => [u, 1, v],
  (u, v) => [u, -1, -v],
  (u, v) => [u, -v, 1],
  (u, v) => [-u, -v, -1],
];
/** the red byte in which a height in units is painted. 0 is open water */
const redOf = (height) => (height > 0 ? Math.round(127.5 + 127.5 * (height / HIGHEST) ** 0.8) : 90);

/** What the graphics card does: it paints heights(direction, side), red bytes, and hands them out. how: 'usual', or it 'refuses' or 'forgets' to answer */
const card = { heights: () => 90, how: 'usual', reads: 0, isBusy: false };
Object.assign(renderer, {
  setRenderTarget() {},
  render() {},
  compileAsync: async () => {},
  async readRenderTargetPixelsAsync({ width: size }, x, y, w, h, pixels, side) {
    card.reads++;
    card.isBusy = true;
    if (size > COARSE && card.how === 'refuses') throw new Error('nobody may read here');
    if (size > COARSE && card.how === 'forgets') return new Promise(() => {});
    const d = new Vector3();
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        d.set(...SIDES[side](((x + i + 0.5) / size) * 2 - 1, ((y + j + 0.5) / size) * 2 - 1)).normalize();
        pixels[(j * w + i) * 4] = card.heights(d, side);
      }
    return pixels;
  },
});
globalThis.requestAnimationFrame ??= (go) => void setImmediate(go);
const answers = () => new Promise((go) => setImmediate(go));

/** a world with its sharp surface there. hill(x, y): the height of its ground in units, so many units to the right and above its north pole */
async function openWorld(hill, how = 'usual') {
  Object.assign(card, { how, heights: (d) => redOf(d.z > 0 ? hill(d.x * R, d.y * R) : 0) });
  // it sleeps, so its water is frozen and as hard as its ground. Whoever dives into an open sea stands in sea.test.mjs
  const around = { sunAt: new Vector3(1e6, 0, 0), parent: new Group(), awake: false, marks: createMarks(), waves: createWaves() };
  const body = createBody({ spec: SPEC, maps: null }, around);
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
/**
 * How high the ground is drawn under p, near the north pole: from the four pixels of the sharp map around it, as the graphics card reads them.
 * Written down once more here, so that the game is not measured by itself
 */
function drawnUnder({ x, y, z }) {
  const [column, row] = [x / z, -y / z].map((share) => (share / 2 + 0.5) * SHARP - 0.5);
  const [i, j] = [column, row].map(Math.floor);
  const red = (k, l) => card.heights(new Vector3(...SIDES[4](((k + 0.5) / SHARP) * 2 - 1, ((l + 0.5) / SHARP) * 2 - 1)).normalize(), 4);
  const [a, b] = [column - i, row - j];
  const mixed = (red(i, j) * (1 - a) + red(i + 1, j) * a) * (1 - b) + (red(i, j + 1) * (1 - a) + red(i + 1, j + 1) * a) * b;
  return Math.max(0, (mixed / 255) * 2 - 1) ** 1.25 * HIGHEST;
}
/** a place over the ground, seen from the north pole */
function at(x, y, height = 0) {
  const place = new Vector3(x, y, 0);
  return place.setZ(Math.sqrt(R * R - place.lengthSq())).setLength(R + height);
}

const PLAIN = 30;
const bend = (y) => 40 * Math.sin(y / 90);
/** a plain with a winding river, 20 units from bank to bank. The coarse map has a pixel every 18 units */
const river = (x, y) => (Math.abs(x - bend(y)) < 10 ? 0 : PLAIN);
/** open water with a small island in every field of 70 units, often no larger than a pixel of the sharp map, and as steep as can be */
function islands(x, y) {
  const [i, j] = [Math.floor(x / 70), Math.floor(y / 70)];
  const dice = (k) => Math.abs(Math.sin(i * 12.9898 + j * 78.233 + k * 37.719) * 43758.5453) % 1;
  const far = Math.hypot(x - (i + 0.2 + 0.6 * dice(1)) * 70, y - (j + 0.2 + 0.6 * dice(2)) * 70);
  return far < 3 + 6 * dice(3) ? 18 + 22 * dice(4) : 0;
}

test('around the eye the ground is as sharp as it is drawn, and whoever asks for one place only still keeps off the banks', async () => {
  const { body } = await openWorld(river);
  for (let y = -200; y <= 200; y += 25) {
    const [middle, bank] = [at(bend(y), y), at(bend(y) + 22, y)];
    assert.equal(body.exactGround(middle), 0, `the river is not open at ${y}`);
    assert.ok(Math.abs(body.exactGround(bank) - PLAIN) < 1, `no bank at ${y}`);
    assert.ok(body.ground(middle) > 25, `food and other animals would be between the banks at ${y}`);
  }
  const far = at(1500, 0);
  assert.equal(body.exactGround(far), body.ground(far));
});

test('if the graphics card refuses to be read or never answers, the coarse heights go on', async () => {
  for (const how of ['refuses', 'forgets']) {
    const { body } = await openWorld(river, how);
    for (let y = -200; y <= 200; y += 25) assert.equal(body.exactGround(at(bend(y), y)), body.ground(at(bend(y), y)), how);
    assert.ok(body.ground(at(100, 0)) > 25, how);
  }
});

test('only a few tiles of the sharp map are read back, those around the eye', async () => {
  Object.assign(card, { heights: () => 200, how: 'usual', reads: 0 });
  const closeUp = createCloseUp({ width: SHARP }, SHARP);
  assert.equal(closeUp.at(NORTH), null, 'nothing is there yet');
  closeUp.fetchAround(NORTH);
  await answers();
  assert.ok(Math.abs(closeUp.at(NORTH) * 255 - 200) < 0.01);
  const { reads } = card;
  assert.ok(reads < 10, `${reads} tiles at once`);
  for (let i = 0; i < 20; i++) closeUp.fetchAround(NORTH);
  assert.equal(card.reads, reads, 'the same tiles again');
  // once round the world
  const eye = new Vector3();
  for (let angle = 0; angle < 6.2; angle += 0.03) {
    closeUp.fetchAround(eye.set(Math.sin(angle), 0.1, Math.cos(angle)).normalize());
    await answers();
    assert.ok(closeUp.at(eye) !== null, `no tile below the eye after ${angle.toFixed(2)} radians`);
    if (angle > 3 && angle < 3.03) assert.equal(closeUp.at(NORTH), null, 'tiles from the other side of the world are still kept');
  }
  assert.ok(card.reads < 160, `${card.reads} tiles on the way round, and the whole map has 384`);
});

test('nothing jumps where two sides of the cube meet, not even on top of a cliff', async () => {
  // one side is high, the others are low. The graphics card mixes the last pixels on both sides of the seam
  Object.assign(card, { heights: (d, side) => (side === 4 ? 220 : 90), how: 'usual' });
  const size = 256;
  const close = createCloseUp({ width: size }, size);
  close.fetchAround(new Vector3(1, 0.2, 1).normalize());
  await answers();
  const read = { exact: (d) => close.at(d), coarse: await readHeights({ width: size }, size) };
  for (const [name, heightAt] of Object.entries(read)) {
    /** height so many pixels before the seam, or beyond it */
    const seam = (pixels) => heightAt(new Vector3(1 - (2 * pixels) / size, 0.2, 1).normalize()) * 255;
    assert.ok(Math.abs(seam(0.001) - seam(-0.001)) < 1, `${name}: ${seam(0.001).toFixed(0)} and ${seam(-0.001).toFixed(0)} at the seam`);
    assert.ok(Math.abs(seam(0.25) - 187.5) < 1.5 && Math.abs(seam(-0.25) - 122.5) < 1.5, `${name}: no slope from one side to the other`);
    assert.ok(seam(0.6) > 219 && seam(-0.6) < 91, `${name}: farther away nothing is mixed`);
  }
});

/**
 * Lets an animal swim for so many seconds, pressed toward the ground all the time. ahead(p): the place that it swims to.
 * Tells how low its middle got and how high it is in the end, how deep any part of its skin was in the ground, and how far it was lifted in one step at most
 */
async function ride({ world, update }, species, { from, ahead, seconds, fast = false }) {
  const animal = createAnimal(species, { seed: SPECIES[species].seed, detail: 'low', parent: new Group() });
  const flight = createFlight({ world, on: new Proxy({}, { get: () => () => {} }) });
  flight.take(animal);
  flight.put(from, ahead(from));
  const told = { lowest: Infinity, deepest: 0, lift: 0, height: 0 };
  const [up, way, eye, p] = [0, 1, 2, 3].map(() => new Vector3());
  for (let t = 0; t < seconds; t += DT) {
    up.copy(animal.position).normalize();
    way.subVectors(ahead(animal.position), animal.position);
    way.addScaledVector(up, -way.dot(up)).normalize();
    const { x } = flight.toward(way);
    flight.step(DT, { x, y: Math.max(-1, Math.min(1, (-0.35 - animal.forward.dot(up)) * 3)), fast });
    animal.speed = flight.speed;
    animal.swim(DT, flight);
    animal.place();
    await update(eye.copy(animal.position).addScaledVector(animal.forward, -22).addScaledVector(up, 6));
    const now = animal.position.length() - R;
    if (t > 3) {
      told.lowest = Math.min(told.lowest, now);
      told.lift = Math.max(told.lift, now - told.height);
      for (const piece of shapeOf(animal, `${species} ${t}`).pieces)
        for (let i = 0; i < piece.at.length; i += 3) {
          p.set(piece.at[i], piece.at[i + 1], piece.at[i + 2]);
          if (drawnUnder(p) > p.length() - R) told.deepest = Math.max(told.deepest, drawnUnder(p) - (p.length() - R));
        }
    }
    told.height = now;
  }
  return told;
}

test('a dolphin and a humpback swim down into a narrow river, and no fin of them gets into its banks', async () => {
  const pond = await openWorld(river);
  // over the banks they would be 30 units higher
  for (const [species, low] of [
    ['dolphin', 7],
    ['humpback', 14],
  ]) {
    const ahead = ({ y }) => at(bend(y + 14), y + 14);
    const { lowest, deepest } = await ride(pond, species, { from: at(0, -420, 60), ahead, seconds: 14 });
    assert.ok(lowest < low, `${species}: ${lowest.toFixed(1)} units above the water at its lowest`);
    assert.ok(deepest < 0.05, `${species}: ${deepest.toFixed(1)} units deep in the bank`);
  }
});

test('low over small and steep islands nose, tail and fins stay out of the ground', async () => {
  const pond = await openWorld(islands);
  for (const [species, low] of [
    ['dolphin', 7],
    ['humpback', 14],
    ['bluewhale', 14],
    ['narwhal', 7],
  ]) {
    const ahead = ({ x, y }) => at(x + 40, y + 90);
    const { lowest, deepest } = await ride(pond, species, { from: at(-600, -1100, 60), ahead, seconds: 25, fast: true });
    assert.ok(lowest < low, `${species}: never lower than ${lowest.toFixed(1)} units, and over open water it should be`);
    assert.ok(deepest < 0.05, `${species}: ${deepest.toFixed(1)} units deep in an island`);
  }
});

test('a cliff lifts an animal before it is there, and not all at once', async () => {
  const pond = await openWorld((x, y) => (y > 0 ? 38 : 0));
  for (const [species, seconds] of [
    ['dolphin', 26],
    ['orca', 15],
    ['humpback', 11],
    ['bluewhale', 9],
  ]) {
    const ahead = ({ x, y }) => at(x + 20, y + 90);
    const { height, deepest, lift } = await ride(pond, species, { from: at(0, -650, 40), ahead, seconds, fast: true });
    assert.ok(height > 38, `${species}: it has not even reached the cliff, ${height.toFixed(1)}`);
    assert.ok(deepest < 0.05, `${species}: ${deepest.toFixed(1)} units deep in the cliff`);
    assert.ok(lift < 4, `${species}: thrown up by ${lift.toFixed(1)} units in a sixtieth of a second`);
  }
});
