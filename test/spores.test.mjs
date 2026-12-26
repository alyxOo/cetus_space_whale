// The lights that rise from plants: they start at a plant, and those of a sea start in the water.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import './bodies.mjs';
import { linear } from '../src/core/math.js';
import { VOYAGES } from '../src/data/voyages.js';

const { advanceClock } = await import('../src/core/clock.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createBeds } = await import('../src/world/growth/beds.js');
const { whatGrows } = await import('../src/world/growth/grounds.js');
const { createSpores } = await import('../src/world/growth/spores.js');

test('no light of a plant of the sea begins above the water, however shallow it is', () => {
  const spec = VOYAGES.cetus.bodies.find(({ id }) => id === 'xiCeti');
  const radius = spec.radius;
  const position = new Vector3(30000, -8000, 12000);
  const floor = () => -22;
  const own = { group: new Group(), inward: (v) => v, outward: (v) => v, height: floor, isReady: () => true };
  const body = {
    ...{ spec, sleeps: true, radius, highest: 40, deep: 0.055 * radius, ice: null, roof: 0, position, own },
    ...{ floor, exactFloor: floor, exactGround: () => 0, uniforms: { uInk: { value: spec.ink.map(linear) } } },
  };
  const crops = whatGrows(body);
  const beds = createBeds(1000);
  beds.settle(body, crops);
  const here = new Vector3(0.3, 0.2, 1).setLength(radius - 10);
  beds.finish(here);
  const waves = createWaves();
  const spores = createSpores(new Group());
  const { aPlace } = spores.mesh.geometry.attributes;
  const animal = { at: here, velocity: new Vector3(40, 0, 0), size: 1 };
  const seen = new Set();
  const p = new Vector3();
  for (let t = 0; t < 40; t += 1 / 30) {
    advanceClock(1 / 30);
    waves.update(1 / 30);
    if (t % 0.5 < 1 / 30) waves.send(here.clone().add(position), { reach: 640, speed: 190 });
    spores.update(1 / 30, { body, crops, hidden: crops.map(({ kind }) => !kind.wet), beds, here, night: 1, animal, waves });
    for (let i = 0; i < aPlace.count; i++) {
      const began = aPlace.getW(i);
      if (began < 0 || seen.has(`${i} ${began}`)) continue;
      seen.add(`${i} ${began}`);
      const height = p.fromBufferAttribute(aPlace, i).add(spores.mesh.position).sub(position).length() - radius;
      assert.ok(height < 0, `${height.toFixed(1)} units above the water`);
    }
  }
  assert.ok(seen.size > 500, `only ${seen.size} lights`);
});
