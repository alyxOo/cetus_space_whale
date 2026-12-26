// Reads music that is written down as text, see pieces.js. Notes become numbers: 69 is the A at 440 Hz, every half tone is one more.
import { abs, round } from '../../core/math.js';

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/**
 * @typedef {{ bass: number, notes: number[] }} Chord
 * @typedef {{ step: number, length: number, note: number }} Tone of a melody. Where in its bar it begins and how long it is, in sixteenths
 */

/** the pitch of a note in Hz */
export const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

/** the one of these notes, in any octave, that is closest to a pitch @param {number[]} notes */
export const closest = (notes, wanted) =>
  notes
    .map((note) => note + 12 * round((wanted - note) / 12))
    .reduce((best, note) => (abs(note - wanted) < abs(best - wanted) ? note : best));

/** 'A4' is 69 */
export const readNote = (name) => {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name);
  return 12 * (Number(octave) + 1) + LETTERS[letter] + (sharp ? 1 : 0);
};
/** words such as E5*6 that follow each other: something and its length in sixteenths, - is a rest */
function readRow(words, read) {
  let step = 0;
  return words.flatMap((word) => {
    const [name, length] = word.split('*');
    const start = step;
    step += Number(length);
    return name === '-' ? [] : [{ step: start, length: Number(length), ...read(name) }];
  });
}
const bars = (text) => text.split('|').map((bar) => bar.trim().split(/\s+/));

/** @returns {Chord[]} one for each bar */
export const readChords = (text) => bars(text).map(([bass, ...notes]) => ({ bass: readNote(bass), notes: notes.map(readNote) }));
/** @returns {Tone[][]} one row for each bar */
export const readMelody = (text) => bars(text).map((bar) => readRow(bar, (name) => ({ note: readNote(name) })));
/** which note of the chord, and how many half tones higher */
export const readArpeggio = (text) => text.split(' ').map((word) => ({ index: parseInt(word, 10), lift: word.endsWith("'") ? 12 : 0 }));
/** @returns {{ step: number, length: number, degree: number }[]} a little tune in steps of the scale */
export const readTune = (text) => readRow(text.split(' '), (name) => ({ degree: Number(name) }));
