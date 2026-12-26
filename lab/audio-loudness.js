// How loud everything is that the world around you can sound like, with the sound card of a browser. test/loudness.test.mjs holds the same list against the band.
// only=words: only what has these words in its name
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { loudest, peakOf } from '../test/ear.mjs';
import { render } from './audio-kit.js';
import { LIST } from './audio-list.js';

const { only = '' } = window.labOptions;
const QUIET = 1; // seconds before anything happens: the compressors of a browser begin pressed down and have to settle first
const prepare = (context) => {
  const engine = createEngine(context);
  const music = createMusic(engine, 'cetus');
  engine.setEcho(music.sixteenth * 3);
  music.schedule(1);
  music.stop(0.01);
  return { engine, music, sounds: createSounds(engine, () => music), voices: createVoices(engine) };
};
const found = [];
for (const { name, kind, seconds, steps } of LIST.filter((one) => one.name.includes(only.replaceAll('_', ' ')))) {
  const { buffer } = await render(
    QUIET + seconds,
    prepare,
    steps.map(([at, act]) => [QUIET + at, act]),
  );
  const sides = [0, 1].map((side) => buffer.getChannelData(side));
  found.push({ name, kind, loud: loudest(sides), peak: peakOf(sides) });
}
found.sort((a, b) => b.loud - a.loud);
for (const { name, kind, loud, peak } of found)
  console.log(`${loud.toFixed(1).padStart(6)} LUFS, peak ${peak.toFixed(2)}  ${kind.padEnd(6)} ${name}`);
window.labDone();
