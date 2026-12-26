// Every lesson on the display has a moment in which it comes, and something that ends it for good.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { Vector3 } from 'three';
import { advanceClock } from '../src/core/clock.js';
import { store } from '../src/core/store.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { feeling, MANNERS } from '../src/life/social.js';
import { createLessons } from '../src/play/hud/lessons.js';
import { howToWin } from '../src/play/menus/animals.js';
import { watchFriendships } from '../src/play/rules/friendships.js';
import { createLessons as createMoments } from '../src/play/rules/lessons.js';
import { isFriend, logbook, state } from '../src/play/state.js';

const folder = path.join(import.meta.dirname, '../src/play');
const code = fs
  .readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.js') && !file.startsWith('hud')) // the display itself only passes them on
  .map((file) => fs.readFileSync(path.join(folder, file), 'utf8'))
  .join('\n');
const ALL = Object.keys(texts.lessons).sort();

test('every lesson is taught at some moment, and learned by doing it', () => {
  const taught = new Set();
  const hud = /** @type {any} */ ({ teach: (id) => taught.add(id), learned() {}, say() {} });
  const flight = {
    animal: { position: new Vector3(), length: SPECIES.humpback.length, spec: SPECIES.humpback },
    near: null,
    altitude: 5000,
    sea: null,
    touch: { strength: 0, rub: 0 },
  };
  const world = { vents: { list: [] } };
  // the first minutes of a voyage: there is food, half a song and a world that hears it
  const swarms = { nearest: () => ({ food: { kind: 'krill' } }) };
  const company = { isReady: false };
  const { step } = createMoments({ world, flight, hud, swarms, voice: { hearing: {} }, company });
  Object.assign(state, { song: 35, seconds: 0 });
  step();
  assert.ok(!taught.has('roll') && !taught.has('autopilot'), 'everything at once');
  for (; state.seconds < 180; state.seconds++) step();
  // then low over a world that sleeps, over a sea, over ice and close to a geyser, and down to the ground
  assert.ok(!taught.has('dive'));
  let floor = 14; // units above the level of the sea
  const sea = { radius: 3000, wake: 0.4, deep: 100, ice: null, floor: () => floor };
  Object.assign(flight, { near: sea, altitude: 60 });
  step();
  assert.ok(!taught.has('dive'), 'it is frozen');
  sea.wake = 1;
  for (floor of [14, -4]) step();
  assert.ok(!taught.has('dive'), 'there is an island below, and then a puddle');
  floor = -60;
  step();
  assert.ok(taught.has('dive') && !taught.has('ram') && !taught.has('ride') && !taught.has('rub'));
  flight.near = { ...sea, ice: {} };
  const vent = { place: new Vector3(200, 0, 0), power: 0.03, kind: '' };
  world.vents.list.push(vent);
  for (vent.kind of ['volcano', 'sparks', 'whirl']) step();
  assert.ok(!taught.has('ride'), 'it speaks of geysers');
  vent.kind = 'geyser';
  flight.sea = flight.near;
  step();
  assert.ok(!taught.has('ride'), 'it stands up on the ice, and nobody down in the sea sees it');
  flight.sea = null;
  flight.touch.strength = 0.5;
  step();
  // then over a star, first while it sleeps, and at last before one of its loops
  let far = 900;
  const star = { radius: 3000, wake: 0.4, deep: 0, ice: null, loops: { closest: () => ({ far }) } };
  Object.assign(flight, { near: star, altitude: 800 });
  step();
  assert.ok(!taught.has('ring') && !taught.has('hoop'), 'it sleeps');
  star.wake = 1;
  far = 6000;
  step();
  assert.ok(taught.has('ring') && !taught.has('hoop'), 'there is no loop anywhere near');
  far = 900;
  step();
  // others swim with you, but so far there is nothing that they could do
  assert.ok(!taught.has('help'));
  company.isReady = true;
  step();
  // and an animal that listens
  const life = {};
  watchFriendships({ life: { on: (event, listener) => (life[event] = listener) }, hud, audio: {} });
  life.meet({ species: 'orca' });
  advanceClock(5);
  assert.deepEqual([...taught].sort(), ALL);
  // what nobody learns would come again and again
  const learned = [...code.matchAll(/learned\('(\w+)'\)/g)].map(([, id]) => id);
  assert.deepEqual([...new Set(learned)].sort(), ALL);
});

test('only those who would answer you are said to listen. Hunters keep silent, and so does whoever flees from you', () => {
  const taught = [];
  const life = {};
  const hud = /** @type {any} */ ({ teach: (id) => taught.push(id), say() {} });
  watchFriendships({ life: { on: (event, listener) => (life[event] = listener) }, hud, audio: {} });
  for (const you of SPECIES_IDS)
    for (const species of SPECIES_IDS.filter((id) => id !== you)) {
      logbook.animals = {};
      state.species = you;
      taught.length = 0;
      life.meet({ species });
      advanceClock(5);
      const listens = !isFriend(species) && MANNERS[feeling(species, you)].answers;
      assert.deepEqual(taught, listens ? ['talk'] : [], `${you} meets ${species}`);
    }
  state.species = 'humpback';
  logbook.animals = {};
});

