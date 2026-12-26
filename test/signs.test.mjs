// The signs in the picture belong to the place where you are. After a jump nothing points back to where you were. The whole game is played here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { now } from '../src/core/clock.js';
import { createRandom } from '../src/core/random.js';
import { HELPS } from '../src/data/helps.js';
import { erupt } from '../src/world/vents/vent.js';
import { brisk, call, game, hands, join, placeOf, run, start, state, steerAway, steerTo } from './beside.mjs';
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

test('the sign to a geyser counts down to the eruption that it tells of, and not to the one after it', async () => {
  await start('humpback');
  join('spermwhale');
  const { swarms, world } = game.parts;
  bringGeyser();
  const vent = world.vents.list.at(-1);
  vent.next = now() + 3;
  const signs = new Set();
  for (const swarm of swarms.list) swarm.left = 0; // the food would come first
  call();
  run(5, () => {
    if (now() >= vent.next) erupt(vent, now(), createRandom(1));
    if (target()?.isFound) signs.add(target().name);
  });
  assert.deepEqual([...signs], ['Geyser, erupts in 2 s', 'Geyser, erupts in 1 s', 'Geyser']);
});

test('the sign to the floor of the sea stays straight below you, and where a coast begins it stays behind', async () => {
  for (const you of ['dolphin', 'humpback', 'bluewhale']) {
    await start(you);
    const near = placeOf('diphda');
    const upAt = (place) => place.clone().sub(near.position).normalize();
    let shore = Infinity; // of the way round the world, from here on there is land
    const from = upAt(game.player.position);
    const isSea = (place) => upAt(place).angleTo(from) < shore;
    const floor = (place) => (isSea(place) ? -400 : 20);
    Object.assign(near, { wake: 1, awake: true, deep: 400, floor, exactFloor: floor });
    join('spermwhale');
    for (const swarm of game.parts.swarms.list) swarm.left = 0;
    call();
    const height = () => game.player.position.distanceTo(near.position) - near.radius;
    let shown = 0;
    const look = () => {
      if (!target()?.isFound) return;
      shown++;
      assert.equal(target().name, 'Floor of the sea');
      const { position } = game.parts.company.sign;
      const aside = upAt(position).angleTo(upAt(game.player.position)) * near.radius;
      const step = game.parts.flight.speed / 30; // of the picture before
      if (isSea(game.player.position)) assert.ok(aside < 1 + step, `${you}: ${aside.toFixed(1)} units beside you`);
      else assert.ok(isSea(position), 'there is still water where it points to');
      const deep = height() + 400 - 16 * brisk(); // a place counts as reached a little above it
      if (shore === Infinity)
        assert.ok(Math.abs(target().distance - deep) < 5 + step, `${you}: ${target().distance.toFixed(0)}, not ${deep.toFixed(0)}`);
    };
    run(3, look);
    shore = upAt(game.player.position).angleTo(from) + 60 / near.radius;
    run(3, look);
    assert.ok(shown > 100, `${you}: ${shown} pictures with the sign`);
    assert.ok(!isSea(game.player.position), 'you are over land by now');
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
