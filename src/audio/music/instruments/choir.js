// A choir of nobody: the same saws as in the pads, sent through the shape of an open mouth.
import { createNote } from './note.js';

const MOUTH = [
  { pitch: 620, q: 5, level: 2.4 },
  { pitch: 1050, q: 7, level: 0.6 * 2.4 },
  { pitch: 2500, q: 9, level: 0.25 * 2.4 },
];

/** @param {import('../../engine.js').Engine} engine */
export function createChoir(engine, fader, random) {
  const { gain, filter } = engine;
  return (at, seconds, notes) => {
    const { body, wave } = createNote(engine, fader, { at, seconds, attack: seconds * 0.3, hold: 0.9, decay: 1, release: 0.5 });
    const throat = gain(1, ...MOUTH.map(({ pitch, q, level }) => filter('bandpass', pitch, q, gain(level, body))));
    for (const note of notes.slice(-3)) wave('sawtooth', note + 12, throat, random.span(-9, 9));
  };
}
