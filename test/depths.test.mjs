// A finger or a click on a world that is close: down to its ground, into its sea, about in there, and out again.
// Real worlds, real animals and the real flight, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { at, DT, openWorld, R, swimmer } from './card.mjs';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';

const { createPointing } = await import('../src/play/pointing.js');
const { createWays } = await import('../src/play/ways.js');

const DEEP = 110;
const hills = (x, y) => 10 * Math.sin(x / 70) * Math.cos(y / 90);
const eye = new Vector3();

/** an animal in this world that points at places. look(place): the finger is there. swim(most): until it is there, or for so many seconds */
function diver(pond, species, from, ahead, food = []) {
  const one = swimmer(pond, species, from, ahead);
  const { flight, animal, heard } = one;
  const direction = new Vector3();
  const seat = new Vector3(); // where the eye is
  const nothing = { list: [] };
  const pointing = createPointing({
    world: pond.world,
    swarms: { list: food },
    gates: nothing,
    phenomena: nothing,
    life: { groups: [] },
    flight,
    ways: createWays({ world: pond.world, flight, rocks: null, swarms: nothing }),
    view: { eye: seat, pixel: 0.0014, ray: (x, y, out) => out.copy(direction) },
  });
  flight.look();
  /** high: units from the animal up to the eye */
  const look = (place, high = 0) => {
    seat.copy(animal.position).setLength(animal.position.length() + high);
    direction.subVectors(place, seat).normalize();
  };
  const seen = { lowest: Infinity, touched: null, wasIn: false, seconds: 0 };
  const step = async (stick) => {
    one.steer(stick);
    await pond.update(eye.copy(animal.position).addScaledVector(animal.forward, -22 * SPECIES[species].view));
    seen.lowest = Math.min(seen.lowest, animal.position.length() - R);
    if (flight.touch.strength > 0.5) seen.touched = flight.touch.stuff;
    if (flight.sea) seen.wasIn = true;
    seen.seconds += DT;
  };
  return {
    ...{ ...one, pointing, look, seen, heard },
    async swim(most = 60, each = () => {}) {
      do {
        each();
        await step(pointing.step(DT));
      } while (pointing.busy && seen.seconds < most);
    },
    async drift(seconds) {
      for (let t = 0; t < seconds; t += DT) await step({ x: 0, y: 0 });
    },
  };
}

test('a tap on a sea leads into it, as every species', async () => {
  const pond = await openWorld('eyeball', (x, y) => -DEEP + hills(x, y));
  for (const species of SPECIES_IDS) {
    const { pointing, look, swim, seen, heard } = diver(pond, species, at(0, -300, 60), at(0, 200));
    look(at(0, 40));
    pointing.at(0, 0);
    assert.ok(pointing.goal.close && pointing.goal.deep > DEEP * 0.4, `${species}: ${pointing.goal.deep}`);
    await swim();
    assert.equal(heard[0]?.what, 'plunge', species);
    assert.ok(seen.lowest < -DEEP * 0.35, `${species} only got ${(-seen.lowest).toFixed(0)} units deep`);
    assert.ok(seen.seconds < 45, `${species} took ${seen.seconds.toFixed(0)} s`);
  }
});

test('a tap on the ground leads down to it until it touches, as every species, and so does one on a sea that is still frozen', async () => {
  const land = await openWorld('eyeball', (x, y) => 14 + hills(x, y));
  const frozen = await openWorld('eyeball', (x, y) => -DEEP + hills(x, y), { awake: false });
  for (const [pond, stuffs] of [
    [land, ['leaves', 'earth', 'sand', 'snow', 'dust', 'ice']],
    [frozen, ['ice']],
  ])
    for (const species of SPECIES_IDS) {
      const { pointing, look, swim, seen, animal } = diver(pond, species, at(0, -300, 70), at(0, 200));
      look(at(0, 40));
      pointing.at(0, 0);
      assert.equal(pointing.goal.deep, 0, species);
      await swim();
      assert.ok(stuffs.includes(seen.touched), `${species} touched ${seen.touched}`);
      assert.ok(seen.seconds < 45, `${species} took ${seen.seconds.toFixed(0)} s`);
      assert.ok(
        animal.position.distanceTo(at(0, 40)) < 260,
        `${species} came down ${animal.position.distanceTo(at(0, 40)).toFixed(0)} units away`,
      );
    }
});

