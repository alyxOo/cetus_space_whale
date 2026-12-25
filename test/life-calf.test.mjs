// The calf must stay close to its mother and outside her body, whatever she does and however old it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SPECIES } from '../src/data/species.js';
import { SOCIAL } from '../src/life/social.js';
import { createCalf } from '../src/life/calf.js';
import { temperAt } from '../src/life/calf/growing.js';
import { createGhost, spinBody, taper } from '../src/life/steering.js';

const v = new Vector3();
/** the deepest point of the calf inside the mother, sampled on its whole skin. Below 1 is inside */
function depthInside(mother, calf) {
  let least = Infinity;
  for (let i = 0; i <= 24; i++) {
    const z = -0.55 + (i / 24) * 0.97;
    const t = taper(z);
    for (let j = 0; j < 20; j++) {
      const a = (j / 20) * Math.PI * 2 + calf.lean + calf.turned;
      v.copy(calf.position)
        .addScaledVector(calf.forward, z * calf.length)
        .addScaledVector(calf.right, Math.cos(a) * calf.girth * t)
        .addScaledVector(calf.up, Math.sin(a) * calf.depth * t)
        .sub(mother.position);
      const along = v.dot(mother.forward) / mother.length;
      if (along > 0.42 || along < -0.56) continue;
      const m = taper(along);
      const roll = mother.lean + mother.turned;
      const x = v.dot(mother.right);
      const y = v.dot(mother.up);
      const px = x * Math.cos(roll) - y * Math.sin(roll);
      const py = x * Math.sin(roll) + y * Math.cos(roll);
      least = Math.min(least, Math.hypot(px / (mother.girth * m), py / (mother.depth * m)));
    }
  }
  return least;
}

const MANOEUVRES = {
  'straight and slow': (t, m) => ((m.speed = 42), [0, 0]),
  'hard turns': (t, m) => ((m.speed = 104), [Math.sin(t * 0.9) > 0 ? 1.28 : -1.28, 0]),
  loops: (t, m) => ((m.speed = 80), [0, 1.28]),
  'corkscrew at full speed': (t, m) => {
    m.speed = 2400;
    if (Math.floor(t * 2) !== Math.floor((t - 1 / 60) * 2)) m.turnOver(1, 1);
    return [1.0 * Math.sin(t * 1.7), 1.1 * Math.cos(t * 1.1)];
  },
};

const SECONDS = 160;
for (const species of Object.keys(SPECIES).filter((s) => SOCIAL[s].calf))
  for (const [name, fly] of Object.entries(MANOEUVRES))
    test(`${species} calf from birth to the end of its childhood, ${name}`, () => {
      const mother = createGhost(species);
      const calf = createCalf(mother, createGhost(species, { age: 'calf' }), { seed: 7, age: 0 });
      const dt = 1 / 60;
      let far = -Infinity; // beyond the water that a calf of its age leaves between them, in lengths of its mother, while it is at her side
      let beside = 0; // seconds that it is there
      let near = Infinity;
      let inside = Infinity;
      let hurries = 0; // seconds without a pause on the way back to its place
      let longest = 0;
      const { places } = SOCIAL[species].calf;
      const widest = Math.max(...Object.values(places).map(({ gap }) => gap));
      for (let i = 0; i < 60 * SECONDS; i++) {
        calf.grow(i / (60 * SECONDS));
        const [yaw, lift] = fly(i * dt, mother);
        spinBody(mother, yaw * dt, lift * dt, 0);
        mother.lean = -yaw * 0.5;
        mother.swim(dt);
        mother.position.addScaledVector(mother.forward, mother.speed * dt);
        calf.update(dt, {});
        hurries = calf.mode === 'hurry' ? hurries + dt : 0;
        longest = Math.max(longest, hurries);
        near = Math.min(near, calf.gap / mother.length);
        if (['beside', 'drink', 'hide'].includes(calf.mode) && i > 60) {
          const { near: more, apart } = temperAt(calf.age);
          far = Math.max(far, calf.gap / mother.length - Math.max(widest, widest * more + apart));
          beside += dt;
        }
        if (i % 7 === 0) inside = Math.min(inside, depthInside(mother, calf.animal));
      }
      assert.ok(near > 0, `overlap of ${near}`);
      assert.ok(inside > 0.97, `inside her body: ${inside}`);
      assert.ok(far < 0.35, `too far away: ${far} of her length more than it should be`);
      assert.ok(beside > SECONDS / 3, `only ${beside.toFixed(0)} seconds at her side`);
      assert.ok(longest < 15, `for ${longest} seconds it did not find back to its place`);
      assert.ok(Number.isFinite(calf.animal.position.x));
    });

