// Stars that one can swim to: loops of fire stand on their ground, a song makes all of it ring, and whoever swims through a loop tears it and is thrown out into
// space. Real stars, real animals and the real flight, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { advanceClock, createAnimal } from './bodies.mjs';
import { readShader } from './glsl.mjs';
import { fakeSwarms } from './standins.mjs';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { VOYAGES } from '../src/data/voyages.js';
import { createFlight } from '../src/play/flight.js';

const { createMarks } = await import('../src/world/bodies/marks.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createEcho } = await import('../src/world/echo.js');
const { createStar } = await import('../src/world/star.js');
const { pointOn, SPOT } = await import('../src/world/star/loops.js');
const { STARLIGHT } = await import('../src/world/star/shine.js');
const { THREAD } = await import('../src/world/star/strands.js');
const { createSurvey } = await import('../src/world/survey.js');
const { shared } = await import('../src/render/stage.js');
const { createPilot } = await import('../src/play/autopilot.js');
const { createPointing } = await import('../src/play/pointing.js');
const { createWays } = await import('../src/play/ways.js');

const DT = 1 / 30;
const STARS = Object.values(VOYAGES).flatMap(({ bodies }) => bodies.filter(({ kind }) => kind === 'star'));
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

/** a star of the game with nothing around it but what is given as `others` */
function openStar(spec, { awake = true, others = [] } = {}) {
  const waves = createWaves();
  const parent = new Group();
  const body = createStar(spec, { parent, awake, marks: createMarks(), waves });
  Object.assign(body, { awake, wake: awake ? 1 : 0 });
  const bodies = [body, ...others];
  const survey = createSurvey(bodies, []);
  const world = {
    ...{ voyage: { id: 'cetus', main: ['far'], homes: {}, edge: 1e12 }, bodies, clouds: [], waves, sun: { position: v(1e6, 0, 0) } },
    ...survey,
    echo: createEcho({ survey, waves, growth: /** @type {any} */ ({ answers: () => assert.fail('nothing grows on a star') }) }),
  };
  const eye = v()
    .copy(body.position)
    .add(v(0, 0, body.radius * 1.4));
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      waves.update(DT);
      body.update(DT, eye, shared.uT.value);
      each(t);
    }
  };
  run(DT);
  /** a place before the opening of a loop, so many radii away from it on one side, and so far beside its middle along it and up */
  const before = (loop, far, along = 0, up = 0) =>
    v()
      .copy(loop.place)
      .addScaledVector(body.loops.through(loop, v()), far * body.radius)
      .addScaledVector(body.own.outward(v().copy(loop.along)), along * body.radius)
      .addScaledVector(body.own.outward(v().copy(loop.rise)), up * body.radius);
  return { body, world, waves, parent, run, eye, before };
}
const NOTHING = { list: [] };
/** a finger that points into the direction ray(x, out), for an animal in a sky with nothing in it but that star */
function pointer({ world }, { flight, animal }, ray) {
  const view = { eye: animal.position, pixel: 0.0014, ray: (x, y, out) => ray(x, out).sub(animal.position).normalize() };
  const ways = createWays({ world, flight, rocks: null, swarms: NOTHING });
  return createPointing({ world, swarms: NOTHING, gates: NOTHING, phenomena: NOTHING, life: { groups: [] }, flight, ways, view });
}
/** an animal in that world, and what it hears of. step(stick) moves everything on */
function swimmer({ world, body, waves }, species, from, ahead) {
  const heard = [];
  const animal = createAnimal(species, { seed: SPECIES[species].seed, detail: 'low', parent: new Group() });
  const on = new Proxy({}, { get: (_, name) => (what) => void heard.push({ name, what }) });
  const flight = createFlight({ world, on });
  flight.take(animal);
  flight.put(from, ahead);
  const eye = v();
  const step = (stick, dt = DT) => {
    flight.step(dt, stick);
    animal.speed = flight.speed;
    animal.swim(dt, flight);
    animal.place();
    advanceClock(dt);
    waves.update(dt);
    body.update(dt, eye.copy(animal.position).addScaledVector(animal.forward, -22 * SPECIES[species].view), shared.uT.value);
  };
  const height = () => (animal.position.distanceTo(body.position) - body.radius) / body.radius;
  return { animal, flight, heard, step, height };
}

