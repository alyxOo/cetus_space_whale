// In which order the parts of a piece follow each other, and what the players choose for each of them. The same seed always gives the same concert.
import { floor, TAU } from '../../core/math.js';
import { createRandom } from '../../core/random.js';

/**
 * @typedef {object} Passage one part of a piece, eight bars, the way it is played this time
 * @property {boolean} calm
 * @property {import('./notation.js').Chord[]} chords one for each bar
 * @property {import('./notation.js').Tone[][]} melody one row for each bar
 * @property {string} bass its rhythm, 16 steps. The same for kick, snare and hat
 * @property {string} kick
 * @property {string} snare
 * @property {string} hat
 * @property {{ index: number, lift: number }[][]} arp one pattern for each half
 * @property {boolean} sings whether the melody is sung this time
 * @property {boolean} chimes whether the bells play it when nobody sings
 * @property {number} wave the filters open and close in a slow wave. Where it begins, in radians
 * @property {boolean} crash whether it begins with a crash and ends with the toms
 */

const transposed = ({ chords, melody }, shift) => ({
  chords: chords.map(({ bass, notes }) => ({ bass: bass + shift, notes: notes.map((note) => note + shift) })),
  melody: melody.map((bar) => bar.map((tone) => ({ ...tone, note: tone.note + shift }))),
});

/**
 * home: how many half tones higher than written this piece is played
 * @param {import('./pieces.js').Piece} piece
 */
export function createForm(piece, seed, home) {
  let count = -1; // of all parts
  let travelled = -1; // of the parts that were played on the way
  let shift = home;
  const nextPart = (mood) => {
    if (mood === 'finale') return count % 2 ? 'b' : 'a';
    if (mood !== 'travel') return count % 5 === 4 || (mood === 'near' && count % 3 === 1) ? 'c' : 'calm';
    travelled++;
    shift = home + piece.shifts[floor(travelled / piece.form.length) % piece.shifts.length];
    return piece.form[travelled % piece.form.length];
  };

  return {
    /** how many half tones higher than written it is played right now */
    get shift() {
      return shift;
    },
    /** @returns {Passage} */
    next(mood) {
      count++;
      const name = nextPart(mood);
      const r = createRandom(seed * 131 + count * 17 + 5);
      return {
        calm: name === 'calm',
        ...transposed(piece.parts[name], shift),
        bass: r.pick(piece.bass),
        kick: r.pick(piece.kick),
        snare: r.pick(piece.snare),
        hat: r.pick(piece.hat),
        arp: [r.pick(piece.arp), r.pick(piece.arp)],
        sings: r() < 0.72,
        chimes: r() < 0.6,
        wave: r.span(0, TAU),
        crash: r() < 0.7,
      };
    },
  };
}
