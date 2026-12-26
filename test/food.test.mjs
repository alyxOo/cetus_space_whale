// The food and how it is eaten, without a picture but with the real animals, mouths and rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { advanceClock, createAnimal } from './bodies.mjs';
import { FEEDING, SONG } from '../src/config.js';
import { between, createCrowd, look, part, swimOn } from '../src/core/crowd.js';
import { createRandom } from '../src/core/random.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';

const { createSwarms } = await import('../src/world/swarms.js');
const { createFeeding } = await import('../src/play/feeding.js');
const { createBites } = await import('../src/play/feeding/bites.js');
const { FOODS, habitOf } = await import('../src/world/swarms/habits.js');
const { findPlace } = await import('../src/world/swarms/places.js');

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
  const eye = (s.eye = new Vector3());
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
  /** the closest swarm. least: so many portions it has to have */
  s.closest = (least = 1) =>
    swarms.list
      .filter((o) => o.left >= least)
      .sort((a, b) => a.center.distanceTo(animal.position) - b.center.distanceTo(animal.position))[0];
  s.swarm = s.closest();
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

test('food floats just above the ground, whether you are over a basin or over a mountain', () => {
  for (const below of [-90, 0, 108]) {
    // the ground is high or deep where the eye is, and level everywhere else
    const eye = new Vector3(FAR, 160, 0);
    const position = new Vector3(FAR, -3600, 0);
    const ground = (p) => (p.distanceTo(eye) < 220 ? below : 0);
    const planet = { kind: 'planet', position, radius: 3600, ground };
    const altitude = (p, b) => p.distanceTo(b.position) - b.radius - b.ground(p);
    const world = { nearest: () => planet, altitude, clouds: [] };
    const place = new Vector3();
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i < 400; i++) {
      assert.ok(findPlace(place, world, eye, new Vector3(0, 0, 1)));
      const height = altitude(place, planet);
      [low, high] = [Math.min(low, height), Math.max(high, height)];
    }
    assert.ok(low > 33 && high < 285, `${low.toFixed(0)} to ${high.toFixed(0)} units above the ground, ${below} below the eye`);
  }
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
    // whoever snaps or sucks eats while it sings, so only the ball of a baleen whale waits before the nose
    if (s.feeding.style === 'lunge') {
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
      assert.ok(ball.crowd.n > 200, `only ${ball.crowd.n} in the ball`);
    }
    console.log(`  ${food} for ${species}: ${n} in the water with ${free} overlaps, ${ball.crowd.n} in the ball with ${round}`);
    assert.ok(free <= n * 0.002, `${free} overlaps in the water`);
    assert.ok(round <= ball.crowd.n * 0.004, `${round} overlaps in the ball`);
    s.swarms.dispose();
  }
});

test('whoever rushes home after its portion sees the others in time and finds its way between them', () => {
  const STEP = 1 / 30; // as in swarms/singles.js, and everybody looks around in every second one
  const RUSHES = 10; // so many are on their way at once
  const random = createRandom(4);
  const from = new Vector3();
  const way = new Vector3();
  for (const [kind, wide, speed] of [
    ['squid', 4, 17],
    ['krill', 3, 9],
  ]) {
    const habit = habitOf(kind, 0.7);
    const crowd = createCrowd(400);
    const { n, x, y, z, hx, hy, hz, wx, wy, wz, mx, my, mz, size } = crowd;
    for (let i = 0; i < n; i++) {
      [x[i], y[i], z[i]] = random.ball(from).multiplyScalar(wide);
      const turn = random() * 7;
      [hx[i], hz[i]] = [Math.cos(turn), Math.sin(turn)];
      size[i] = habit.size;
      crowd.pace[i] = crowd.push[i] = 1;
      crowd.beat[i] = random() * 6; // a squid shoots ahead in jets, and the next one may begin at any time
    }
    /** it begins outside of the cloud and swims through it, each on its own way */
    const send = (i) => {
      [x[i], y[i], z[i]] = random.ball(from).setLength(wide * 1.5);
      random.ball(way).multiplyScalar(wide * 0.6);
      [hx[i], hy[i], hz[i]] = [wx[i], wy[i], wz[i]] = way.sub(from).normalize();
      [mx[i], my[i], mz[i]] = way.multiplyScalar(speed);
      crowd.speed[i] = speed;
      crowd.want[i] = speed / (habit.pulses ? 1.9 : 1);
    };
    let inside = 0;
    for (let step = 0; step < 1200; step++) {
      if (step % 4 === 0) send((step / 4) % RUSHES);
      if (step % 2 === 0) look(crowd, habit, 2 * STEP);
      swimOn(crowd, habit, STEP);
      part(crowd, habit, STEP);
      if (step < 40) continue; // the others are still making room for each other
      for (let i = 0; i < RUSHES; i++)
        for (let j = i + 1; j < n; j++)
          if (Math.hypot(x[i] - x[j], y[i] - y[j], z[i] - z[j]) < 1.2 * habit.size && between(crowd, habit, i, j) < -0.02 * habit.size)
            inside++;
    }
    console.log(`  300 rushes of ${kind}, ${inside} times inside somebody`);
    // more than a hundred if they only look as far as they see. Squeezed in between several others it can still happen, once in thousands of rushes
    assert.ok(inside <= 2, `${kind}: ${inside} times inside another one`);
  }
});

