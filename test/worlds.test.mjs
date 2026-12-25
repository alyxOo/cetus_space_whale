// The worlds and what is between them, as far as they can be tried without a picture: how worlds turn, their rings and heights, gates, ribbons of light, mist.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import './bodies.mjs';
import { FLIGHT } from '../src/config.js';
import { SPECIES } from '../src/data/species.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';

const { createHappenings } = await import('../src/play/happenings.js');
const { createSparks } = await import('../src/world/effects/sparks.js');
const { createTrails } = await import('../src/world/effects/trails.js');
const { createGates } = await import('../src/world/gates.js');
const { createRings, ringUniforms } = await import('../src/world/rings.js');
const { readHeights } = await import('../src/world/bodies/heights.js');
const { createSpin } = await import('../src/world/bodies/spin.js');
const { renderer } = await import('../src/render/stage.js');

test('sound is as fast as in sea water, where a unit is 1.1 metres', () => {
  assert.ok(Math.abs(FLIGHT.soundSpeed * 1.1 - 1500) < 5, `${FLIGHT.soundSpeed * 1.1} metres a second`);
});

const ringed = (id) => VOYAGES.solar.bodies.find((body) => body.id === id);

/** a world that turns for a minute. wayRound(a, b): which way round the axis it goes from a to b, turning: the same for its ground */
function turn(spec) {
  const spin = createSpin(spec, { position: new Vector3(), toSun: new Vector3(1, 0, 0) });
  const wayRound = (a, b) => Math.sign(a.clone().cross(b).dot(spin.axis));
  const onGround = () => new Vector3(1, 0, 0).applyQuaternion(spin.group.quaternion);
  const before = onGround();
  spin.turn(60);
  return { spin, wayRound, turning: wayRound(before, onGround()) };
}

test('Venus, Uranus and Triton turn clockwise seen from above their north pole, and nobody else', () => {
  const backwards = VOYAGES.solar.bodies.filter((spec) => spec.kind !== 'star' && turn(spec).turning < 0).map(({ id }) => id);
  assert.deepEqual(backwards, ['venus', 'uranus', 'triton']);
});

test('a ring circles the way its planet turns, forwards or backwards', () => {
  for (const id of ['saturn', 'uranus']) {
    const spec = ringed(id);
    const { ring, radius } = spec;
    const { spin, wayRound, turning } = turn(spec);
    const parent = new Group();
    const uniforms = ringUniforms(ring, spin.axis);
    const rings = createRings(ring, { radius, position: new Vector3(), stand: spin.stand, sense: spin.sense, uniforms, parent });
    const { uOrbit } = parent.children.map(({ material }) => material.uniforms).find((shader) => shader.uPatch);
    // as in the shader: the angle runs from x to z
    const onRing = (time) => {
      const a = (time * uOrbit.value) / rings.inner;
      return new Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(spin.stand);
    };
    assert.equal(wayRound(onRing(0), onRing(60)), turning, `the ring of ${id} circles against its planet`);
    rings.dispose();
  }
});

test('the rings of Saturn and Uranus are where they really are', () => {
  /** how dense the ring is so many kilometres from the middle of a planet of this size, on average over a hundred kilometres */
  const measure = (id, size) => {
    const { ring } = ringed(id);
    const { data, width } = ringUniforms(ring, null).uRing.value.image;
    const pixel = (km) => Math.round(((km / size - ring.inner) / (ring.outer - ring.inner)) * (width - 1));
    return (km, around = 50) => {
      let sum = 0;
      for (let i = pixel(km - around); i <= pixel(km + around); i++) sum += data[i * 4] / 255;
      return sum / (pixel(km + around) - pixel(km - around) + 1);
    };
  };
  // kilometres from https://pds-rings.seti.org/saturn/saturn_rings_table.html and https://pds-rings.seti.org/uranus/uranus_rings_table.html
  const saturn = measure('saturn', 60268);
  for (let km = 78000; km < 91000; km += 1000)
    assert.ok(saturn(km) > 0.08 && saturn(km) < 0.45, `C ring at ${km}: ${saturn(km).toFixed(2)}`);
  for (let km = 93000; km < 117000; km += 1000) assert.ok(saturn(km) > 0.45, `B ring at ${km}: ${saturn(km).toFixed(2)}`);
  for (let km = 118500; km < 121500; km += 500) assert.ok(saturn(km) < 0.2, `Cassini division at ${km}: ${saturn(km).toFixed(2)}`);
  for (let km = 123500; km < 132500; km += 1000) assert.ok(saturn(km) > 0.35, `A ring at ${km}: ${saturn(km).toFixed(2)}`);
  assert.ok(saturn(133584, 100) < saturn(132500) * 0.6, 'the Encke gap is somewhere else');
  const uranus = measure('uranus', 25559);
  const threads = [41838, 42234, 42571, 44718, 45661, 47176, 47627, 48300, 50024, 51149];
  for (const km of threads) assert.ok(uranus(km, 15) > 0.08, `there is no ring at ${km}: ${uranus(km, 15).toFixed(2)}`);
  for (const km of [43500, 45200, 46400, 49100, 50600]) assert.ok(uranus(km, 15) < 0.03, `there is a ring at ${km} that nobody knows`);
});

