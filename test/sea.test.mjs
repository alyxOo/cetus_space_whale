// Seas, clouds of giants and hidden seas under ice: who gets in and out, what stops an animal in there, and that nothing stutters at the surface.
// Real worlds and real animals, only the graphics card is a stand-in that paints what a test asks for.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { advanceClock, createAnimal, shapeOf } from './bodies.mjs';
import { at, DT, openWorld, R, swimmer } from './card.mjs';
import { createCamera } from '../src/play/camera.js';
import { createWaters } from '../src/play/happenings/waters.js';
import { strengthOf } from '../src/play/happenings/splash.js';

const EVERYBODY = ['humpback', 'dolphin', 'bluewhale'];
const up = new Vector3();
const way = new Vector3();
const eye = new Vector3();
/** a way that climbs by so much for each unit ahead, along +y */
const heading = ({ position }, climb) => {
  up.copy(position).normalize();
  return way.set(0, 1, 0).addScaledVector(up, -up.y).normalize().addScaledVector(up, climb).normalize();
};
/** swims for so many seconds. climb(seconds): how steep. each(): after every step */
async function swim(pond, one, seconds, climb, { fast = false, each = () => {} } = {}) {
  for (let t = 0; t < seconds; t += DT) {
    one.step(heading(one.animal, climb(t)), { fast });
    await pond.update(eye.copy(one.animal.position).addScaledVector(one.animal.forward, -22));
    each(t);
  }
}
/** how deep any part of its skin is in the ground. solid(x, y): how high that is */
function deepest(animal, solid, stamp) {
  let most = -Infinity;
  const p = new Vector3();
  for (const { at: skin } of shapeOf(animal, stamp).pieces)
    for (let i = 0; i < skin.length; i += 3) {
      p.set(skin[i], skin[i + 1], skin[i + 2]);
      const far = p.length();
      most = Math.max(most, solid((p.x / far) * R, (p.y / far) * R) - (far - R));
    }
  return most;
}

/** an ocean on a world that does not turn, or its floor would be somewhere else every time */
const SEA = 'eyeball';
const DEEP = 100;
/** hills on its floor */
const hills = (x, y) => -DEEP + 14 * Math.sin(x / 70) * Math.cos(y / 90);

test('an awake sea lets everybody in, and its floor stops them, nose and fins as well', async () => {
  const pond = await openWorld(SEA, hills);
  const floor = (x, y) => pond.body.exactFloor(at(x, y)); // with its rocks
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, -300, 80), at(0, -250, 0));
    let lowest = Infinity;
    let inFloor = -Infinity;
    await swim(pond, one, 16, () => -1.2, {
      fast: true,
      each(t) {
        lowest = Math.min(lowest, one.height);
        if (t > 1) inFloor = Math.max(inFloor, deepest(one.animal, floor, t));
      },
    });
    assert.deepEqual(
      one.heard.map(({ what }) => what),
      ['plunge'],
      species,
    );
    assert.ok(one.heard[0].speed > 20 * one.flight.brisk, `${species} went in at ${one.heard[0].speed.toFixed(0)} units a second`);
    assert.ok(lowest < -DEEP + 40, `${species} only got down to ${lowest.toFixed(0)}`);
    // at full speed a fin may get into the edge of a rock for a moment
    assert.ok(inFloor < 0.5 + 0.5 * one.animal.girth, `${species} was ${inFloor.toFixed(1)} units deep in the floor`);
    assert.equal(one.flight.sea, pond.body);
    assert.ok(Math.abs(one.flight.sunk + one.height) < 2, `${one.flight.sunk} units below the surface`);
  }
});

test('the rocks on a floor stand where they are drawn, whoever asks and from however high above', async () => {
  const { body } = await openWorld(SEA, () => -DEEP);
  let [lowest, highest] = [Infinity, -Infinity];
  for (let x = -90; x < 90; x += 7) {
    const [near, far] = [body.exactFloor(at(x, 20, -DEEP)), body.exactFloor(at(x, 20, 400))];
    assert.ok(Math.abs(near - far) < 1e-6, `${near} and ${far}`);
    lowest = Math.min(lowest, near);
    highest = Math.max(highest, near);
  }
  assert.ok(
    highest - lowest > 1 && highest - lowest < 20,
    `${(highest - lowest).toFixed(1)} units from the deepest sand to the highest rock`,
  );
});

