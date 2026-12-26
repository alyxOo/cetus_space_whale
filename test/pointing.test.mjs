// A finger that points at things: what it catches, and that the animal really gets there
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { SPECIES_IDS } from '../src/data/species.js';
import { EDGE } from '../src/config.js';
import { createFlight } from '../src/play/flight.js';
import { createPointing } from '../src/play/pointing.js';
import { signOf } from '../src/play/pointing/depths.js';
import { createWays } from '../src/play/ways.js';
import { fakeAnimal, fakeWorld } from './standins.mjs';

const DT = 1 / 60;
const on = new Proxy({}, { get: () => () => {} });
const PIXEL = 0.0014; // about 700 pixels for 56 degrees

/** an animal in open space that looks at the first world from `away` radii, a camera right behind it, and things around */
function setUp({ species = 'humpback', away = 6, animals = [], swarms = [], gates = [], sights = [] } = {}) {
  const world = fakeWorld();
  const body = world.bodies[0];
  const flight = createFlight({ world, on });
  flight.take(fakeAnimal(species));
  const start = body.position.clone().add(new Vector3(body.radius * away, body.radius * 0.6, 0));
  flight.put(start, body.position);
  const view = {
    eye: flight.animal.position,
    pixel: PIXEL,
    // in this test the finger is given as an angle to the right and up, in pixels
    ray: (x, y, out) =>
      out
        .set(-x * PIXEL, y * PIXEL, 1)
        .normalize()
        .applyQuaternion(flight.animal.heading),
  };
  const place = (x, y, far) => view.ray(x, y, new Vector3()).multiplyScalar(far).add(start);
  const life = {
    groups: [
      { near: true, members: animals.map((at) => ({ body: Object.assign(fakeAnimal('dolphin'), { position: place(...at), speed: 12 }) })) },
    ],
  };
  const food = {
    list: swarms.map((at) => ({ center: place(...at), radius: 18, left: 64, food: { kind: 'krill' } })),
    easiest: (swarm) => swarm.center,
  };
  const gateList = gates.map((at) => ({ position: place(...at), direction: new Vector3(0, 0, 1), radius: 24 }));
  const phenomena = { list: sights.map((at) => ({ name: 'sight', position: place(...at), radius: 500 })) };
  const ways = createWays({ world, flight, swarms: food });
  const pointing = createPointing({
    world,
    swarms: food,
    gates: { list: gateList },
    phenomena,
    life,
    flight,
    ways,
    view,
  });
  /** swims until it has arrived. Returns how close it came to `to` and how long it took */
  const swim = (to, most = 120) => {
    let closest = Infinity;
    let seconds = 0;
    while (pointing.busy && seconds < most) {
      flight.step(DT, pointing.step(DT));
      closest = Math.min(closest, flight.animal.position.distanceTo(to));
      assert.ok(Number.isFinite(flight.animal.position.x), 'got lost');
      seconds += DT;
    }
    return { closest, seconds };
  };
  return { world, body, flight, pointing, life, swarms: food, gates: gateList, phenomena, view, swim };
}

test('the sign stands right where somebody has clicked, on a world far away as well, and it swims to exactly that place', () => {
  for (const [x, y] of [
    [0, 0],
    [70, 40],
    [-80, -50],
  ]) {
    const { pointing, body, view, flight, swim } = setUp({ away: 6 });
    const goal = pointing.mark(x, y);
    assert.deepEqual([goal.kind, goal.thing], ['world', body]);
    const sign = signOf(goal, new Vector3());
    const off = sign
      .clone()
      .sub(view.eye)
      .angleTo(view.ray(x, y, new Vector3()));
    assert.ok(off < 0.002, `${x}, ${y}: ${off} radians beside the click`);
    assert.ok(Math.abs(sign.distanceTo(body.position) - body.radius) < 2, 'it is on the ground');
    assert.ok(sign.clone().sub(body.position).dot(flight.animal.position.clone().sub(body.position)) > 0, 'on the side that is seen');
    const { closest, seconds } = swim(sign);
    assert.ok(closest < body.radius * 0.05, `${x}, ${y}: came as close as ${closest}`);
    assert.ok(seconds < 119, 'and it knows that it is there');
  }
});