test('every star has a handful of loops all round it, high enough to be seen from afar, and they stand above dark spots', () => {
  assert.equal(STARS.length, 3);
  for (const spec of STARS) {
    const { body, run } = openStar(spec);
    const { list } = body.loops;
    assert.ok(list.length >= 5 && list.length <= 6, spec.id);
    for (const loop of list) {
      const top = pointOn(loop, 0.5, v()).length() - 1;
      assert.ok(top > 0.1 && top < 0.42, `${spec.id}: a loop is ${top.toFixed(2)} radii high`);
      loop.feet.forEach((foot, i) => {
        assert.ok(Math.abs(foot.length() - 1) < 1e-9 && pointOn(loop, i, v()).distanceTo(foot) < 1e-9, 'it hangs in the air');
        const place = body.loops.footOf(loop, i, v());
        assert.ok(body.heat(place) < 0.01, `${spec.id}: it stands beside its spot`);
      });
      assert.equal(body.heat(v().copy(loop.place)), 1, 'the ground between its feet is bright');
    }
    const closest = Math.min(...list.flatMap((a, i) => list.slice(i + 1).map((b) => a.place.distanceTo(b.place))));
    assert.ok(closest > body.radius * 0.6, `${spec.id}: two of them ${(closest / body.radius).toFixed(2)} radii apart`);
    // they turn with the star
    const before = list[0].place.clone();
    run(20);
    assert.ok(before.distanceTo(list[0].place) > 1, 'it stands still while the star turns');
    // and are the same ones the next time
    openStar(spec).body.loops.list.forEach((loop, i) => assert.ok(loop.feet[0].distanceTo(list[i].feet[0]) < 1e-9));
    body.dispose();
  }
});

test('the ground is dark where the feet stand, and the gas is drawn where one touches it', () => {
  const { onThread } = readShader(THREAD, { sin: Math.sin, cos: Math.cos });
  for (const spec of STARS) {
    const { body, parent } = openStar(spec);
    const [ball] = parent.children[0].children;
    const { uFeet, uSpot, uLoops } = ball.material.uniforms;
    /** as footAt() in star/ground.js */
    const footAt = (d) => {
      const most = Math.max(...uFeet.value.flatMap(({ elements: e }) => [0, 3, 6].map((i) => d.dot(v(e[i], e[i + 1], e[i + 2])))));
      return (most - uSpot.value) / (1 - uSpot.value);
    };
    for (const loop of body.loops.list) {
      for (const foot of loop.feet) {
        assert.ok(Math.abs(footAt(foot) - 1) < 1e-6);
        const beside = v().crossVectors(foot, loop.along).setLength(Math.tan(SPOT));
        assert.ok(Math.abs(footAt(beside.add(foot).normalize())) < 0.02, 'its edge');
      }
      const { x: share } = uLoops.value[loop.index];
      const [a, b] = loop.feet.map((foot) => foot.toArray());
      const tall = v()
        .copy(loop.rise)
        .multiplyScalar(loop.high * share)
        .toArray();
      for (const u of [0, 0.2, 0.5, 0.9, 1]) {
        const drawn = v(...onThread(u, a, b, tall));
        assert.ok(drawn.distanceTo(pointOn(loop, u, v())) < 1e-6, `${spec.id} at ${u}`);
      }
    }
  }
});