test('a world that sleeps is frozen hard', async () => {
  for (const surface of [SEA, 'storms', 'ice']) {
    const pond = await openWorld(surface, () => -DEEP, { awake: false });
    const one = swimmer(pond, 'humpback', at(0, -300, 80), at(0, -250, 0));
    let lowest = Infinity;
    await swim(pond, one, 10, () => -1.2, { fast: true, each: () => (lowest = Math.min(lowest, one.height)) });
    assert.ok(lowest > one.animal.girth * 0.75, `${surface}: ${lowest.toFixed(1)} units above it at its lowest`); // its belly lies on it
    assert.deepEqual([one.heard, one.flight.sea, one.flight.sunk], [[], null, 0], surface);
  }
});

test('whoever glides along the surface is in the water or out of it, and not both in turns', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  for (const species of EVERYBODY) {
    // straight along the surface, and never as far from it as its body is thick
    const one = swimmer(pond, species, at(0, -900, 0), at(0, -800, 0));
    let most = 0;
    await swim(pond, one, 20, (t) => (0.4 * one.animal.girth * Math.sin(t) - one.height) * 0.04, {
      each: () => (most = Math.max(most, Math.abs(one.height))),
    });
    assert.ok(most > 0.2 * one.animal.girth && most < 0.8 * one.animal.girth, `${species}: ${(most / one.animal.girth).toFixed(2)} girths`);
    assert.ok(one.heard.length < 2, `${species}: ${one.heard.map(({ what }) => what).join()}`);
  }
  // whoever porpoises on purpose is heard every time
  const one = swimmer(pond, 'dolphin', at(0, -900, 6), at(0, -800, 0));
  await swim(pond, one, 20, (t) => (4 * Math.sin(t * 1.6) - one.height) * 0.4);
  const changes = one.heard.map(({ what }) => what);
  assert.ok(changes.length > 6, `only ${changes.length} times`);
  changes.forEach((what, i) => i && assert.notEqual(what, changes[i - 1], 'in and out take turns'));
});

test('a leap out of the sea pushes it on, coming up for air does not', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  const comeUp = async (climb, how) => {
    const one = swimmer(pond, 'humpback', at(0, -900, -30), at(0, -700, -30));
    let boost = 0;
    await swim(pond, one, 12, () => climb, { ...how, each: () => (boost = Math.max(boost, one.flight.boost)) });
    const [breach] = one.heard.filter(({ what }) => what === 'breach');
    return { boost, speed: breach.speed, sea: one.flight.sea };
  };
  const leap = await comeUp(3, { fast: true });
  const breath = await comeUp(0.12);
  assert.ok(leap.boost > 0.8 && leap.speed > 60, JSON.stringify([leap.boost, leap.speed]));
  assert.ok(breath.boost < 0.1 && breath.speed < 15, JSON.stringify([breath.boost, breath.speed]));
  assert.deepEqual([leap.sea, breath.sea], [null, null]);
});

test('the clouds of a giant let everybody in, not deeper than they are, and carry them up again', async () => {
  const pond = await openWorld('storms');
  const { deep } = pond.body;
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, -300, 60), at(0, -250, 0));
    let lowest = 0;
    await swim(pond, one, 14, () => -4, { fast: true, each: () => (lowest = Math.min(lowest, one.height)) });
    assert.ok(lowest < -0.7 * deep && lowest > -deep, `${species}: ${lowest.toFixed(0)} of ${-deep}`);
    assert.equal(one.flight.sea, pond.body);
    // it lets go
    const before = one.height;
    await swim(pond, one, 3, () => 0);
    assert.ok(one.height > before + 10 * one.flight.brisk, `${species} rose from ${before.toFixed(0)} to ${one.height.toFixed(0)}`);
  }
});

