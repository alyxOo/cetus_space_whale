// What stays behind on a ground, and the shadow of the animal that you are: they belong to the world below you, also when you have come from another one a moment ago.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { advanceClock, createAnimal } from './bodies.mjs';
import { SPECIES } from '../src/data/species.js';
import { VOYAGES } from '../src/data/voyages.js';

const { renderer, shared } = await import('../src/render/stage.js');
const { createBody } = await import('../src/world/bodies.js');
const { createMarks, MARKS } = await import('../src/world/bodies/marks.js');
const { createWaves } = await import('../src/world/bodies/waves.js');

const DT = 1 / 30;
const R = 3000;
/** a world that does not turn */
const worldAt = (index, x, stuff = 'sand') => ({
  ...{ index, stuff, radius: R, position: new Vector3(x, 0, 0) },
  own: { inward: (v) => v, outward: (v) => v },
});

/** marks, an animal and the number of the world whose marks were drawn last. swim(seconds, body, height) lets it be so high over a world */
function stage() {
  const marks = createMarks();
  const drawn = { body: null };
  Object.assign(renderer, {
    getClearAlpha: () => 1,
    setClearAlpha() {},
    clear() {},
    render: ({ children: [mesh] }) => (drawn.body = mesh.material.uniforms.uBody.value),
  });
  const animal = createAnimal('humpback', { seed: SPECIES.humpback.seed, detail: 'low', parent: new Group() });
  const eye = new Vector3();
  const swim = (seconds, body, height) => {
    animal.position.copy(body.position).add(new Vector3(0, R + height, 0));
    animal.place();
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      marks.shade(animal, body, height);
      marks.update(DT, eye.copy(animal.position).add(new Vector3(0, 6, -22)));
    }
  };
  const { uMarkCtr, uMarkFar, uShade, uLimb } = marks.uniforms;
  return {
    marks,
    drawn,
    swim,
    /** does the shader of this world draw a shadow right below the animal, so high above the ground? */
    isShaded: ({ position }, height) =>
      uShade.value > 0 &&
      uMarkCtr.value.distanceTo(position) < 1 &&
      Math.abs(uLimb.value[0].z - height) < 3 &&
      uLimb.value[0].length() < 30,
    hasMarks: ({ position }) => uMarkFar.value > 0 && uMarkCtr.value.distanceTo(position) < 1,
  };
}

test('whoever comes to another world has a shadow there at once, although the furrows on the last one are still fresh', () => {
  const [one, other] = [worldAt(0, 0), worldAt(1, 40000)];
  const { marks, swim, drawn, isShaded, hasMarks } = stage();
  swim(1, one, 5);
  assert.ok(isShaded(one, 5));
  marks.add(one, new Vector3(0, R, 0), { kind: 'furrow', wide: 2 });
  swim(1, one, 5);
  assert.ok(isShaded(one, 5) && hasMarks(one) && drawn.body === 0);
  swim(20, other, 4000); // on the way
  swim(0.1, other, 5);
  assert.ok(isShaded(other, 5), 'there is no shadow on the second world');
  marks.add(other, new Vector3(40000, R, 0), { kind: 'furrow', wide: 2 });
  swim(1, other, 5);
  assert.ok(isShaded(other, 5) && hasMarks(other) && drawn.body === 1);
  // and back again, before anything has faded
  swim(20, one, 4000);
  swim(0.1, one, 5);
  assert.ok(isShaded(one, 5) && hasMarks(one), 'nor when it has come back to the first one');
  assert.equal(drawn.body, 0, 'and there the old furrow is still seen');
  marks.dispose();
});

/** the numbers for a furrow in a ground, or in the floor of a sea */
function lookOf(stuff, isUnder) {
  const body = worldAt(0, 0, stuff);
  const { marks, swim } = stage();
  marks.add(body, new Vector3(0, R, 0), { kind: 'furrow', wide: 2 });
  shared.uUnder.value = isUnder ? 1 : 0; // the eye is in the sea
  swim(0.2, body, 5);
  shared.uUnder.value = 0;
  marks.dispose();
  return marks.uniforms.uMarkLook.value.toArray();
}

test('a furrow in the floor of a sea looks like one in sand, whatever the land above is made of', () => {
  for (const stuff of ['ice', 'snow', 'earth', 'leaves']) {
    assert.deepEqual(lookOf(stuff, true), lookOf('sand', false), stuff);
    assert.notDeepEqual(lookOf(stuff, false), lookOf('sand', false), stuff);
  }
});

test('the clouds of a giant that sleeps are frozen hard and show a furrow as snow does, and as soon as it wakes they do not', () => {
  assert.deepEqual(lookOf('gas', false), lookOf('snow', false));
  for (const spec of VOYAGES.cetus.bodies.filter(({ kind }) => kind === 'giant')) {
    const parent = new Group();
    const body = createBody(
      { spec, maps: null },
      { sunAt: new Vector3(1e6, 0, 0), parent, awake: false, marks: createMarks(), waves: createWaves() },
    );
    assert.equal(body.stuff, 'gas');
    const shaders = [];
    parent.traverse(({ material }) => material?.fragmentShader?.includes(MARKS.code) && shaders.push(material.fragmentShader));
    assert.equal(shaders.length, 1, `the ground of ${spec.name} knows nothing of marks`);
    assert.ok(shaders[0].includes(`if(uWake<1.){${MARKS.code}`), spec.name);
    body.dispose();
  }
});
