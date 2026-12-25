// Where the drifters are: whether they wait for you, and keep out of the ground. Without a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import './bodies.mjs'; // takes the place of the two modules that need a picture

const { createJellyfish } = await import('../src/life/jellyfish.js');

const DT = 1 / 30;
const SEEN = 2080; // units, up to here drifters are drawn. Siphonophores a little farther
/** you, somewhere, and the drifters around you */
function dive(world, at) {
  const jellyfish = createJellyfish(world, new Group());
  const eye = new Vector3(...at);
  const s = { ...jellyfish, eye };
  s.rest = (seconds) => {
    for (let t = 0; t < seconds; t += DT) jellyfish.update(DT, eye);
  };
  s.swimTo = (x, speed) => {
    const way = Math.sign(x - eye.x);
    for (; (x - eye.x) * way > 0; eye.x += way * speed * DT) jellyfish.update(DT, eye);
  };
  s.seen = () => jellyfish.list.filter((jelly) => jelly.home && jelly.position.distanceTo(eye) < SEEN);
  return s;
}

test('whoever comes back to a place finds the drifters again', () => {
  for (const [name, world] of [
    ['cloud', { bodies: [], clouds: [{ position: new Vector3(), radius: 600 }] }],
    ['world', { bodies: [{ kind: 'planet', position: new Vector3(), radius: 600 }], clouds: [] }],
  ]) {
    const s = dive(world, [6000, 0, 0]);
    s.swimTo(680, 150);
    const [first, chains] = [s.seen().length, s.chains.filter((chain) => chain.home).length];
    assert.ok(first > 60 && chains > 0, `${name}: only ${first} drifters and ${chains} siphonophores to begin with`);
    s.swimTo(9000, 300); // out into the empty dark, where nobody lives
    s.rest(3);
    s.swimTo(680, 150);
    assert.ok(s.seen().length > 0.9 * first, `${name}: ${s.seen().length} of ${first} drifters are left`);
    assert.equal(s.chains.filter((chain) => chain.home).length, chains, `${name}: siphonophores are gone`);
  }
});

test('near a world up is away from its ground, on every side of it', () => {
  const radius = 2000;
  const world = { bodies: [{ kind: 'planet', position: new Vector3(), radius }], clouds: [] };
  for (const [x, y, z] of [
    [0, 1, 0],
    [1, 0, 0],
    [0, -1, 0],
    [0.4, -0.8, 0.3],
  ]) {
    const s = dive(
      world,
      [x, y, z].map((k) => (k * (radius + 80)) / Math.hypot(x, y, z)),
    );
    s.rest(170);
    const there = s.seen();
    assert.ok(there.length > 30, `only ${there.length} drifters`);
    for (const { name, position, axis } of there) {
      assert.ok(position.length() > radius, `a ${name} is in the ground, you at ${x} ${y} ${z}`);
      assert.ok(axis.dot(position) > 0, `a ${name} swims toward the ground, you at ${x} ${y} ${z}`);
    }
  }
});
