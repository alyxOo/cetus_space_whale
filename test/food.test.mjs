// The food and how it is eaten, without a picture but with the real animals, mouths and rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { advanceClock, createAnimal } from './bodies.mjs';
import { FEEDING, SONG } from '../src/config.js';
import { between } from '../src/core/crowd.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';

const { createSwarms } = await import('../src/world/swarms.js');
const { createFeeding } = await import('../src/play/feeding.js');
const { FOODS } = await import('../src/world/swarms/habits.js');

const silent = new Proxy({}, { get: () => () => 0 });
const FAR = 150000; // out there the numbers are rough
/** an animal before a full swarm. food: the kind, or the first one that it eats */
function meet(species, { fps = 60, food = Object.keys(SPECIES[species].eats)[0] } = {}) {
  const planet = { id: 'a', kind: 'planet', position: new Vector3(FAR, -3700, 0), radius: 3600 };
  const world = {
    voyage: { main: ['a'] },
    bodies: [planet],
    clouds: [],
    nearest: () => planet,
    altitude: (p, b) => p.distanceTo(b.position) - b.radius,
  };
  const spec = SPECIES[species];
  const size = spec.view;
  const swarms = createSwarms(world, new Group());
  swarms.setPrey({ [food]: 1 }, size);
  const animal = createAnimal(species, { seed: 5, detail: 'low', parent: new Group() });
  const flight = { boost: 0, speed: 0, velocity: new Vector3() };
  const s = { swarms, animal, flight, size, singles: swarms.singlesOf(food), filled: 0, eaten: 0, time: 0 };
  s.feeding = createFeeding({ swarms, effects: silent, audio: silent, onFill: (part) => (s.filled += part) });
  s.feeding.take(animal);
  const { hunter } = s.feeding;
  const { onEat } = hunter;
  hunter.onEat = (hue) => {
    s.eaten++;
    onEat(hue);
  };
  const eye = new Vector3();
  const dt = 1 / fps;
  s.swim = (seconds, speed, { singing = false, each } = {}) => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      advanceClock(dt);
      s.time += dt;
      flight.boost *= Math.exp(-dt * 0.42);
      flight.speed = speed * size ** 0.7 * (1 + flight.boost);
      animal.axes();
      flight.velocity.copy(animal.forward).multiplyScalar(flight.speed);
      animal.position.addScaledVector(flight.velocity, dt);
      s.feeding.step(dt, { animal, flight, singing });
      animal.swim(dt, { fast: 0.3 });
      animal.place();
      eye
        .copy(animal.position)
        .addScaledVector(animal.forward, -22 * size)
        .addScaledVector(animal.up, 8 * size);
      swarms.update(dt, eye, hunter);
      each?.();
    }
  };
  animal.position.set(FAR, 60, 0);
  animal.place();
  s.swim(1.5, 0);
  s.swarm = swarms.list
    .filter((o) => o.left)
    .sort((a, b) => a.center.distanceTo(animal.position) - b.center.distanceTo(animal.position))[0];
  animal.position.copy(s.swarm.center).add(new Vector3(0, 0, -75 * size ** 0.6));
  s.swim(1.2, 0);
  return s;
}
/** how many bodies of a group overlap by more than a fiftieth of their length */
function overlaps({ crowd }, habit, use = () => true) {
  const { n, x, y, z } = crowd;
  let count = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const [dx, dy, dz] = [x[j] - x[i], y[j] - y[i], z[j] - z[i]];
      if (dx * dx + dy * dy + dz * dz > (habit.size * 1.5) ** 2 || !use(i) || !use(j)) continue;
      if (between(crowd, habit, i, j) < -0.02 * habit.size) count++;
    }
  return count;
}
const place = new Vector3();
const seat = ({ crowd: { x, y, z } }, i, out = place) => out.set(x[i], y[i], z[i]);

