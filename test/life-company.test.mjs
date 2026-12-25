// Who is around you: strangers that can still become friends, and the small fish that keep others company. No picture is needed for that.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAnimal } from './bodies.mjs';
import { SPECIES } from '../src/data/species.js';
import { logbook } from '../src/play/state.js';

const { closestStranger } = await import('../src/life/life/eyes.js');
const { createDisplay } = await import('../src/play/rules/display.js');
const { camera } = await import('../src/render/stage.js');

/** animals of one kind, `ahead` units before the camera and a little to the side */
const groupOf = (species, ahead, more = {}) => {
  const body = createAnimal(species, { detail: 'low' });
  body.position.set(0.05 * ahead, 0, -ahead);
  return { species, near: true, mood: 'travel', members: [{ body }], ...more };
};
/** what the display is told about somebody to talk to */
function partnerAmong(me, groups) {
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const animal = createAnimal(me, { seed: SPECIES[me].seed, detail: 'low' });
  const seen = [];
  const display = createDisplay({
    world: {},
    flight: { animal },
    feeding: { mouth: 'closed' },
    life: { nearest: (...how) => closestStranger(groups, ...how), with: () => [], calf: null },
    hud: { update: (dt, view) => seen.push(view) },
    view: { isYours: false },
    pointing: { goal: null },
    course: { find: () => null, marked: null },
    voice: { hearing: null, sounds: false },
  });
  display.update(1 / 60);
  return seen[0].talk?.name ?? null;
}
test('the sign over somebody to talk to does not vanish behind friends, hunters or your own young', () => {
  logbook.animals = { dolphin: 3 };
  const stranger = groupOf('spermwhale', 200);
  assert.equal(partnerAmong('humpback', [stranger]), SPECIES.spermwhale.name);
  assert.equal(
    partnerAmong('humpback', [groupOf('dolphin', 12, { mood: 'follow' }), stranger]),
    SPECIES.spermwhale.name,
    'behind a friend',
  );
  assert.equal(partnerAmong('humpback', [groupOf('humpback', 20, { kin: true }), stranger]), SPECIES.spermwhale.name, 'behind your young');
  assert.equal(partnerAmong('spermwhale', [groupOf('orca', 90), groupOf('manta', 200)]), SPECIES.manta.name, 'behind a silent hunter');
  assert.equal(partnerAmong('humpback', [groupOf('dolphin', 12), groupOf('humpback', 20)]), null, 'nobody is a stranger');
  assert.equal(partnerAmong('humpback', [groupOf('spermwhale', 600)]), null, 'too far away');
});
