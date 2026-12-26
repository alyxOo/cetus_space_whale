// Those who swim with you eat by themselves, see play/company/eating.js: mouths that open where there is food of their taste, a way through a swarm and back to your side,
// and nothing of it is missing for you.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../src/data/species.js';
import { closeness } from '../src/life/steering.js';
import { GUEST } from '../src/world/swarms/singles/group.js';
import { game, graze, hands, join, run, start, state, steerTo } from './beside.mjs';

const menuOf = ({ eats, also = [] }) => [...Object.keys(eats), ...also];
/** a swarm of this kind of food is what lies before you, and all others are of it too */
function serve(kind) {
  const { swarms } = game.parts;
  const food = swarms.list.map((swarm) => swarm.food).find((one) => one?.kind === kind);
  assert.ok(food, `there is ${kind}`);
  for (const swarm of swarms.list) swarm.food = food;
}
/** how many animals of the closest kind are in the water, and how many of them are on their way into the mouth of somebody else */
function count(kind) {
  const { of, crowd } = game.parts.swarms.singlesOf(kind).wild;
  let guests = 0;
  for (let i = 0; i < crowd.n; i++) if (of[i] === GUEST) guests++;
  return { all: crowd.n, guests };
}

// who swims with whom, and what both of them like. Everybody is one of them once
const MEALS = [
  ['humpback', 'humpback', 'krill'],
  ['humpback', 'dolphin', 'herring'],
  ['humpback', 'hammerhead', 'herring'],
  ['bluewhale', 'manta', 'krill'],
  ['manta', 'whaleshark', 'plankton'],
  ['dolphin', 'narwhal', 'squid'],
  ['hammerhead', 'spermwhale', 'squid'],
  ['orca', 'orca', 'herring'],
  ['whaleshark', 'bluewhale', 'krill'],
];
test('whoever swims with you opens its mouth where you eat, and what it likes swims in', async () => {
  for (const [you, who, kind] of MEALS) {
    assert.ok(menuOf(SPECIES[who]).includes(kind), `${who} likes ${kind}`);
    await start(you);
    const group = join(who);
    serve(kind);
    let opened = 0;
    let guests = 0;
    let closest = Infinity;
    run(60, () => {
      graze();
      state.song = Math.min(state.song, 50);
      opened = Math.max(opened, ...group.members.map(({ body }) => body.gape));
      guests = Math.max(guests, count(kind).guests);
      closest = Math.min(closest, ...group.members.map(({ body }) => closeness(game.player, body).gap));
      return opened > 0.3 && guests > 0;
    });
    assert.ok(opened > 0.3, `${who} beside a ${you}: its mouth opens, ${opened.toFixed(2)}`);
    assert.ok(guests > 0, `${who} beside a ${you}: ${kind} swims in`);
    assert.ok(closest > 0, `${who} beside a ${you}: nobody touches you, ${closest.toFixed(2)}`);
  }
});

test('they swim right through a swarm close by and come back to your side', async () => {
  for (const [you, who, kind] of [
    ['humpback', 'dolphin', 'herring'],
    ['bluewhale', 'humpback', 'krill'],
    ['dolphin', 'hammerhead', 'sardines'],
  ]) {
    await start(you);
    const group = join(who);
    serve(kind);
    let isOut = false;
    let closest = Infinity;
    const passes = () => group.task?.shape === 'pass';
    // you are full, and stay close to the food without eating it, so there is time to go for it
    const wait = () => {
      state.song = 100;
      const swarm = game.parts.swarms.nearest(game.player.position);
      if (swarm && swarm.center.distanceTo(game.player.position) > swarm.radius + 90) steerTo(swarm.center);
      else hands.steer = { x: 0.5, y: 0 };
      closest = Math.min(closest, ...group.members.map(({ body }) => closeness(game.player, body).gap));
    };
    run(150, () => (wait(), (isOut = passes())));
    assert.ok(isOut, `${who} beside a ${you} set out`);
    const { place } = group.task;
    const far = ({ center }) => center.distanceTo(place);
    const [goal] = game.parts.swarms.list.filter(({ left }) => left).sort((a, b) => far(a) - far(b));
    let near = Infinity;
    const eaters = new Set();
    run(16, () => {
      wait();
      near = Math.min(near, group.centre.distanceTo(goal.center) / goal.radius);
      for (const member of group.members) if (member.eats > 0) eaters.add(member);
      return !group.task;
    });
    assert.ok(near < 0.6, `${who} beside a ${you}: right through it, ${near.toFixed(2)} radii from its middle`);
    assert.ok(eaters.size > group.members.length / 2, `and most of them eat, ${eaters.size} of ${group.members.length}`);
    assert.equal(group.task, null, 'and they are on their way back');
    run(12, wait);
    assert.equal(group.mood, 'follow');
    const away = group.centre.distanceTo(game.player.position);
    assert.ok(away < 150, `back at your side, ${away.toFixed(0)}`);
    assert.ok(closest > 0, `nobody touches you, ${closest.toFixed(2)}`);
  }
});

test('nothing of it is missing for you', async () => {
  await start('humpback');
  const { swarms } = game.parts;
  join('humpback');
  serve('krill');
  // they eat, and you only look on
  const swarm = swarms.nearest(game.player.position);
  const { left, born } = swarm;
  let guests = 0;
  run(40, () => {
    state.song = 100;
    const { player } = game;
    const far = swarm.center.distanceTo(player.position);
    if (far > swarm.radius + 45) steerTo(swarm.center);
    else hands.steer = { x: 0.4, y: 0 };
    guests = Math.max(guests, count('krill').guests);
    return swarm.born !== born || game.parts.feeding.mouth !== 'closed';
  });
  assert.ok(swarm.born !== born || swarm.left === left || game.parts.feeding.mouth !== 'closed', 'no portion of it is gone');
  run(12, () => void (state.song = 100));
  assert.equal(count('krill').guests, 0, 'and all that they have eaten have grown up again');
});

test('all mouths are shut when you leave', async () => {
  await start('humpback');
  const group = join('humpback');
  serve('krill');
  run(90, () => (graze(), group.members.some(({ eats }) => eats > 0)));
  assert.ok(group.members.some(({ eats }) => eats > 0));
  game.parts.company.forget();
  assert.ok(group.members.every(({ eats }) => eats === 0));
  assert.equal(group.task, null);
});
