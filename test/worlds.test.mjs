// The worlds as far as they can be tried without a picture: how they turn, and their rings.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import './bodies.mjs';
import { VOYAGES } from '../src/data/voyages.js';

const { createRings, ringUniforms } = await import('../src/world/rings.js');
const { createSpin } = await import('../src/world/bodies/spin.js');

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
