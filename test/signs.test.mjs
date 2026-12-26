// The signs in the picture belong to the place where you are. After a jump nothing points back to where you were. The whole game is played here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { now } from '../src/core/clock.js';
import { HELPS } from '../src/data/helps.js';
import { call, game, hands, join, placeOf, run, start, state, steerAway, steerTo } from './beside.mjs';
import { hud, menus } from './whole.mjs';

const FAR = 50000; // units. The mouths of the wormhole lie farther apart, and nothing that is close by does
const target = () => hud.last.target;

/** so many of its radii away from the wormhole, with the nose to it */
async function startBefore(radii) {
  await start('humpback');
  const hole = placeOf('wormhole');
  const from = hole.position.clone().addScaledVector(hole.position.clone().normalize(), hole.radius * radii);
  game.parts.flight.put(from, hole.position);
  game.parts.view.jump();
  run(0.1);
}
/** You swim to the wormhole and through it. each(units that are left): once a step on the way there */
function swimThrough(each = (left) => {}) {
  const { position } = game.player;
  const before = position.clone();
  const mouth = placeOf('wormhole').position.clone();
  const isThrough = () => before.distanceTo(position) > FAR;
  run(60, () => {
    if (isThrough()) return true;
    before.copy(position);
    each(position.distanceTo(mouth));
    steerTo(mouth);
    return false;
  });
  assert.ok(isThrough(), 'you are through');
  hands.steer = { x: 0, y: 0 };
}
const beside = (far) => game.player.position.clone().addScaledVector(game.player.right, far);
/** a swarm at your side, which a sperm whale finds at once */
const bringFood = () => game.parts.swarms.helped.bring(beside(160), 1);
function markFood() {
  const thing = bringFood();
  return { kind: 'food', thing, name: 'Krill', position: thing.center, radius: thing.radius, born: thing.born };
}
/** and a geyser, for the worlds here are plain balls */
const bringGeyser = () =>
  void game.parts.world.vents.list.push({ kind: 'geyser', place: beside(-160), wide: 8, power: 0, next: now() + 40 });

test('what others have found for you is forgotten when you come out of a wormhole, also what they would still have shown', async () => {
  /** geyser: its sign is up when you jump. food: that of the food is up, and the one of the geyser would come after it */
  for (const [first, isFamily] of /** @type {[string, boolean][]} */ ([
    ['geyser', false],
    ['geyser', true],
    ['food', true],
  ])) {
    await startBefore(4);
    steerAway(placeOf('wormhole').position);
    const group = join('spermwhale', isFamily ? { until: Infinity, kin: true } : {});
    let hasCalled = false;
    let shown = '';
    swimThrough((left) => {
      if (left < 1500 && !hasCalled) {
        hasCalled = true;
        if (first === 'food') bringFood();
        bringGeyser();
        call();
      }
      shown = target()?.isFound ? target().name : '';
    });
    assert.match(shown, first === 'food' ? /^Plenty of / : /^Geyser/, 'there was a sign until you jumped');
    assert.ok(!game.parts.company.sign, 'it is gone in the very same picture');
    assert.ok(!target()?.isFound);
    let late = 0;
    run(HELPS.spermwhale.lasts, () => void (late += target()?.isFound && target().distance > FAR ? 1 : 0));
    assert.equal(late, 0, 'and nothing of it comes later');
    if (!isFamily) assert.notEqual(group.mood, 'follow', 'wild ones stay behind');
  }
});

test('a mark on something close by is forgotten after a jump, one on a far world stays', async () => {
  const marks = {
    food: markFood,
    spot: () => ({ kind: 'spot', thing: {}, name: '', position: game.player.position.clone().multiplyScalar(1.1), radius: 45 }),
    gate() {
      const [thing] = game.parts.gates.list;
      return { kind: 'gate', thing, name: 'A gate', position: thing.position, radius: thing.radius };
    },
  };
  for (const [kind, make] of Object.entries(marks)) {
    await startBefore(1.2);
    const { rules } = game.parts;
    rules.mark(/** @type {any} */ (make()));
    run(0.1);
    assert.equal(rules.marked?.kind, kind);
    swimThrough();
    assert.ok(!rules.marked, kind); // assert.equal would print the whole sky if it fails
    assert.ok(!target()?.picked, kind);
  }
  await startBefore(1.2);
  menus.handlers.setCourse('menkar');
  swimThrough();
  assert.equal(game.parts.rules.marked?.thing.id, 'menkar');
});

test('the autopilot does not turn round to a place that it was sent to before the jump', async () => {
  await startBefore(1.6);
  const { rules, pointing } = game.parts;
  const { position } = placeOf('wormhole');
  const spot = { kind: 'spot', thing: {}, name: '', position: position.clone().multiplyScalar(0.95), radius: 45 }; // right behind the mouth
  rules.mark(/** @type {any} */ (spot));
  game.setAuto(true);
  assert.ok(pointing.goal?.thing === spot.thing);
  const before = game.player.position.clone();
  const isThrough = () => before.distanceTo(game.player.position) > FAR;
  run(40, isThrough);
  assert.ok(isThrough(), 'it is through');
  assert.ok(!pointing.goal && !rules.marked);
  assert.ok(state.alone, 'it swims on by itself');
  game.setAuto(false);
});

test('who leaves a voyage and begins it again finds no mark on what was close by then, but one on a far world is there', async () => {
  for (const [name, isFar] of /** @type {[string, boolean][]} */ ([
    ['Krill', false],
    ['Menkar', true],
  ])) {
    await start('humpback');
    if (isFar) menus.handlers.setCourse('menkar');
    else game.parts.rules.mark(/** @type {any} */ (markFood()));
    run(0.1);
    assert.equal(target().name, name);
    game.leave();
    await game.start({ auto: false });
    run(0.1);
    assert.equal(!!target()?.picked, isFar, name);
    game.leave();
  }
});
