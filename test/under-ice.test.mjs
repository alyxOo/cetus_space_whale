// Hidden seas: through a hole in the ice and back, what holds an animal down there, and that one can break out from below as well as in from above.
// Real worlds and real animals, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { advanceClock, shapeOf } from './bodies.mjs';
import { at, DT, openWorld, R, swimmer } from './card.mjs';
import { VOYAGES } from '../src/data/voyages.js';
import { createGames } from '../src/play/autopilot/games.js';
import { throwUp } from '../src/life/life/splashes.js';
import { createCamera } from '../src/play/camera.js';
import { createWaters } from '../src/play/happenings/waters.js';
import { SURFACES } from '../src/world/surfaces.js';
import { waterAt } from '../src/world/sides.js';

const DEEP = 130; // so far below the radius lies the floor. The ice ends at 36, and pouches of it hang down farther
const EVERYBODY = ['humpback', 'dolphin', 'bluewhale'];
/** units that a fin may be in the ice for a moment, for a pose is one picture old, and large animals are fast */
const allowed = ({ animal }) => 0.5 + 0.7 * animal.girth;
const pond = await openWorld('ice', () => -DEEP);
const { body } = pond;
const { ice } = body;
const up = new Vector3();
const way = new Vector3();
const eye = new Vector3();
/** all holes freeze over */
const heal = () => {
  for (let t = 0; t < 200; t += 0.1) ice.update(0.1);
};
/** a hole as wide as this animal would break it */
const openFor = ({ animal }, place) => ice.open(place, Math.max(animal.length * 1.4, 11));
/** a way that climbs by so much for each unit ahead, along +y */
const ahead = ({ position }, climb) => {
  up.copy(position).normalize();
  return way.set(0, 1, 0).addScaledVector(up, -up.y).normalize().addScaledVector(up, climb).normalize();
};
/** the way to the middle of a hole, so high above the radius. The world turns, and it with it */
const toHole = ({ position }, hole, height) =>
  way
    .copy(body.own.outward(up.copy(hole.at)))
    .setLength(R + height)
    .sub(position);
/** swims for so many seconds, or until it is done. where(seconds): the way. Tells how deep its skin was in the ice at most */
async function swim(one, seconds, where, { fast = true, until = () => false, each = () => {} } = {}) {
  let most = -Infinity;
  for (let t = 0; t < seconds && !until(); t += DT) {
    one.step(where(t), { fast });
    await pond.update(eye.copy(one.animal.position).addScaledVector(one.animal.forward, -22));
    most = Math.max(most, inIce(one.animal, one.clock.t));
    each(t);
  }
  return most;
}
/** how deep any part of its skin is in the ice, whichever way out is the shortest */
function inIce(animal, stamp) {
  let most = -Infinity;
  const p = new Vector3();
  for (const { at: skin } of shapeOf(animal, stamp).pieces)
    for (let i = 0; i < skin.length; i += 3) {
      p.set(skin[i], skin[i + 1], skin[i + 2]);
      const height = p.length() - R;
      const [top, low] = [body.exactGround(p), body.ceiling(p)];
      if (height < top && height > low) most = Math.max(most, Math.min(top - height, height - low, -ice.openAt(p)));
    }
  return most;
}

test('everybody gets through a hole, and the ice holds them down there', async () => {
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, 0, 90), at(0, 0, 0));
    const hole = openFor(one, at(0, 0));
    const through = await swim(one, 12, () => toHole(one.animal, hole, -80), { until: () => one.height < -70 });
    assert.deepEqual([one.height < -70, one.flight.sea, one.heard.map(({ what }) => what)], [true, body, ['plunge']], species);
    assert.ok(through < allowed(one), `${species} was ${through.toFixed(1)} units deep in the wall of the hole`);
    // now it only wants to get up again, but not where the hole is
    let highest = -Infinity;
    const below = await swim(one, 9, () => ahead(one.animal, 0.8), { each: () => (highest = Math.max(highest, one.height)) });
    assert.ok(below < allowed(one), `${species} was ${below.toFixed(1)} units deep in the ice`);
    assert.ok(highest > body.roof - 25 && highest < body.roof, `${species} got up to ${highest.toFixed(0)}`);
    assert.ok(one.flight.speed > 20 * one.flight.brisk, `${species} still glides along, at ${one.flight.speed.toFixed(0)} units a second`);
    heal();
  }
});