test('on an animal, food, a gate and a landmark the sign stands on the thing itself, in a cloud of gas right at the place that was meant', () => {
  const { pointing, view, phenomena, swim } = setUp({ away: 20, animals: [[-200, 0, 500]], sights: [[260, 40, 9000]] });
  const animal = pointing.mark(-200, 0);
  assert.equal(animal.kind, 'animal');
  assert.ok(signOf(animal, new Vector3()).distanceTo(animal.thing.position) < 0.01);
  const [cloud] = phenomena.list;
  Object.assign(cloud, { gas: 'silk', radius: 700 });
  const goal = pointing.mark(290, 70);
  assert.equal(goal.thing, cloud);
  const sign = signOf(goal, new Vector3());
  assert.ok(
    sign
      .clone()
      .sub(view.eye)
      .angleTo(view.ray(290, 70, new Vector3())) < 0.002,
  );
  assert.ok(sign.distanceTo(cloud.position) > 100, 'not in its middle');
  const { closest } = swim(sign);
  assert.ok(closest < cloud.radius * 0.13, `came as close as ${closest}`);
});

test('a finger catches on to what is close to it, and small things win over the world behind them', () => {
  const { pointing, body } = setUp({ animals: [[200, 90, 260]] });
  assert.equal(pointing.at(0, 0) && pointing.goal.thing, body, 'the world straight ahead');
  assert.equal(pointing.at(200, 60) && pointing.goal.kind, 'animal', 'the dolphin 30 pixels from the finger');
  pointing.stop();
  pointing.at(500, 400);
  assert.equal(pointing.goal, null, 'nothing but sky');
  assert.ok(pointing.busy, 'and it swims there anyway');
  const front = setUp({ animals: [[20, 0, 300]] });
  front.pointing.at(10, 0);
  assert.equal(front.pointing.goal.kind, 'animal', 'a dolphin in front of the world');
});

test('it holds on to what it has caught while the finger trembles', () => {
  const { pointing, life } = setUp({ animals: [[300, 200, 300]] });
  pointing.at(300, 170);
  const caught = pointing.goal.thing;
  assert.equal(caught, life.groups[0].members[0].body);
  assert.equal(pointing.at(300, 120), false, 'nothing new');
  assert.equal(pointing.goal.thing, caught);
  pointing.at(300, 60);
  assert.notEqual(pointing.goal?.thing, caught, 'but it lets go in the end');
});

test('what hides behind a world is not caught', () => {
  const { pointing, body } = setUp({ sights: [[0, 0, 42000]] });
  pointing.at(0, 0);
  assert.equal(pointing.goal.thing, body);
});

test('it gets where the finger points, as every species', () => {
  for (const species of SPECIES_IDS) {
    const food = setUp({ species, swarms: [[-300, 120, 700]] });
    food.pointing.at(-290, 130);
    assert.equal(food.pointing.goal.kind, 'food');
    const swarm = food.swarms.list[0];
    const a = food.swim(swarm.center);
    assert.ok(a.closest < swarm.radius, `${species}: food ${a.closest}`);

    const gate = setUp({ species, gates: [[420, 60, 1500]] });
    gate.pointing.at(420, 60);
    assert.equal(gate.pointing.goal.kind, 'gate');
    const b = gate.swim(gate.gates[0].position);
    assert.ok(b.closest < 24 * 1.3, `${species}: gate ${b.closest}`);

    const far = setUp({ species });
    far.pointing.at(0, 0);
    const c = far.swim(far.body.position);
    const height = far.world.altitude(far.flight.animal.position, far.body);
    assert.ok(c.seconds < 119 && height > 0 && height < far.body.radius * 0.1, `${species}: world after ${c.seconds} s, ${height} high`);

    const sky = setUp({ species });
    sky.pointing.at(600, 300);
    const wanted = new Vector3(-600 * PIXEL, 300 * PIXEL, 1).normalize().applyQuaternion(sky.flight.animal.heading);
    const d = sky.swim(sky.body.position, 30);
    assert.ok(
      sky.flight.animal.forward.dot(wanted) > 0.98,
      `${species}: direction ${sky.flight.animal.forward.dot(wanted)} after ${d.seconds} s`,
    );
  }
});

