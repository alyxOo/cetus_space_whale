// The great sun behind Cetus and behind every endless sky: the road to it, the way through its slices, and what it does for whoever swims in there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { EDGE } from '../src/config.js';
import { SUNSET, sunAt } from '../src/data/voyages/outrun.js';
import { texts } from '../src/data/texts.js';
import { createLimits } from '../src/play/flight/limits.js';
import { storyOf } from '../src/play/story.js';
import { events, game, hands, hud, menus, placeOf, run } from './whole.mjs';

const sunOfCetus = () => game.parts.world.voyage.sun;
/** a new voyage, at the moment when it has turned to its first goal and only your hands steer */
async function begin(voyage) {
  await game.start({ ...voyage, fresh: true });
  run(4);
}
/** what has been said since the last time, by its kind: arrive, say or tell */
const heard = (kind) =>
  events
    .splice(0)
    .filter(([what]) => what === kind)
    .map(([, words]) => words);
/** puts it so many radii from the middle of the sun, on the side of the voyage or beyond it, with its nose toward the middle */
function putBefore(sun, radii) {
  const out = sun.position.clone().negate().normalize();
  const place = sun.position.clone().addScaledVector(out, sun.radius * radii);
  game.parts.flight.put(place, sun.position.clone());
  game.parts.view.jump();
}

test('there is a road through the dark to the great sun, and the sky ends everywhere else', () => {
  const sun = { style: 'sliced', position: sunAt(new Vector3(-1, 0, 0)), radius: 144000, ink: SUNSET };
  const limits = createLimits({ sun });
  const toSun = sun.position.clone().normalize();
  for (let far = 0; far <= sun.position.length() + sun.radius; far += 5000)
    assert.ok(limits.isIn(toSun.clone().multiplyScalar(far)), `${far} units out it is free`);
  for (const way of [
    [1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ]) {
    const place = new Vector3(...way).setLength(EDGE + 2000);
    assert.ok(!limits.isIn(place), `the sky ends at ${way}`);
    const back = limits.back(place, new Vector3());
    assert.ok(limits.isIn(place.clone().lerp(back, 0.2)), 'and the current leads inside again');
    const held = limits.hold(place.clone().multiplyScalar(3));
    assert.ok(limits.isIn(held.multiplyScalar(0.999)), 'a click beyond the end means a place before it');
  }
  const behind = sun.position.clone().addScaledVector(toSun, sun.radius * 1.5);
  assert.ok(!limits.isIn(behind), 'behind the sun nothing is left either');
  const own = createLimits({ edge: 900000, sun: { style: 'body', position: new Vector3(), radius: 15000 } });
  assert.ok(
    own.isIn(new Vector3(880000, 0, 0)) && !own.isIn(new Vector3(920000, 0, 0)),
    'our own Sun stands in the middle and needs no road',
  );
});

test('whoever swims into the great sun hears her last song, and its light fills the own one', async () => {
  await begin({ voyage: 'cetus' });
  const sun = placeOf('greatSun');
  assert.equal(sun.name, 'The great sun');
  assert.ok(sun.position.equals(sunOfCetus().position));
  putBefore(sun, 1.3);
  hands.fast = true;
  events.length = 0;
  game.state.song = 0;
  const { flight } = game.parts;
  const isIn = () => game.player.position.distanceTo(sun.position) < sun.radius;
  assert.ok(run(60, isIn) < 60, 'it gets in there within a minute');
  assert.ok(events.some(([what, name]) => what === 'arrive' && name === sun.name));
  assert.ok(flight.speed < 500, 'and slowly, so that one sees where one swims');
  events.length = 0;
  run(14);
  const told = heard('tell');
  assert.deepEqual(told, [texts.story.sun.cetus]);
  assert.ok(game.state.song > 10 && game.state.song < 40, `the light has filled ${game.state.song.toFixed(0)}% of the song`);
  Object.assign(hands, { fast: false, steer: { x: 0.5, y: 0 } });
  run(60);
  assert.equal(game.state.song, 100, 'whoever stays in there has a full song in the end');
  hands.steer = { x: 0, y: 0 };
});

test('from in there it goes on through the wall on the other side, and there the current turns it round', async () => {
  const sun = placeOf('greatSun');
  putBefore(sun, 0.9);
  hands.fast = true;
  events.length = 0;
  const farOut = () => game.player.position.distanceTo(sun.position) / sun.radius;
  assert.ok(run(120, () => farOut() > 1.3) < 120, 'right through it');
  assert.ok(run(30, () => events.some(([what, words]) => what === 'say' && words === texts.news.edge)) < 30, 'there is nothing behind it');
  assert.ok(run(90, () => farOut() < 1) < 90, 'the current leads back into the sun');
  hands.fast = false;
});

test('when the story is over the sign leads to the great sun, until somebody has been there', async () => {
  await begin({ voyage: 'endless', seed: 77 });
  const sun = placeOf('greatSun-77');
  const { rules, world } = game.parts;
  assert.notEqual(hud.last.target.name, sun.name, 'as long as worlds sleep they come first');
  for (const body of storyOf(world)) rules.wakeUp(body);
  assert.ok(run(30, () => game.state.mode === 'finale') < 30);
  menus.handlers.resume();
  events.length = 0;
  run(8);
  assert.equal(hud.last.target.name, sun.name);
  assert.deepEqual(heard('tell'), [texts.story.sun.calls]);
  putBefore(sun, 1.1);
  run(1);
  assert.equal(hud.last.target, null);
  assert.equal(rules.marked, null);
});

test('the autopilot visits it when the story is over: it sings in the middle of it and leaves with a full song', async () => {
  await game.start({ voyage: 'cetus', fresh: true, auto: true });
  const sun = placeOf('greatSun');
  const { rules, world, pilot } = game.parts;
  delete game.logbook.phenomena.greatSun; // nobody has been there yet
  run(1);
  for (const body of storyOf(world)) rules.wakeUp(body);
  run(30, () => game.state.mode === 'finale');
  menus.handlers.resume();
  const isOnIt = () => pilot.goal?.thing === sun;
  assert.ok(run(240, isOnIt) < 240, 'it sets out for it');
  let sung = 0;
  let deepest = Infinity;
  const seconds = run(300, () => {
    if (rules.voice) sung += 1 / 30;
    deepest = Math.min(deepest, game.player.position.distanceTo(sun.position) / sun.radius);
    return !isOnIt();
  });
  assert.ok(seconds < 300, 'and goes on afterwards');
  assert.ok(deepest < 0.4 && sung > 6, `${sung.toFixed(1)} seconds of song, ${deepest.toFixed(2)} radii from the middle`);
  assert.ok(game.state.song > 90, `${game.state.song.toFixed(0)}%`);
  game.leave();
});

test('a click on the great sun leads to the place in there that was meant, and its name in the logbook to the whole of it', async () => {
  await begin({ voyage: 'cetus' });
  const { rules } = game.parts;
  const sun = placeOf('greatSun');
  putBefore(sun, 3);
  run(1);
  menus.handlers.setCourse('greatSun');
  assert.equal(rules.marked.thing, sun);
  hands.click = { x: 0.5, y: 0.45 };
  run(0.1);
  const { kind, thing, pin } = rules.marked;
  assert.ok(kind === 'sight' && thing === sun && pin.length() < sun.radius, 'the sun, and a place in it');
});
