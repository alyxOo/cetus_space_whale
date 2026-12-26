// The camera: it never jumps, never ends up inside a world, and does what the hands want
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { advanceClock } from '../src/core/clock.js';
import { prefs } from '../src/core/store.js';
import { createCamera } from '../src/play/camera.js';
import { createFlight } from '../src/play/flight.js';
import { fakeAnimal, fakeWorld } from './standins.mjs';

const DT = 1 / 60;
const on = new Proxy({}, { get: () => () => {} });
const STILL = { x: 0, y: 0, zoom: 1, held: false };

/** an animal some radii away from the first world, with a camera behind it */
function setUp({ species = 'humpback', away = 3 } = {}) {
  const world = fakeWorld();
  const body = world.bodies[0];
  const flight = createFlight({ world, on });
  flight.take(fakeAnimal(species));
  const start = body.position.clone().add(new Vector3(body.radius * away, body.radius * 0.6, 0));
  flight.put(start, start.clone().add(new Vector3(0, 0, 1000)));
  const camera = new PerspectiveCamera(56, 1.6, 1, 1e6);
  const screen = { width: 1600, height: 1000, tall: false };
  const view = createCamera({ world, flight, camera, screen });
  const { animal } = flight;
  const how = { mode: 'play', auto: false, singing: false, touch: false, steering: false, look: STILL, scene: 'go' };
  const last = { offset: null, turn: camera.quaternion.clone() };
  let jump = 0; // the largest step that the camera made beside the animal, in units for a humpback
  let turned = 0; // and the largest turn of the picture in one step, in degrees
  view.jump();
  /** lets time pass. look: what the hands ask for in every frame. moved(): the animal is where it will be in the picture */
  const swim = (seconds, wish = {}, stick = { x: 0, y: 0 }, moved = () => {}) => {
    jump = turned = 0;
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      flight.step(DT, stick);
      moved();
      view.update(DT, { ...how, ...wish });
      assert.ok(Number.isFinite(camera.position.x + camera.quaternion.x), 'got lost');
      const offset = camera.position.clone().sub(animal.position);
      if (last.offset) jump = Math.max(jump, offset.distanceTo(last.offset) / animal.spec.view);
      if (last.offset) turned = Math.max(turned, (camera.quaternion.angleTo(last.turn) * 180) / Math.PI);
      last.offset = offset;
      last.turn.copy(camera.quaternion);
    }
    return jump;
  };
  /** where the camera stands, seen from the animal: 1 behind it, -1 before it. And how far away it is, for a humpback */
  const seen = () => {
    const offset = camera.position.clone().sub(animal.position);
    const far = offset.length();
    return {
      behind: -offset.dot(animal.forward) / far,
      right: offset.dot(animal.right) / far,
      above: offset.dot(animal.up) / far,
      far: far / animal.spec.view,
      /** how well it looks at the animal, 1 is right in the middle */
      aim: -offset.dot(camera.getWorldDirection(new Vector3())) / far,
    };
  };
  return { world, body, flight, animal, view, camera, swim, seen, how, turned: () => turned };
}

test('you steer from behind, whoever you are', () => {
  for (const species of ['humpback', 'dolphin', 'bluewhale']) {
    const { swim, seen } = setUp({ species });
    swim(3);
    const { behind, far, aim } = seen();
    assert.ok(behind > 0.9 && far > 9 && far < 30 && aim > 0.85, `${species} ${JSON.stringify(seen())}`);
  }
});

test('dragging turns it round the animal, and it comes back when you steer', () => {
  const { swim, seen } = setUp();
  swim(2);
  const before = seen();
  // half a turn within a second
  const jump = swim(1, { look: { x: Math.PI / 60, y: 0, zoom: 1, held: true } });
  swim(0.5);
  const turned = seen();
  assert.ok(turned.behind < -0.8, `it looks at the face: ${JSON.stringify(turned)}`);
  assert.ok(Math.abs(turned.aim - before.aim) < 0.06, 'the animal stays where it was in the picture');
  assert.ok(jump < 2.5, `no jump, ${jump}`);
  swim(6);
  assert.ok(seen().behind < -0.8, 'it stays as long as nobody steers');
  const way = swim(8, { steering: true }, { x: 0.2, y: 0 });
  assert.ok(seen().behind > 0.85 && way < 1.5, `and comes back softly: ${JSON.stringify(seen())}, ${way}`);
});

test('to the right means to the right, and down looks from above', () => {
  const { swim, seen } = setUp();
  swim(2);
  const before = seen();
  swim(0.2, { look: { x: 0.05, y: 0, zoom: 1, held: true } });
  swim(0.4);
  assert.ok(seen().right < before.right - 0.3, 'the camera goes to the left and looks to the right');
  swim(0.2, { look: { x: 0, y: 0.06, zoom: 1, held: true } });
  swim(0.4);
  assert.ok(seen().above > before.above + 0.3, 'the camera goes up and looks down');
  swim(4, { look: { x: 0, y: 0.06, zoom: 1, held: true } });
  assert.ok(seen().above < 1 && Number.isFinite(seen().aim), 'but never over the top');
});

test('the wheel brings it closer, within limits', () => {
  const { swim, seen } = setUp();
  swim(2);
  const usual = seen().far;
  swim(3, { look: { ...STILL, zoom: 0.9 } });
  assert.ok(seen().far < usual * 0.55 && seen().far > usual * 0.3, `close ${seen().far} of ${usual}`);
  swim(3, { look: { ...STILL, zoom: 1.1 } });
  assert.ok(seen().far > usual * 4 && seen().far < usual * 6, `far ${seen().far} of ${usual}`);
});

