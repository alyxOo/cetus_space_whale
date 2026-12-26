// The games of the autopilot with a world: every species does what it likes to do there, gets to the end of it, and nothing goes on for ever.
// Real worlds, real animals and the real autopilot, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { at, DT, openWorld, R, swimmer } from './card.mjs';
import { advanceClock } from '../src/core/clock.js';
import { SPECIES } from '../src/data/species.js';
import { VOYAGES } from '../src/data/voyages.js';

const { createGames } = await import('../src/play/autopilot/games.js');
const { TEMPER } = await import('../src/play/autopilot/temper.js');
const { createGrounds } = await import('../src/play/happenings/grounds.js');
const { createWays } = await import('../src/play/ways.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createVents } = await import('../src/world/vents.js');
const { SURFACES } = await import('../src/world/surfaces.js');
const { Group } = await import('three');

const eye = new Vector3();
const DEEP = 110;
const LARGE = 8400; // the radius of a large world
const floor = (x, y) => -DEEP + 10 * Math.sin(x / 70) * Math.cos(y / 90);

/** What the grounds of the game do when somebody touches them. sounds: everything that is heard of it, only who breaks the ice is real here */
function groundsFor(pond, one, sounds) {
  const audio = new Proxy({}, { get: (_, name) => () => void sounds.push(name) });
  const world = { ...pond.world, marks: { add() {}, shade() {} }, sun: { position: new Vector3(1e6, 0, 0) } };
  const trip = { world, view: { shake() {} }, flight: one().flight };
  const effects = { grains: (count, look, make) => void make(0) };
  return createGrounds({ trip: () => trip, player: () => one().animal, audio, effects });
}

/** the autopilot plays one game, which is the only one that this animal knows. each(one) after every step */
async function play(pond, species, name, { from = at(0, -300, 60), each = () => {} } = {}) {
  const sounds = [];
  let grounds = null;
  const one = swimmer(pond, species, from, at(0, 200, 0), {
    touch(touch) {
      sounds.push('touch');
      grounds.on.touch(touch);
    },
  });
  grounds = groundsFor(pond, () => one, sounds);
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
    grounds.update(DT);
    advanceClock(DT);
    await pond.update(eye.copy(animal.position).addScaledVector(animal.forward, -22 * SPECIES[species].view));
    each(one);
  }
  return { ...one, one, hasBegun, sung, sounds, seconds: one.clock.t };
}

