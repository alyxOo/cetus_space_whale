// Those who swim with you do something for you, see play/company.js. The whole game is played here with its real flight, swarms, animals and rules, now alone and now
// with one of them at your side, as a small, a middle and a large animal, and what is different is measured. Narwhals need real ice, see company-ice.test.mjs. When it
// begins and ends, and what is said about it, stands in company-rules.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { HELPS } from '../src/data/helps.js';
import { SPECIES } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { closeness } from '../src/life/steering.js';
import {
  brisk,
  call,
  faceFood,
  game,
  hands,
  helpOf,
  join,
  logbook,
  placeOf,
  putOver,
  run,
  start,
  state,
  steerAway,
  steerTo,
  swarmOf,
  yousOf,
} from './beside.mjs';
import { events, hud } from './whole.mjs';

const way = new Vector3();
const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;

/* ---------- what each of them is worth ---------- */

/** percent of a song that one swarm brings, at most twenty seconds of it. helper: who works at it */
async function feast(you, helper) {
  await start(you);
  let swarm = faceFood();
  state.song = 0;
  if (helper) {
    const group = join(helper);
    call();
    run(0.2);
    swarm = swarmOf(group);
  }
  const { born } = swarm;
  run(20, () => (steerTo(swarm.center), swarm.born !== born || !swarm.left));
  hands.steer = { x: 0, y: 1 };
  run(5); // it is still being swallowed
  return state.song;
}
const several = async (times, measure) => {
  const all = [];
  for (let i = 0; i < times; i++) all.push(await measure());
  return mean(all);
};

for (const helper of ['dolphin', 'orca'])
  test(`${helper}: every swarm fills you by about half as much again, whatever your size`, async () => {
    for (const you of yousOf(helper)) {
      const alone = await several(5, () => feast(you, null));
      const helped = await several(5, () => feast(you, helper));
      const more = helped / alone;
      assert.ok(more > 1.2 && more < 2.8, `${you}: ${alone.toFixed(0)}% alone and ${helped.toFixed(0)}% with them`);
    }
  });

test('dolphins drive a swarm into a ball, and it gets loose again when they are through', async () => {
  await start('humpback');
  faceFood(330);
  const group = join('dolphin');
  call();
  run(0.2);
  const swarm = swarmOf(group);
  const { radius: wide, born } = swarm;
  hands.steer = { x: 0.6, y: 0.3 }; // you only look on
  const seconds = run(14, () => swarm.radius < 0.7 * wide); // some of them have a longer way
  assert.ok(swarm.radius < 0.7 * wide, `${(swarm.radius / wide).toFixed(2)} of its width after ${seconds.toFixed(0)} s`);
  run(HELPS.dolphin.lasts + 6);
  if (swarm.born === born) assert.ok(swarm.radius > 0.9 * wide, 'it is as wide as before');
});

test('orcas stun a swarm: for some seconds nothing in it flees or swims on, and then it does again', async () => {
  await start('orca');
  faceFood(330);
  const group = join('orca');
  call();
  run(0.2);
  const swarm = swarmOf(group);
  let stunned = 0;
  run(HELPS.orca.lasts + 2, () => ((hands.steer = { x: 0.6, y: 0.3 }), void (stunned += swarm.helped.stunnedFor > 0 ? 1 / 30 : 0)));
  assert.ok(stunned > 7, `for ${stunned.toFixed(1)} seconds`);
  run(5);
  assert.equal(swarm.helped.stunnedFor > 0, false);
});