test('whoever swims on with a song leaves its ball behind, and the next swarm still is more than lights', () => {
  const s = meet('humpback');
  s.swim(3, 14, { singing: true });
  assert.ok(s.swarms.herded > 40, `only ${s.swarms.herded} came`);
  s.swim(10, 60, { singing: true });
  s.swim(6, 60);
  const { of, crowd } = s.singles.wild;
  for (const { id, first, end, clad } of s.swarms.list) {
    const animals = of.slice(0, crowd.n).filter((k) => k >= first && k < end).length;
    assert.ok(clad > 0 || !animals, `${animals} animals still belong to swarm ${id}, which is only lights`);
  }
  const next = s.closest();
  s.animal.position.copy(next.center).add(new Vector3(0, 0, -75));
  s.swim(1, 0);
  assert.equal(next.clad, next.left, 'there is no room for the animals of the next swarm');
  s.swarms.dispose();
});

test('the last ones of a swarm go down the throat, although the swarm begins anew somewhere else', () => {
  for (const species of ['humpback', 'whaleshark']) {
    const s = meet(species);
    const { mx, my, mz } = s.singles.wild.crowd;
    let fastest = 0;
    let eatenUp = 0;
    const each = () => {
      eatenUp += s.swarms.list.filter(({ left }) => !left).length;
      for (let i = 0; i < s.singles.wild.crowd.n; i++) fastest = Math.max(fastest, Math.hypot(mx[i], my[i], mz[i]));
    };
    // from one swarm into the next, until one of them is eaten up
    for (let meals = 0; meals < 3 || (!eatenUp && meals < 20); meals++) {
      s.animal.position.copy(s.closest(s.swarm.full).center).add(new Vector3(0, 0, -75 * s.size ** 0.6));
      s.swim(0.6, 0);
      s.swim(4, 42, { each });
    }
    assert.ok(eatenUp, `${s.eaten} portions were eaten, but no swarm was eaten up`);
    // those that were not caught in time swim home, which is not far
    assert.ok(fastest < 150, `one of them raced to the new place at ${fastest.toFixed(0)} units a second`);
    s.swarms.dispose();
  }
});

const SMALL = 0.06; // of the full size. The last step before they are gone

test('where three swarms of krill are close together the closest one is complete, and nobody vanishes from one picture to the next', () => {
  const s = meet('humpback');
  const { list } = s.swarms;
  const { crowd, of } = s.singles.wild;
  /** puts the first three swarms so many units before the eye, the others far away */
  const put = (...far) =>
    list.forEach((swarm, i) => {
      Object.assign(swarm, { radius: 18, left: swarm.full, grown: 1 });
      swarm.center.copy(s.eye).add(new Vector3(20 * (i - 1), 0, i < 3 ? far[i] + 18 : 1400));
    });
  const animalsOf = ({ first, end }) => of.slice(0, crowd.n).filter((k) => k >= first && k < end).length;
  let before = new Map();
  let lost = 0;
  const watch = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      s.swarms.update(1 / 60, s.eye, null);
      const now = new Map(Array.from({ length: crowd.n }, (_, k) => [crowd.seed[k], crowd.extra[k]]));
      for (const [seed, size] of before) if (size > SMALL && !now.has(seed)) lost++;
      before = now;
    }
  };
  put(60, 40, 10);
  s.swarms.setPrey({ krill: 1 }, 1);
  watch(2);
  const all = list[0].full * s.singles.habit.many;
  assert.ok(crowd.n < 3 * all, 'there is room for all of them, so this test says nothing');
  assert.equal(animalsOf(list[2]), all, 'the closest swarm');
  assert.ok(
    animalsOf(list[0]) > 0.8 * all,
    `only ${animalsOf(list[0])} animals of the farthest one are left, and it would not have to give up more than a few`,
  );
  // the farthest one comes close, and the closest one goes
  for (let far = 60; far >= 10; far--) {
    list[0].center.setZ(s.eye.z + far + 18);
    list[2].center.setZ(s.eye.z + 70 - far + 18);
    watch(0.1);
  }
  watch(1);
  assert.equal(animalsOf(list[0]), all, 'the one that has come closer');
  assert.equal(lost, 0, `${lost} animals vanished before they were small`);
  s.swarms.dispose();
});