test('every species eats something that exists and has a name, and all food is eaten by somebody', () => {
  const eaten = new Set(SPECIES_IDS.flatMap((species) => Object.keys(SPECIES[species].eats)));
  assert.deepEqual([...eaten].sort(), [...FOODS].sort());
  for (const kind of FOODS) assert.ok(texts.food[kind], kind);
  assert.deepEqual(Object.keys(SPECIES.bluewhale.eats), ['krill']);
  for (const species of ['orca', 'dolphin', 'hammerhead', 'spermwhale', 'narwhal']) assert.ok(!SPECIES[species].eats.krill, species);
});

test('a hunter meets everything that it eats, as often as it should, and nothing else', () => {
  const s = meet('narwhal');
  const { eats, view } = SPECIES.narwhal;
  const met = {};
  for (let i = 0; i < 120; i++) {
    s.swarms.setPrey(eats, view);
    for (const { food } of s.swarms.list) met[food.kind] = (met[food.kind] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(met).sort(), Object.keys(eats).sort());
  assert.ok(met.cod > met.halibut && met.halibut > met.squid, JSON.stringify(met));
  s.swarms.dispose();
});

const MEALS = SPECIES_IDS.flatMap((species) => Object.keys(SPECIES[species].eats).map((food) => [species, food]));
for (const [species, food] of MEALS)
  test(`${species} and ${food}: seen all the way into the throat, and every portion counts once`, () => {
    const s = meet(species, { food });
    const { swarms, feeding, size } = s;
    const { stream, wild, ball } = s.singles;
    const { gate, throat } = feeding.hunter;
    const before = new Map(); // who is on the way, by the number that is its own
    let gone = 0;
    let shallowest = Infinity;
    let slowest = Infinity;
    const known = swarms.list.map(({ left, center }) => ({ left, x: center.x }));
    let missing = 0; // portions that are not there any more
    const each = () => {
      swarms.list.forEach(({ left, center }, i) => {
        // whoever eats the last portion may find the swarm at a new place in the same moment
        missing += center.x === known[i].x ? Math.max(0, known[i].left - left) : known[i].left;
        known[i] = { left, x: center.x };
      });
      const here = new Set();
      for (const { crowd } of [stream, wild, ball])
        for (let i = 0; i < crowd.n; i++) {
          here.add(crowd.seed[i]);
          assert.ok(Number.isFinite(crowd.x[i] + crowd.y[i] + crowd.z[i] + crowd.hx[i]), 'somebody is nowhere');
        }
      const way = throat.clone().sub(gate);
      for (const [seed, { deep, age }] of before)
        if (!here.has(seed)) {
          gone++;
          shallowest = Math.min(shallowest, deep);
          slowest = Math.min(slowest, age);
        }
      const old = new Map(before);
      before.clear();
      for (let i = 0; i < stream.crowd.n; i++) {
        const deep = seat(stream, i).sub(gate).dot(way) / way.lengthSq();
        const seed = stream.crowd.seed[i];
        before.set(seed, { deep, age: (old.get(seed)?.age ?? 0) + 1 / 60 });
      }
    };
    s.swim(4, 42, { each });
    assert.ok(s.eaten > 0, 'nothing was eaten');
    assert.equal(s.eaten, feeding.eaten);
    assert.equal(s.eaten, missing, 'a portion was counted twice, or not at all');
    assert.ok(gone > 0, 'nobody was seen on the way');
    // the last picture of everybody is deep in the throat, at 60 frames a second at most a fifth of the way before its end
    assert.ok(shallowest > 0.6, `somebody vanished too early: ${shallowest.toFixed(2)} of the way down`);
    assert.ok(slowest > 0.15, `somebody was only seen for ${slowest.toFixed(2)} s`);
    if (feeding.style !== 'lunge')
      assert.ok(Math.abs(s.filled - s.eaten * SONG.perBite * feeding.appetite) < 1e-6, 'the song counts something else');
    console.log(
      `  ${species}, ${food}: ${s.eaten} portions, ${gone} animals, last seen ${(shallowest * 100).toFixed(0)} % down the throat or deeper, on the way for ${slowest.toFixed(2)} s or longer, reach ${(size * FEEDING.reach).toFixed(1)}`,
    );
    swarms.dispose();
  });

test('a hunter never goes for more than it can hold, but a ball that it has called is all his', () => {
  const s = meet('dolphin');
  let most = 0;
  s.swim(4, 42, { each: () => (most = Math.max(most, s.swarms.drawn)) });
  assert.ok(s.eaten > 3 && most <= 8, `${most} at once, ${s.eaten} eaten`);
  const t = meet('dolphin');
  let called = 0;
  t.swim(5, 14, { singing: true, each: () => (called = Math.max(called, t.swarms.herded)) });
  assert.ok(called > 30, `only ${called} came`);
  assert.ok(t.eaten > called * 0.9, `${called} came, ${t.eaten} were eaten`);
  s.swarms.dispose();
  t.swarms.dispose();
});

test('a whole ball goes in with one gulp, at 20, 60 and 144 frames a second', () => {
  for (const fps of [20, 60, 144]) {
    const s = meet('humpback', { fps });
    s.swim(3.2, 14, { singing: true });
    const { singles } = s;
    const { herded } = s.swarms;
    assert.ok(herded >= 48, `only ${herded} portions came at ${fps}`);
    assert.ok(singles.ball.crowd.n >= herded, 'the ball is only lights');
    s.swim(4.2, 42);
    console.log(`  ${fps} frames a second: ${herded} portions in the ball, ${s.eaten} eaten, song ${s.filled.toFixed(0)} %`);
    assert.ok(s.eaten >= herded * 0.95, `${s.eaten} of ${herded} at ${fps}`);
    s.swarms.dispose();
  }
});

test('everything that a baleen whale swallows gets into its song, also what slips in while the lips are closing', () => {
  for (const fps of [20, 60]) {
    const s = meet('humpback', { fps });
    let late = 0;
    for (let i = 0; i < 5 * fps && s.eaten < 8; i++) s.swim(1 / fps, 42);
    const before = s.eaten;
    // a song in the middle of the gulp closes the mouth
    s.swim(4, 42, { singing: true, each: () => (late = s.eaten - before) });
    console.log(`  ${fps} frames a second: ${s.eaten} portions, ${late} of them in the last moment`);
    assert.ok(late > 0 && Math.abs(s.filled / SONG.perBite - s.eaten) < 0.1, `${s.filled / SONG.perBite} of ${s.eaten} at ${fps}`);
    s.swarms.dispose();
  }
});

test('nobody touches out in the water, nor in the ball before the nose', () => {
  for (const food of FOODS) {
    const species = food === 'krill' ? 'humpback' : SPECIES_IDS.find((id) => SPECIES[id].eats[food]);
    const s = meet(species, { food });
    const { wild, ball, habit } = s.singles;
    let free = 0;
    let round = 0;
    s.swim(2, 0, { each: () => (free = Math.max(free, overlaps(wild, habit))) });
    const { n } = wild.crowd;
    if (food === 'krill') {
      s.swim(4, 14, { singing: true });
      // a few are always just arriving
      const at = s.feeding.hunter.point;
      const near = ball.crowd.n ** (1 / 3) * habit.size * 1.4 + 1;
      for (let k = 0; k < 10; k++) {
        s.swim(0.1, 14, { singing: true });
        round = Math.max(
          round,
          overlaps(ball, habit, (i) => seat(ball, i).distanceTo(at) < near),
        );
      }
      assert.ok(ball.crowd.n > 300, `only ${ball.crowd.n} in the ball`);
    }
    console.log(`  ${food} for ${species}: ${n} in the water with ${free} overlaps, ${ball.crowd.n} in the ball with ${round}`);
    assert.ok(free <= n * 0.002, `${free} overlaps in the water`);
    assert.ok(round <= ball.crowd.n * 0.004, `${round} overlaps in the ball`);
    s.swarms.dispose();
  }
});
