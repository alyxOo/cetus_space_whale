// Touching the ground: whoever steers down lies on it with the belly, slides, rolls about and gets up again at any time. Real animals on a ball with hills.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { advanceClock, createAnimal, shapeOf } from './bodies.mjs';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { createFlight } from '../src/play/flight.js';

const { createSurvey } = await import('../src/world/survey.js');

const DT = 1 / 60;
const R = 3300;
const UP = new Vector3(0, 1, 0);

/** a world whose north pole is up. hill(x, z): how high its ground is, so many units beside the pole. more: what else is said about it */
function worldWith(hill = () => 0, more = {}) {
  const { radius = R } = more;
  const height = ({ x, y, z }) => (y > 0 ? hill((x / y) * radius, (z / y) * radius) : 0);
  const body = {
    ...{ id: 'ball', kind: 'planet', position: new Vector3(), radius: R, highest: 40, stuff: 'sand', deep: 0, ice: null, wake: 1 },
    ...{ ground: height, exactGround: height, floor: height, exactFloor: height, isOpen: () => false },
    ...more,
  };
  return { body, world: { voyage: { edge: 1e9 }, bodies: [body], clouds: [], ...createSurvey([body], []) } };
}

/** An animal over the pole that swims along z. fly(seconds, stick, each) lets time pass, each() hears every step */
function setOut(species, { hill, more, height = 40 } = {}) {
  const { body, world } = worldWith(hill, more);
  const heard = [];
  const flight = createFlight({
    world,
    on: new Proxy(
      {},
      { get: (_, name) => (what) => name === 'touch' && heard.push({ strength: what.strength, hit: what.hit, stuff: what.stuff }) },
    ),
  });
  const animal = createAnimal(species, { seed: SPECIES[species].seed, detail: 'low', parent: new Group() });
  flight.take(animal);
  const from = new Vector3(0, body.radius + height * animal.spec.view + body.ground(UP), 0);
  flight.put(from, from.clone().add(new Vector3(0, 0, 500)));
  let step = 0;
  /** units between the ground and the lowest point of its skin, fins and all. Below 0 it lies in it */
  const skin = () => {
    let least = Infinity;
    const p = new Vector3();
    for (const { at } of shapeOf(animal, `${species} ${step}`).pieces)
      for (let i = 0; i < at.length; i += 3) least = Math.min(least, world.exactRoom(p.set(at[i], at[i + 1], at[i + 2]), body));
    return least;
  };
  const fly = (seconds, stick = {}, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      flight.step(DT, { x: 0, y: 0, ...stick });
      animal.speed = flight.speed;
      animal.swim(DT, flight);
      animal.place();
      step++;
      each(t);
    }
  };
  const climb = () => animal.forward.dot(animal.position.clone().normalize());
  return { animal, body, world, flight, fly, skin, climb, heard, touch: flight.touch };
}
const down = { y: -1 };
const between = (value, low, high, what) =>
  assert.ok(value >= low && value <= high, `${what}: ${value.toFixed(2)}, not ${low.toFixed(2)} to ${high.toFixed(2)}`);

test('whoever swims along low keeps a little air, and whoever steers down lies on the ground with the belly, every species', () => {
  for (const species of SPECIES_IDS) {
    const { fly, skin, touch, heard, animal } = setOut(species);
    const { view } = animal.spec;
    fly(8);
    assert.equal(touch.strength, 0, `${species} touches although nobody asked for it`);
    assert.ok(skin() > 2 * view, `${species}: only ${skin().toFixed(2)} units of air`);
    fly(6, down);
    assert.ok(touch.strength > 0.95, `${species} does not get down, ${skin().toFixed(2)} units are left`);
    let deepest = Infinity;
    let highest = -Infinity;
    fly(4, down, () => {
      deepest = Math.min(deepest, skin());
      highest = Math.max(highest, skin());
    });
    // sand gives way a little, and fins and tail dig in deeper than the belly
    between(deepest, -0.75 * view, 0, `${species}: its lowest point`);
    assert.ok(highest < 0.1 * view, `${species} hovers ${highest.toFixed(2)} units above the sand`);
    assert.deepEqual(
      heard.map(({ stuff }) => stuff),
      ['sand'],
      `${species}: one touch, one word`,
    );
  }
});