test('every species has games, and only such that exist', () => {
  for (const [species, { games, stays }] of Object.entries(TEMPER)) {
    assert.ok(Object.keys(games).length > 0, species);
    for (const [name, share] of Object.entries(games))
      assert.ok(['dive', 'leap', 'rub', 'ram', 'ride', 'ring', 'hoop'].includes(name) && share > 0, `${species} ${name}`);
    // everybody plays with a star, or the autopilot would only swim round it. How it does that stands in test/stars.test.mjs
    assert.ok(games.ring && games.hoop, species);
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

test('over land it swims to the closest water that is deep enough, and where there is none it does something else', async () => {
  const beach = (x, y) => Math.max(-DEEP, Math.min(24, -(y + 60) * 0.5)); // land up to y = -60, and from there on it goes down
  const pond = await openWorld('eyeball', beach);
  for (const name of ['dive', 'leap'])
    for (const species of ['humpback', 'orca', 'dolphin', 'bluewhale']) {
      const { heard, flight, seconds } = await play(pond, species, name, { from: at(0, -300, 70) });
      assert.ok(
        heard[0]?.what === 'plunge' && !flight.sea,
        `${species} ${name}: ${heard.map(({ what }) => what)} in ${seconds.toFixed(0)} s`,
      );
    }
  const island = await openWorld('eyeball', () => 24);
  assert.equal((await play(island, 'humpback', 'dive')).hasBegun, false);
});

test('it also gets into a sea from where it usually swims along above a world', async () => {
  const pond = await openWorld('eyeball', floor);
  for (const species of Object.keys(SPECIES)) {
    const from = at(0, -300, TEMPER[species].low * LARGE + 24);
    const { heard, flight, seconds } = await play(pond, species, 'dive', { from });
    assert.ok(heard[0]?.what === 'plunge' && !flight.sea, `${species}: ${heard.map(({ what }) => what)} in ${seconds.toFixed(0)} s`);
    assert.ok(heard[0].at < 30, `${species} took ${heard[0].at.toFixed(0)} s to the water`);
  }
  // and nobody who comes down for a leap turns round right before the water
  for (const species of Object.keys(TEMPER).filter((id) => TEMPER[id].games.leap)) {
    const from = at(0, -300, TEMPER[species].low * LARGE + 24);
    const { heard, seconds } = await play(pond, species, 'leap', { from });
    const leaps = heard.filter(({ what }) => what === 'breach').length;
    assert.ok(leaps >= (SPECIES[species].length < 6 ? 3 : 1), `${species}: ${leaps} leaps in ${seconds.toFixed(0)} s`);
  }
});

test('from high up it comes down on the water, not on the land that lies ahead of it', async () => {
  // a pond right below, and a sea farther on
  const land = (x, y) => (Math.hypot(x, y + 300) < 130 || y > 700 ? -DEEP : 20);
  const pond = await openWorld('eyeball', land);
  for (const species of ['humpback', 'orca'])
    for (const name of ['dive', 'leap']) {
      const { heard, seconds } = await play(pond, species, name, { from: at(0, -300, 420) });
      assert.equal(heard[0]?.what, 'plunge', `${species} ${name}: nothing in ${seconds.toFixed(0)} s`);
    }
});

test('whoever rams the ice breaks it with the first blow, swims about below it and gets out again, everybody who likes that', async () => {
  const pond = await openWorld('ice', (x, y) => floor(x, y) - 10);
  const { ice } = pond.body;
  for (const species of Object.keys(TEMPER).filter((id) => TEMPER[id].games.ram)) {
    let below = 0;
    const { heard, flight, sounds, seconds } = await play(pond, species, 'ram', { each: (one) => one.flight.sea && (below += DT) });
    assert.deepEqual(sounds.slice(0, 3), ['touch', 'crack', 'shatter'], `${species}: the first blow does not break it`);
    assert.deepEqual(
      heard.slice(0, 2).map(({ what }) => what),
      ['plunge', 'breach'],
      species,
    );
    assert.ok(below > TEMPER[species].stays[0], `${species} was below the ice for only ${below.toFixed(1)} s`);
    assert.equal(flight.sea, null, `${species} is still down there after ${seconds.toFixed(0)} s`);
    for (let t = 0; t < 200; t += 0.5) ice.update(0.5); // and the hole freezes over
  }
});

test('a shell of ice breaks on every world that has one, whatever lies on it', async () => {
  const bodies = Object.values(VOYAGES).flatMap((voyage) => voyage.bodies);
  const shells = bodies.filter(({ surface, shell }) => shell ?? SURFACES[surface]?.shell);
  const lying = new Map(shells.map(({ name, surface, stuff }) => [stuff ?? SURFACES[surface].stuff, name]));
  assert.ok(lying.has('ice') && lying.has('snow'), [...lying].join(' '));
  for (const [stuff, name] of lying) {
    const pond = await openWorld('ice', (x, y) => floor(x, y) - 10, { stuff });
    const { heard } = await play(pond, 'humpback', 'ram');
    assert.equal(heard[0]?.what, 'plunge', `${name} has a sea below its ice, and nobody gets there through the ${stuff}`);
  }
});

test('whoever swims hard against the floor of a hidden sea does not break the ice above it', async () => {
  const pond = await openWorld('ice', () => -140, { stuff: 'snow' });
  const sounds = [];
  let grounds = null;
  const one = swimmer(pond, 'humpback', at(0, 0, -70), at(0, 10, -400), { touch: (touch) => grounds.on.touch(touch) });
  grounds = groundsFor(pond, () => one, sounds);
  for (let hits = 0; hits < 3; hits++) {
    one.flight.put(at(0, 0, -70), at(0, 10, -400));
    for (let i = 0; i < 120; i++) {
      one.step(new Vector3(0, 0.05, -1), { fast: true });
      grounds.update(DT);
      await pond.update(eye.copy(one.animal.position));
    }
  }
  assert.ok(sounds.includes('land'), `it has not even touched the floor: ${sounds}`);
  assert.ok(!sounds.includes('shatter') && !sounds.includes('crack'), `${sounds}`);
});

test('whoever is left alone below the ice gets out again, through the hole or through a new one', async () => {
  for (const hasHole of [true, false])
    for (const species of ['humpback', 'dolphin', 'bluewhale']) {
      const pond = await openWorld('ice', () => -140);
      const sounds = [];
      let grounds = null;
      const one = swimmer(pond, species, at(0, -90, -95), at(0, 200, -95), { touch: (touch) => grounds.on.touch(touch) });
      grounds = groundsFor(pond, () => one, sounds);
      const { flight, animal } = one;
      if (hasHole) pond.body.ice.open(at(0, 40), Math.max(animal.length * 1.4, 14));
      const ways = createWays({ world: pond.world, flight, rocks: null, swarms: null });
      const games = createGames({ world: pond.world, flight, ways, taps: [] });
      await pond.update(eye.copy(animal.position));
      flight.look();
      games.surface(pond.body);
      for (let stick = {}; stick && one.clock.t < 60;) {
        stick = games.step(DT);
        if (stick) one.steer(stick);
        grounds.update(DT);
        await pond.update(eye.copy(animal.position).addScaledVector(animal.forward, -22 * SPECIES[species].view));
      }
      const name = `${species}, ${hasHole ? 'a hole' : 'no hole'}: at ${(animal.position.length() - R).toFixed(0)} after ${one.clock.t.toFixed(0)} s`;
      assert.ok(!flight.sea && animal.position.length() - R > 0, name);
    }
});

test('whoever rubs lies on the ground with its back for some seconds and gets up again, everybody who likes that', async () => {
  const dunes = await openWorld('dunes', (x, y) => 14 + 8 * Math.sin(x / 60) * Math.cos(y / 80));
  for (const species of Object.keys(TEMPER).filter((id) => TEMPER[id].games.rub)) {
    let rubbed = 0;
    let deepest = -Infinity;
    const { flight, animal, sounds } = await play(dunes, species, 'rub', {
      each({ animal: { position, girth }, flight: { touch } }) {
        if (touch.strength > 0.5 && touch.rub > 0.5) rubbed += DT;
        deepest = Math.max(deepest, girth * 0.3 - (position.length() - R - dunes.body.exactGround(position)));
      },
    });
    assert.ok(rubbed > 2.5, `${species} rubbed for only ${rubbed.toFixed(1)} s`);
    assert.ok(sounds.includes('scrape'), `nobody hears ${species}`);
    assert.ok(deepest < 0, `${species}: its middle was too low by ${deepest.toFixed(2)} units, girth ${animal.girth.toFixed(2)}`);
    assert.ok(flight.touch.strength < 0.05 && Math.cos(animal.turnedGoal) > 0.9, `${species} still lies there`);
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
