// The deep tone that carries everything: the bass note of the chord, held for a whole bar.
import { createNote } from './note.js';

/** @param {import('../../engine.js').Engine} engine */
export function createDeep(engine, fader) {
  return (at, seconds, note) => {
    const { body, wave } = createNote(engine, fader, { at, seconds, attack: 0.25, hold: 0.9, release: 0.3 });
    wave('triangle', note + 12, engine.filter('lowpass', 380, 0.5, body));
    wave('sine', note, engine.gain(0.7, body));
  };
}
