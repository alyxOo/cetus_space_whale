// Where the drifters are: whether they wait for you, keep out of the ground, and see a song coming. Without a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import './bodies.mjs'; // takes the place of the two modules that need a picture

const { FLIGHT } = await import('../src/config.js');
const { createJellyfish } = await import('../src/life/jellyfish.js');
const { createSpin } = await import('../src/world/bodies/spin.js');

const DT = 1 / 30;
const SEEN = 2080; // units, up to here drifters are drawn. Siphonophores a little farther
/** you, somewhere, and the drifters around you */
function dive(world, at) {
  const parent = new Group();
  const jellyfish = createJellyfish(world, parent);
  const eye = new Vector3(...at);
  const s = { ...jellyfish, eye, meshes: parent.children[0].children };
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

test('they live over the hills of a world and not in them, also while it turns', () => {
  const radius = 2000;
  const position = new Vector3();
  const spin = createSpin({ radius }, { position, toSun: new Vector3(1, 0, 0) });
  const p = new Vector3();
  const ground = (at) => {
    const { x, y, z } = spin.inward(p.copy(at)).setLength(radius);
    return 140 * Math.sin(x / 170 + 1) * Math.cos(z / 190) * Math.cos(y / 210);
  };
  const s = dive({ bodies: [{ kind: 'planet', position, radius, ground, own: spin }], clouds: [] }, [0, 0, radius + 220]);
  let looks = 0;
  for (let t = 0; t < 150; t += DT) {
    spin.turn(DT);
    s.rest(DT);
    if (t < 20 || Math.round(t / DT) % 60) continue;
    for (const { name, position: at } of s.seen()) {
      looks++;
      const high = at.length() - radius - ground(at);
      assert.ok(high > 0, `a ${name} is ${(-high).toFixed(0)} units deep in a hill after ${t.toFixed(0)} s`);
    }
  }
  assert.ok(looks > 2000, `only ${looks} looks`);
});

test('a long song lights up those far away too, and nobody goes dark while it lasts', () => {
  const s = dive({ bodies: [], clouds: [] }, [0, 0, 0]);
  const { uCall, uCalled } = s.meshes[0].material.uniforms;
  /** what answer() in life/jellyfish/light.js works out */
  const light = (at, now) =>
    Math.max(
      ...uCall.value.map((call, i) => {
        const since = now - call.w - at.distanceTo(new Vector3(call.x, call.y, call.z)) / FLIGHT.soundSpeed;
        return since < 0 ? 0 : uCalled.value[i] * Math.exp(-since * 0.75);
      }),
    );
  for (const away of [100, 700, 1300, 2000]) {
    const at = new Vector3(away, 0, 0);
    const arrives = away / FLIGHT.soundSpeed;
    let next = 0;
    for (let now = 0; now < 8; now += DT) {
      // play/rules/voice.js repeats a song so often
      if (now >= next) {
        s.hear(new Vector3(), now);
        next += 1.1;
      }
      const lit = light(at, now);
      if (now < arrives - DT) assert.ok(lit < 0.01, `${away} units away it is lit before the song arrives`);
      if (now > arrives + DT) assert.ok(lit > 0.35, `${away} units away it is dark after ${now.toFixed(1)} s of singing`);
    }
    s.hear(new Vector3(), -999); // it has been quiet for long
    for (let i = 0; i < uCall.value.length; i++) s.hear(new Vector3(), -999);
  }
});
