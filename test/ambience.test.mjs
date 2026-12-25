// What the places around you do to the music and the sounds: who joins the band, which mood it is in, what a world sounds like when you are close, and
// when a whale breathes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { advanceClock } from './bodies.mjs'; // the modules that need a picture get one of cardboard
import { texts } from '../src/data/texts.js';
import { VOYAGES } from '../src/data/voyages.js';
import { loadVoyage } from '../src/play/state.js';
import { createSoundCard } from './soundcard.mjs';
import { worldOf } from './standins.mjs';

const { createAmbience } = await import('../src/play/ambience.js');
const { createHappenings } = await import('../src/play/happenings.js');
const { createVoice } = await import('../src/play/rules/voice.js');
const { createArrivals } = await import('../src/play/rules/arrivals.js');
const { createProgress } = await import('../src/play/rules/progress.js');

const nothing = new Proxy({}, { get: () => () => {} });

/** a voyage in which nobody sleeps, and you as a point that can be anywhere at once */
function visit(id) {
  loadVoyage(id);
  const world = worldOf(VOYAGES[id]);
  for (const body of world.bodies) Object.assign(body, { sleeps: false, facts: [] });
  const flight = { animal: { position: new Vector3() }, near: null, altitude: Infinity, fast: 0, room: 0 };
  const goTo = (where, altitude) => {
    const near = world.bodies.find((body) => body.id === where);
    flight.animal.position.copy(near.position).add(new Vector3(0, near.radius + altitude, 0));
    Object.assign(flight, { near, altitude });
  };
  return { world, flight, goTo };
}

test('in the solar system the band grows with every planet that you visit, although nobody has to be woken there', () => {
  const { world, flight, goTo } = visit('solar');
  const joined = [];
  const audio = { layers: (count) => joined.push(count), discover() {} };
  const progress = createProgress({ world, onFinale() {} });
  const arrivals = createArrivals({ flight, phenomena: { list: [] }, audio, hud: nothing, progress, course: nothing });
  for (const id of ['earth', 'moon', 'mars', 'earth', 'jupiter']) {
    goTo(id, 100);
    arrivals.step();
  }
  assert.deepEqual(joined, [1, 1, 2, 3], 'a moon does not belong to the story, and nobody counts twice');
});

test('whoever is in the sea of a world, or in the clouds of a giant, reads nothing about what can only be seen above it', () => {
  const { world, flight, goTo } = visit('solar');
  goTo('jupiter', -200);
  const said = [];
  const hud = { say: (text) => said.push(text), arrive: (name) => said.push(name) };
  let tell = null;
  const shower = {
    id: 'solarMeteors',
    name: 'A meteor shower',
    position: flight.animal.position,
    radius: 6000,
    todo: 'Swim along with the streaks',
    facts: [],
  };
  const phenomena = { list: [shower], on: (handle) => (tell = handle) };
  createAmbience({ world, phenomena, flight, audio: nothing, hud });
  const progress = createProgress({ world, onFinale() {} });
  const arrivals = createArrivals({ flight, phenomena, audio: nothing, hud, progress, course: nothing });
  const begin = () => {
    said.length = 0;
    tell('meteors', { phenomenon: shower });
    arrivals.step();
    return said;
  };
  flight.sea = flight.near;
  assert.deepEqual(begin(), ['Jupiter']);
  flight.sea = null;
  assert.deepEqual(begin(), [texts.news.meteors, 'A meteor shower']);
});

test('worlds of ice crack, giants blow and the Sun boils, also those that are painted from photographs', () => {
  const { world, flight, goTo } = visit('solar');
  const near = [];
  const audio = { near: (kind, closeness) => near.push([kind, closeness]), mood() {} };
  const ambience = createAmbience({ world, phenomena: {}, flight, audio, hud: nothing });
  const soundOf = (id) => {
    near.length = 0;
    goTo(id, 100);
    ambience.update(1 / 60, 'play');
    for (const [, closeness] of near) assert.ok(closeness > 0.8 && closeness <= 1, `${id}: ${closeness}`);
    return near.map(([kind]) => kind).join();
  };
  // "There is a sea under the ice. Listen closely", says the line about Europa
  for (const id of ['europa', 'enceladus', 'triton', 'pluto']) assert.equal(soundOf(id), 'ice', id);
  for (const id of ['jupiter', 'saturn', 'uranus', 'neptune']) assert.equal(soundOf(id), 'wind', id);
  assert.equal(soundOf('sun'), 'star');
  for (const id of ['earth', 'mars', 'io', 'titan']) assert.equal(soundOf(id), '', id);
});

