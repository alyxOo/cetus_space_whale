// How loud the world around you may be: the band at its usual volume is the yardstick, and nothing may stand out far above it. What lasts is in
// test/loudness-lasting.test.mjs. lab/audio-loudness.js measures the same list with the sound card of a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIST } from '../lab/audio-list.js';
import { createEngine } from '../src/audio/engine.js';
import { createSounds } from '../src/audio/sounds.js';
import { loudest, onPhone } from './ear.mjs';
import { BAND, bandLoudness, hear, tooDeep, tooLoud } from './hear.mjs';
import { createSoundCard } from './soundcard.mjs';

const heard = (act, seconds = 1.2) => loudest(hear(seconds, [[0.1, act]]));
/** a steady tone through one part of the desk */
const tone = (part, level) => heard(({ engine }) => engine.swing(440, engine.gain(level, engine.out[part].clear)), 1);

test('the yardstick is as long as it was: the band is as loud as when the limits were found', () => {
  const band = bandLoudness();
  assert.ok(Math.abs(band - BAND) < 0.5, `${band.toFixed(2)} LUFS`);
});

test('everything that the desk can make a sound of is in the list, also what is new', () => {
  const asked = new Set();
  const notes = new Proxy({}, { get: (_, name) => () => void asked.add(name) });
  for (const { steps } of LIST) for (const [, act] of steps) act({ sounds: notes, voices: notes, music: notes, engine: notes });
  const all = Object.keys(createSounds(createEngine(createSoundCard()), () => null));
  assert.deepEqual(
    all.filter((name) => !asked.has(name)),
    [],
  );
});

test('nothing that you hear around you is much louder than the band, also when many things happen at once', () => {
  assert.deepEqual(tooLoud(['great', 'crowd', 'moment']), []);
});

test('a phone plays something of every sound, also of thunder and of the hardest landing, and thunder goes on rolling there', () => {
  assert.deepEqual(tooDeep(['great', 'crowd', 'moment']), []);
  const thunder = hear(4, [[0.1, ({ sounds }) => sounds.thunder(0.74)]]);
  const [whole, small] = [thunder, onPhone(thunder)].map((sides) => loudest(sides, 44100, { from: 1 }));
  assert.ok(whole - small < 10, `${(whole - small).toFixed(1)} LU softer on a phone`);
});

test('many sounds at once are held back, one that is soft stays as it is, and the music and the animals pass untouched', () => {
  for (const level of [0.01, 0.1, 0.2]) assert.ok(Math.abs(tone('effects', level) - tone('voices', level)) < 0.1, `a tone of ${level}`);
  assert.ok(tone('effects', 0.9) < tone('voices', 0.9) - 1.5, 'what is loud is held back');
});

test('hard and soft, near and far still differ, and a small animal still sounds brighter than a large one', () => {
  const differs = (what, more, less, least) => {
    const by = heard(more) - heard(less);
    assert.ok(by > least, `${what}: ${by.toFixed(1)} LU`);
  };
  differs(
    'a dive at full speed and a usual one',
    ({ sounds }) => sounds.plunge(1, 1),
    ({ sounds }) => sounds.plunge(0.5, 1),
    3,
  );
  differs(
    'a hard landing and a soft one',
    ({ sounds }) => sounds.land('sand', 1, 1),
    ({ sounds }) => sounds.land('sand', 0.3, 1),
    3,
  );
  differs(
    'ice that cracks beside you and far away',
    ({ sounds }) => sounds.crack(1, 0),
    ({ sounds }) => sounds.crack(0.2, 0),
    6,
  );
  differs(
    'a geyser beside you and far away',
    ({ sounds }) => sounds.eruption('geyser', 1, 0),
    ({ sounds }) => sounds.eruption('geyser', 0.2, 0),
    6,
  );
  differs(
    'a dolphin that leaps beside you and far away',
    ({ sounds }) => sounds.splash(0.37, true),
    ({ sounds }) => sounds.splash(0.1, true),
    6,
  );
  /** how much of the sound lies high up */
  const brightness = (act) => {
    const [left] = hear(1.2, [[0.1, act]]);
    let [steep, all] = [0, 0];
    for (let i = 1; i < left.length; i++) [steep, all] = [steep + (left[i] - left[i - 1]) ** 2, all + left[i] ** 2];
    return steep / all;
  };
  const [small, large] = [0.19, 1.4].map((size) => brightness(({ sounds }) => sounds.plunge(1, size)));
  assert.ok(small > 1.3 * large, `${small} and ${large}`);
});