test('a tap on high land leads as close to the place on a world with a sea as on one without', async () => {
  const offs = [];
  for (const surface of ['dunes', 'ocean']) {
    const pond = await openWorld(surface, () => 45, surface === 'dunes' ? { deep: 0 } : {});
    assert.equal(pond.body.isOpen(at(0, 120)), false, 'nobody gets into land');
    for (const species of ['humpback', 'dolphin']) {
      const { pointing, look, swim, flight, animal } = diver(pond, species, at(0, -500, 135), at(0, 200, 45));
      const { own } = pond.body;
      const place = own.inward(at(0, 120, 45)); // it turns with its world
      const where = () => own.outward(place.clone());
      look(where());
      pointing.at(0, 0);
      let off = null;
      await swim(60, () => flight.touch.strength > 0.5 && (off ??= animal.position.distanceTo(where())));
      off ??= animal.position.distanceTo(where());
      offs.push(off);
    }
  }
  const [plain, , beside] = offs;
  assert.ok(Math.abs(beside - plain) < 15, `a humpback comes down ${beside.toFixed(0)} units away instead of ${plain.toFixed(0)}`);
  assert.ok(Math.max(...offs) < 110, offs.map((off) => off.toFixed(0)).join());
});

test('whoever holds a finger on the ground slides along on it', async () => {
  const pond = await openWorld('eyeball', (x, y) => 14 + hills(x, y));
  for (const species of ['humpback', 'dolphin', 'manta']) {
    const { pointing, look, swim, seen, animal, flight } = diver(pond, species, at(0, -300, 40), at(0, 200));
    let on = 0;
    const place = new Vector3();
    await swim(20, () => {
      if (seen.seconds > 18) return;
      // the finger stays where it is on the screen, a little below the middle, and the eye looks down on it
      place.copy(animal.position).addScaledVector(animal.forward, 60 * SPECIES[species].view);
      look(place.setLength(R + pond.body.exactGround(place)), 8 * SPECIES[species].view);
      pointing.at(0, 0);
      if (flight.touch.strength > 0.5) on += DT;
    });
    assert.ok(on > 9, `${species} lay on the ground for ${on.toFixed(1)} of 18 s`);
  }
});

test('in the sea a finger points at places in there, and upward it leads out', async () => {
  const pond = await openWorld('eyeball', (x, y) => -DEEP + hills(x, y));
  for (const species of ['humpback', 'orca', 'dolphin', 'manta']) {
    const one = diver(pond, species, at(0, -300, -50), at(0, 200, -50));
    one.steer({ x: 0, y: 0 });
    assert.equal(one.flight.sea, pond.body, species);
    // down to the floor
    one.look(at(0, 0, -DEEP));
    one.pointing.at(0, 0);
    assert.equal(one.pointing.goal, null, 'the world that it is in is no goal');
    assert.ok(one.pointing.busy);
    await one.swim(8);
    await one.drift(5);
    assert.ok(one.seen.lowest < -70, `${species}: ${one.seen.lowest}`);
    assert.ok(one.flight.sea && !one.heard.some(({ what }) => what === 'breach'), `${species} is still in there`);
    // and up
    one.look(
      one.animal.position
        .clone()
        .multiplyScalar(2)
        .addScaledVector(one.animal.forward, R * 0.7),
    );
    one.seen.seconds = 0;
    one.pointing.at(0, 0);
    await one.swim(8);
    await one.drift(9);
    assert.equal(one.heard.at(-1)?.what, 'breach', species);
  }
});

test('a click marks a place in the sea right before the floor, or one above the water', async () => {
  const pond = await openWorld('eyeball', (x, y) => -DEEP + hills(x, y));
  for (const species of ['humpback', 'dolphin', 'remora'].filter((id) => SPECIES[id])) {
    const one = diver(pond, species, at(0, -300, -50), at(0, 200, -50));
    one.steer({ x: 0, y: 0 });
    one.look(at(0, 0, -DEEP));
    const goal = one.pointing.mark(0, 0);
    assert.deepEqual([goal.kind, goal.name], ['spot', '']);
    const above = pond.world.clearance(goal.position, pond.body);
    assert.ok(above > 2 && above < 34, `${species}: ${above.toFixed(1)} units over the floor`);
    await one.swim(40);
    assert.ok(one.animal.position.distanceTo(goal.position) < goal.radius + 8, species);
    one.look(at(0, 60, 200));
    const up = one.pointing.mark(0, 0);
    assert.ok(up.position.length() > R + 8, `${species}: ${up.position.length() - R}`);
    one.seen.seconds = 0;
    await one.swim(40);
    assert.ok(
      one.heard.some(({ what }) => what === 'breach'),
      species,
    );
  }
});

