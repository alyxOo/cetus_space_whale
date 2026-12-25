// The games of the autopilot with a world: every species does what it likes to do there, gets to the end of it, and nothing goes on for ever.
// Real worlds, real animals and the real autopilot, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { at, DT, openWorld, R, swimmer } from './card.mjs';
import { advanceClock } from '../src/core/clock.js';
import { SPECIES } from '../src/data/species.js';

const { createGames } = await import('../src/play/autopilot/games.js');
const { TEMPER } = await import('../src/play/autopilot/temper.js');
const { createWays } = await import('../src/play/ways.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createVents } = await import('../src/world/vents.js');
const { Group } = await import('three');

const eye = new Vector3();
const DEEP = 110;
const floor = (x, y) => -DEEP + 10 * Math.sin(x / 70) * Math.cos(y / 90);

/** the autopilot plays one game, which is the only one that this animal knows. each(one) after every step */
async function play(pond, species, name, { from = at(0, -300, 60), each = () => {} } = {}) {
  const one = swimmer(pond, species, from, at(0, 200, 0));
  const { flight, animal } = one;
  const taps = [];
  const ways = createWays({ world: pond.world, flight, rocks: null, swarms: null });
  const games = createGames({ world: pond.world, flight, ways, taps });
  flight.look();
  const hasBegun = games.begin(pond.body, { ...TEMPER[species], games: { [name]: 1 } });
  let sung = 0;
  while (hasBegun) {
    const stick = games.step(DT);
    if (!stick) break;
    for (const tap of taps.splice(0)) animal.turnOver(1, tap === 'rollRight' ? 1 : -1);
    if (stick.sing) sung += DT;
    one.steer(stick);
    advanceClock(DT);
    await pond.update(eye.copy(animal.position).addScaledVector(animal.forward, -22 * SPECIES[species].view));
    each(one);
  }
  return { ...one, one, hasBegun, sung, seconds: one.clock.t };
}

test('every species has games, and only such that exist', () => {
  for (const [species, { games, stays }] of Object.entries(TEMPER)) {
    assert.ok(Object.keys(games).length > 0, species);
    for (const [name, share] of Object.entries(games))
      assert.ok(['dive', 'leap', 'rub', 'ram', 'ride'].includes(name) && share > 0, `${species} ${name}`);
    assert.ok(stays[0] > 3 && stays[1] < 40 && stays[0] < stays[1], species);
  }
});

test('a dive leads to the floor of the sea, along it for a while, and up again', async () => {
  const pond = await openWorld('eyeball', floor);
  for (const species of Object.keys(SPECIES)) {
    let lowest = 0;
    let along = 0;
    const { heard, seconds, flight } = await play(pond, species, 'dive', {
      each({ animal, flight: { sea } }) {
        lowest = Math.min(lowest, animal.position.length() - R);
        if (sea && Math.abs(animal.forward.dot(animal.position) / animal.position.length()) < 0.3) along += DT;
      },
    });
    assert.deepEqual(
      heard.slice(0, 2).map(({ what }) => what),
      ['plunge', 'breach'],
      species,
    );
    assert.equal(flight.sea, null, `${species} is still in there`);
    assert.ok(lowest < -DEEP * 0.4, `${species} only got ${(-lowest).toFixed(0)} units deep`);
    assert.ok(along > TEMPER[species].stays[0] * 0.6, `${species} swam along down there for only ${along.toFixed(1)} s`);
    assert.ok(seconds < 60, `${species} took ${seconds.toFixed(0)} s`);
  }
});

test('a leap is a real one, and small animals do it three times', async () => {
  const pond = await openWorld('eyeball', floor);
  for (const species of ['humpback', 'orca', 'dolphin', 'manta']) {
    let highest = 0;
    const { heard } = await play(pond, species, 'leap', {
      each: ({ animal, clock }) => clock.t > 6 && (highest = Math.max(highest, animal.position.length() - R)),
    });
    const out = heard.filter(({ what }) => what === 'breach');
    const { length, view } = SPECIES[species];
    assert.equal(out.length, length < 6 ? 3 : 1, species);
    for (const { speed } of out) assert.ok(speed > 25 * view ** 0.7, `${species} came out at ${speed.toFixed(0)} units a second`);
    assert.ok(highest > length * 0.8, `${species} got ${highest.toFixed(1)} units high`);
  }
});

test('into the clouds of a giant and out again', async () => {
  const pond = await openWorld('storms');
  for (const species of ['humpback', 'dolphin']) {
    const { heard, flight } = await play(pond, species, 'dive');
    assert.deepEqual(
      heard.slice(0, 2).map(({ what }) => what),
      ['plunge', 'breach'],
      species,
    );
    assert.equal(flight.sea, null, species);
  }
});

test('where there is no sea nobody dives, and the game is not even begun', async () => {
  const sleeping = await openWorld('eyeball', floor, { awake: false });
  const dry = await openWorld('dunes', () => 5);
  for (const pond of [sleeping, dry])
    for (const name of ['dive', 'leap', 'ram', 'ride']) assert.equal((await play(pond, 'orca', name)).hasBegun, false, name);
});

test('it sings to a geyser, waits for it and lets itself be thrown up', async () => {
  const pond = await openWorld('ocean', () => 20);
  const waves = createWaves();
  const vents = createVents({ voyage: { id: 'cetus' }, bodies: [pond.body], waves, parent: new Group() });
  pond.world.vents = vents;
  const start = at(0, 0, 40);
  vents.update(DT, start);
  for (let i = 0; i < 300 && !vents.list.length; i++) {
    await new Promise((go) => setTimeout(go, 2));
    vents.update(DT, start);
  }
  assert.ok(vents.list.length > 0);
  const [vent] = vents.list;
  for (const species of ['humpback', 'dolphin']) {
    // nobody erupts by itself, and the last ride is long over
    for (let t = 0; t < 30; t += 0.1) {
      advanceClock(0.1);
      vents.update(0.1, start);
      for (const other of vents.list) other.next = 1e9;
    }
    let highest = 0;
    let isRidden = false;
    vents.on((event, ridden) => (isRidden ||= event === 'ride' && ridden === vent));
    const beside = vent.place
      .clone()
      .add(new Vector3(180, 90, 40))
      .setLength(R + 60);
    const { sung, hasBegun } = await play(pond, species, 'ride', {
      from: beside,
      each({ animal, clock }) {
        // the voice of an animal runs over the ground as a wave
        if (Math.floor(clock.t * 2) !== Math.floor((clock.t - DT) * 2)) waves.send(animal.position, { strength: 1, reach: 500 });
        waves.update(DT);
        vents.update(DT, animal.position, { position: animal.position, velocity: new Vector3(), size: 1 });
        highest = Math.max(highest, animal.position.length() - R);
      },
    });
    assert.ok(hasBegun, species);
    assert.ok(sung > 0.3, `${species} sang for ${sung} s`);
    assert.ok(isRidden, `${species} was not carried`);
    assert.ok(
      highest > 20 + vent.high * 0.5,
      `${species} got ${highest.toFixed(0)} units high, the geyser reaches ${vent.high.toFixed(0)}`,
    );
  }
});
