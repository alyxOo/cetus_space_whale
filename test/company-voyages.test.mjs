// What those who swim with you do for you in every voyage, also where no world sleeps, far from everything and in the clouds: whatever the display promises can happen,
// and what they can never do in a sky is not promised there. When they do it stands in company-rules.test.mjs, what it is worth in company.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { begin } from '../src/life/groups.js';
import { game, graze, hands, helpOf, join, putOut, putOver, run, start, state, worldsHere, yousOf } from './beside.mjs';
import { events, hud } from './whole.mjs';

const SKIES = {
  'the solar system': { voyage: 'solar' },
  'an endless sky': { voyage: 'endless', seed: 7 },
  'another one': { voyage: 'endless', seed: 23 },
};
/** the places where you may be with them */
const PLACES = {
  low: () => putOver(worldsHere()[0], 140),
  open: putOut,
  cloud() {
    const { world, flight, view } = game.parts;
    const [{ position, radius }] = world.clouds;
    flight.put(position.clone().add({ x: 0.5 * radius, y: 0, z: 0 }), position);
    view.jump();
  },
};
/** Lets seconds pass and calls now and then. Returns how often they were at it, and where the display was wrong */
function tryOut(species, seconds) {
  const told = { times: 0, wrong: [] };
  for (let t = 0; t < seconds; t += 2) {
    const before = helpOf(species);
    run(0.5, () => (graze(), helpOf(species) === 'on'));
    state.song = 20;
    const now = helpOf(species);
    if (now === 'on') told.times++;
    if (now === 'on' || now !== before)
      run(1.5, () => void graze()); // it is about to change
    else {
      game.parts.company.ask(); // what your call does, at the very moment when the display says that
      const then = helpOf(species);
      if ((now === 'ready') !== (then === 'on')) told.wrong.push(`it says ${now}, and after a call ${then}`);
      run(1.4, () => void graze());
    }
  }
  return told;
}

for (const [name, sky] of Object.entries(SKIES))
  test(`${name}: whoever is ready helps when you call, and whoever rests does not`, async () => {
    const YOUS = ['humpback', 'orca'];
    const worked = new Set();
    for (const you of YOUS) {
      await start(you, sky);
      for (const species of SPECIES_IDS.filter((id) => yousOf(id).includes(you)))
        for (const [place, put] of Object.entries(PLACES)) {
          put();
          run(1);
          const group = join(species);
          state.song = 20;
          const { times, wrong } = tryOut(species, place === 'low' ? 12 : 4);
          assert.deepEqual(wrong, [], `${species}, ${place}`);
          if (times) worked.add(species);
          if (group.mood === 'follow') begin(group, 'travel');
          run(0.5);
        }
    }
    // these worlds are balls without ice, and there narwhals have nothing to do. Whoever only had bad luck so far gets more time
    for (const species of SPECIES_IDS.filter((id) => id !== 'narwhal' && !worked.has(id))) {
      await start(
        YOUS.find((you) => yousOf(species).includes(you)),
        sky,
      );
      let times = 0;
      for (let i = 0; i < 8 && !times; i++) {
        PLACES.low();
        run(1);
        join(species);
        times = tryOut(species, 12).times;
      }
      assert.ok(times, `${species} is good for something here`);
    }
  });

test('nobody promises what cannot happen in this sky: no holes where there is no ice, no waking where nothing sleeps', async () => {
  localStorage.removeItem('cetus2-helps');
  /** somebody comes along with you: what the news say, and what stands beside its name */
  function meet(species) {
    const { life } = game.parts;
    join(species);
    events.length = 0;
    const group = life.groups.find((one) => one.species === species && one.mood === 'follow');
    life.with(); // as the display asks
    group.exchanges = 0;
    game.parts.life.emit?.('join', { group });
    run(1);
    return hud.last.companions.find((one) => one.species === species);
  }
  await start('humpback', { voyage: 'solar' });
  const { company, world } = game.parts;
  assert.equal(meet('narwhal').help, undefined, 'nothing stands beside its name');
  assert.equal(company.canHelp('narwhal'), false);
  world.bodies[3].ice = /** @type {any} */ ({ holes: [] }); // Europa has it in the real game
  assert.equal(company.canHelp('narwhal'), true);
  assert.equal(meet('dolphin').help.words, texts.helps.words('dolphin'));
  assert.match(texts.helps.line('humpback', false, true), /ground lights up/);
  assert.match(texts.helps.line('humpback', false, false), /worlds wake sooner/);
});

test('humpbacks sing without you: a world that sleeps gets half of what it needs from them, the rest is up to you', async () => {
  await start('dolphin');
  const [world] = worldsHere();
  join('humpback');
  state.song = 30;
  const stay = () => putOver(world, 260);
  for (let i = 0; i < 12; i++) run(60, () => (game.parts.flight.altitude > 900 && stay(), world.wake >= 0.5));
  assert.ok(world.wake >= 0.5 && world.wake < 0.52, `${world.wake.toFixed(2)} of it is awake`);
  assert.ok(state.song >= 30, 'it has not cost you anything');
  run(120, () => (game.parts.flight.altitude > 900 && stay(), false));
  assert.ok(world.wake < 0.52, 'and it stays like that');
});

test('where nothing sleeps humpbacks sing to the ground, and it lights up below them', async () => {
  await start('humpback', { voyage: 'solar' });
  const { world } = game.parts;
  let echoes = 0;
  const { echo } = world;
  world.echo = (place, voice) => {
    if (voice.strength > 0.5) echoes++;
    return echo(place, voice);
  };
  run(12);
  assert.equal(echoes, 0, 'nobody is with you');
  join('humpback');
  run(20, () => echoes > 4);
  assert.ok(echoes > 4, 'by themselves');
  // and they sing along as soon as you do
  run(20, () => helpOf('humpback') !== 'on');
  hands.sing = true;
  run(1);
  assert.equal(helpOf('humpback'), 'on');
  hands.sing = false;
});