test('a hill before the sky is a place on the ground, not one in the sky behind it', async () => {
  const hill = (x, y) => 40 * Math.exp(-((x - 20) ** 2 + (y - 300) ** 2) / 3200);
  const pond = await openWorld('dunes', hill);
  const one = diver(pond, 'humpback', at(0, 0, 25), at(0, 200, 25));
  one.look(at(20, 285, 34));
  const goal = one.pointing.mark(0, 0);
  assert.ok(goal.close, `it takes the hill for ${goal.kind}`);
  const { x, y } = goal.position;
  assert.ok(Math.hypot(x - 20, y - 300) < 50 && y < 300, `the place lies at ${x.toFixed(0)}, ${y.toFixed(0)}`); // on the side that one sees
  await one.swim(60);
  assert.ok(one.seen.touched && goal.position.distanceTo(one.animal.position) < 50);
});

/** a place so many units away over the ground, at an angle to the right of the way ahead, seen from (0, 0) */
const beside = (far, degrees, height = 0) =>
  at(far * Math.sin((degrees * Math.PI) / 180), far * Math.cos((degrees * Math.PI) / 180), height);

test('a click behind its back counts as well, for the film may look at it from the front', async () => {
  const land = await openWorld('eyeball', (x, y) => 14 + hills(x, y));
  const sea = await openWorld('eyeball', () => -DEEP);
  for (const [pond, what] of [
    [land, 'land'],
    [sea, 'sea'],
  ])
    for (const species of ['humpback', 'bluewhale', 'dolphin'])
      for (const degrees of [150, 180]) {
        const one = diver(pond, species, at(0, 0, 80), at(0, 200, 80));
        one.look(beside(350, degrees));
        const goal = one.pointing.mark(0, 0);
        let closest = Infinity;
        await one.swim(60, () => (closest = Math.min(closest, goal.position.distanceTo(one.animal.position))));
        const reach = 40 * one.flight.brisk + one.animal.length;
        assert.ok(closest < reach, `${species}, ${what}, ${degrees} degrees: ${closest.toFixed(0)} units away`);
      }
});

test('whoever lies on the ground swims on to the next place, and whoever only dips into the sea is not there yet', async () => {
  const land = await openWorld('dunes', () => 14);
  for (const species of ['humpback', 'dolphin']) {
    const one = diver(land, species, at(0, -300, 40), at(0, 200, 14));
    while (one.flight.touch.strength < 0.9) one.steer({ x: 0, y: -1 });
    const { x, y } = one.animal.position.clone().addScaledVector(one.animal.forward, 110);
    one.look(at(x, y, land.body.ground(at(x, y))), 12);
    const goal = one.pointing.mark(0, 0);
    assert.ok(goal.close, 'the ground is meant');
    await one.swim(60);
    const left = goal.position.distanceTo(one.animal.position);
    assert.ok(left < 40 * one.flight.brisk + one.animal.length, `${species} stops ${left.toFixed(0)} units before it`);
  }
  const sea = await openWorld('eyeball', () => -DEEP);
  const one = diver(sea, 'bluewhale', at(0, -300, 12), at(0, -280, 0)); // its nose points down already
  one.look(at(0, 100));
  const goal = one.pointing.mark(0, 0);
  await one.swim(60);
  const left = goal.position.distanceTo(one.animal.position);
  assert.ok(left < 80, `${left.toFixed(0)} units are left`);
});

