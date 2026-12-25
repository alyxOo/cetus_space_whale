// Thin tones that swell and fade, each of them in its own time, for places that ring.
import { hertz } from '../music/notation.js';

/** @typedef {{ note: number, pitch: AudioParam }} Ringing a tone that goes on for ever, and about which note it should be */

/**
 * tones: [note, how many times a second it swells]
 * @returns {Ringing[]}
 */
export const ringing = ({ gain, swing }, to, loud, tones) =>
  tones.map(([note, beat]) => {
    const level = gain(loud, to);
    swing(beat, gain(loud * 0.92, level.gain));
    return { note, pitch: swing(hertz(note), level).frequency };
  });