test('nobody vanishes who changes over: a ball of more than there is room for, and a mouth that closes too early', () => {
  const s = meet('humpback');
  const { wild, ball, stream } = s.singles;
  const { gate, throat } = s.feeding.hunter;
  // five swarms right around the whale, more than can be seen as animals at once
  s.swarms.list.forEach((swarm, i) => {
    if (i > 4) return swarm.center.set(FAR, 9000, 0);
    Object.assign(swarm, { radius: 14, left: swarm.full, grown: 1 });
    swarm.center.copy(s.animal.position).add(new Vector3([-26, 26, 0, 0, 0][i], [0, 0, -26, 26, 0][i], [0, 0, 0, 0, 26][i]));
  });
  s.swarms.setPrey({ krill: 1 }, 1);
  let before = new Map(); // who was where in the last picture, by the number that is its own
  const lost = {};
  let most = 0;
  const each = () => {
    const now = new Map();
    const way = throat.clone().sub(gate);
    for (const [name, { crowd }] of Object.entries({ wild, ball, stream }))
      for (let i = 0; i < crowd.n; i++) {
        const isIn = name === 'stream' && seat(stream, i).sub(gate).dot(way) / way.lengthSq() > 0.6;
        now.set(crowd.seed[i], { name, isIn, size: crowd.extra[i] });
      }
    // whoever makes room for a closer one shrinks first, until nobody can see it any more
    for (const [seed, { name, isIn, size }] of before) if (!isIn && size > SMALL && !now.has(seed)) lost[name] = (lost[name] ?? 0) + 1;
    before = now;
    most = Math.max(most, ball.crowd.n);
  };
  s.swim(1, 0, { each });
  s.swim(5, 0, { singing: true, each });
  s.swim(1, 10, { each }); // it gulps, and sings again before all of them are in
  s.swim(1, 10, { singing: true, each });
  s.swim(4, 10, { each });
  assert.ok(most > 2000, `only ${most} in the ball`);
  assert.deepEqual(lost, {}, 'somebody vanished who was not in the throat yet');
  s.swarms.dispose();
});

test('a ball waits a moment when the song ends, however long it was', () => {
  const s = meet('humpback');
  s.swim(5, 14, { singing: true });
  const { herded } = s.swarms;
  s.swim(1 / 60, 14);
  assert.ok(herded > 40 && s.swarms.herded >= herded, `${s.swarms.herded} of ${herded} are left right after the song`);
  s.swarms.dispose();
});

test('where there is too much krill to draw it all, the herring beside it are still seen as fish', () => {
  const s = meet('humpback');
  s.swarms.setPrey({ krill: 1, herring: 1 }, 1);
  const [herring, ...others] = s.swarms.list.filter(({ left }) => left);
  const [krill, fish] = ['krill', 'herring'].map((kind) => s.swarms.list.find(({ food }) => food.kind === kind).food);
  const put = (swarm, food, x, y, z) => {
    Object.assign(swarm, { food, radius: 14 });
    swarm.center.copy(s.animal.position).add(new Vector3(x, y, z));
  };
  put(herring, fish, 40, 10, 78);
  others.slice(0, 4).forEach((swarm, i) => put(swarm, krill, [-28, 28, 0, 0][i], [0, 0, -20, 30][i], [6, 6, 30, 20][i]));
  for (const swarm of others.slice(4)) put(swarm, krill, 0, 0, 900);
  for (let i = 0; i < 60; i++) s.swarms.update(1 / 60, s.eye, null);
  assert.ok(
    others.slice(0, 4).some(({ clad, full }) => clad < full),
    'all the krill found room',
  );
  assert.ok(s.swarms.singlesOf('herring').wild.crowd.n > 100, 'the herring are only lights');
  s.swarms.dispose();
});

test('a toothed whale clicks when food is near and buzzes when it is close, and one row of clicks never begins in the middle of another', () => {
  const animal = createAnimal('spermwhale', { detail: 'low' });
  for (const [far, wanted] of [
    [12, 'buzz'],
    [150, 'click'],
    [600, ''],
  ]) {
    const swarm = { center: animal.position.clone().add(new Vector3(0, 0, far)), radius: 6 };
    const heard = [];
    let time = 0;
    const audio = { voice: (_, kind) => (heard.push({ kind, at: time }), 1.4), suck() {} };
    const nearest = (p, within) => (swarm.center.distanceTo(p) < within ? swarm : null);
    const bites = createBites({ swarms: { inReach: 0, drawn: 0, nearest }, hunter: {}, mouth: {}, audio });
    for (; time < 30; time += 1 / 60) bites.step(1 / 60, { animal, singing: false });
    assert.equal([...new Set(heard.map(({ kind }) => kind))].join(), wanted, `${far} units away`);
    if (wanted) assert.ok(heard.length > 15, `only ${heard.length} in half a minute`);
    heard
      .slice(1)
      .forEach(({ at }, i) => assert.ok(at - heard[i].at >= 1.39, `one began ${(at - heard[i].at).toFixed(2)} s after the last`));
  }
});
