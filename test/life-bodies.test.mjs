// What the bodies are made of, and how they hold themselves. Without a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES_IDS } from '../src/data/species.js';
import { PART } from '../src/life/anatomy/parts.js';
import { createAnimal } from './bodies.mjs';

const DT = 1 / 60;

test('head and spine bend the same way, also on its back', () => {
  for (const species of SPECIES_IDS) {
    if (species === 'manta') continue; // it has no neck
    for (const halves of [0, 1])
      for (const [yaw, lift] of [
        [0.8, 0],
        [-0.8, 0],
        [0, 0.8],
        [0, -0.8],
      ]) {
        const animal = createAnimal(species, { detail: 'low' }).turnOver(halves);
        for (let i = 0; i < 5 / DT; i++) animal.swim(DT, {});
        for (let i = 0; i < 2 / DT; i++) animal.swim(DT, { yaw, lift });
        const { uTurn, uHead } = animal.uniforms;
        const how = `${species}${halves ? ' on its back' : ''}, yaw ${yaw}, lift ${lift}`;
        const axis = yaw ? 0 : 1; // to the side, or up along its back
        assert.ok(uTurn.value[axis] * (yaw || lift) * (halves ? -1 : 1) > 0, `${how}: the spine bends the wrong way`);
        assert.ok(uTurn.value[axis] * uHead.value[axis] > 0, `${how}: the head turns against the spine`);
      }
  }
});

test('the tusk of a narwhal is wound to the left, also when it is drawn coarsely', () => {
  for (const detail of ['high', 'low']) {
    let animal = null;
    for (let seed = 1; !animal?.bull; seed++) animal = createAnimal('narwhal', { seed, detail });
    const { position, aI } = animal.mesh.geometry.attributes;
    // where the crest of a ridge lies in every ring of the tusk, that is where it stands out farthest from its groove
    const rings = new Map();
    for (let i = 0; i < position.count; i++) {
      if (aI.getX(i) !== PART.tusk) continue;
      const along = aI.getZ(i);
      if (!rings.has(along)) rings.set(along, []);
      rings.get(along).push(aI.getW(i));
    }
    const crests = [...rings.keys()]
      .sort((a, b) => a - b)
      .map((along) => {
        const depths = rings.get(along).slice(0, -1); // the last point is the first one again
        const wave = [Math.cos, Math.sin].map((f) => depths.reduce((sum, d, j) => sum + d * f((4 * Math.PI * j) / depths.length), 0));
        return Math.atan2(wave[1], wave[0]) / 2; // two ridges, half a turn apart
      });
    let turns = 0;
    for (let i = 1; i < crests.length; i++) {
      const step = (crests[i] - crests[i - 1]) / Math.PI;
      turns += (step - Math.round(step)) / 2;
    }
    // angles run from its left side over its back to the right one, and whoever looks to the tip calls that a turn to the right
    assert.ok(turns < -5, `${detail}: from ring to ring its ridges make ${turns.toFixed(1)} turns`);
  }
});
