// What the bodies are made of, and how they hold themselves. Without a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES_IDS } from '../src/data/species.js';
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