test('the gates of two worlds meet in the middle and never stand in each other', () => {
  for (const voyage of [VOYAGES.cetus, ...Array.from({ length: 20 }, (_, i) => createEndless(i * 37 + 1))]) {
    const bodies = voyage.bodies.map(({ id, at, radius, kind, ring }) => ({
      ...{ id, radius, kind, position: at },
      ring: ring && { outer: ring.outer * radius },
    }));
    const { list } = createGates({ voyage, bodies }, new Group());
    assert.ok(list.length > 50, `only ${list.length} gates`);
    for (const { from, to, position, radius } of list) {
      const free = from.position.distanceTo(to.position) - from.radius - to.radius;
      const share = (position.distanceTo(from.position) - from.radius) / free;
      assert.ok(share <= 0.5, `${from.id} to ${to.id}: a gate at ${(share * 100).toFixed(0)} % of the way`);
      for (const other of list)
        if (other.from === to && other.to === from)
          assert.ok(other.position.distanceTo(position) > radius + other.radius, `two gates in one between ${from.id} and ${to.id}`);
    }
  }
});

/** direction of a pixel on each side of a cube map, as OpenGL defines it. u, v: -1 to 1 */
const SIDES = [
  (u, v) => [1, -v, -u],
  (u, v) => [-1, -v, u],
  (u, v) => [u, 1, v],
  (u, v) => [u, -1, -v],
  (u, v) => [u, -v, 1],
  (u, v) => [-u, -v, -1],
];
/** heights that a graphics card would have painted. paint(direction): 0..255 */
function paintHeights(size, paint) {
  renderer.readRenderTargetPixelsAsync = async (target, x, y, w, h, pixels, side) => {
    for (let k = 0; k < size * size; k++) {
      const [u, v] = [k % size, Math.floor(k / size)].map((i) => ((i + 0.5) / size) * 2 - 1);
      pixels[k * 4] = paint(new Vector3(...SIDES[side](u, v)).normalize(), side, k);
    }
  };
  return readHeights(null, size);
}

test('the ground that is touched lies where it was painted, on all six sides', async () => {
  const slope = (d) => 128 + 60 * d.x + 40 * d.y - 25 * d.z;
  const heightAt = await paintHeights(64, slope);
  for (let i = 0; i < 2000; i++) {
    const d = new Vector3(...[1, 2, 3].map((k) => Math.sin(i * k * 1.37 + k))).normalize();
    const off = heightAt(d) * 255 - slope(d);
    // it may only be a little higher, as high as one pixel farther on
    assert.ok(off > -3 && off < 6, `${off.toFixed(1)} off at ${d.toArray().map((x) => x.toFixed(2))}`);
  }
});

test('nobody swims through a wall that lies between two pixels of the heights', async () => {
  const size = 64;
  const [side, column, row] = [4, 20, 30];
  const heightAt = await paintHeights(size, (d, at, k) => (at === side && k === row * size + column ? 255 : 128));
  const place = (i, j) => new Vector3(...SIDES[side](((i + 0.5) / size) * 2 - 1, ((j + 0.5) / size) * 2 - 1));
  for (const [i, j] of [
    [0, 0],
    [0.5, 0],
    [0.9, 0.9],
    [-1, 0.5],
  ])
    // prettier-ignore
    assert.ok(heightAt(place(column + i, row + j)) > 0.99, `${i} and ${j} pixels beside it the ground is deeper`);
  assert.ok(heightAt(place(column + 2, row)) < 0.51, 'two pixels farther on the wall is still there');
});

test('the ribbons behind the fins are equally long on a slow and on a fast machine', () => {
  const longest = (fps) => {
    const trails = createTrails(1);
    const tip = new Vector3();
    trails.set(0, new Vector3(1, 1, 1), 0.2);
    trails.fill(0, tip);
    for (let i = 0; i < 4 * fps; i++) {
      tip.z += 50 / fps;
      trails.step(1 / fps, [tip]);
    }
    const { position } = trails.mesh.geometry.attributes;
    trails.dispose();
    return -position.getZ(position.count - 1);
  };
  const [slow, usual, fast] = [20, 60, 144].map(longest);
  for (const long of [slow, fast]) assert.ok(Math.abs(long / usual - 1) < 0.05, `${[slow, usual, fast].map((x) => x.toFixed(0))} units`);
});

test('who leaps out of a cloud is wrapped in soft mist, also a small dolphin, and small sparks stay hard', () => {
  const silent = new Proxy({}, { get: () => () => {} });
  const clouds = [{ position: new Vector3(), radius: 10, light: new Vector3(1, 1, 1) }];
  const trip = { world: { clouds }, flight: { speed: 20 }, view: silent };
  for (const [id, spec] of Object.entries(SPECIES)) {
    const sparks = createSparks();
    const { aColour } = sparks.mesh.geometry.attributes;
    /** how many are soft, which is below zero, see effects/sparks.js, and how many are hard */
    const kinds = () => {
      const sizes = Array.from({ length: aColour.count }, (_, i) => aColour.getW(i));
      return [sizes.filter((size) => size < 0).length, sizes.filter((size) => size > 0).length];
    };
    const animal = { position: new Vector3(), forward: new Vector3(0, 0, 1), spec };
    const others = { trails: silent, audio: silent, hud: silent };
    const { on } = createHappenings({ trip: () => trip, player: () => animal, effects: { sparks: sparks.burst }, ...others });
    on.surface(true);
    assert.deepEqual(kinds(), [40, 0], id);
    on.bump({ position: new Vector3(), radius: 5 }, new Vector3(0, 0, 1));
    assert.deepEqual(kinds(), [40, 22], id);
  }
});