test('whoever swims through a loop tears it, from both sides, at any speed, and against its gas as well. Whoever swims past does not', () => {
  for (const spec of STARS) {
    const { body, before } = openStar(spec);
    const { loops } = body;
    const [loop] = loops.list;
    /** does a straight way tear it? In so many steps */
    const tears = (from, to, steps) => {
      const last = from.clone();
      for (let i = 1; i <= steps; i++) {
        const next = v().lerpVectors(from, to, i / steps);
        const torn = loops.cross(last, next);
        if (torn) return torn === loop;
        last.copy(next);
      }
      return false;
    };
    for (const steps of [1, 7, 400])
      for (const [along, up] of [
        [0, 0],
        [0.08, -0.05],
        [-0.1, 0.04],
      ]) {
        const [front, behind] = [0.3, -0.3].map((far) => before(loop, far, along, up));
        assert.ok(tears(front, behind, steps) && tears(behind, front, steps), `${spec.id}: ${steps} steps at ${along} ${up}`);
      }
    // from below against the gas at its top, and past it on all sides
    assert.ok(tears(before(loop, 0), before(loop, 0, 0, 0.5), 60), 'against its gas');
    for (const [along, up] of [
      [0, 0.4],
      [0.5, 0],
      [-0.5, 0.1],
    ])
      for (const steps of [1, 60])
        assert.ok(!tears(before(loop, 0.3, along, up), before(loop, -0.3, along, up), steps), `past it: ${along} ${up}`);
  }
});

test('a torn loop flies off, is gone for a while and grows again, and much sooner if somebody sings to it', () => {
  const [spec] = STARS;
  const wait = (sings) => {
    const { body, run, before } = openStar(spec);
    const [loop, other] = body.loops.list;
    const singer = before(loop, 0.3);
    body.snap(loop);
    assert.ok(!body.loops.isWhole(loop) && body.loops.isWhole(other), 'only the one that was torn');
    assert.equal(body.loops.cross(before(loop, 0.3), before(loop, -0.3)), null, 'nobody swims through it twice');
    let seconds = 0;
    while (!body.loops.isWhole(loop)) {
      if (sings) body.loops.hear(singer, 1);
      run(DT);
      seconds += DT;
      assert.ok(seconds < 80, 'it never comes back');
      if (seconds > 5.5 && seconds < 6) assert.equal(loop.grown, sings ? loop.grown : 0, 'there is nothing left of it');
    }
    return seconds;
  };
  const [alone, sung] = [wait(false), wait(true)];
  assert.ok(alone > 25, `${alone.toFixed(0)} s`);
  assert.ok(sung < 18 && sung > 6, `${sung.toFixed(0)} s with a song`);
});

test('a star rings after a song: rings run over its ground, loops close by rise and shine, and it hums back, deep. One that sleeps does not', () => {
  for (const spec of STARS) {
    const { body, world, waves, run, before } = openStar(spec);
    const [loop, , , far] = body.loops.list;
    const singer = before(loop, 0.35);
    const answers = world.echo(singer, { count: 14 });
    assert.ok(
      answers.length > 1 && world.echo(singer, { count: 5 }).length < answers.length,
      'it does not answer whoever sings on with everything again',
    );
    for (const { rings, wait, strength, distance, pan } of answers) {
      assert.equal(rings, 'star');
      assert.ok(wait >= 0 && strength > 0.2 && distance < 100 && Math.abs(pan) <= 1, JSON.stringify({ wait, strength, distance, pan }));
    }
    const high = pointOn(loop, 0.5, v()).length();
    run(3, () => world.echo(singer, { count: 5 }));
    assert.ok(loop.shine > 0.6 && pointOn(loop, 0.5, v()).length() > high + 0.01, `${spec.id}: ${loop.shine}`);
    assert.ok(far.shine < 0.1, 'on the other side nobody hears it');
    const below = v().subVectors(singer, body.position).setLength(body.radius).add(body.position);
    assert.ok(waves.at(below) > 0.2, 'light on the ground');
    run(60);
    assert.ok(loop.shine < 0.01 && waves.at(below) < 0.01, 'it goes on for ever');
    // and from too far away it hears nobody
    assert.deepEqual(world.echo(v(0, body.radius * 2.3, 0).add(body.position)), []);

    const asleep = openStar(spec.sleeps === false ? { ...spec, sleeps: true } : spec, { awake: false });
    assert.deepEqual(asleep.world.echo(asleep.before(asleep.body.loops.list[0], 0.35)), []);
  }
});