test('humpback: a world wakes about 1.5 times as fast, and takes as much less of your song', async () => {
  /** seconds until the world is awake, and percent of a song that it took */
  async function wake(you, helper) {
    await start(you);
    const world = placeOf('diphda');
    if (helper) join(helper);
    run(8); // they do not begin in the moment they have come
    state.song = 100;
    hands.sing = true;
    const { flight } = game.parts;
    const seconds = run(60, () => {
      // round and round close by, or it would swim out of earshot
      hands.steer =
        flight.altitude > 420 * brisk() ? flight.toward(way.subVectors(world.position, game.player.position).normalize()) : { x: 0, y: 0 };
      return world.awake;
    });
    hands.sing = false;
    assert.ok(world.awake, `${you} wakes it`);
    return { seconds, percent: 100 - state.song };
  }
  for (const you of yousOf('humpback')) {
    const [alone, helped] = [await wake(you, null), await wake(you, 'humpback')];
    for (const what of ['seconds', 'percent']) {
      const share = alone[what] / helped[what];
      assert.ok(share > 1.3 && share < 1.7, `${you}, ${what}: ${alone[what].toFixed(1)} and ${helped[what].toFixed(1)}`);
    }
  }
});

test('humpbacks sing without you when you call, and that costs you nothing', async () => {
  await start('dolphin');
  const world = placeOf('diphda');
  join('humpback');
  state.song = 30;
  run(1.5);
  assert.equal(world.wake, 0, 'not by themselves');
  call();
  run(HELPS.humpback.lasts + 1);
  assert.ok(world.wake > 0.04 && world.wake < 0.5, `${world.wake.toFixed(2)} of it is awake`);
  assert.ok(state.song >= 30);
});

test('blue whale: a place that you do not know yet answers, the display points there, and the logbook and the chart know it', async () => {
  for (const you of yousOf('bluewhale')) {
    await start(you, { isOut: true });
    run(12);
    assert.equal(state.heard.size, 0, 'nobody answers when you are alone');
    join('bluewhale');
    events.length = 0;
    call();
    run(0.2);
    assert.equal(helpOf('bluewhale'), 'on');
    run(HELPS.bluewhale.lasts, () => state.heard.size);
    const [id] = state.heard;
    assert.ok(id && state.heard.size === 1, you);
    const { name } = placeOf(id);
    assert.ok(!state.visited.has(id) && !(id in logbook.phenomena), 'it is news');
    run(0.1);
    assert.deepEqual([hud.last.target.isFound, hud.last.target.name], [true, name]);
    assert.ok(events.some(([what, text]) => what === 'say' && text === texts.news.answered(name)));
    // the next one is another one
    run(HELPS.bluewhale.lasts + HELPS.bluewhale.rests);
    call();
    run(HELPS.bluewhale.lasts, () => state.heard.size === 2);
    assert.equal(state.heard.size, 2);
  }
});

test('sperm whale: the display points to the fullest swarm around, as long as it is news', async () => {
  for (const you of yousOf('spermwhale')) {
    await start(you);
    run(4);
    assert.ok(!hud.last.target?.isFound);
    join('spermwhale');
    call();
    run(1.5);
    const { target } = hud.last;
    assert.ok(target?.isFound, you);
    assert.match(target.name, /^Plenty of [a-zA-Z ]+$/);
    const { swarms } = game.parts;
    const food = swarms.list.filter(({ center }) => Math.abs(center.distanceTo(game.player.position) - target.distance) < 60);
    assert.ok(
      food.some(({ left, full }) => left > 0.5 * full),
      'there it really is',
    );
    // somebody has eaten it up meanwhile
    const { company } = game.parts;
    const shown = swarms.list.find(({ center }) => center === company.sign.position);
    shown.left = 0;
    run(0.1);
    assert.notEqual(company.sign?.position, shown.center, 'nobody is sent there any more');
    run(HELPS.spermwhale.lasts + 4);
    assert.ok(!hud.last.target?.isFound, 'and then the display shows the way as before');
  }
});

