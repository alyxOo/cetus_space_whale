// Seas, clouds of giants and hidden seas under ice: who gets in and out, what stops an animal in there, and that nothing stutters at the surface.
// Real worlds and real animals, only the graphics card is a stand-in that paints what a test asks for.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { shapeOf } from './bodies.mjs';
import { at, DT, openWorld, R, swimmer } from './card.mjs';

const EVERYBODY = ['humpback', 'dolphin', 'bluewhale'];
const up = new Vector3();
const way = new Vector3();
const eye = new Vector3();
/** a way that climbs by so much for each unit ahead, along +y */
const heading = ({ position }, climb) => {
  up.copy(position).normalize();
  return way.set(0, 1, 0).addScaledVector(up, -up.y).normalize().addScaledVector(up, climb).normalize();
};
/** swims for so many seconds. climb(seconds): how steep. each(): after every step */
async function swim(pond, one, seconds, climb, { fast = false, each = () => {} } = {}) {
  for (let t = 0; t < seconds; t += DT) {
    one.step(heading(one.animal, climb(t)), { fast });
    await pond.update(eye.copy(one.animal.position).addScaledVector(one.animal.forward, -22));
    each(t);
  }
}
/** how deep any part of its skin is in the ground. solid(x, y): how high that is */
function deepest(animal, solid, stamp) {
  let most = -Infinity;
  const p = new Vector3();
  for (const { at: skin } of shapeOf(animal, stamp).pieces)
    for (let i = 0; i < skin.length; i += 3) {
      p.set(skin[i], skin[i + 1], skin[i + 2]);
      const far = p.length();
      most = Math.max(most, solid((p.x / far) * R, (p.y / far) * R) - (far - R));
    }
  return most;
}

/** an ocean on a world that does not turn, or its floor would be somewhere else every time */
const SEA = 'eyeball';
const DEEP = 100;
/** hills on its floor */
const hills = (x, y) => -DEEP + 14 * Math.sin(x / 70) * Math.cos(y / 90);

test('an awake sea lets everybody in, and its floor stops them, nose and fins as well', async () => {
  const pond = await openWorld(SEA, hills);
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, -300, 80), at(0, -250, 0));
    let lowest = Infinity;
    let inFloor = -Infinity;
    await swim(pond, one, 16, () => -1.2, {
      fast: true,
      each(t) {
        lowest = Math.min(lowest, one.height);
        if (t > 1) inFloor = Math.max(inFloor, deepest(one.animal, hills, t));
      },
    });
    assert.deepEqual(
      one.heard.map(({ what }) => what),
      ['plunge'],
      species,
    );
    assert.ok(one.heard[0].speed > 20 * one.flight.brisk, `${species} went in at ${one.heard[0].speed.toFixed(0)} units a second`);
    assert.ok(lowest < -DEEP + 40, `${species} only got down to ${lowest.toFixed(0)}`);
    assert.ok(inFloor < 0.6, `${species} was ${inFloor.toFixed(1)} units deep in the floor`);
    assert.equal(one.flight.sea, pond.body);
    assert.ok(Math.abs(one.flight.sunk + one.height) < 2, `${one.flight.sunk} units below the surface`);
  }
});

test('a world that sleeps is frozen hard', async () => {
  for (const surface of [SEA, 'storms', 'ice']) {
    const pond = await openWorld(surface, () => -DEEP, { awake: false });
    const one = swimmer(pond, 'humpback', at(0, -300, 80), at(0, -250, 0));
    let lowest = Infinity;
    await swim(pond, one, 10, () => -1.2, { fast: true, each: () => (lowest = Math.min(lowest, one.height)) });
    assert.ok(lowest > 2, `${surface}: ${lowest.toFixed(1)} units above it at its lowest`);
    assert.deepEqual([one.heard, one.flight.sea, one.flight.sunk], [[], null, 0], surface);
  }
});

test('whoever glides along the surface is in the water or out of it, and not both in turns', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  for (const species of EVERYBODY) {
    // straight along the surface, and never as far from it as its body is thick
    const one = swimmer(pond, species, at(0, -900, 0), at(0, -800, 0));
    let most = 0;
    await swim(pond, one, 20, (t) => (0.4 * one.animal.girth * Math.sin(t) - one.height) * 0.04, {
      each: () => (most = Math.max(most, Math.abs(one.height))),
    });
    assert.ok(most > 0.2 * one.animal.girth && most < 0.8 * one.animal.girth, `${species}: ${(most / one.animal.girth).toFixed(2)} girths`);
    assert.ok(one.heard.length < 2, `${species}: ${one.heard.map(({ what }) => what).join()}`);
  }
  // whoever porpoises on purpose is heard every time
  const one = swimmer(pond, 'dolphin', at(0, -900, 6), at(0, -800, 0));
  await swim(pond, one, 20, (t) => (4 * Math.sin(t * 1.6) - one.height) * 0.4);
  const changes = one.heard.map(({ what }) => what);
  assert.ok(changes.length > 6, `only ${changes.length} times`);
  changes.forEach((what, i) => i && assert.notEqual(what, changes[i - 1], 'in and out take turns'));
});

test('a leap out of the sea pushes it on, coming up for air does not', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  const comeUp = async (climb, how) => {
    const one = swimmer(pond, 'humpback', at(0, -900, -30), at(0, -700, -30));
    let boost = 0;
    await swim(pond, one, 12, () => climb, { ...how, each: () => (boost = Math.max(boost, one.flight.boost)) });
    const [breach] = one.heard.filter(({ what }) => what === 'breach');
    return { boost, speed: breach.speed, sea: one.flight.sea };
  };
  const leap = await comeUp(3, { fast: true });
  const breath = await comeUp(0.12);
  assert.ok(leap.boost > 0.8 && leap.speed > 60, JSON.stringify([leap.boost, leap.speed]));
  assert.ok(breath.boost < 0.1 && breath.speed < 15, JSON.stringify([breath.boost, breath.speed]));
  assert.deepEqual([leap.sea, breath.sea], [null, null]);
});

test('the clouds of a giant let everybody in, not deeper than they are, and carry them up again', async () => {
  const pond = await openWorld('storms');
  const { deep } = pond.body;
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, -300, 60), at(0, -250, 0));
    let lowest = 0;
    await swim(pond, one, 14, () => -4, { fast: true, each: () => (lowest = Math.min(lowest, one.height)) });
    assert.ok(lowest < -0.7 * deep && lowest > -deep, `${species}: ${lowest.toFixed(0)} of ${-deep}`);
    assert.equal(one.flight.sea, pond.body);
    // it lets go
    const before = one.height;
    await swim(pond, one, 3, () => 0);
    assert.ok(one.height > before + 10 * one.flight.brisk, `${species} rose from ${before.toFixed(0)} to ${one.height.toFixed(0)}`);
  }
});

test('whoever is put somewhere else out of a sea is out of it without a splash', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  const one = swimmer(pond, 'humpback', at(0, 0, -40), at(0, 100, -40));
  await swim(pond, one, 1, () => 0);
  one.flight.put(at(0, 0, 900), at(0, 300, 900));
  await swim(pond, one, 1, () => 0);
  assert.deepEqual(
    one.heard.map(({ what, speed }) => [what, speed]),
    [
      ['plunge', 0],
      ['breach', 0],
    ],
  );
});
