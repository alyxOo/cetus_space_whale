// What answers a song from the ground, without a sound card: glass, wood, bowls, crystal and metal in the key of the music.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { FLIGHT } from '../src/config.js';
import { createSoundCard } from './soundcard.mjs';

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });

test('what plants answer to a song fits the chord that sounds, comes on the beat and fades with the distance', () => {
  const bases = { glass: 523, wood: 262, bowl: 196, crystal: 1047, metal: 523, star: 65 };
  const loud = {};
  for (const [rings, base] of Object.entries(bases)) {
    const card = createSoundCard();
    const engine = createEngine(card);
    const music = createMusic(engine, 'solar', { seed: 3 });
    const sounds = createSounds(engine, () => music);
    for (let t = 0; t < 9; t += 0.1) music.schedule((card.currentTime = t) + 0.22);
    const chord = music.chord().map((note) => note % 12);
    for (const size of [0, 0.4, 1])
      for (const distance of [10, 200, 480]) {
        const [sources, gains] = [card.sources.length, card.gains.length];
        const answer = { rings, wait: 0.7, size, distance, pan: -0.4, strength: 1 };
        sounds.chimes([answer]);
        const [source] = card.sources.slice(sources);
        assert.ok(source, `${rings} at ${distance} units cannot be heard`);
        const note = 69 + 12 * Math.log2((source.playbackRate.goal * base) / 440);
        // the bodies are painted at the pitch of a note, rounded to one Hz
        assert.ok(Math.abs(note - Math.round(note)) < 0.06, `${rings} plays between two notes: ${note.toFixed(2)}`);
        assert.ok(chord.includes(Math.round(note) % 12), `${rings} plays ${Math.round(note)}, and the chord is ${music.chord()}`);
        const late = source.from - (card.currentTime + 0.7 + distance / FLIGHT.soundSpeed);
        assert.ok(late > -1e-6 && late < music.sixteenth + 1e-6, `${rings} comes ${late.toFixed(3)} seconds after the song`);
        const steps = (source.from - music.onBeat(0)) / music.sixteenth;
        assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, 'between two beats');
        loud[`${rings} ${size} ${distance}`] = card.gains[gains].gain.goal;
      }
    assert.ok(loud[`${rings} 0.4 10`] > 2 * loud[`${rings} 0.4 200`] && loud[`${rings} 0.4 200`] > loud[`${rings} 0.4 480`], rings);
  }
  // your own voice begins at 0.5, see voices/singing.js
  assert.ok(Math.max(...Object.values(loud)) < 0.25, `${Math.max(...Object.values(loud))} is louder than an echo`);
});

test('a plant that answers later plays the chord that sounds by then', () => {
  for (const id of ['cetus', 'solar', 'endless']) {
    const card = createSoundCard();
    const engine = createEngine(card);
    const music = createMusic(engine, id, { seed: 3 });
    const sounds = createSounds(engine, () => music);
    const part = 128 * music.sixteenth;
    const steps = []; // the chord of every sixteenth
    const heard = [];
    for (let next = 0.12, sing = 1; next < 3 * part; next += music.sixteenth) {
      music.schedule(next + 0.01);
      steps.push(music.chord());
      card.currentTime = next - 0.1;
      if (card.currentTime < sing) continue;
      sing += 1.1;
      for (const wait of [0.1, 1, 2, 3]) {
        const before = card.sources.length;
        sounds.chimes([{ rings: 'wood', wait, size: (wait * sing) % 1, distance: 100, pan: 0, strength: 1 }]);
        const [{ from, playbackRate }] = card.sources.slice(before);
        heard.push({
          sung: Math.floor((next - 0.12) / part + 1e-6),
          from,
          note: Math.round(69 + 12 * Math.log2((playbackRate.goal * 262) / 440)),
        });
      }
      card.sounding();
    }
    let other = 0;
    for (const { sung, from, note } of heard) {
      const step = Math.round((from - 0.12) / music.sixteenth);
      if (step >= steps.length) continue;
      const names = steps[step].map((one) => one % 12);
      if (names.includes(note % 12)) continue;
      // which part comes next is only known when it begins, so there it may be another note that fits
      assert.ok(Math.floor(step / 128) > sung, `${id}: ${note % 12} over the chord ${names} at step ${step}`);
      other++;
    }
    assert.ok(heard.length > 150 && other < 0.04 * heard.length, `${id}: ${other} of ${heard.length} play something else`);
  }
});

test('however many plants answer, a phone can take it, and in the end it is quiet again', () => {
  const card = createSoundCard();
  const engine = createEngine(card, { light: true });
  const music = createMusic(engine, 'cetus');
  const sounds = createSounds(engine, () => music);
  const silence = card.sounding();
  const wait = (seconds) => {
    for (let t = 0; t < seconds; t += 0.04) {
      card.currentTime += 0.04;
      mock.timers.tick(40);
      sounds.tick();
      engine.tick(0.04);
    }
  };
  const sounding = () => card.sounding() - silence;
  for (let i = 0; i < 12; i++) {
    const answers = Array.from({ length: 14 }, (_, k) => {
      const rings = ['glass', 'wood', 'bowl', 'crystal', 'metal'][k % 5];
      return { rings, wait: 0.2 * k, size: k / 14, distance: 30 * k, pan: 0, strength: 1 };
    });
    sounds.chimes(answers);
    wait(1.1);
    assert.ok(sounding() <= 24, `${sounding()} at once`); // twelve seats, and those that make room fade for a moment
  }
  wait(12);
  assert.equal(sounding(), 0);
});
