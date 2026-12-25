// What is seen and heard on the way into a sea and in it, under a shell of ice and in the clouds of giants.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { at, DT, openWorld, R, swimmer } from './card.mjs';
import { createWaters } from '../src/play/happenings/waters.js';

const { createBubbles } = await import('../src/world/effects/bubbles.js');

/** somebody in this world. told: what flies up and what is heard, places in units above the radius */
function watch(pond, from, ahead) {
  const told = { drops: [], foam: [], breaths: 0, sounds: [] };
  const pool = createBubbles();
  const effects = {
    grains(count, { kind }, make) {
      for (let i = 0; i < count; i++) if (kind === 'drop') told.drops.push(make(i)[0].length() - R);
    },
    ...{ sparks() {}, ring() {} },
    bubbles(place, count, how) {
      if (count === 9) told.breaths++;
      pool.add(place, count, how);
    },
  };
  const marks = { add: (_, place) => told.foam.push(place.length() - R) };
  const audio = new Proxy({}, { get: (_, name) => (value) => told.sounds.push([name, value]) });
  const one = swimmer(pond, 'humpback', from, ahead, {
    plunge: (...what) => waters.on.plunge(...what),
    breach: (...what) => waters.on.breach(...what),
  });
  const trip = { world: { ...pond.world, marks, sun: { position: at(0, 0, 9e6) } }, flight: one.flight, view: { shake() {} } };
  const waters = createWaters({ trip: () => trip, player: () => one.animal, effects, audio, blowSoon() {} });
  return { one, waters, told, pool };
}

test('below the ice somebody hears the deep and breathes bubbles, as in an open sea', async () => {
  const [up, way, eye] = [new Vector3(), new Vector3(), new Vector3()];
  for (const surface of ['eyeball', 'ice']) {
    const pond = await openWorld(surface, () => -130);
    pond.body.ice?.open(at(0, 0), 20);
    const { one, waters, told } = watch(pond, at(0, 0, 60), at(0, 0, 0));
    for (let t = 0; t < 32; t += DT) {
      up.copy(one.animal.position).normalize();
      if (t < 4) way.copy(up).negate();
      else
        way
          .set(0, 1, 0)
          .addScaledVector(up, -up.y)
          .normalize()
          .addScaledVector(up, (-80 - one.height) * 0.02)
          .normalize();
      one.step(way, { fast: t < 4 });
      await pond.update(eye.copy(one.animal.position).addScaledVector(one.animal.forward, -22));
      if (t < 8) continue;
      if (told.from === undefined) Object.assign(told, { from: t, breaths: 0, sounds: [] });
      waters.update(DT);
    }
    assert.equal(one.flight.sea, pond.body, surface);
    assert.ok(told.breaths >= 1, `${surface}: ${told.breaths} breaths`);
    assert.ok(told.sounds.filter(([name]) => name === 'sea').length > 1000, `${surface}: the deep is not heard`);
  }
});
