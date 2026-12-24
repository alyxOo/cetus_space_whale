// A bell of sines that bend each other, as in the electric pianos of 1984.
import { hertz } from '../notation.js';
import { createNote } from './note.js';

/** how many times higher each helper swings, how far it bends the tone, and about how many seconds that lasts */
const HELPERS = [
  { ratio: 2, bend: 1.1, fade: 0.7 },
  { ratio: 7.02, bend: 0.5, fade: 0.12 },
];

/** @param {import('../../engine.js').Engine} engine */
export function createBell(engine, fader) {
  const { context, swing } = engine;
  return (at, seconds, note, level) => {
    const shape = { at, seconds: seconds * 0.6, level, attack: 0.004, hold: 0.25, decay: 0.55, release: 0.7 };
    const { body, until, wave } = createNote(engine, fader, shape);
    const tone = wave('sine', note, body);
    const pitch = hertz(note);
    for (const { ratio, bend, fade } of HELPERS) {
      const amount = context.createGain();
      amount.gain.setValueAtTime(pitch * bend, at);
      amount.gain.setTargetAtTime(pitch * bend * 0.12, at, fade);
      amount.connect(tone.frequency);
      swing(pitch * ratio, amount, { at, until });
    }
  };
}
