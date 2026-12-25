// Hidden seas: through a hole in the ice and back, what holds an animal down there, and that one can break out from below as well as in from above.
// Real worlds and real animals, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { shapeOf } from './bodies.mjs';
import { at, DT, openWorld, R, swimmer } from './card.mjs';

const DEEP = 130; // so far below the radius lies the floor. The ice ends at 36, and pouches of it hang down farther
const EVERYBODY = ['humpback', 'dolphin', 'bluewhale'];
/** units that a fin may be in the ice for a moment, for a pose is one picture old, and large animals are fast */
const allowed = ({ animal }) => 0.5 + 0.7 * animal.girth;
const pond = await openWorld('ice', () => -DEEP);
const { body } = pond;
const { ice } = body;
const up = new Vector3();
const way = new Vector3();
const eye = new Vector3();
/** all holes freeze over */
const heal = () => {
  for (let t = 0; t < 200; t += 0.1) ice.update(0.1);
};
/** a hole as wide as this animal would break it */
const openFor = ({ animal }, place) => ice.open(place, Math.max(animal.length * 1.4, 11));
/** a way that climbs by so much for each unit ahead, along +y */
const ahead = ({ position }, climb) => {
  up.copy(position).normalize();
  return way.set(0, 1, 0).addScaledVector(up, -up.y).normalize().addScaledVector(up, climb).normalize();
};
/** the way to the middle of a hole, so high above the radius. The world turns, and it with it */
const toHole = ({ position }, hole, height) =>
  way
    .copy(body.own.outward(up.copy(hole.at)))
    .setLength(R + height)
    .sub(position);
/** swims for so many seconds, or until it is done. where(seconds): the way. Tells how deep its skin was in the ice at most */
async function swim(one, seconds, where, { until = () => false, each = () => {} } = {}) {
  let most = -Infinity;
  for (let t = 0; t < seconds && !until(); t += DT) {
    one.step(where(t), { fast: true });
    await pond.update(eye.copy(one.animal.position).addScaledVector(one.animal.forward, -22));
    most = Math.max(most, inIce(one.animal, one.clock.t));
    each(t);
  }
  return most;
}
/** how deep any part of its skin is in the ice, whichever way out is the shortest */
function inIce(animal, stamp) {
  let most = -Infinity;
  const p = new Vector3();
  for (const { at: skin } of shapeOf(animal, stamp).pieces)
    for (let i = 0; i < skin.length; i += 3) {
      p.set(skin[i], skin[i + 1], skin[i + 2]);
      const height = p.length() - R;
      const [top, low] = [body.exactGround(p), body.ceiling(p)];
      if (height < top && height > low) most = Math.max(most, Math.min(top - height, height - low, -ice.openAt(p)));
    }
  return most;
}

test('everybody gets through a hole, and the ice holds them down there', async () => {
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, 0, 90), at(0, 0, 0));
    const hole = openFor(one, at(0, 0));
    const through = await swim(one, 12, () => toHole(one.animal, hole, -80), { until: () => one.height < -70 });
    assert.deepEqual([one.height < -70, one.flight.sea, one.heard.map(({ what }) => what)], [true, body, ['plunge']], species);
    assert.ok(through < allowed(one), `${species} was ${through.toFixed(1)} units deep in the wall of the hole`);
    // now it only wants to get up again, but not where the hole is
    let highest = -Infinity;
    const below = await swim(one, 9, () => ahead(one.animal, 0.8), { each: () => (highest = Math.max(highest, one.height)) });
    assert.ok(below < allowed(one), `${species} was ${below.toFixed(1)} units deep in the ice`);
    assert.ok(highest > body.roof - 25 && highest < body.roof, `${species} got up to ${highest.toFixed(0)}`);
    assert.ok(one.flight.speed > 20 * one.flight.brisk, `${species} still glides along, at ${one.flight.speed.toFixed(0)} units a second`);
    heal();
  }
});

test('whoever rams the ice from below breaks out', async () => {
  for (const species of EVERYBODY) {
    let hits = 0;
    const one = swimmer(pond, species, at(0, 0, -115), at(0, 0, 0), {
      touch({ hit, place, stuff, up: away }) {
        assert.deepEqual([stuff, away.dot(place) < 0], ['ice', true], 'from below');
        hits++;
        ice.ram(place, hit / (38 * one.flight.brisk), Math.max(one.animal.length * 1.4, 11));
      },
    });
    await swim(one, 30, () => way.copy(one.animal.position), { until: () => one.height > 40 });
    assert.ok(one.height > 40, `${species} is still at ${one.height.toFixed(0)} after ${hits} blows`);
    assert.ok(hits >= 1 && hits <= 4, `${hits} blows`);
    assert.deepEqual([one.heard.at(-1).what, one.flight.sea], ['breach', null], species);
    heal();
  }
});

test('the walls of a hole hold whoever swims against them, and nobody is thrown out of it', async () => {
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, 0, 90), at(0, 0, 0));
    const hole = openFor(one, at(0, 0));
    await swim(one, 12, () => toHole(one.animal, hole, -80), { until: () => one.height < -12 });
    const last = one.height;
    let jump = 0;
    let before = one.height;
    const against = await swim(one, 1.6, () => ahead(one.animal, -0.7), {
      until: () => one.height < -80, // there is the floor
      each() {
        jump = Math.max(jump, one.height - before);
        before = one.height;
      },
    });
    assert.ok(against < allowed(one), `${species} was ${against.toFixed(1)} units deep in the wall`);
    assert.ok(one.height < last && jump < 0.5, `${species} was thrown up by ${jump.toFixed(1)} units in one step`);
    heal();
  }
});