test('a star that sleeps has no loops and no spots of theirs. When it wakes they rise one after the other', () => {
  const spec = STARS.find(({ id }) => id === 'mira');
  const { body, run, before, parent } = openStar(spec, { awake: false });
  const { loops } = body;
  run(30);
  assert.ok(loops.list.every(({ grown }) => grown === 0) && loops.closest(before(loops.list[0], 0)) === null);
  assert.equal(loops.cross(before(loops.list[0], 0.3), before(loops.list[0], -0.3)), null);
  const { uFeet } = parent.children[0].children[0].material.uniforms;
  assert.ok(uFeet.value.every(({ elements }) => elements.every((x) => x === 0)));
  Object.assign(body, { wake: 1, awake: true });
  run(3);
  const risen = loops.list.map(({ grown }) => grown);
  assert.ok(risen[0] > risen[1] && risen[1] > 0 && risen.at(-1) === 0, risen.join());
  run(25);
  assert.ok(loops.list.every(loops.isWhole));
});

test('it throws every animal far out into space, as far with 30 pictures a second as with 144, and lets go of it', () => {
  for (const spec of STARS) {
    const far = {};
    for (const species of SPECIES_IDS)
      for (const rate of species === 'humpback' ? [30, 144] : [60]) {
        const around = openStar(spec);
        const { body, before } = around;
        const [loop] = body.loops.list;
        const one = swimmer(around, species, before(loop, 0.12), loop.place);
        let seconds = 0;
        while (!one.flight.thrown.isOn) {
          one.step({ ...one.flight.toward(v().subVectors(loop.place, one.animal.position).normalize()), fast: true }, 1 / rate);
          assert.ok((seconds += 1 / rate) < 30, `${species} never gets through`);
        }
        const from = one.height();
        assert.deepEqual(
          one.heard.map(({ name }) => name),
          ['snap'],
        );
        for (let t = 0; t < 4; t += 1 / rate) one.step({ x: 0, y: 0 }, 1 / rate);
        far[`${species} ${rate}`] = one.height() - from;
        const up = v().subVectors(one.animal.position, body.position).normalize();
        assert.ok(one.animal.forward.dot(up) > 0.45, `${species} does not look where it flies`);
        assert.ok(
          far[`${species} ${rate}`] > 0.55 && far[`${species} ${rate}`] < 3,
          `${species} at ${spec.id}: ${far[`${species} ${rate}`]} radii`,
        );
        for (let t = 0; t < 2; t += 1 / rate) one.step({ x: 0, y: 0 }, 1 / rate);
        assert.ok(!one.flight.thrown.isOn, 'it never ends');
        assert.ok([...one.animal.position.toArray(), one.flight.speed].every(Number.isFinite));
      }
    const [slow, quick] = [far['humpback 30'], far['humpback 144']];
    assert.ok(Math.abs(slow / quick - 1) < 0.04, `${spec.id}: ${slow} and ${quick}`);
  }
});

test('whoever is put somewhere else while it flies stays there', () => {
  const around = openStar(STARS[0]);
  const { body, before } = around;
  const [loop] = body.loops.list;
  const one = swimmer(around, 'dolphin', before(loop, 0.1), loop.place);
  while (!one.flight.thrown.isOn) one.step({ x: 0, y: 0, fast: true });
  const home = v(0, body.radius * 1.5, 0).add(body.position);
  one.flight.put(home, body.position);
  assert.ok(!one.flight.thrown.isOn);
  one.step({ x: 0, y: 0 });
  assert.ok(one.animal.position.distanceTo(home) < 100);
});