test('whale shark: a small swarm of your food gathers on your way, early enough to see it', async () => {
  for (const you of yousOf('whaleshark')) {
    await start(you);
    const { swarms, flight } = game.parts;
    const group = join('whaleshark');
    run(90, () => helpOf('whaleshark') === 'ready'); // it may be at it by itself
    putOver(placeOf('diphda'), 220); // the nose along the ground
    run(0.1);
    const from = game.player.position.clone();
    const ahead = game.player.forward.clone();
    call();
    run(0.2);
    const { place } = group.task;
    let fresh = null;
    run(6, () => (fresh = swarms.list.find(({ center, left }) => left && center.distanceTo(place) < 0.1)));
    assert.ok(fresh, `${you}: none in six seconds`);
    run(0.1);
    assert.match(hud.last.target.name, /^More [a-zA-Z ]+$/, 'and the display points there');
    assert.ok(way.subVectors(fresh.center, from).normalize().dot(ahead) > 0.8, 'it lies ahead');
    const left = fresh.center.distanceTo(game.player.position);
    assert.ok(left > 0.8 * flight.speed, `you see it before you are there, ${left.toFixed(0)} units ahead`);
    assert.ok(fresh.left > 15 && fresh.left < 32, `${fresh.left} portions`);
    assert.ok(Object.keys(SPECIES[you].eats).includes(fresh.food.kind), fresh.food.kind);
    // and you get it by just swimming on
    const { eaten } = game.parts.feeding;
    run(14, () => (steerTo(fresh.center), game.parts.feeding.eaten > eaten + 2));
    assert.ok(game.parts.feeding.eaten > eaten, `${you} eats from it`);
    assert.ok(flight.speed > 5, 'nobody has stopped you');
  }
});

