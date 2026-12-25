// Geysers, volcanoes and whirls of dust: a song wakes them, they rumble before they blow, and whoever swims into the stream is thrown up.
// Everything is real but the ground, which is a plain ball with a few hills.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Quaternion, Vector3 } from 'three';
import './bodies.mjs';
import { fakeAnimal } from './standins.mjs';
import { advanceClock, now } from '../src/core/clock.js';
import { createRandom } from '../src/core/random.js';
import { INVENTED_VENTS, REAL_VENTS } from '../src/data/vents.js';
import { VOYAGES } from '../src/data/voyages.js';
import { createFlight } from '../src/play/flight.js';

const { createWaves } = await import('../src/world/bodies/waves.js');
const { globe } = await import('../src/world/bodies/spin.js');
const { createVents } = await import('../src/world/vents.js');
const { SURFACES } = await import('../src/world/surfaces.js');
const { createMouths } = await import('../src/world/vents/mouth.js');
const { createVent, wander } = await import('../src/world/vents/vent.js');

const DT = 1 / 30;
const R = 3000;
const hill = (d) => 24 * Math.max(0, Math.sin(d.x * 9) * Math.sin(d.y * 7 + 1));

/** a world whose ground suits everybody somewhere, and the vents on it. turned: how it stands in space */
function openWorld({ surface = 'ocean', id = 'pond', voyage = 'cetus', wake = 1, turned = new Quaternion() } = {}) {
  const group = new Group();
  const local = new Vector3();
  const back = turned.clone().invert();
  const body = {
    id,
    position: new Vector3(500000, -2000, 80000),
    radius: R,
    highest: 30,
    deep: 0,
    stuff: 'earth',
    wake,
    air: new Vector3(0.2, 0.5, 1),
    uniforms: {},
    spec: { id, surface, seed: 3, ink: Array(6).fill('#406080'), air: { colour: '#80a0ff' } },
    exactGround: (p) => hill(local.copy(p).sub(body.position).applyQuaternion(back).normalize()),
    own: {
      group,
      inward: (v) => v.applyQuaternion(back),
      outward: (v) => v.applyQuaternion(turned),
      height: hill,
      isReady: () => true,
      readMask: async () => (d) => (Math.sin(d.x * 17) * Math.sin(d.z * 13) > 0.8 ? 1 : 0),
    },
  };
  body.ground = body.exactGround;
  const waves = createWaves();
  const vents = createVents({ voyage: { id: voyage }, bodies: [body], waves, parent: new Group() });
  const told = [];
  vents.on((event, vent) => told.push({ event, vent, at: now() }));
  const eye = body.position.clone().add(new Vector3(0, R + 200, 0));
  const swimmer = { position: eye, velocity: new Vector3(), size: 1 };
  const run = (seconds, each) => {
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      waves.update(DT);
      vents.update(DT, eye, swimmer);
      each?.(DT);
    }
  };
  /** places are looked for in small steps, so that the game goes on meanwhile */
  const settle = async () => {
    run(DT);
    for (let i = 0; i < 200 && !vents.list.length; i++) await new Promise((go) => setTimeout(go, 1));
    run(DT);
  };
  return { body, waves, vents, told, eye, run, settle };
}
const rest = (vents) => vents.list.forEach((vent) => (vent.next = now() + 1e6)); // none erupts by itself

test('every ground has a kind that exists, and real ones stand on worlds that exist', () => {
  for (const surface of Object.keys(INVENTED_VENTS)) assert.ok(SURFACES[surface] && !SURFACES[surface].gas, surface);
  const worlds = new Map(VOYAGES.solar.bodies.map((spec) => [spec.id, spec]));
  for (const [id, list] of Object.entries(REAL_VENTS)) {
    assert.ok(worlds.has(id), id);
    for (const { at } of list) if (at) assert.ok(Math.abs(at[0]) <= 90 && Math.abs(at[1]) <= 360, `${id} ${at}`);
  }
});

