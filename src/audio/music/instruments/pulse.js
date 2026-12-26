// The soft pulse on the bass note that keeps the time until the bass itself joins.
import { createNote } from './note.js';

/** @param {import('../../engine.js').Engine} engine */
export function createPulse(engine, fader) {
  return (at, seconds, note, open) => {
    const { body, wave, closing } = createNote(engine, fader, { at, seconds, hold: 0.2, decay: 0.08, release: 0.05 });
    wave('sawtooth', note, closing(body, { from: 520 + open * 500, to: 170, slow: 0.07, q: 2.5 }));
  };
}
