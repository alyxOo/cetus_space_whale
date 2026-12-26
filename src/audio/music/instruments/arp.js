// The arpeggio: short square notes that run up and down the chord.
import { createNote } from './note.js';

/** @param {import('../../engine.js').Engine} engine */
export function createArp(engine, fader, random) {
  return (at, seconds, note, open, level) => {
    const { body, wave, closing } = createNote(engine, fader, { at, seconds, level, hold: 0.2, decay: 0.07, release: 0.06 });
    const color = closing(body, { from: 1500 + open * 3000, to: 700 + open * 700, slow: 0.06, q: 2.2 });
    wave('square', note, color, random.span(-4, 4));
  };
}