test('they stand on the ground of a world that turns, apart from each other, always the same ones', async () => {
  const turned = new Quaternion().setFromAxisAngle(new Vector3(1, 2, 3).normalize(), 1.3);
  for (const surface of Object.keys(INVENTED_VENTS)) {
    const first = openWorld({ surface, turned });
    await first.settle();
    const { list } = first.vents;
    assert.ok(list.length >= 4, `${surface}: only ${list.length}`);
    for (const { place, up, direction } of list) {
      assert.ok(Math.abs(place.distanceTo(first.body.position) - R - hill(direction)) < 1, surface);
      assert.ok(up.distanceTo(direction.clone().applyQuaternion(turned)) < 1e-6, surface);
    }
    const closest = Math.min(...list.flatMap((a, i) => list.slice(i + 1).map((b) => a.place.distanceTo(b.place))));
    assert.ok(closest > R * 0.3, `${surface}: two of them ${closest} units apart`);
    if (INVENTED_VENTS[surface].kind === 'whirl') continue; // these wander
    const again = openWorld({ surface, turned });
    await again.settle();
    again.vents.list.forEach(({ place }, i) => assert.ok(place.distanceTo(list[i].place) < 1e-3, surface));
  }
});

test('a real one stands where it really is, or close by where the ground suits it', async () => {
  const io = openWorld({ id: 'io', voyage: 'solar', surface: 'mapRock' });
  await io.settle();
  assert.equal(io.vents.list.length, REAL_VENTS.io.length);
  io.vents.list.forEach(({ direction }, i) => {
    const away = direction.angleTo(globe(...REAL_VENTS.io[i].at));
    assert.ok(away < 0.04, `${i}: ${away} radians`);
  });
  const moon = openWorld({ id: 'moon', voyage: 'solar', surface: 'mapRock' });
  moon.run(1);
  assert.equal(moon.vents.list.length, 0, 'nothing blows on the Moon');
});

test('every mouth has the rock and the glow of its own vent, also on Earth, where hot springs and lakes of lava are neighbours', () => {
  for (const id of ['earth', 'io']) {
    const spec = VOYAGES.solar.bodies.find((one) => one.id === id);
    const body = { spec, radius: spec.radius, air: new Vector3(0.2, 0.5, 1), stuff: 'earth', uniforms: {}, own: { group: new Group() } };
    const at = { direction: new Vector3(0, 1, 0), random: createRandom(1), time: 0 };
    const vents = REAL_VENTS[id].map((one) => createVent(body, one, at));
    createMouths().update(body, vents);
    const [{ geometry, material }] = body.own.group.children;
    const { uGlow, uRock } = material.uniforms;
    vents.forEach(({ kind, glow }, i) => {
      const number = geometry.attributes.aLook.getY(i); // as the shader counts the kinds
      assert.ok(uGlow.value[number].distanceTo(glow) < 1e-6, `${id}, ${kind} ${i} glows ${uGlow.value[number].toArray()}`);
      assert.equal(uRock.value[number].x < 0.1, kind === 'volcano', `${id}, ${kind} ${i}: only a volcano has black rock`);
    });
  }
});

test('a song wakes it: first it rumbles, then it erupts, and afterwards it needs a rest', async () => {
  const { waves, vents, told, run, settle } = openWorld();
  await settle();
  rest(vents);
  const [vent, other] = vents.list;
  run(3);
  assert.deepEqual(told, [], 'nobody sang');
  waves.send(vent.place, { reach: 300 });
  run(4);
  assert.deepEqual([...new Set(told.map(({ event }) => event))], ['rumble', 'erupt']);
  assert.ok(told.every((entry) => entry.vent === vent) && other.power < 0.1, 'only the one that heard it');
  const [rumble, eruption] = told;
  assert.ok(eruption.at - rumble.at > 1.2 && eruption.at - rumble.at < 2.2, `${eruption.at - rumble.at} s`);
  while (vent.power > 0.05) run(0.1);
  told.length = 0;
  assert.equal(vents.wake(vent), false, 'it has only just stopped');
  run(8);
  assert.equal(vents.wake(vent), true);
  run(3);
  assert.equal(told.length, 2);
});

test('while a world sleeps nothing blows, and as it wakes they erupt one after the other, first where you are', async () => {
  const { body, vents, told, eye, run, settle } = openWorld({ surface: 'lava', wake: 0.6 });
  run(DT);
  for (let i = 0; i < 40; i++) await new Promise((go) => setTimeout(go, 5)); // until their places are found
  run(20);
  assert.equal(vents.list.length, 0);
  assert.deepEqual(told, []);
  body.wake = 1;
  const from = eye.clone().sub(body.position).normalize();
  vents.celebrate(body, from);
  await settle();
  run(12);
  const order = told.filter(({ event }) => event === 'erupt').map(({ vent }) => vent.up.angleTo(from));
  assert.equal(order.length, vents.list.length);
  order.forEach((angle, i) => assert.ok(!i || angle > order[i - 1] - 0.02, `the one at ${angle} came after the one at ${order[i - 1]}`)); // two may share a frame
});

