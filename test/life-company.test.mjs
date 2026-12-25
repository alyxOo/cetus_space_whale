// Who is around you: strangers that can still become friends, and the small fish that keep others company. No picture is needed for that.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAnimal } from './bodies.mjs';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { logbook } from '../src/play/state.js';

const { createGroup, repliers } = await import('../src/life/groups.js');
const { closestStranger } = await import('../src/life/life/eyes.js');
const { mingle } = await import('../src/life/life/herds.js');
const { createHosts } = await import('../src/life/life/hosts.js');
const { feeling, MANNERS, SOCIAL } = await import('../src/life/social.js');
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

test('whoever is shown as somebody to talk to does answer', () => {
  const home = { position: camera.position, radius: 300 };
  for (const me of SPECIES_IDS)
    for (const other of SPECIES_IDS) {
      if (me === other) continue;
      const [first] = repliers([createGroup({ species: other, count: 1, home, seed: 3 })], home.position, me);
      assert.equal(!!first, MANNERS[feeling(other, me)].answers > 0, `${other} and a call of a ${me}`);
    }
  logbook.animals = {};
  assert.equal(partnerAmong('orca', [groupOf('spermwhale', 200)]), null, 'sperm whales close ranks before an orca and say nothing');
});

test('small fish do not jump from one manta to the next while a train of them swims beside you', () => {
  camera.position.set(0, 0, 0);
  const [first, second, far] = [20, 24, 130].map((ahead) => groupOf('manta', ahead, { dressed: true, social: SOCIAL.manta }));
  const hosts = [];
  const escorts = { attach: (body) => hosts.push(body), release: (body) => assert.equal(body, hosts.at(-1)) };
  const serve = createHosts({ scene: { player: null }, groups: [first, second, far], escorts });
  const [a, b, c] = [first, second, far].map(({ members }) => members[0].body);
  for (let seconds = 0; seconds < 60; seconds += 0.5) {
    // the two swim now one, now the other in front
    a.position.z = -22 - 6 * Math.sin(seconds);
    b.position.z = -22 + 6 * Math.sin(seconds);
    serve(0.5);
  }
  assert.ok(hosts.length === 1 && hosts[0] === a, `${hosts.length} times`);
  // but whoever is left behind loses its company to the one that you have come to
  a.position.z = b.position.z = -300;
  serve(2);
  assert.ok(hosts.length === 2 && hosts[1] === c, 'the one that is close now has none');
});

test('two groups of a kind that have met part again as they came: a male that travels alone goes on alone', () => {
  const home = { position: camera.position, radius: 300 };
  const who = ({ members }) => members.map(({ body }) => body.seed);
  for (const species of ['humpback', 'spermwhale', 'orca', 'dolphin'])
    for (const count of [2, 5]) {
      const groups = [count, 1, 1].map((n, i) => createGroup({ species, count: n, young: i ? 0 : 1, home, seed: 5 + i }));
      const [family, male, other] = groups;
      for (const group of groups) Object.assign(group, { far: 0, dressed: true, mood: 'travel' });
      male.centre.copy(family.centre);
      other.centre.copy(family.centre);
      const before = groups.map(who);
      const scene = { time: 1 };
      mingle(groups, scene);
      assert.deepEqual(groups.map(who), [[before[0], before[1]].flat(), before[2]], `${species}: one guest at a time`);
      // they swim as one for a while, and the other one is far away by then
      other.centre.x += 5000;
      scene.time += 60;
      mingle(groups, scene);
      assert.equal(groups.length, 2);
      scene.time += 60;
      mingle(groups, scene);
      assert.deepEqual(groups.map(who), [before[0], before[2], before[1]], species);
      assert.ok(family.members[0].calf, 'the calf stays with its mother');
    }
});