test('everybody can lie down on the ground of a star and slide along, is held by it and not harmed, and rises and falls with Mira', () => {
  for (const spec of STARS)
    for (const species of SPECIES_IDS) {
      const around = openStar(spec);
      const { body, world } = around;
      const { view, length } = SPECIES[species];
      const start = v(0.3, 0.9, 0.2).normalize();
      const from = v()
        .copy(body.position)
        .addScaledVector(start, body.radius + body.exactGround() + 30 * view + 4);
      const one = swimmer(
        around,
        species,
        from,
        v()
          .copy(from)
          .add(v(100, -20, 0)),
      );
      const who = `${species} on ${spec.id}`;
      const up = v();
      /** down along a slope, and the last bit with the stick alone */
      const down = () => {
        up.subVectors(one.animal.position, body.position).normalize();
        const ahead = v().copy(one.animal.forward).addScaledVector(up, -one.animal.forward.dot(up)).normalize();
        return one.flight.altitude > 3 * view + 1 ? one.flight.toward(ahead.addScaledVector(up, -0.6).normalize()) : { x: 0, y: -1 };
      };
      let seconds = 0;
      for (; one.flight.touch.strength < 0.5; seconds += DT) {
        one.step(down());
        assert.ok(seconds < 14, `${who} never gets down`);
      }
      let touched = 0;
      let deepest = Infinity;
      for (let t = 0; t < 8; t += DT) {
        one.step({ x: 0, y: -1 });
        if (t < 1) continue;
        if (one.flight.touch.strength > 0.5) touched += DT;
        deepest = Math.min(deepest, world.exactRoom(one.animal.position, body));
        assert.equal(one.flight.touch.stuff, 'fire');
      }
      assert.ok(touched > 6.8, `${who} lies there for ${touched.toFixed(1)} of 7 s`);
      assert.ok(deepest > -0.35 * view, `${who} is ${(-deepest).toFixed(2)} units in it`);
      for (let t = 0; t < 4; t += DT) one.step({ x: 0, y: 0.6 });
      assert.ok(one.flight.altitude > length, `${who} cannot get off`);
    }
});

test('in calm motion the flare of a torn loop swells instead of flashing', () => {
  const steps = [0, 1].map((still) => {
    shared.uStill.value = still;
    const { body, parent, run } = openStar(STARS.find(({ id }) => id === 'sun'));
    const { uFlare } = parent.children[0].children[0].material.uniforms;
    run(1);
    body.snap(body.loops.list[1]);
    let [step, last, most] = [0, uFlare.value, 0];
    run(6, () => {
      [step, last] = [Math.max(step, Math.abs(uFlare.value - last)), uFlare.value];
      most = Math.max(most, last);
    });
    assert.ok(most > 0.15, `it gets no brighter: ${most}`);
    return step;
  });
  shared.uStill.value = 0;
  assert.ok(steps[0] > 0.4 && steps[1] < 0.03, steps.join());
});

test('the autopilot sings to a star and swims through its loops, every species, and goes on from where that has thrown it', () => {
  const elsewhere = (body, far) => {
    const planet = {
      id: 'far',
      name: 'far',
      kind: 'planet',
      radius: 3000,
      highest: 0,
      main: true,
      sleeps: true,
      awake: false,
      wake: 0,
      facts: [],
    };
    const position = v(0.4, 0.2, 1).normalize().multiplyScalar(far).add(body.at);
    const flat = () => 0;
    return { ...planet, position, ground: flat, exactGround: flat, floor: flat, exactFloor: flat, loops: null };
  };
  const phenomena = { list: [], room: () => Infinity, current: (p, out) => out, portal: () => null };
  for (const spec of STARS)
    for (const species of SPECIES_IDS) {
      const around = openStar(spec, { others: [elsewhere(spec, spec.radius * 4 + 60000)] });
      const { body, world, before } = around;
      const [loop] = body.loops.list;
      const one = swimmer(around, species, before(loop, 0.7, 0.4), body.position);
      const { flight, animal } = one;
      const swarms = fakeSwarms(world, animal.position);
      const ways = createWays({ world, flight, rocks: null, swarms });
      const life = /** @type {any} */ ({ groups: [], nearest: () => null, with: () => [] });
      const pilot = createPilot({ world, swarms, gates: { road: () => [] }, phenomena, life, flight, ways });
      pilot.start();
      const who = `${species} at ${spec.id}`;
      const play = (name, seconds, isOver) => {
        assert.ok(pilot.play(name), `${who} cannot play ${name}`);
        let [sung, t] = [0, 0];
        while (!isOver()) {
          const stick = pilot.step(DT);
          for (const tap of pilot.taps.splice(0)) animal.turnOver(tap === 'spin' ? 2 : 1, tap === 'rollLeft' ? -1 : 1);
          if (stick.sing) sung += DT;
          one.step(stick);
          assert.ok((t += DT) < seconds, `${who}: ${name} takes longer than ${seconds} s`);
          assert.ok(flight.altitude > 0, `${who} hits the ground`);
        }
        return sung;
      };
      const sung = play('ring', 20, () => !pilot.isPlaying);
      assert.ok(sung > 4 && sung < 9, `${who} sings for ${sung.toFixed(1)} s`);
      play('hoop', 95, () => flight.thrown.isOn);
      for (let t = 0; t < 8; t += DT) one.step(pilot.step(DT));
      assert.equal(pilot.goal.thing.id, 'far', `${who} turns back`);
      assert.ok(one.height() > 0.6, `${who} is only ${one.height().toFixed(2)} radii up`);
      assert.equal(one.heard.filter(({ name }) => name === 'snap').length, 1, `${who} is thrown about`);
      body.dispose();
    }
});