test('a voyage begins with a mood of its own and not with the finale of the last one, later on no mood is shorter than six seconds', () => {
  const { world, flight, goTo } = visit('solar');
  const moods = [];
  const audio = { near() {}, mood: (name) => moods.push(name) };
  const ambience = createAmbience({ world, phenomena: {}, flight, audio, hud: nothing });
  goTo('earth', 100);
  ambience.update(1 / 60, 'title');
  assert.deepEqual(moods, ['near']);
  goTo('earth', 1e5);
  for (let t = 0; t < 5.9; t += 1 / 60) ambience.update(1 / 60, 'play');
  assert.deepEqual(moods, ['near'], 'too early');
  for (let t = 0; t < 0.2; t += 1 / 60) ambience.update(1 / 60, 'play');
  assert.deepEqual(moods, ['near', 'drift']);
});

test('nobody sings on from before when the same voyage begins anew', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const card = createSoundCard();
  globalThis.window = /** @type {any} */ ({
    AudioContext: function AudioContext() {
      return card;
    },
  });
  const { audio } = await import('../src/audio/audio.js');
  /** lets seconds pass, and counts the parts of a song that begin meanwhile. Nobody else plays a painted sound here */
  const listen = (seconds) => {
    const before = card.sources.length;
    for (let s = 0; s < seconds; s += 0.04) {
      card.currentTime += 0.04;
      t.mock.timers.tick(40);
    }
    return card.sources.slice(before).filter(({ buffer, loop }) => buffer && !loop).length;
  };
  audio.start();
  audio.piece('cetus', 1);
  audio.voice('humpback', 'song', { seed: 3, distance: 40 });
  assert.ok(listen(4) >= 2, 'it sings');
  audio.piece('cetus', 1); // loaded once more
  assert.equal(listen(8), 0, 'it is not here any more');
});

test('three breaths, the later ones softer, and none of them in the middle of a song, in a cloud, with an open mouth or on its back', () => {
  const heard = [];
  const rules = { voice: false };
  const flight = { under: false };
  const whale = { species: 'humpback', spec: { blowholes: 2 }, gape: 0, turned: 0 };
  const { breathe } = createHappenings({
    trip: () => ({ rules, flight }),
    player: () => whale,
    effects: nothing,
    trails: nothing,
    audio: { blow: (species, { strength }) => heard.push(strength) },
    hud: nothing,
  });
  breathe(60, false);
  for (let i = 0; i < 3; i++) advanceClock(2.7);
  assert.deepEqual(heard, [1, 0.7, 0.7]);
  for (const [thing, key, usual, now] of [
    [rules, 'voice', false, true],
    [flight, 'under', false, true],
    [whale, 'gape', 0, 0.5],
    [whale, 'turned', 0, Math.PI],
  ]) {
    heard.length = 0;
    breathe(60, false);
    thing[key] = now;
    for (let i = 0; i < 3; i++) advanceClock(2.7);
    breathe(60, false);
    assert.deepEqual(heard, [1], `it breathes on although ${key} is ${now}`);
    thing[key] = usual;
  }
});

test('your voice rises as you climb, also below a world, and nobody stops a song that has not begun', () => {
  const asked = [];
  const audio = {
    ...{ singStart: () => asked.push('start'), singStop: () => asked.push('stop'), singMove: (pitch) => asked.push(pitch) },
    chimes() {},
  };
  const [forward, up, position, mouth] = Array.from({ length: 4 }, () => new Vector3(0, -1, 0));
  const animal = { species: 'orca', seed: 1, spec: { voice: 'nose', view: 1 }, gape: 0, voice: 0, forward, position, mouth };
  const flight = { animal, up, speed: 0 }; // you are below the world, so up is where everybody else has down
  const feeding = { hunter: { open: 0 } };
  const voice = createVoice({
    world: { bodies: [], echo: () => [] },
    flight,
    feeding,
    effects: nothing,
    audio,
    life: nothing,
    hud: nothing,
    onAwake() {},
  });
  for (const wanted of [false, undefined, false]) voice.step(1 / 60, wanted);
  assert.deepEqual(asked, []);
  voice.step(1 / 60, true);
  voice.step(1 / 60, false);
  voice.step(1 / 60, undefined);
  voice.silence();
  assert.deepEqual(asked, ['start', 1, 'stop']);
  voice.step(1, true);
  assert.ok(animal.voice > 0.9);
  voice.silence();
  assert.deepEqual([asked.at(-1), animal.voice], ['stop', 0]);
});