test('nothing gets into hard ground, whether it slides on its belly, on its side or on its back', () => {
  for (const species of SPECIES_IDS) {
    const { fly, skin, touch, animal } = setOut(species, { more: { stuff: 'metal' } });
    fly(8, down);
    let deepest = Infinity;
    let highest = -Infinity;
    for (let i = 0; i < 4; i++) {
      animal.turnOver(1, 1);
      fly(3, down, () => {
        deepest = Math.min(deepest, skin());
        highest = Math.max(highest, skin());
        assert.ok(touch.strength > 0.6, `${species} is thrown off while it rolls`);
      });
    }
    // the tail of a ray is a thread
    assert.ok(deepest > (species === 'manta' ? -0.2 : -0.1), `${species}: ${(-deepest).toFixed(2)} units deep in metal`);
    assert.ok(highest < 1.1 * animal.spec.view, `${species}: ${highest.toFixed(2)} units above it`);
  }
});

test('the ground holds it back softly, and it gets up at any time', () => {
  for (const species of ['humpback', 'dolphin']) {
    const { fly, flight, skin, touch, animal } = setOut(species);
    fly(4);
    const before = flight.speed;
    let last = before;
    let jerk = 0;
    fly(8, down, () => {
      jerk = Math.max(jerk, (last - flight.speed) / before);
      last = flight.speed;
    });
    between(flight.speed / before, 0.5, 0.85, `${species}: share of its speed that is left`);
    assert.ok(jerk < 0.08, `${species} loses ${(jerk * 100).toFixed(0)} % of its speed in one step`);
    fly(1.2, { y: 1 });
    assert.ok(skin() > 3 * animal.spec.view, `${species}: ${skin().toFixed(2)} units after pulling up for a second`);
    assert.ok(touch.strength < 0.02);
    fly(3);
    assert.ok(flight.speed > before * 0.95, `${species} does not get its speed back`);
  }
});

test('after the stick is let go it lies there for a moment and then lifts off by itself', () => {
  const { fly, skin, touch } = setOut('humpback');
  fly(7, down);
  fly(1.4);
  assert.ok(touch.strength > 0.9, 'it is gone at once');
  let highest = 0;
  let last = skin();
  fly(6, {}, () => {
    highest = Math.max(highest, (skin() - last) / DT);
    last = skin();
  });
  assert.equal(touch.strength, 0, 'it still lies there');
  assert.ok(skin() > 6, `${skin().toFixed(2)} units of air`);
  assert.ok(highest < 25, `it jumps up with ${highest.toFixed(0)} units a second`);
});

test('rolling about on the ground takes it along to that side, and it stays down meanwhile', () => {
  for (const way of [1, -1]) {
    const { fly, animal, touch } = setOut('humpback');
    fly(6, down);
    assert.ok(touch.rub < 0.05, 'it only slides');
    const from = animal.position.clone();
    const right = animal.right.clone();
    animal.turnOver(2, way);
    let rub = 0;
    fly(4, {}, () => (rub = Math.max(rub, touch.rub)));
    const aside = animal.position.clone().sub(from).dot(right) * way;
    assert.ok(rub > 0.8, `nothing is felt of it, ${rub}`);
    between(aside, 0.7 * Math.PI * 2 * animal.girth, 1.4 * Math.PI * 2 * animal.girth, 'units to the side after a whole turn');
    assert.ok(touch.strength > 0.5, 'it has left the ground');
  }
});

test('on a dune it lies along the slope, uphill and downhill, and does not cut through the crest', () => {
  const dunes = (x, z) => 5 * (1 - Math.cos(z / 22));
  for (const species of ['humpback', 'dolphin', 'bluewhale']) {
    const { fly, skin, climb, touch, animal, body } = setOut(species, { hill: dunes });
    fly(5, down);
    let deepest = Infinity;
    let off = 0;
    let steps = 0;
    fly(12, down, () => {
      deepest = Math.min(deepest, skin());
      const { x, y, z } = animal.position;
      const along = (z / y) * R;
      const slope = (dunes(x, along + 1) - dunes(x, along - 1)) / 2;
      if (touch.strength < 0.8) return;
      steps++;
      off += Math.abs(climb() - slope / Math.hypot(1, slope));
    });
    assert.ok(deepest > -1.4 * animal.spec.view, `${species}: ${(-deepest).toFixed(2)} units deep in a dune`);
    assert.ok(steps > 300, `${species} touches the dunes in ${steps} of 720 steps only`);
    assert.ok(off / steps < 0.12, `${species}: its nose is ${(off / steps).toFixed(2)} off the slope`);
    assert.ok(body.ground(animal.position) >= 0);
  }
});