test('lightning strikes only around whoever is in the clouds, and no flash goes on shining for an eye that has left them', async () => {
  const { body } = await openWorld('storms');
  const { flash } = body.medium.clouds;
  const live = (seconds, isIn, until = () => false) => {
    for (let t = 0; t < seconds && !until(); t += DT) {
      body.dive(isIn);
      body.update(DT, at(0, 0, isIn ? -40 : 200), 0);
    }
  };
  for (let i = 0; i < 5; i++) {
    live(60, true, () => flash.w > 0.3);
    assert.ok(flash.w > 0.3, 'nothing strikes within a minute');
    live(1, false);
    assert.equal(flash.w, 0, 'it still shines after a second');
  }
});

test('thunder follows a flash, also in the clouds of the next giant, and nobody hears any without one', () => {
  const heard = [];
  const audio = new Proxy({}, { get: (known, name) => (value) => name === 'thunder' && heard.push(value) });
  const giants = [1, 2].map(() => ({ lightning: { count: 0, far: 0 }, stuff: 'gas', medium: {}, isOpen: () => true }));
  const flight = { near: null, sea: null };
  const waters = createWaters({ trip: () => ({ flight }), player: () => ({ position: new Vector3() }), effects: {}, audio, blowSoon() {} });
  const swimIn = (giant, seconds) => {
    Object.assign(flight, { near: giant, sea: giant });
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      waters.update(DT);
    }
  };
  for (const giant of giants)
    for (let i = 1; i < 4; i++) {
      swimIn(giant, 3);
      assert.equal(heard.length, 0, 'thunder without a flash');
      Object.assign(giant.lightning, { count: i, far: 210 });
      swimIn(giant, 3);
      assert.deepEqual(heard.splice(0), [0.5]);
    }
});

test('whoever is put somewhere else out of a sea is out of it without a splash', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  const one = swimmer(pond, 'humpback', at(0, 0, -40), at(0, 100, -40));
  await swim(pond, one, 1, () => 0);
  one.flight.put(at(0, 0, 900), at(0, 300, 900));
  await swim(pond, one, 1, () => 0);
  assert.deepEqual(
    one.heard.map(({ what, speed }) => [what, speed]),
    [
      ['plunge', 0],
      ['breach', 0],
    ],
  );
});

/** swims with a camera behind it. Tells where that was: { time, eye, animal }, heights above the water in units */
async function film(pond, one, seconds, climb, how = {}) {
  const camera = new PerspectiveCamera(56, 1.6, 1, 1e6);
  const view = createCamera({ world: pond.world, flight: one.flight, camera, screen: { width: 1600, height: 1000, tall: false } });
  view.jump();
  const seen = [];
  const wish = {
    mode: 'play',
    auto: false,
    singing: false,
    touch: false,
    steering: false,
    look: { x: 0, y: 0, zoom: 1, held: false },
    scene: 'go',
  };
  await swim(pond, one, seconds, climb, {
    fast: how.fast,
    each(time) {
      view.update(DT, { ...wish, ...how });
      seen.push({ time, eye: camera.position.length() - R, animal: one.height });
    },
  });
  return seen;
}

test('the camera follows into the sea and out of it, and is never cut by the surface', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  for (const species of EVERYBODY)
    for (const auto of [false, true])
      for (const steep of [0.35, 1.5]) {
        const one = swimmer(pond, species, at(0, -900, 30), at(0, -800, 20));
        const { view: size } = one.animal.spec;
        // down, along the floor, and up again
        const seen = await film(pond, one, 16, (t) => (one.height > -40 * size && t < 7 ? -steep : t < 9 ? 0 : steep), {
          fast: true,
          auto,
        });
        const name = `${species}, ${steep}, ${auto ? 'film' : 'yours'}`;
        assert.ok(
          seen.some(({ eye }) => eye < -3 * size),
          `${name}: never below`,
        );
        assert.ok(seen.at(-1).eye > 0, `${name}: it does not come out again`);
        let late = 0;
        let latest = 0;
        for (const { time, eye, animal } of seen) {
          assert.ok(Math.abs(eye) > 1.4 * size, `${name}: ${eye.toFixed(2)} units from the surface after ${time.toFixed(2)} s`);
          assert.ok(eye > -DEEP + 1, `${name}: in the floor`);
          late = Math.sign(eye) !== Math.sign(animal) && Math.abs(animal) > 3 * size ? late + DT : 0;
          latest = Math.max(latest, late);
        }
        assert.ok(latest < 0.5, `${name}: on the other side for ${latest.toFixed(2)} s`);
      }
});