test('a place on a world turns with it: a click into a hole in the ice leads through it, however long that takes', async () => {
  const pond = await openWorld('ice', () => -140);
  const { body } = pond;
  for (const species of ['dolphin', 'narwhal', 'humpback']) {
    for (let t = 0; t < 200; t += 0.5) body.ice.update(0.5);
    const one = diver(pond, species, at(-200, 0, 80), at(200, 0, 80));
    body.ice.open(at(0, 0), Math.max(11, one.animal.length * 1.4));
    one.look(at(0, 0, body.ground(at(0, 0))));
    const goal = one.pointing.mark(0, 0);
    assert.ok(goal.deep > 0, `${species}: not into the hole`);
    const before = goal.position.clone();
    await one.swim(60);
    assert.ok(
      one.flight.sea,
      `${species} has missed it after ${one.seen.seconds.toFixed(0)} s, it turned by ${before.distanceTo(goal.position).toFixed(0)} units`,
    );
  }
});

test('below the ice and in the clouds of a giant every click leads somewhere and comes to an end', async () => {
  const ice = await openWorld('ice', () => -140);
  const giant = await openWorld('storms');
  for (const [pond, depths] of [
    [ice, [-60, -110]],
    [giant, [-40, -100]],
  ])
    for (const species of ['humpback', 'dolphin', 'bluewhale'])
      for (const depth of depths)
        for (const [climb, along] of [
          [-1, 0.1],
          [-0.4, 1],
          [0, 1],
          [0.3, 1],
          [1, 0.3],
          [0, -1],
        ]) {
          const one = diver(pond, species, at(0, 0, depth), at(0, 100, depth));
          one.steer({ x: 0, y: 0 });
          assert.equal(one.flight.sea, pond.body);
          const { position } = one.animal;
          one.look(position.clone().add(new Vector3(0, along * 100, climb * 100)));
          const goal = one.pointing.mark(0, 0);
          await one.swim(40);
          const name = `${species}, from ${depth}, ${climb} up for ${along} ahead`;
          assert.ok(!one.pointing.busy, `${name}: for ever, ${goal.position.distanceTo(position).toFixed(0)} units are left`);
          const left = goal.position.distanceTo(position);
          assert.ok(left < goal.radius + 2, `${name}: ${left.toFixed(0)} units are left`);
        }
});

test('nobody below the ice is sent to food above it, for no straight way leads there', async () => {
  const pond = await openWorld('ice', () => -140);
  const swarm = { food: { kind: 'krill' }, center: at(0, 0, 70), radius: 25, left: 64, born: 1 };
  for (const [height, isCaught] of [
    [-80, false],
    [150, true],
  ]) {
    const one = diver(pond, 'humpback', at(0, -160, height), at(0, 0, height), [swarm]);
    one.steer({ x: 0, y: 0 });
    assert.equal(!!one.flight.sea, !isCaught);
    one.look(swarm.center);
    assert.equal(one.pointing.mark(0, 0)?.kind === 'food', isCaught, `from ${height} units`);
  }
});

test('the way out through a hole is left to the autopilot, which knows it', async () => {
  const pond = await openWorld('ice', () => -140);
  const one = diver(pond, 'bluewhale', at(0, -20, -90), at(0, 100, -90));
  one.steer({ x: 0, y: 0 });
  pond.body.ice.open(at(0, 0), 32);
  one.look(at(0, 0));
  one.pointing.mark(0, 0);
  await one.swim(40);
  assert.ok(!one.pointing.busy && one.seen.seconds < 1);
});

test('a place on land lies upon the ground, also beside a sea, and before a beach nobody dives for it', async () => {
  const beach = (x, y) => Math.max(-DEEP, Math.min(40, (y - 100) * 0.5)); // land from y = 100 on
  const pond = await openWorld('eyeball', beach);
  for (const species of ['humpback', 'dolphin', 'manta']) {
    const one = diver(pond, species, at(0, -300, 30), at(0, 200, 20));
    const place = at(0, 150);
    one.look(at(0, 150, pond.body.ground(place)));
    const goal = one.pointing.mark(0, 0);
    assert.equal(goal.deep, 0);
    const high = goal.position.length() - R;
    assert.ok(Math.abs(high - pond.body.exactGround(goal.position)) < 0.5 && high > 10, `the sign is ${high.toFixed(1)} units high`);
    await one.swim(60);
    assert.ok(
      one.seen.lowest > -20 * SPECIES[species].view,
      `${species} went ${(-one.seen.lowest).toFixed(0)} units deep on the way to a beach`,
    );
    assert.ok(goal.position.distanceTo(one.animal.position) < 60, species);
  }
});
