// The worlds and the gates between them, as far as they can be tried without a picture: how worlds turn, their rings, and where the gates stand.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import './bodies.mjs';
import { FLIGHT } from '../src/config.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';

const { createGates } = await import('../src/world/gates.js');
const { createRings, ringUniforms } = await import('../src/world/rings.js');
const { createSpin } = await import('../src/world/bodies/spin.js');

test('sound is as fast as in sea water, where a unit is 1.1 metres', () => {
  assert.ok(Math.abs(FLIGHT.soundSpeed * 1.1 - 1500) < 5, `${FLIGHT.soundSpeed * 1.1} metres a second`);
});

const ringed = (id) => VOYAGES.solar.bodies.find((body) => body.id === id);

test('a ring circles the way its planet turns, forwards or backwards', () => {
  for (const id of ['saturn', 'uranus']) {
    const spec = ringed(id);
    const { ring, radius } = spec;
    const spin = createSpin(spec, { position: new Vector3(), toSun: new Vector3(1, 0, 0) });
    /** which way round the axis it goes from a to b */
    const wayRound = (a, b) => Math.sign(a.clone().cross(b).dot(spin.axis));
    const onGround = () => new Vector3(1, 0, 0).applyQuaternion(spin.group.quaternion);
    const before = onGround();
    spin.turn(60);
    const turning = wayRound(before, onGround());
    assert.equal(turning, id === 'uranus' ? -1 : 1, `${id} turns the wrong way`);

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