test('the picture does not flicker while somebody swims along the surface or porpoises', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  const changes = (seen) => seen.reduce((sum, { eye }, i) => sum + (i && Math.sign(eye) !== Math.sign(seen[i - 1].eye) ? 1 : 0), 0);
  for (const species of ['humpback', 'dolphin']) {
    const flat = swimmer(pond, species, at(0, -900, 0), at(0, -800, 0));
    const { girth } = flat.animal;
    const along = await film(pond, flat, 12, (t) => (0.5 * girth * Math.sin(t * 2) - flat.height) * 0.05);
    assert.equal(changes(along), 0, `${species} along the surface`);
    // up and down by four girths within five seconds, which is a leap for an animal in a hurry
    const leaping = swimmer(pond, species, at(0, -900, 0), at(0, -800, 0));
    const { brisk } = leaping.flight;
    let most = 0;
    const porpoise = await film(pond, leaping, 20, (t) => {
      most = Math.max(most, Math.abs(leaping.height) / girth);
      return (4 * girth * 1.3 * Math.cos(t * 1.3)) / (42 * brisk) - (leaping.height / girth) * 0.012;
    });
    assert.ok(most > 2.5 && most < 7, `${species}: ${most.toFixed(1)} girths`);
    assert.ok(leaping.heard.length > 6, `${species} is heard only ${leaping.heard.length} times`);
    assert.ok(changes(porpoise) < leaping.heard.length + 1, `${species}: the picture changes ${changes(porpoise)} times`);
    let least = Infinity;
    let last = 0;
    porpoise.forEach(({ time, eye }, k) => {
      if (!k || Math.sign(eye) === Math.sign(porpoise[k - 1].eye)) return;
      if (last) least = Math.min(least, time - last);
      last = time;
    });
    assert.ok(least > 0.9, `${species}: in and out within ${least.toFixed(2)} s`);
  }
});

/** what is seen and heard when an animal goes through the surface at so many units a second */
function goThrough(pond, species, what, speed) {
  const one = swimmer(pond, species, at(0, 0, 2), at(0, 100, 2));
  const told = { drops: 0, highest: 0, largest: 0, along: 0, bubbles: 0, foam: 0, sounds: [] };
  const effects = {
    grains(count, { kind }, make) {
      for (let i = 0; i < count; i++) {
        const [place, way, seconds, colour, size] = make(i);
        for (const number of [place.x, way.y, seconds, colour.z, size]) assert.ok(Number.isFinite(number));
        if (kind !== 'drop') continue;
        told.drops++;
        told.highest = Math.max(told.highest, way.dot(up.copy(place).normalize()) ** 2 / 44);
        told.largest = Math.max(told.largest, size);
        told.along = Math.max(told.along, way.dot(one.animal.forward) / one.flight.speed);
      }
    },
    sparks: (count, make) => count && make(0),
    bubbles: (place, count) => (told.bubbles += count),
    ring() {},
  };
  const marks = { add: (body, place, { kind, wide }) => kind === 'foam' && (told.foam = Math.max(told.foam, wide)) };
  const world = { ...pond.world, marks, sun: { position: at(0, 0, 9e6) } };
  const trip = { world, flight: one.flight, view: { shake() {} } };
  const audio = new Proxy({}, { get: (known, name) => (value) => told.sounds.push([name, value]) });
  const waters = createWaters({ trip: () => trip, player: () => one.animal, effects, audio, blowSoon() {} });
  waters.on[what](pond.body, speed);
  return told;
}