test('the deep is heard below the ice as in every other sea, and bubbles rise from whoever swims there', async () => {
  const silent = { get: (known, name) => known[name] ?? (() => {}) };
  for (const [height, isIn] of [
    [-80, true],
    [60, false],
  ]) {
    const one = swimmer(pond, 'humpback', at(0, 0, height), at(0, 90, height));
    one.step(ahead(one.animal, 0));
    assert.equal(one.flight.sea, isIn ? body : null);
    assert.ok(!body.isOpen(one.animal.position), 'there is no hole');
    const deep = [];
    let bubbles = 0;
    const effects = new Proxy({ bubbles: (place, count) => (bubbles += count) }, silent);
    const audio = new Proxy({ sea: (share) => deep.push(share) }, silent);
    const world = { ...pond.world, sun: { position: at(0, 0, 9e6) }, marks: { add: () => assert.fail('foam on the ice') } };
    const trip = () => ({ world, flight: one.flight, view: { shake() {} } });
    const waters = createWaters({ trip, player: () => one.animal, effects, audio, blowSoon() {} });
    for (let t = 0; t < 20; t += DT) waters.update(DT);
    if (isIn)
      assert.ok(deep.length > 19 / DT && deep.every((share) => share > 0.3 && share < 1) && bubbles >= 9, `${deep.length}, ${bubbles}`);
    else assert.deepEqual([deep.length, bubbles], [0, 0], 'nothing of that above it');
  }
});

test('whoever rams the ice from below breaks out', async () => {
  for (const species of EVERYBODY) {
    let hits = 0;
    const one = swimmer(pond, species, at(0, 0, -115), at(0, 0, 0), {
      touch({ hit, place, stuff, up: away }) {
        assert.deepEqual([stuff, away.dot(place) < 0], ['ice', true], 'from below');
        hits++;
        ice.ram(place, hit / (38 * one.flight.brisk), Math.max(one.animal.length * 1.4, 11));
      },
    });
    await swim(one, 30, () => way.copy(one.animal.position), { until: () => one.height > 40 });
    assert.ok(one.height > 40, `${species} is still at ${one.height.toFixed(0)} after ${hits} blows`);
    assert.ok(hits >= 1 && hits <= 4, `${hits} blows`);
    assert.deepEqual([one.heard.at(-1).what, one.flight.sea], ['breach', null], species);
    heal();
  }
});

test('the walls of a hole hold whoever swims against them, and nobody is thrown out of it', async () => {
  for (const species of EVERYBODY) {
    const one = swimmer(pond, species, at(0, 0, 90), at(0, 0, 0));
    const hole = openFor(one, at(0, 0));
    await swim(one, 12, () => toHole(one.animal, hole, -80), { until: () => one.height < -12 });
    const last = one.height;
    let jump = 0;
    let before = one.height;
    const against = await swim(one, 1.6, () => ahead(one.animal, -0.7), {
      until: () => one.height < -80, // there is the floor
      each() {
        jump = Math.max(jump, one.height - before);
        before = one.height;
      },
    });
    assert.ok(against < allowed(one), `${species} was ${against.toFixed(1)} units deep in the wall`);
    assert.ok(one.height < last && jump < 0.5, `${species} was thrown up by ${jump.toFixed(1)} units in one step`);
    heal();
  }
});

