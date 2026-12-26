// The pads: saws that hold the chord of a whole bar, and open and close like a slow breath.
import { createNote } from './note.js';

/** @param {import('../../engine.js').Engine} engine */
export function createPad(engine, fader) {
  const tuning = engine.light ? [0] : [-8, 7]; // two saws for each note, one on phones
  return (at, seconds, notes, open) => {
    const { body, wave } = createNote(engine, fader, { at, seconds, attack: seconds * 0.16, hold: 0.85, decay: 1.2, release: 0.45 });
    const color = engine.filter('lowpass', 500 + open * 500, 0.6, body);
    color.frequency.setValueAtTime(420 + open * 420, at);
    color.frequency.linearRampToValueAtTime(760 + open * 1500, at + seconds * 0.55);
    color.frequency.linearRampToValueAtTime(480 + open * 700, at + seconds);
    for (const note of notes) for (const cents of tuning) wave('sawtooth', note, color, cents);
  };
}