/** the direction from a world in which there is nothing for the longest way */
function emptiest({ position }, far) {
  const { world, phenomena } = game.parts;
  const all = [...world.bodies, ...world.clouds, ...phenomena.list].filter((one) => one.position !== position);
  let best = { room: 0, out: null };
  for (let i = 0; i < 300; i++) {
    const out = new Vector3(Math.sin(i * 7.1), 0.6 * Math.sin(i * 3.7), Math.cos(i * 5.3)).normalize();
    const roomAt = (k) =>
      Math.min(
        ...all.map(
          (one) =>
            way
              .copy(out)
              .multiplyScalar(far * k)
              .add(position)
              .distanceTo(one.position) - one.radius,
        ),
      );
    const room = Math.min(...[0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map(roomAt));
    if (room > best.room) best = { room, out };
  }
  return best.out;
}
/** seconds for a long way out into the open at full speed */
async function journey(you, helper, step) {
  await start(you);
  const here = placeOf('diphda');
  const far = 60000;
  const out = emptiest(here, far);
  putOver(here, 400, out);
  if (helper) join(helper);
  hands.steer = { x: 0.8, y: 0 };
  run(8); // they do not begin in the moment they have come
  hands.fast = true;
  const goal = here.position.clone().addScaledVector(out, 2 * far);
  return run(200, () => (steerTo(goal), game.player.position.distanceTo(here.position) > far), step);
}
test('hammerhead: a journey through open space goes clearly faster, and your call asks for a push', async () => {
  for (const you of yousOf('hammerhead')) {
    const [alone, helped] = [await journey(you, null), await journey(you, 'hammerhead')];
    assert.ok(alone / helped > 1.2 && alone / helped < 1.7, `${you}: ${alone.toFixed(1)} and ${helped.toFixed(1)} seconds`);
    await start(you, { isOut: true });
    join('hammerhead');
    run(3);
    const { flight } = game.parts;
    const slow = flight.speed / flight.room; // speed grows with the room around you
    call();
    run(0.8);
    assert.ok(flight.speed / flight.room > slow * 1.1, `${you}: no push`);
    // close to a world they are of no use, and you are as slow as ever
    putOver(placeOf('diphda'), 220);
    run(6);
    assert.equal(game.parts.company.now.stream, 0);
  }
});

/** Eats from a swarm until it is no longer full, and lets mantas work there. Returns how many portions have come back */
async function regrow(you, helper, step) {
  await start(you);
  const swarm = faceFood();
  const { born } = swarm;
  run(40, () => (steerTo(swarm.center), swarm.born !== born || swarm.left < 45), step);
  steerAway(swarm.center);
  run(1.5, () => false, step); // what is on its way is still eaten
  const group = helper && join(helper);
  steerAway(swarm.center);
  if (helper) call();
  run(0.1, () => false, step);
  const one = helper ? swarmOf(group) : swarm;
  const [first, { left }] = [one.born, one];
  if (!left) return regrow(you, helper, step); // all of it in one gulp
  let most = left;
  run(HELPS.manta.lasts, () => void (most = one.born === first ? Math.max(most, one.left) : most), step);
  return most - left;
}
test('manta: what you have left of a swarm comes together again', async () => {
  for (const you of ['dolphin', 'spermwhale', 'whaleshark']) {
    assert.equal(await regrow(you, null), 0, 'nothing comes back by itself');
    const back = (await regrow(you, 'manta')) || (await regrow(you, 'manta')); // now and then the call comes a moment too early
    assert.ok(back >= 15 && back <= 64 * HELPS.manta.portions + 1, `${you}: ${back} portions`);
  }
});
test('mantas also bring back a swarm that you have eaten up, in the place where it was', async () => {
  await start('bluewhale');
  const swarm = faceFood();
  const place = swarm.center.clone();
  const { born } = swarm;
  run(12, () => (steerTo(place), swarm.born !== born || !swarm.left));
  const group = join('manta');
  call();
  run(0.1);
  assert.ok(group.task, 'there is something to do');
  run(5);
  const back = swarmOf(group);
  assert.ok(back.left > 20, `${back.left} portions`);
});

test('it is the same at 30 and at 144 pictures a second', async () => {
  const [slow, fast] = [1 / 30, 1 / 144];
  const ways = [await journey('humpback', 'hammerhead', slow), await journey('humpback', 'hammerhead', fast)];
  assert.ok(Math.abs(ways[0] / ways[1] - 1) < 0.06, `${ways.map((n) => n.toFixed(1))} seconds`);
  const backs = [await regrow('spermwhale', 'manta', slow), await regrow('spermwhale', 'manta', fast)];
  assert.ok(
    backs.every((n) => n > 15),
    `${backs} portions`,
  );
  const shares = [];
  for (const step of [slow, fast]) {
    await start('humpback');
    const world = placeOf('diphda');
    join('humpback');
    call();
    run(6, () => false, step);
    shares.push(world.wake);
  }
  assert.ok(Math.abs(shares[0] - shares[1]) < 0.15 * shares[0], `${shares.map((n) => n.toFixed(3))} of a world`);
});

/* ---------- never in your way ---------- */

test('nobody who works for you swims through you, stops you or takes the helm', async () => {
  for (const species of ['dolphin', 'orca', 'whaleshark', 'manta', 'hammerhead'])
    for (const you of yousOf(species)) {
      await start(you, { isOut: species === 'hammerhead' });
      if (species !== 'hammerhead') faceFood();
      const group = join(species);
      run(1.5);
      call();
      let deepest = Infinity;
      let slowest = Infinity;
      hands.steer = { x: 0, y: 0 };
      run(HELPS[species].lasts + 3, () => {
        if (group.task) steerTo(group.task.place);
        const gap = Math.min(...group.members.map(({ body }) => closeness(game.player, body).gap));
        if (group.task) deepest = Math.min(deepest, gap); // afterwards they swim beside you as ever
        slowest = Math.min(slowest, game.parts.flight.speed / brisk());
      });
      assert.ok(
        deepest > -0.12 * group.L - 0.06 * game.player.length,
        `${species} and ${you}: ${deepest.toFixed(1)} units, they are ${group.L} long`,
      );
      assert.ok(slowest > 8, `${species} and ${you}: ${slowest.toFixed(0)} units a second`);
    }
});