test('the camera comes along through the hole, on both ways, without a jump and without ever looking out of the ice', async () => {
  const wish = { mode: 'play', singing: false, touch: false, steering: false, look: { x: 0, y: 0, zoom: 1, held: false }, scene: 'go' };
  for (const species of EVERYBODY)
    for (const auto of [false, true]) {
      const one = swimmer(pond, species, at(0, 0, 90), at(0, 0, 0));
      const { view: size } = one.animal.spec;
      const hole = openFor(one, at(0, 0));
      const camera = new PerspectiveCamera(60, 1.6, 1, 1e6);
      const view = createCamera({ world: pond.world, flight: one.flight, camera, screen: { width: 1600, height: 1000, tall: false } });
      view.jump();
      const name = `${species}, ${auto ? 'film' : 'yours'}`;
      const [last, now, before] = [new Vector3(), new Vector3(), new Vector3()];
      let isFirst = true;
      let [deepest, farthest, shaken] = [-Infinity, -Infinity, 0];
      const heights = [];
      let steps = 0;
      let slipped = 0; // units
      const each = () => {
        view.update(DT, { ...wish, auto });
        const { position } = camera;
        if (++steps % 15 === 0) {
          // whatever glides on from this picture begins right there, also half way through the hole
          before.copy(position);
          view.glide(0.2);
          view.update(1e-6, { ...wish, auto });
          slipped = Math.max(slipped, before.distanceTo(position));
        }
        const height = position.length() - R;
        heights.push(height);
        const [top, low] = [body.exactGround(position), body.ceiling(position)];
        if (height < top && height > low) deepest = Math.max(deepest, Math.min(top - height, height - low, -ice.openAt(position)));
        now.subVectors(position, one.animal.position);
        if (!isFirst) shaken = Math.max(shaken, now.distanceTo(last));
        isFirst = false;
        last.copy(now);
        farthest = Math.max(farthest, now.length());
      };
      await swim(one, 12, () => toHole(one.animal, hole, -80), { until: () => one.height < -75, each });
      await swim(one, 1.5, () => ahead(one.animal, 0), { each });
      assert.ok(heights.at(-1) < body.roof, `${name}: it is still at ${heights.at(-1).toFixed(0)}`);
      // below the hole first, and then straight up
      let isUnder = false;
      const wayOut = () => {
        toHole(one.animal, hole, -80);
        const high = way.dot(up.copy(one.animal.position).normalize());
        isUnder ||= way.addScaledVector(up, -high).length() < 8;
        return isUnder ? toHole(one.animal, hole, 90) : way.addScaledVector(up, high);
      };
      await swim(one, 30, wayOut, { fast: false, until: () => one.height > 45, each });
      await swim(one, 1.5, () => ahead(one.animal, 0.2), { each });
      assert.ok(
        one.height > 40 && heights.at(-1) > 0,
        `${name}: the animal is at ${one.height.toFixed(0)}, it at ${heights.at(-1).toFixed(0)}`,
      );
      assert.ok(deepest < 0.6 * size, `${name}: ${deepest.toFixed(1)} units deep in the ice`);
      assert.ok(shaken < (auto ? 5 : 3.2) * size + 1.5, `${name}: it jumped by ${shaken.toFixed(1)} units`);
      assert.ok(farthest < 60 * size, `${name}: ${farthest.toFixed(0)} units behind`);
      assert.ok(slipped < 0.1, `${name}: a glide begins ${slipped.toFixed(1)} units beside the last picture`);
      heal();
    }
});

test('whoever comes down on the ice fast and steeply gets through at the first blow, and need not come straight down', async () => {
  for (const species of EVERYBODY)
    for (const steep of [-1.6, -3, -9]) {
      const blows = [];
      const one = swimmer(pond, species, at(0, -200, 170), at(0, -190, 100), {
        touch({ hit, place, stuff }) {
          if (stuff !== 'ice') return;
          blows.push(ice.ram(place, hit / (38 * one.flight.brisk), Math.max(one.animal.length * 1.4, 11)));
        },
      });
      await swim(one, 12, () => ahead(one.animal, steep), { until: () => one.height < -45 });
      const name = `${species}, ${steep}: ${blows.join()}, at ${one.height.toFixed(0)}`;
      assert.ok(blows[0] === 'breaks' && one.flight.sea === body && one.height < -45, name);
      heal();
    }
});

test('the autopilot comes up through the closest hole, not through the first one that it has made', async () => {
  // a blue whale is too large to turn below a hole in time, and makes another one
  for (const species of ['humpback', 'dolphin']) {
    const one = swimmer(pond, species, at(0, -130, -80), at(0, 0, -80), { touch: ({ stuff }) => blows.push(stuff) });
    const blows = [];
    openFor(one, at(0, 1400)); // a minute ago it was over there
    const hole = openFor(one, at(0, 0));
    const games = createGames({ world: pond.world, flight: one.flight, ways: null, taps: [] });
    one.flight.look();
    games.surface(body);
    let t = 0;
    for (; t < 30 && one.height < 5; t += DT) {
      one.steer(games.step(DT) ?? { x: 0, y: 0 });
      await pond.update(eye.copy(one.animal.position).addScaledVector(one.animal.forward, -22));
    }
    const off =
      one.animal.position
        .clone()
        .normalize()
        .distanceTo(body.own.outward(up.copy(hole.at))) * R;
    assert.ok(
      one.height >= 5 && off < hole.full * 1.5,
      `${species} is at ${one.height.toFixed(0)}, ${off.toFixed(0)} units from it after ${t.toFixed(0)} s`,
    );
    heal();
  }
});