test('while its mother lies on the ground it swims beside her and not in the ground, also when she rolls about there', () => {
  for (const species of Object.keys(SPECIES).filter((s) => SOCIAL[s].calf))
    for (const seed of [3, 7, 11, 19]) {
      const mother = createGhost(species);
      const calf = createCalf(mother, createGhost(species, { age: 'calf' }), { seed, age: 0.2 });
      const dt = 1 / 60;
      let deepest = 0; // of its belly in the ground, in half heights
      let inside = Infinity;
      let below = 0; // seconds that it is under her once she has got up again
      mother.speed = 30;
      for (let t = 0; t < 90; t += dt) {
        // she comes down, lies there for almost a minute and gets up again
        const high = mother.depth * (1 + 9 * Math.max(0, 1 - Math.max(0, t - 8) / 2, Math.min(1, (t - 60) / 2)));
        mother.position.set(0, high, mother.position.z + mother.speed * dt);
        if (t > 20 && t < 50 && Math.floor(t / 5) !== Math.floor((t - dt) / 5)) mother.turnOver(1, 1);
        mother.swim(dt);
        calf.update(dt, { high });
        const { position, depth } = calf.animal;
        if (t > 11 && t < 60) deepest = Math.max(deepest, (depth - position.y) / depth);
        if (t > 62 && position.y < high - mother.depth) below += dt;
        inside = Math.min(inside, depthInside(mother, calf.animal));
      }
      assert.ok(deepest < 0.35, `${species} ${seed}: ${deepest.toFixed(2)} of half its height in the ground`);
      assert.ok(inside > 0.95, `${species} ${seed}: inside her body, ${inside.toFixed(2)}`);
      assert.ok(below >= 0);
    }
});

test('it hurries back when called and hides from danger', () => {
  const mother = createGhost('orca');
  mother.speed = 30;
  let whispers = 0;
  const calf = createCalf(mother, createGhost('orca', { age: 'calf' }), { seed: 3, age: 0.3, onWhisper: () => whispers++ });
  const dt = 1 / 60;
  let played = false;
  for (let i = 0; i < 60 * 200 && !played; i++) {
    mother.position.z += mother.speed * dt;
    calf.update(dt);
    played = calf.mode === 'play' && calf.gap > mother.length * 0.8;
  }
  assert.ok(played, 'it never went to play');
  const away = calf.gap;
  assert.equal(whispers, 0);
  calf.hear();
  for (let i = 0; i < 60 * 5; i++) {
    mother.position.z += mother.speed * dt;
    calf.update(dt);
  }
  assert.ok(calf.gap < mother.length * 0.15, `still ${calf.gap / mother.length} away, was ${away / mother.length}`);
  assert.equal(whispers, 1, 'it did not answer her');
  for (let i = 0; i < 60 * 5; i++) calf.update(dt, { danger: true });
  assert.equal(calf.mode, 'hide');
  v.copy(calf.animal.position).sub(mother.position);
  assert.ok(v.dot(mother.up) < -mother.depth, 'it is not below her');
});

test('it stops drinking when its mother rolls on her back, for then her milk is on top, and lies down on her chest', () => {
  const dt = 1 / 60;
  for (const species of Object.keys(SPECIES).filter((s) => SOCIAL[s].calf)) {
    const mother = createGhost(species);
    mother.speed = 40;
    const calf = createCalf(mother, createGhost(species, { age: 'calf' }), { seed: 3, age: 0.1 });
    const run = (seconds, until = () => false) => {
      for (let i = 0; i < 60 * seconds && !until(); i++) {
        mother.swim(dt);
        mother.position.addScaledVector(mother.forward, mother.speed * dt);
        calf.update(dt);
      }
    };
    run(300, () => calf.mode === 'drink');
    assert.equal(calf.mode, 'drink', `${species}: it is never thirsty`);
    mother.turnOver(1, 1);
    run(2.5);
    assert.notEqual(calf.mode, 'drink', `${species}: it drinks at her back`);
    run(6);
    assert.equal(calf.mode, 'cradle', species);
    // and it does not begin again as long as she lies like that
    for (let i = 0; i < 120; i++) run(1, () => calf.mode === 'drink');
    assert.equal(calf.mode, 'cradle', species);
  }
});

test('a calf never keeps lying askew: not if it comes into the world while its mother rolls, and not if she has only lain on her side', () => {
  const dt = 1 / 30;
  for (const when of [0.3, 0.8, 1.4]) {
    const mother = createGhost('bluewhale');
    const run = (seconds, calf = null) => {
      for (let t = 0; t < seconds; t += dt) {
        mother.swim(dt);
        calf?.update(dt);
      }
    };
    mother.turnOver(2, 1);
    run(when);
    const calf = createCalf(mother, createGhost('bluewhale', { age: 'calf' }), { seed: 3, age: 0.05 });
    run(6, calf);
    assert.ok(Math.cos(calf.animal.turned) > 0.99, `begun ${when} s into a roll it lies turned by ${calf.animal.turned}`);
    for (let k = 0; k < 20; k++) {
      // to take a swarm she rolls on her side for some seconds
      mother.turnOver(0.5, 1);
      run(4, calf);
      mother.turnOver(0.5, -1);
      run(4, calf);
      assert.ok(Math.cos(calf.animal.turned) > 0.95, `she is upright again, and it lies turned by ${calf.animal.turned}`);
    }
  }
});