test('a splash is as large as the animal and as hard as it hits the water', async () => {
  const pond = await openWorld(SEA, () => -DEEP);
  assert.deepEqual([strengthOf(0, 1), strengthOf(200, 1)], [0, 1]);
  assert.ok(strengthOf(30, 0.31) > strengthOf(30, 1), 'the same speed is much for a dolphin');
  for (const what of ['plunge', 'breach']) {
    const [soft, hard] = [6, 90].map((speed) => goThrough(pond, 'humpback', what, speed));
    assert.ok(hard.drops > 4 * soft.drops && hard.highest > 3 * soft.highest && hard.foam > 1.5 * soft.foam, what);
    const [small, large] = [
      ['dolphin', 28],
      ['bluewhale', 113],
    ].map(([species, speed]) => goThrough(pond, species, what, speed));
    assert.ok(large.highest > 3 * small.highest && large.largest > 3 * small.largest && large.foam > 5 * small.foam, what);
    assert.ok(goThrough(pond, 'humpback', what, 0).drops === 0, 'nothing splashes when somebody is put there');
  }
  const leap = goThrough(pond, 'humpback', 'breach', 90);
  assert.ok(leap.highest > 8 && leap.highest < 20, `a fountain of ${leap.highest.toFixed(0)} units by itself`);
  assert.ok(leap.along > 0.8, 'and it rises with whoever leaps');
  assert.deepEqual(goThrough(pond, 'humpback', 'plunge', 0).sounds, [['inSea', true]]);
  assert.deepEqual(goThrough(pond, 'humpback', 'breach', 0).sounds, [['inSea', false]]);
});

test('thunder follows a flash that was seen in these clouds, and nothing thunders by itself in the next giant', () => {
  const silent = new Proxy({}, { get: () => () => {} });
  const giant = () => ({ stuff: 'gas', medium: {}, isOpen: () => true, lightning: { count: 0, far: 0 } });
  const [baten, epsilon] = [giant(), giant()];
  const flight = { sea: null };
  const heard = [];
  const audio = new Proxy({}, { get: (known, name) => (value) => name === 'thunder' && heard.push(value) });
  const player = () => ({ position: up });
  const { on, update } = createWaters({ trip: () => ({ flight }), player, effects: silent, audio, blowSoon() {} });
  const dive = (body) => on.plunge((flight.sea = body), 0);
  const stay = (seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      update(DT);
    }
  };
  const flash = ({ lightning }, far) => Object.assign(lightning, { count: lightning.count + 1, far });
  dive(baten);
  stay(3);
  assert.deepEqual(heard, [], 'no lightning, no thunder');
  for (const far of [150, 300]) {
    flash(baten, far);
    stay(0.25);
    assert.equal(heard.length, far === 150 ? 0 : 1, 'the light is faster');
    stay(2);
  }
  assert.ok(heard.length === 2 && heard[0] > heard[1], `${heard}: the closer, the louder`);
  dive(epsilon);
  stay(3);
  assert.equal(heard.length, 2, 'thunder without lightning in the clouds of another giant');
  flash(baten, 200); // the eye was still in there after the animal had left
  dive(baten);
  stay(3);
  assert.equal(heard.length, 2, 'thunder of a flash from long ago');
  flash(baten, 200);
  stay(3);
  assert.equal(heard.length, 3);
});

test('whoever leaves in the middle of a leap is dry when the voyage begins again', () => {
  const animal = createAnimal('orca', { detail: 'low' });
  const pondThere = { position: new Vector3(), radius: R, level: 0, stuff: 'sand', medium: { top: up, glow: up }, isOpen: () => true };
  const flight = { near: pondThere, sea: null, sunk: 1, speed: 0, brisk: 1, fast: 0, velocity: new Vector3() };
  const world = { marks: { add() {} }, sun: { position: at(0, 0, 9e6) }, sunk: () => -200 };
  const trip = { world, flight, view: { shake() {} } };
  let drops = 0;
  const effects = { grains: (count, { kind }) => kind === 'drop' && (drops += count), sparks() {}, bubbles() {}, ring() {} };
  const audio = new Proxy({}, { get: () => () => {} });
  const waters = createWaters({ trip: () => trip, player: () => animal, effects, audio, blowSoon() {} });
  const pass = (seconds, isPlaying = true) => {
    drops = 0;
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      if (isPlaying) waters.update(DT);
    }
    return drops;
  };
  waters.on.breach(pondThere, 40);
  assert.ok(pass(0.3) > 5, 'the water runs off');
  pass(3, false); // the title is on the screen
  assert.equal(pass(1), 0);
});
