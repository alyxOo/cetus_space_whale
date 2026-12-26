// Narwhals at your side in a world of ice, see play/company/ice.js: a real shell, real flights and the blow against it as in the game. Only the picture, the sound and
// the narwhals themselves are stand-ins.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { at, DT, openWorld, swimmer } from './card.mjs';

const { ALONE, HELPS } = await import('../src/data/helps.js');
const { createCompany } = await import('../src/play/company.js');
const { createIceWork } = await import('../src/play/happenings/grounds/ice.js');
const { createGroup } = await import('../src/life/groups.js');

const pond = await openWorld('ice', () => -110);
const { body, world } = pond;
const { ice } = body;
const nothing = () => new Proxy({}, { get: (known, name) => known[name] ?? (() => 0) });
const heal = () => {
  for (let t = 0; t < 200; t += 0.1) ice.update(0.1);
};
const rules = { hearing: null, singing: false, give() {} };

/** a swimmer with the company of narwhals, or alone. step(way, how): one picture */
function swimWith(species, from, ahead, hasCompany) {
  const sent = [];
  const group = createGroup({ species: 'narwhal', count: 3, home: { position: new Vector3(), radius: 100 }, seed: 1 });
  Object.assign(group, { mood: 'follow', until: 1e6 });
  const life = {
    helpers: () => (hasCompany ? [group] : []),
    sendOut: (one, task) => (sent.push(task), (one.task = task)),
    callBack: (one) => (one.task = null),
    say: () => group.members[0],
  };
  const trip = { view: { shake() {} } };
  const blows = []; // for each time that you have run against it: is there a hole now?
  let work = null;
  const one = swimmer({ world }, species, from, ahead, {
    touch: (touch) => touch.stuff === 'ice' && blows.push(work.blow(touch)),
  });
  const parts = { world, phenomena: { list: [] }, flight: one.flight, swarms: { list: [] }, feeding: { eaten: 0 }, life };
  const effects = nothing();
  const company = createCompany({ ...parts, effects, audio: nothing(), wakes: { set() {}, fill() {}, step() {} }, count: 4 });
  Object.assign(trip, { world: { ...world, marks: pond.marks ?? { add() {}, shade() {} } }, flight: one.flight, company });
  work = createIceWork({ trip: () => trip, player: () => one.animal, effects, audio: nothing() });
  return {
    ...{ one, company, sent, blows },
    async step(way, how) {
      company.step(DT, rules);
      one.step(way, how);
      await pond.update(one.animal.position);
    },
  };
}
const down = (one) => new Vector3().copy(one.animal.position).multiplyScalar(-1).normalize();

test('narwhal: a gentle blow does not open the ice when you are alone, and does with them at your side, whatever your size', async () => {
  for (const species of ['dolphin', 'humpback', 'bluewhale'])
    for (const hasCompany of [false, true]) {
      heal();
      const { one, company, blows, step } = swimWith(species, at(0, -300, 90), at(0, -290, 0), hasCompany);
      await step(down(one));
      assert.equal(company.now.force, hasCompany ? HELPS.narwhal.force : ALONE.force, species);
      const pace = 28 * one.flight.brisk; // as somebody who only wants to have a look
      for (let t = 0; t < 12 && !blows.length; t += DT) await step(down(one), { pace });
      assert.deepEqual(blows, [hasCompany], `${species}, ${hasCompany ? 'with them' : 'alone'}`);
    }
  heal();
});

test('narwhals swim to the next hole that you fit through, or to a place where the ice is thin, and the display points there', async () => {
  const hole = at(120, -250);
  ice.open(hole, 26);
  ice.open(at(0, -280), 1.2); // too narrow for you
  console.log(
    ice.holes
      .filter((h) => h.wide > 0)
      .map((h) => `${h.at.x.toFixed(0)},${h.at.y.toFixed(0)} wide ${h.wide.toFixed(1)} full ${h.full?.toFixed(1)}`),
  );
  const { one, company, sent, step } = swimWith('humpback', at(0, -330, 60), at(0, 0, 60), true);
  for (let t = 0; t < 1; t += DT) await step(one.animal.forward.clone());
  assert.equal(company.stateOf('narwhal'), 'ready');
  company.ask();
  for (let t = 0; t < 0.5; t += DT) await step(one.animal.forward.clone());
  assert.equal(company.stateOf('narwhal'), 'on');
  assert.equal(sent.length, 1);
  assert.ok(sent[0].place.distanceTo(hole) < 12, `${sent[0].place.distanceTo(hole).toFixed(0)} units from the hole`);
  assert.equal(company.sign.name(), 'Hole in the ice');
  assert.ok(company.sign.position.distanceTo(hole) < 12);
  heal();
  // no hole anywhere: a place ahead of you
  const other = swimWith('humpback', at(0, -330, 60), at(0, 0, 60), true);
  for (let t = 0; t < 1; t += DT) await other.step(other.one.animal.forward.clone());
  const { position, forward } = other.one.animal;
  const from = position.clone();
  const ahead = forward.clone();
  other.company.ask();
  for (let t = 0; t < 0.3; t += DT) await other.step(other.one.animal.forward.clone());
  assert.equal(other.company.sign.name(), 'Thin ice');
  assert.ok(other.sent[0].place.clone().sub(from).normalize().dot(ahead) > 0.7, 'on your way');
  // far above the ice there is nothing to do for them
  const high = swimWith('humpback', at(0, -330, 2500), at(0, 0, 2500), true);
  for (let t = 0; t < 1; t += DT) await high.step(high.one.animal.forward.clone());
  assert.equal(high.company.stateOf('narwhal'), 'rests');
  assert.deepEqual(high.company.now, ALONE);
});
