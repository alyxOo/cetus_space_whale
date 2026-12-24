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
      let far = -Infinity; // beyond the water that a calf of its age leaves between them, in lengths of its mother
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
        }
        if (i % 7 === 0) inside = Math.min(inside, depthInside(mother, calf.animal));
      }
      assert.ok(near > 0, `overlap of ${near}`);
      assert.ok(inside > 0.97, `inside her body: ${inside}`);
      assert.ok(far < 0.35, `too far away: ${far} of her length more than it should be`);
      assert.ok(longest < 15, `for ${longest} seconds it did not find back to its place`);
      assert.ok(Number.isFinite(calf.animal.position.x));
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
