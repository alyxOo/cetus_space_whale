// Other graphics in the middle of a voyage: it is built anew, and whoever was below the ice of a world is there again, below the same hole and over the same floor
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { at, openWorld, swimmer } from './card.mjs';
import { advanceClock, now } from '../src/core/clock.js';
import { state } from '../src/play/state.js';

const { createRebuild } = await import('../src/play/rebuild.js');

test('after a change of the graphics the worlds have turned as far as before, and holes in the ice are still open', async () => {
  const eye = at(0, 0, 60);
  const from = at(30, 0, -30);
  /** a voyage with one icy world, as play/voyage.js builds it */
  async function build() {
    const { body, world } = await openWorld('ice', () => -60);
    const { animal, flight } = swimmer({ world }, 'orca', from, at(30, 200, -30));
    return {
      ...{ world: { ...world, update: (dt) => body.update(dt, eye, now()) }, body, animal, flight, since: now() },
      ...{ view: { eye, jump() {} }, rules: { marked: null, mark() {} }, phenomena: { list: [] }, gates: { list: [] } },
    };
  }
  let g = await build();
  const pass = (seconds) => {
    advanceClock(seconds);
    g.world.update(seconds);
  };
  const quiet = { trip: () => g, player: () => g.animal, settle() {}, hud: null, audio: null };
  const rebuild = createRebuild({
    ...quiet,
    load: async () => (g = await build()),
    helm: { setAuto() {} },
    menus: { show() {}, showSettings() {} },
  });
  /** the place on the world where the animal is */
  const spot = () => g.body.own.inward(new Vector3().copy(g.animal.position)).normalize();

  pass(600);
  for (const seconds of [0, 40]) {
    pass(seconds);
    if (!seconds) g.body.ice.open(g.animal.position.clone(), 20);
    // the hole turns along with the world, and so does whoever is in it
    else g.animal.position.copy(g.body.own.outward(g.body.ice.holes[0].at.clone()).setLength(from.length()));
    const place = spot();
    const { age } = g.body.ice.holes[0];
    const { body } = g;
    state.mode = 'paused';
    await rebuild.withGraphics();
    assert.notEqual(g.body, body, 'it was built anew');
    assert.ok(spot().angleTo(place) < 1e-3, `${((spot().angleTo(place) * 180) / Math.PI).toFixed(1)} degrees farther on`);
    assert.ok(g.body.ice.openAt(g.animal.position) > 10, 'below the hole');
    assert.equal(g.body.ice.holes[0].age, age, 'which freezes over in its time');
  }
});