test('nobody is caught in the sea of a small moon after the hole has frozen over, whoever steers', async () => {
  // Spindrift is the smallest of them that everybody knows, and in an endless sky some are smaller still
  const { radius, surface } = VOYAGES.cetus.bodies.find(({ id }) => id === 'spindrift');
  const share = (SURFACES[surface].deep * radius) / R;
  const moon = await openWorld(surface, () => -0.66 * share * R, { deep: share });
  const place = at(0, 0);
  assert.ok(
    waterAt(moon.body, place, 10),
    `no room for food between ${moon.body.exactFloor(place).toFixed(0)} and ${moon.body.roof.toFixed(0)}`,
  );
  const middle = (moon.body.roof + moon.body.exactFloor(place)) / 2;
  for (const species of EVERYBODY)
    for (const auto of [false, true]) {
      const blows = [];
      const one = swimmer(moon, species, at(0, 0, middle), at(0, 200, middle), {
        touch({ hit, place: spot, stuff }) {
          if (stuff !== 'ice') return;
          blows.push(moon.body.ice.ram(spot, hit / (38 * one.flight.brisk), Math.max(one.animal.length * 1.4, 11)));
        },
      });
      const { flight } = one;
      const games = createGames({ world: moon.world, flight, ways: null, taps: [] });
      flight.look();
      for (let t = 0; t < 60 && one.height < one.animal.length; t += DT) {
        if (auto && !games.current) games.surface(moon.body);
        const stick = auto && games.step(DT);
        // down to the floor, and straight up again as fast as it can
        if (stick) one.steer(stick);
        else one.step(t % 5 < 2 ? ahead(one.animal, -1.5) : way.copy(one.animal.position), { fast: true });
        await moon.update(eye.copy(one.animal.position).addScaledVector(one.animal.forward, -22));
      }
      assert.ok(
        one.height >= one.animal.length,
        `${species}, ${auto ? 'autopilot' : 'you'}: ${blows.length} blows, and still at ${one.height.toFixed(0)}`,
      );
      for (let t = 0; t < 200; t += 0.1) moon.body.ice.update(0.1);
    }
});

test('whoever dives into a hole splashes where the water is, also in a valley of the ice and while it wells up', async () => {
  for (const [floor, age] of [
    [-170, 1], // the water stands lower there than anywhere else
    [-90, 86], // and here it has come up nearly to the rim
  ]) {
    const { body: shell, world } = await openWorld('ice', () => floor);
    const hole = shell.ice.open(at(0, 0), 18);
    while (hole.age < age) shell.ice.update(0.1);
    assert.ok(Math.abs(hole.level - shell.level) > 8, `${hole.level.toFixed(1)} and ${shell.level.toFixed(1)}`);
    const places = [];
    const foam = [];
    const effects = {
      grains: (count, { kind }, make) => kind === 'drop' && Array.from({ length: count }, () => places.push(make()[0].length() - R)),
      ...{ bubbles() {}, sparks() {}, ring: (place) => places.push(place.length() - R) },
    };
    const marks = { add: (_, place, { kind }) => foam.push([kind, place.length() - R]) };
    const { flight, animal } = swimmer({ world }, 'dolphin', at(0, 0, hole.level), at(0, 1, hole.level - 9));
    const trip = { world: { ...world, marks, sun: { position: new Vector3(0, 0, 1e6) } }, flight, view: { shake() {} } };
    const audio = new Proxy({}, { get: () => () => {} });
    const waters = createWaters({ trip: () => trip, player: () => animal, effects, audio, blowSoon() {} });
    waters.on.plunge(shell, 40);
    advanceClock(1); // and the rings that come later
    throwUp(effects, trip.world, { body: animal, planet: shell, speed: 20 }); // as whoever comes along with you does
    assert.ok(places.length > 40 && foam.length === 2);
    for (const height of [...places, ...foam.map(([, high]) => high)])
      assert.ok(Math.abs(height - hole.level) < 1.5, `at ${height.toFixed(1)}, and the water stands at ${hole.level.toFixed(1)}`);
    // and whoever glides along on it cuts through it
    flight.look();
    flight.speed = 30;
    foam.length = 0;
    waters.update(0.3);
    assert.deepEqual([foam.length, foam[0]?.[0]], [1, 'foam']);
  }
});
