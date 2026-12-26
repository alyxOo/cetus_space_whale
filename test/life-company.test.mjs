// Who is around you: strangers that can still become friends, and the small fish that keep others company. No picture is needed for that.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAnimal } from './bodies.mjs';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { VOYAGES } from '../src/data/voyages.js';
import { logbook } from '../src/play/state.js';
import { worldOf } from './standins.mjs';

const { createGroup, repliers } = await import('../src/life/groups.js');
const { closestStranger } = await import('../src/life/life/eyes.js');
const { mingle } = await import('../src/life/life/herds.js');
const { createHosts } = await import('../src/life/life/hosts.js');
const { createLife } = await import('../src/life/life.js');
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
    company: { sign: null, chorus: 1, stateOf: () => null },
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
      assert.equal(!!first, MANNERS[feeling(other, me)].answers, `${other} and a call of a ${me}`);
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
      // they are still side by side, and are not one again a moment later
      groups[2].centre.copy(family.centre);
      family.mood = groups[2].mood = 'travel';
      for (let i = 0; i < 30; i++) {
        scene.time += 1;
        mingle(groups, scene);
        assert.equal(groups.length, 3, `${species}: ${i + 1} seconds after they have parted`);
      }
    }
  // two that would be too many together stay two
  const { cast, largest } = SOCIAL.dolphin;
  const [a, b] = [1, 2].map((seed) => createGroup({ species: 'dolphin', count: cast[1], home, seed }));
  assert.ok(2 * cast[1] > largest);
  for (const group of [a, b]) Object.assign(group, { far: 0, dressed: true, mood: 'travel' });
  b.centre.copy(a.centre);
  const both = [a, b];
  mingle(both, { time: 1 });
  assert.ok(both[0] === a && both[1] === b && !a.aloneUntil, 'not even for a moment');
});

test('your calf keeps still beside you while you take a nap', () => {
  const world = worldOf(VOYAGES.cetus);
  const nothing = new Proxy({}, { get: () => () => 0 });
  const life = createLife(world, nothing, nothing);
  const player = createAnimal('humpback', { detail: 'low' });
  const home = world.bodies.find((body) => body.id === 'tauCeti');
  player.position.copy(home.position);
  player.position.y += home.radius + 160;
  life.setPlayer(player, { age: 0.5, number: 1 });
  /** how far the calf swims in twenty seconds, seen from you */
  const swims = (speed) => {
    let way = 0;
    const last = life.calf.position.clone().sub(player.position);
    for (let i = 0; i < 40 * 30; i++) {
      player.speed = speed;
      player.position.addScaledVector(player.forward, speed / 30);
      player.place();
      camera.position.copy(player.position).addScaledVector(player.forward, -30);
      life.update(1 / 30, player);
      const place = life.calf.position.clone().sub(player.position);
      if (i > 20 * 30) way += place.distanceTo(last);
      last.copy(place);
    }
    return way / player.length;
  };
  const awake = swims(42);
  const asleep = swims(3);
  assert.ok(asleep < 0.5 * awake, `${asleep.toFixed(1)} lengths while you rest, ${awake.toFixed(1)} while you swim`);
  life.dispose();
});