test('nothing is left over when the voyage ends: its light on the animals goes out, and what it has built is taken away', () => {
  const { body, parent, run } = openStar(STARS[0]);
  run(1);
  assert.ok(STARLIGHT.uStarlight.value.length() > 0.5);
  body.dispose();
  assert.equal(STARLIGHT.uStarlight.value.length(), 0);
  assert.equal(parent.children.length, 0);
});

test('a finger or a click on a loop leads through it, from both sides, and a click beside it means the star', () => {
  for (const [spec, species] of [
    [STARS[0], 'humpback'],
    [STARS[1], 'dolphin'],
    [STARS[2], 'bluewhale'],
  ])
    for (const far of [0.6, -0.6]) {
      const around = openStar(spec);
      const { body, before } = around;
      const [loop] = body.loops.list;
      const one = swimmer(around, species, before(loop, far, 0.2), body.position);
      const { flight } = one;
      // 0 at the loop, 1 at the middle of the star
      const pointing = pointer(around, one, (x, out) => out.copy(x ? body.position : loop.place));
      assert.equal(pointing.look(1, 0).kind, 'world');
      const { kind, name, thing } = pointing.mark(0, 0);
      assert.deepEqual([kind, name, thing], ['loop', 'Loop of fire', loop]);
      let seconds = 0;
      while (!flight.thrown.isOn) {
        one.step(pointing.step(DT));
        assert.ok((seconds += DT) < 60, `${species} does not get through`);
      }
      pointing.step(DT);
      assert.ok(!pointing.busy, 'it wants to turn back');
      assert.equal(one.heard.at(-1).name, 'snap');
      assert.ok(pointing.look(0, 0)?.kind !== 'loop', 'there is nothing left of it to click on');
    }
});

test('a click on the ground of a star close by leads down to it, and whoever has let go lies there', () => {
  for (const [spec, species] of [
    [STARS.find(({ id }) => id === 'uvCeti'), 'orca'],
    [STARS.find(({ id }) => id === 'mira'), 'dolphin'],
    [STARS.find(({ id }) => id === 'sun'), 'humpback'],
  ]) {
    const around = openStar(spec);
    const { body } = around;
    const up = v(0.05, 1, 0).normalize(); // near a pole, where no loop is in sight
    const from = v()
      .copy(body.position)
      .addScaledVector(up, body.radius * 1.2);
    const one = swimmer(
      around,
      species,
      from,
      v()
        .copy(from)
        .add(v(100, 0, 0)),
    );
    const { flight, animal } = one;
    const place = v(0.35, 1, 0.1).setLength(body.radius).add(body.position);
    const pointing = pointer(around, one, (x, out) => out.copy(place));
    const goal = pointing.mark(0, 0);
    assert.ok(goal.kind === 'world' && goal.close, spec.id);
    let seconds = 0;
    while (pointing.busy) {
      one.step(pointing.step(DT));
      assert.ok((seconds += DT) < 120, `${species} never gets down to ${spec.id}`);
    }
    assert.ok(
      flight.touch.strength > 0.4,
      `${species} at ${spec.id}: ${flight.altitude.toFixed(0)} units above the ground after ${seconds.toFixed(0)} s`,
    );
    assert.ok(animal.position.distanceTo(goal.position) < body.radius * 0.1, 'somewhere else');
  }
});
