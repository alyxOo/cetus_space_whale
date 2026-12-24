// The bass: a saw and a square behind a filter that closes after every stroke, and a sine below them.
import { createNote } from './note.js';

/** @param {import('../../engine.js').Engine} engine */
export function createBass(engine, fader) {
  const { gain } = engine;
  return (at, seconds, note, open) => {
    const { body, wave, closing } = createNote(engine, fader, { at, seconds, attack: 0.004, hold: 0.42, decay: 0.1, release: 0.035 });
    const color = closing(body, { from: 1250 + open * 900, to: 230 + open * 160, slow: 0.09, q: 4 });
    wave('sawtooth', note, color, -4);
    wave('square', note, gain(0.6, color), 5);
    wave('sine', note, gain(0.55, body));
  };
}