test('the menu tells how to win an animal, and whoever never gets an answer from it reads as whom it works', () => {
  logbook.animals = {};
  for (const species of SPECIES_IDS.filter((id) => !isFriend(id))) {
    assert.ok(MANNERS[feeling(species, 'humpback')].answers, `${species} answers a humpback`);
    for (const you of SPECIES_IDS.filter((id) => id !== species)) {
      const line = howToWin(species, you);
      if (MANNERS[feeling(species, you)].answers)
        assert.match(line, /^(Call when it is near|It has no voice, but it feels yours)/, `${you}, ${species}`);
      else assert.match(line, /^It never answers an? [a-z ]+\. Swim as a humpback whale and call it\.$/, `${you}, ${species}`);
    }
  }
  assert.equal(howToWin('orca', 'dolphin'), 'It never answers a bottlenose dolphin. Swim as a humpback whale and call it.');
  logbook.animals.manta = 1;
  assert.match(howToWin('manta', 'orca'), /^It never answers an orca/, 'also when it has answered somebody else');
  logbook.animals = {};
});

/** the line on the display, without a page */
function openDisplay() {
  const classes = new Set(['away']);
  const lesson = {
    style: { setProperty() {} },
    textContent: '',
    replaceChildren: (...words) => (lesson.textContent = words.join('')),
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
  };
  const range = { selectNodeContents() {}, getBoundingClientRect: () => ({ width: 200 }) };
  const page = { body: { dataset: { device: 'touch' } }, getElementById: () => lesson, createRange: () => range };
  Object.assign(globalThis, { document: page, getComputedStyle: () => ({ paddingLeft: '20px', paddingRight: '20px' }) });
  const lessons = createLessons({ announce() {}, isBusy: () => false });
  const shows = () => (classes.has('away') ? '' : lesson.textContent);
  const wait = (seconds) => {
    for (let i = 0; i < seconds * 10; i++) lessons.update(0.1);
  };
  return { lessons, shows, wait };
}

test('what the autopilot does teaches nobody anything, what you do yourself does', () => {
  const { lessons, shows, wait } = openDisplay();
  state.auto = true;
  for (const id of ['call', 'sing', 'roll', 'feed', 'talk']) lessons.learned(id);
  lessons.learned('look'); // the camera is turned by hand, also while it swims by itself
  assert.deepEqual(store.get('lessons'), ['look']);
  state.auto = false;
  for (const id of ['look', 'call']) lessons.teach(id);
  wait(1);
  assert.equal(shows(), 'Tap Sing to call');
  lessons.learned('call');
  wait(2);
  assert.equal(shows(), '');
  lessons.teach('call');
  wait(2);
  assert.equal(shows(), '', 'never again');
});

test('whoever is hungry reads what is there to eat, and how this animal does it', () => {
  for (const { feeding, eats, name } of Object.values(SPECIES))
    for (const food of Object.keys(eats)) {
      const { lessons, shows, wait } = openDisplay();
      lessons.teach('feed', { way: feeding, food });
      wait(1);
      assert.match(shows(), new RegExp(`^Swim .* the ${texts.food[food]}\\. You.+`, 'i'), `${name}, ${food}`);
    }
});

test('the lesson about eating speaks of the food that is there now, and only to the animal that you are now', () => {
  const { lessons, shows, wait } = openDisplay();
  lessons.teach('steer');
  wait(1);
  lessons.teach('feed', { way: 'lunge', food: 'krill' });
  lessons.teach('feed', { way: 'lunge', food: 'herring' }); // it has swum on while the other lesson was there
  lessons.learned('steer');
  wait(2);
  assert.match(shows(), /into the herring/);
  lessons.teach('feed', { way: 'lunge', food: 'krill' });
  assert.match(shows(), /into the krill/, 'and this one is closer by now');
  lessons.teach('talk'); // somebody listens to a humpback
  state.species = 'orca';
  wait(1);
  assert.equal(shows(), '', 'an orca has no use for either of them');
  lessons.teach('feed', { way: 'snap', food: 'salmon' });
  wait(1);
  assert.match(shows(), /after the salmon/);
  state.species = 'humpback';
});

test('a lesson that has waited too long is not shown any more: whom it was about has gone', () => {
  const { lessons, shows, wait } = openDisplay();
  lessons.teach('fast');
  wait(1);
  const first = shows();
  assert.ok(first);
  lessons.teach('talk'); // somebody listens, but another lesson is still there
  wait(20);
  assert.equal(shows(), first);
  wait(10);
  assert.equal(shows(), '', 'by now it is far away');
  lessons.teach('talk');
  wait(1);
  assert.ok(shows(), 'the next one is right beside you');
  // what is asked for again and again while the moment lasts is not forgotten
  lessons.learned('talk');
  lessons.teach('roll');
  wait(2);
  for (let i = 0; i < 40; i++) {
    lessons.teach('autopilot');
    wait(1);
  }
  assert.match(shows(), /by itself/);
});
