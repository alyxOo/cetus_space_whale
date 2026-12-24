// The voice that sings the melody, and the second one below it: two saws that slide into every note and tremble on the long ones.
import { min } from '../../../core/math.js';
import { hertz } from '../notation.js';
import { createNote } from './note.js';

/** @param {import('../../engine.js').Engine} engine */
export function createLead(engine, fader) {
  const { context, swing } = engine;
  /** from: the note it slides up from */
  return (at, seconds, note, from) => {
    const shape = { at, seconds, attack: 0.02, hold: 0.78, decay: 0.3, release: 0.1 };
    const { body, until, wave, closing } = createNote(engine, fader, shape);
    const color = closing(body, { from: 3300, to: 2100, slow: 0.25, q: 1.3 });
    const tremble = context.createGain();
    tremble.gain.setValueAtTime(0, at);
    tremble.gain.linearRampToValueAtTime(seconds > 0.5 ? 13 : 0, at + min(0.9, seconds));
    swing(5.3, tremble, { at, until });
    for (const cents of [-8, 8]) {
      const { frequency, detune } = wave('sawtooth', note, color, cents);
      frequency.setValueAtTime(hertz(from), at);
      frequency.setTargetAtTime(hertz(note), at, 0.03);
      tremble.connect(detune);
    }
  };
}