test('a hard landing is told apart from a soft one, and costs speed', () => {
  const land = (height, stick) => {
    const { fly, heard, flight } = setOut('humpback', { height });
    let before = 0;
    fly(12, stick, () => {
      if (!heard.length) before = flight.speed;
    });
    assert.equal(heard.length, 1);
    return { ...heard[0], before, flight };
  };
  const soft = land(16, { y: -0.35 });
  const hard = land(300, { y: -1, fast: true });
  assert.ok(soft.hit < 14, `a soft landing with ${soft.hit.toFixed(0)} units a second`);
  assert.ok(hard.hit > 40, `a hard one with ${hard.hit.toFixed(0)}`);
});

test('a word only after it was free for half a second', () => {
  let depth = 0;
  const { fly, heard, touch, skin } = setOut('humpback', { hill: () => -depth });
  fly(5, down);
  // the ground falls away for a moment, again and again, as it does behind the crest of a dune
  for (let i = 0; i < 5; i++) {
    depth = 4;
    fly(0.2, down);
    assert.ok(skin() > 1, 'it has lost the ground');
    depth = 0;
    fly(0.8, down);
    assert.ok(skin() < 0.3, 'and has it back');
  }
  assert.equal(heard.length, 1, 'that is no news');
  fly(0.6, { y: 1 });
  fly(1.2);
  assert.equal(touch.strength, 0);
  fly(6, down);
  assert.equal(heard.length, 2);
});

test('what sleeps is frozen hard, its sea and its clouds, and an open sea has a floor of sand', () => {
  const stuffOf = (more, hill) => {
    const { fly, touch } = setOut('dolphin', { more, hill });
    fly(7, down);
    assert.ok(touch.strength > 0.9, `${more.stuff}: nothing is touched`);
    return touch.stuff;
  };
  /** so little water that a dolphin that dives is at the floor before it has turned a loop. isIn: whether anybody gets into it */
  const sea = (wake, isIn = true) => ({
    ...{ deep: 12, level: 0, roof: 0, stuff: 'leaves', wake, isOpen: () => isIn },
    ...{ floor: () => -12, exactFloor: () => -12 },
  });
  assert.equal(stuffOf(sea(0)), 'ice');
  assert.equal(stuffOf(sea(1)), 'sand');
  const land = () => 3;
  assert.equal(stuffOf({ ...sea(0), floor: land, exactFloor: land }, land), 'leaves', 'on land');
  assert.equal(stuffOf({ ...sea(0), stuff: 'gas' }), 'snow');
  const ice = (openAt) => ({ ...sea(1, openAt > 0), stuff: 'ice', level: -1, roof: -3, ice: { openAt: () => openAt, levelAt: () => -1 } });
  assert.equal(stuffOf(ice(-Infinity)), 'ice');
  assert.equal(stuffOf(ice(900)), 'sand', 'through a hole one gets to the floor of the hidden sea');
});

test('on a small moon one lies on the ground as well as on a large world', () => {
  for (const species of ['humpback', 'bluewhale', 'dolphin']) {
    const { fly, touch } = setOut(species, { more: { radius: 700 }, height: 25 });
    fly(5, down);
    let on = 0;
    fly(5, down, () => (on += touch.strength > 0.5 ? DT / 5 : 0));
    assert.ok(on > 0.7, `${species} lies there for only ${(on * 100).toFixed(0)} % of the time`);
  }
});

test('whoever becomes a large animal where a small one lay is not in the ground, for in a pause nobody moves it', () => {
  const { fly, flight, world, body } = setOut('dolphin');
  fly(6, down);
  const whale = createAnimal('bluewhale', { seed: SPECIES.bluewhale.seed, detail: 'low', parent: new Group() });
  flight.take(whale);
  const room = world.exactRoom(whale.position, body);
  assert.ok(
    room > whale.girth && room < whale.length,
    `its middle is ${room.toFixed(1)} units above the ground, its girth is ${whale.girth.toFixed(1)}`,
  );
});