test('whoever comes back after a while does not find all of them erupting at once, and each of them rumbles first', async () => {
  const { vents, told, eye, run, settle } = openWorld({ surface: 'lava' });
  await settle();
  run(20);
  eye.multiplyScalar(5);
  run(180);
  eye.divideScalar(5);
  told.length = 0;
  run(100);
  const eruptions = told.filter(({ event }) => event === 'erupt');
  assert.ok(eruptions.length >= vents.list.length, `${eruptions.length} eruptions`);
  for (const { vent, at } of eruptions) {
    const together = eruptions.filter((other) => Math.abs(other.at - at) < DT / 2).length;
    assert.ok(together < 3, `${together} of them erupt in the same moment`);
    const rumble = told.findLast((other) => other.event === 'rumble' && other.vent === vent && other.at <= at);
    assert.ok(at - rumble.at > 1.2, `it rumbles only ${at - rumble.at} s before it erupts`);
  }
});

test('the stream throws an animal high up, lets go of it, and nobody beside it feels anything', async () => {
  for (const species of ['humpback', 'dolphin']) {
    const { body, vents, told, eye, run, settle } = openWorld();
    await settle();
    rest(vents);
    const [vent] = vents.list;
    const quiet = () => {};
    const world = {
      voyage: { edge: 1e9 },
      bodies: [body],
      nearest: () => body,
      altitude: (p) => p.distanceTo(body.position) - R - body.ground(p),
      room: (p) => Math.max(0, world.altitude(p)),
      gasAt: () => 0,
      vents,
    };
    world.exactAltitude = world.exactRoom = world.altitude;
    world.sunk = () => -Infinity;
    const flight = createFlight({ world, on: { edge: quiet, dive: quiet, surface: quiet } });
    const animal = fakeAnimal(species);
    flight.take(animal);
    const ahead = new Vector3(0, 0, 1).cross(vent.up).normalize();
    animal.position.copy(vent.place).addScaledVector(vent.up, 30).addScaledVector(ahead, -20);
    flight.put(animal.position.clone(), vent.place.clone().addScaledVector(vent.up, 30));
    const out = new Vector3();
    assert.equal(vents.current(animal.position, out).length(), 0, 'it rests');
    vents.wake(vent);
    run(2.6);
    const beside = vent.place
      .clone()
      .addScaledVector(vent.up, 40)
      .addScaledVector(ahead, vent.wide * 4 + 60);
    assert.equal(vents.current(beside, out.set(0, 0, 0)).length(), 0);
    const start = world.altitude(animal.position);
    let highest = 0;
    run(9, (dt) => {
      eye.copy(animal.position);
      flight.step(dt, { x: 0, y: 0 });
      highest = Math.max(highest, world.altitude(animal.position));
    });
    assert.ok(
      highest > start + vent.high * 0.35,
      `${species}: from ${start.toFixed(0)} to ${highest.toFixed(0)}, the geyser is ${vent.high.toFixed(0)} high`,
    );
    assert.ok(told.some(({ event }) => event === 'ride'));
    assert.ok(told.filter(({ event }) => event === 'ride').length < 4, 'it is told once for each ride');
  }
});

test('a whirl turns as much in a minute with few pictures a second as with many', () => {
  const spreads = [20, 60, 144].map((rate) => {
    const random = createRandom(11);
    let sum = 0;
    for (let k = 0; k < 300; k++) {
      const vent = { way: 0, direction: new Vector3(1, 0, 0), body: { radius: R } };
      for (let i = 0; i < rate * 60; i++) wander(vent, 1 / rate, random);
      sum += vent.way ** 2;
    }
    return Math.sqrt(sum / 300);
  });
  assert.ok(Math.max(...spreads) < 1.25 * Math.min(...spreads), `by ${spreads.map((spread) => spread.toFixed(2))} radians`);
});

test('a whirl wanders over the ground and never leaves it', async () => {
  const { body, vents, run, settle } = openWorld({ surface: 'dunes' });
  await settle();
  const [vent] = vents.list;
  const from = vent.place.clone();
  run(20);
  const way = vent.place.distanceTo(from);
  assert.ok(way > 30 && way < 220, `${way} units`);
  assert.ok(Math.abs(vent.direction.length() - 1) < 1e-9);
  assert.ok(Math.abs(vent.place.distanceTo(body.position) - R - hill(vent.direction)) < 1);
});