test('on autopilot it leaves the film, stays where you put it, and goes back when you say so', () => {
  const { swim, seen, view, camera, animal } = setUp();
  swim(2, { auto: true });
  assert.equal(view.isYours, false);
  const jump = swim(0.5, { auto: true, look: { x: 0.03, y: 0.01, zoom: 1, held: true } });
  assert.ok(view.isYours && jump < 2, `takes over without a jump, ${jump}`);
  swim(1, { auto: true });
  const direction = camera.position.clone().sub(animal.position).normalize();
  // the animal turns round, the camera does not
  swim(8, { auto: true }, { x: 0.8, y: 0 });
  const after = camera.position.clone().sub(animal.position).normalize();
  assert.ok(after.dot(direction) > 0.97, `it keeps its direction, ${after.dot(direction)}`);
  assert.ok(seen().aim > 0.995, 'with the animal in the middle');
  view.giveBack();
  assert.equal(view.isYours, false);
  assert.ok(swim(3, { auto: true }) < 2, 'glides back');
});

test('the film glides from what it shows to the next thing, whatever that is', () => {
  const { swim, body, animal, turned } = setUp({ away: 1.4 });
  const friend = Object.assign(fakeAnimal('orca'), { position: null });
  Object.defineProperty(friend, 'position', { get: () => animal.position.clone().add(new Vector3(30, 5, 20)) });
  swim(3, { auto: true });
  for (let round = 0; round < 4; round++)
    for (const [what, wish] of Object.entries({
      'a world that wakes': { waking: body },
      'on its way': {},
      'side by side': { other: friend },
    })) {
      const jump = swim(7, { auto: true, ...wish });
      assert.ok(jump < 2.5 && turned() < 8, `${what}: ${jump.toFixed(1)} units and ${turned().toFixed(0)} degrees in one step`);
    }
});

test('two animals side by side change places, and the camera stays where it is', () => {
  const { swim, animal, camera, turned } = setUp();
  const other = fakeAnimal('humpback');
  let aside = 30;
  let step = 0; // to the other side, in units for each step
  const beside = () => {
    aside = Math.max(-30, aside - step);
    other.position.copy(animal.position).addScaledVector(animal.right, aside).addScaledVector(animal.up, 6);
  };
  const wish = { auto: true, scene: 'meet', other };
  const side = () => Math.sign(camera.position.clone().sub(animal.position).dot(animal.right));
  swim(6, wish, undefined, beside);
  assert.equal(side(), -1, 'your animal is in front');
  step = 20 * DT;
  swim(6, wish, undefined, beside);
  assert.equal(side(), -1, 'and the camera has not gone round them');
  assert.ok(turned() < 1, `${turned().toFixed(2)} degrees in one step`);
});

test('at the end it turns round the animal, or shows the whole constellation, and leaves softly', () => {
  for (const voyage of ['solar', 'cetus']) {
    const { swim, seen, view, world, camera, animal, turned } = setUp({ species: 'orca', away: 1.4 });
    world.voyage.id = voyage;
    swim(2, {}, { x: 0, y: 0, fast: true });
    view.startFinale();
    for (let second = 0; second < 9; second++) {
      const jump = swim(1, { mode: 'finale' });
      if (voyage === 'cetus') continue;
      assert.ok(seen().far < 60 && seen().aim > 0.8, `after ${second + 1} s it has lost the animal: ${JSON.stringify(seen())}`);
      assert.ok(jump < 1.5 && turned() < 3, `${jump} units and ${turned()} degrees in one step`);
    }
    const side = () => camera.position.clone().sub(animal.position).setY(0);
    const before = side();
    swim(3, { mode: 'finale' });
    if (voyage === 'cetus') assert.ok(seen().far > 100000, 'all of its stars');
    else assert.ok(before.angleTo(side()) > 0.25, `it stands still, only ${before.angleTo(side()).toFixed(2)} radians in 3 seconds`);
  }
});

test('it goes with you when you steer for a moment, and is yours again afterwards', () => {
  const { swim, seen, view } = setUp();
  swim(1, { auto: true });
  swim(0.5, { auto: true, look: { x: 0.05, y: 0, zoom: 1, held: true } });
  swim(1, { auto: true });
  view.glide(1.1);
  swim(3, { steering: true }, { x: 0.3, y: 0 });
  assert.ok(seen().behind > 0.85, 'you steer from behind');
  view.glide(2.4);
  const jump = swim(3, { auto: true });
  assert.ok(view.isYours && jump < 1.5, `still yours, ${jump}`);
});

test('it is never inside a world, wherever you turn it', () => {
  for (const auto of [false, true]) {
    const { swim, world, body, flight, camera, seen } = setUp({ away: 1.03 });
    // low above the ground, looking along it
    const up = flight.animal.position.clone().sub(body.position).normalize();
    const along = new Vector3(0, 1, 0).cross(up).normalize();
    const low = body.position.clone().addScaledVector(up, body.radius + 40);
    flight.put(low, low.clone().add(along));
    for (const [x, y] of [
      [0, -0.05],
      [0.07, -0.03],
      [-0.05, -0.05],
    ])
      for (let i = 0; i < 40; i++) {
        swim(DT, { auto, look: { x, y, zoom: 1.01, held: true } });
        assert.ok(
          world.altitude(camera.position, body) > 1,
          `auto ${auto}: ${world.altitude(camera.position, body)} units above the ground`,
        );
        assert.ok(seen().aim > 0.6, `auto ${auto}: the animal is still in the picture, ${seen().aim}`);
      }
  }
});

test('it shakes when something heavy happens, but calm motion keeps it still', () => {
  for (const calm of [true, false]) {
    prefs.calm = calm;
    const { swim, view } = setUp();
    swim(1);
    view.shake(1);
    const jump = swim(0.5);
    assert.equal(jump < 0.3, calm, `${jump.toFixed(2)} units in one step`);
  }
});
