// What one hears of the game with the usual volumes, worked out sample by sample by test/ear.mjs, and how loud the sounds of the world around you are next
// to the band.
import { mock } from 'node:test';
import { LIST } from '../lab/audio-list.js';
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { createEarCard, loudest, onPhone } from './ear.mjs';

mock.timers.enable({ apis: ['setTimeout'] }); // sounds tidy up after themselves with timers, which nobody has to wait for here

/** LUFS: the loudest moment of the band while you travel. The first test in test/loudness.test.mjs fails when the music gets louder or softer than that */
export const BAND = -16.4;
/** LU above the band, for each kind of sound. A great moment may stand out a little, and so may many at once. What goes on and on must not cover the music */
const ABOVE = { great: 2, crowd: 2, moment: 0, lasts: -6 };
/** LU. So much softer may a sound be on the small loudspeaker of a phone. Rumbles that have nothing but the lowest tones cannot be heard there at all */
const LOST = 12;

/** @returns {Float32Array[]} left and right. steps: [seconds, (desk) => what happens] */
export function hear(seconds, steps, { withBand = false } = {}) {
  const card = createEarCard();
  const engine = createEngine(card);
  const music = createMusic(engine, 'cetus', { seed: 1 });
  engine.setEcho(music.sixteenth * 3);
  if (withBand) {
    music.layers(6, true);
    music.mood('travel');
  } else {
    music.schedule(1);
    music.stop(0.01);
  }
  const desk = { card, engine, music, sounds: createSounds(engine, () => music), voices: createVoices(engine) };
  return card.play(
    seconds,
    steps.map(([at, act]) => [at, () => act(desk)]),
  );
}

/** how loud the band is in its loudest moment while you travel */
export function bandLoudness() {
  const beats = Array.from({ length: 300 }, (_, i) => [0.02 + i * 0.04, ({ card, music }) => music.schedule(card.currentTime + 0.22)]);
  return loudest(hear(12, beats, { withBand: true }));
}

/** @type {Map<string, { loud: number, small: number }>} */
const known = new Map();
/** how loud a sound of the list is, and how loud on a phone. Each is worked out only once */
function loudnessOf({ name, seconds, steps }) {
  if (!known.has(name)) {
    const sides = hear(seconds, steps);
    known.set(name, { loud: loudest(sides), small: loudest(onPhone(sides)) });
  }
  return known.get(name);
}
const listOf = (kinds) => LIST.filter(({ kind }) => kinds.includes(kind));

/** all sounds of these kinds that are louder than they may be, and by how much */
export const tooLoud = (kinds) =>
  listOf(kinds)
    .map((sound) => ({ name: sound.name, more: loudnessOf(sound).loud - BAND - ABOVE[sound.kind] }))
    .filter(({ more }) => more > 0)
    .map(({ name, more }) => `${name}: ${more.toFixed(1)} LU too loud`);
/** and all of which too little is left on a phone */
export const tooDeep = (kinds) =>
  listOf(kinds)
    .map((sound) => ({ name: sound.name, lost: loudnessOf(sound).loud - loudnessOf(sound).small }))
    .filter(({ lost }) => lost > LOST)
    .map(({ name, lost }) => `${name}: ${lost.toFixed(1)} LU softer on a phone`);