test('a place on the ground right below is reached, down to the ground', () => {
  const { pointing, body, flight, world, swim } = setUp({ away: 1.25 });
  // look along the ground, then point at it
  const up = new Vector3().subVectors(flight.animal.position, body.position).normalize();
  const along = new Vector3(0, 0, 1).cross(up).normalize();
  flight.put(flight.animal.position.clone(), flight.animal.position.clone().add(along));
  pointing.at(80, -900);
  assert.equal(pointing.goal.kind, 'world');
  assert.ok(pointing.goal.close, 'meant as a place, not as the whole world');
  const { position } = pointing.goal;
  const { closest, seconds } = swim(position);
  const height = world.altitude(flight.animal.position, body);
  assert.ok(closest < body.radius * 0.05, `came as close as ${closest}`);
  assert.ok(height > 0 && height < 30 && seconds < 60, `${height} units high after ${seconds} s`);
});

test('a click marks what lies there, and only that', () => {
  const { pointing, body, gates, swim } = setUp({ gates: [[420, 60, 1500]] });
  assert.equal(pointing.look(405, 60).thing, gates[0], 'the gate under the mouse');
  assert.equal(pointing.busy, false, 'looking is not going');
  assert.equal(pointing.look(300, 200), null, 'a mouse is exact, so nothing is caught from far beside it');
  assert.equal(pointing.mark(0, 0).thing, body);
  const goal = pointing.mark(420, 62);
  assert.equal(goal.kind, 'gate');
  pointing.stop();
  assert.equal(pointing.busy, false);
  pointing.take(goal);
  assert.ok(swim(goal.position).closest < goal.radius * 1.3, 'it can set out later, too');
});

test('a click into the open sky is a place as well', () => {
  const { pointing, swim, flight } = setUp();
  const start = flight.animal.position.clone();
  const goal = pointing.mark(600, 400);
  assert.deepEqual([goal.kind, goal.name], ['spot', '']);
  const { closest, seconds } = swim(goal.position);
  assert.ok(closest < goal.radius + 5 && seconds < 80, `${closest} units, ${seconds} s`);
  assert.ok(start.distanceTo(flight.animal.position) > 700);
  // also at the very end of the sky, from where a current brings everybody back
  flight.animal.position.setLength(EDGE - 300);
  flight.put(flight.animal.position.clone(), flight.animal.position.clone().multiplyScalar(2));
  const last = pointing.mark(0, 200);
  assert.equal(last.kind, 'spot');
  assert.ok(swim(last.position).closest < last.radius + 5, 'nobody swims against the current for ever');
});

test('beside an animal it swims along at the same speed', () => {
  const { pointing, flight, life } = setUp({ away: 14, animals: [[0, 0, 200]] });
  const friend = life.groups[0].members[0].body;
  friend.speed = 40;
  pointing.at(0, 0);
  assert.equal(pointing.goal.kind, 'animal');
  for (let i = 0; i < 60 * 40; i++) {
    friend.position.addScaledVector(friend.forward, friend.speed * DT);
    flight.step(DT, pointing.step(DT));
  }
  const far = flight.animal.position.distanceTo(friend.position);
  assert.ok(far < 40, `after 40 s ${far} apart`);
});
