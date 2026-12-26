// The music, written down. Three pieces, one for each kind of voyage, and a little tune for every world.
import { readArpeggio, readChords, readMelody, readNote, readTune } from './notation.js';

/**
 * How a piece is written:
 * @typedef {object} Score
 * @property {number} bpm beats a minute
 * @property {string} tonic the note on which the scale begins
 * @property {number[]} scale its seven steps, in half tones above the tonic
 * @property {number[]} sweet five of them that fit every chord
 * @property {Record<string, { chords: string, melody: string }>} parts calm for drifting, a verse, b chorus, c the quiet bridge.
 *   chords: one for each bar, separated by |. The first note is the bass, the others are held by the pads.
 *   melody: note*length in sixteenths, 16 to a bar, - is a rest
 * @property {string} form in which order the parts follow each other while you travel
 * @property {number[]} shifts how many half tones higher it is played. Each time the form begins again it is the turn of the next one
 * @property {string[]} bass rhythms of 16 steps, one is chosen for each part. r root, o octave, f fifth, . is a rest
 * @property {string[]} kick x loud, o soft
 * @property {string[]} snare
 * @property {string[]} hat
 * @property {string[]} arp patterns of 8 steps. Numbers pick notes of the chord, ' lifts them an octave
 */
/** @type {Record<string, Score>} by the ids of data/voyages.js */
const SCORES = {
  // Belly of the Whale
  cetus: {
    bpm: 92,
    tonic: 'A4',
    scale: [0, 2, 3, 5, 7, 8, 10], // A minor
    sweet: [0, 3, 5, 7, 10],
    parts: {
      calm: {
        chords:
          'A1 E3 A3 C4 G4 | A1 E3 B3 C4 E4 | F1 C3 A3 E4 G4 | F1 C3 A3 C4 E4 | C2 G3 D4 E4 B4 | C2 G3 C4 E4 G4 | D2 A3 C4 F4 A4 | E2 A3 B3 D4 E4',
        melody: 'E5*6 B4*2 C5*8 | -*4 E5*4 G5*8 | A5*6 E5*2 C5*8 | -*4 G5*4 E5*8 | D5*6 B4*2 G4*8 | -*4 E5*4 B5*8 | A5*6 F5*2 D5*8 | B4*16',
      },
      a: {
        chords:
          'A1 A3 C4 E4 B4 | A1 A3 C4 E4 G4 | F1 A3 C4 F4 G4 | F1 A3 C4 E4 F4 | C2 G3 C4 E4 G4 | C2 G3 C4 D4 E4 | G1 G3 B3 D4 G4 | E1 G3 B3 D4 E4',
        melody:
          'E5*12 D5*2 C5*2 | A4*8 C5*4 D5*4 | C5*12 A4*4 | C5*4 D5*4 F5*4 E5*4 | G5*12 E5*4 | E5*8 D5*4 C5*4 | D5*12 B4*4 | B4*8 G4*4 B4*4',
      },
      b: {
        chords:
          'F1 A3 C4 F4 G4 | G1 B3 D4 G4 A4 | A1 C4 E4 G4 A4 | G1 C4 E4 G4 A4 | F1 A3 C4 G4 A4 | G1 B3 D4 F4 G4 | C2 G3 C4 E4 G4 | E1 G#3 B3 E4 G#4',
        melody:
          'A5*6 G5*2 F5*4 E5*4 | D5*8 G5*4 B5*4 | C6*10 B5*2 A5*4 | A5*8 G5*4 E5*4 | F5*6 E5*2 F5*4 A5*4 | G5*8 F5*4 D5*4 | E5*10 G5*2 C6*4 | B5*12 G#5*4',
      },
      c: {
        chords:
          'D2 F3 A3 C4 F4 | A1 E3 A3 C4 E4 | A#1 F3 A3 D4 F4 | F1 F3 A3 C4 E4 | D2 F3 A3 D4 F4 | C2 E3 G3 C4 E4 | A#1 F3 A#3 D4 F4 | E1 E3 G#3 B3 D4',
        melody: 'F5*8 E5*4 A4*4 | C5*12 E5*4 | D5*8 F5*4 A5*4 | G5*4 F5*4 C5*8 | F5*8 A5*8 | G5*8 E5*8 | F5*6 D5*2 A#4*8 | B4*8 E5*8',
      },
    },
    form: 'a a b a c b a c',
    shifts: [0, 0, 3, 0, -2, 0],
    bass: ['r.r.o.r.r.r.o.o.', 'r.rr..r.r.rr..o.', 'r..r..r.r..r..o.', 'rrorrrorrrorrror'],
    kick: ['x.......x.......', 'x.......x..x....', 'x.....x...x.....', 'x...x...x...x...'],
    snare: ['....x.......x...', '....x.......x..o'],
    hat: ['..x...x...x...x.', 'o.x.o.x.o.x.o.x.', 'oox.oox.oox.ooxo'],
    arp: ['0 1 2 3 2 1 3 2', "0 2 1' 3 2 0' 3 1", "3 2 1 0 3' 2' 1' 0'", "0 0' 1 1' 2 2' 3 3'"],
  },
  // Family of the Sun
  solar: {
    bpm: 84,
    tonic: 'D5',
    scale: [0, 2, 4, 5, 7, 9, 11], // D major
    sweet: [0, 2, 4, 7, 9],
    parts: {
      calm: {
        chords:
          'D2 A3 E4 F#4 A4 | D2 A3 D4 E4 F#4 | G1 G3 D4 F#4 B4 | G1 G3 D4 F#4 A4 | B1 F#3 D4 E4 A4 | B1 F#3 B3 D4 F#4 | E2 G3 B3 D4 E4 | A1 E3 A3 D4 E4',
        melody:
          'A5*6 F#5*2 E5*8 | -*4 D5*4 F#5*8 | B5*6 A5*2 F#5*8 | -*4 D5*4 B4*8 | F#5*6 E5*2 D5*8 | -*4 A4*4 D5*8 | G5*6 F#5*2 D5*8 | E5*16',
      },
      a: {
        chords:
          'D2 A3 D4 E4 F#4 | D2 A3 D4 F#4 A4 | C#2 A3 C#4 E4 A4 | C#2 A3 B3 E4 A4 | B1 F#3 B3 D4 A4 | B1 F#3 B3 D4 F#4 | G1 G3 B3 D4 F#4 | A1 G3 B3 D4 E4',
        melody: 'F#5*12 E5*4 | D5*8 A4*8 | C#5*8 E5*8 | A5*12 E5*4 | F#5*8 D5*8 | B4*8 D5*4 E5*4 | D5*12 B4*4 | A4*8 B4*4 E5*4',
      },
      b: {
        chords:
          'A#1 F3 A#3 D4 F4 | C2 G3 C4 E4 G4 | D2 F#3 A3 D4 A4 | D2 A3 D4 F#4 A4 | G1 G3 B3 D4 G4 | A1 A3 C#4 E4 A4 | B1 F#3 B3 D4 F#4 | A1 E3 A3 C#4 E4',
        melody:
          'D5*6 F5*2 A#5*8 | G5*8 E5*4 C5*4 | D5*4 F#5*4 A5*8 | D6*12 A5*4 | B5*8 G5*4 B5*4 | C#6*8 A5*4 E5*4 | F#5*8 B5*8 | A5*12 E5*4',
      },
      c: {
        chords:
          'G1 B3 D4 F#4 A4 | G1 A3 C#4 E4 A4 | F#1 A3 C#4 E4 F#4 | B1 A3 B3 D4 F#4 | E2 G3 B3 D4 E4 | A1 G3 C#4 E4 A4 | D2 A3 D4 E4 F#4 | D2 A3 C#4 E4 F#4',
        melody: 'D5*8 F#5*8 | E5*12 C#5*4 | A4*8 C#5*8 | D5*12 F#5*4 | G5*8 F#5*4 D5*4 | E5*8 A5*8 | F#5*16 | E5*8 -*8',
      },
    },
    form: 'a c a b a c b b',
    shifts: [0, 0, 2, 0, -3, 0],
    bass: ['r...r.r.r...r.o.', 'r..r..r.r..r.fo.', 'r.f.o.f.r.f.o.f.', 'r.r.r.r.r.r.o.f.'],
    kick: ['x.........x.....', 'x......x..x.....', 'x...x...x...x...', 'x..x..x...x.....'],
    snare: ['....x.......x...', '........x.......'],
    hat: ['..x...x...x...x.', 'x.oox.oox.oox.oo', 'o.x.o.x.o.x.o.xx'],
    arp: ["0 2 3 1' 3 2 0 2", "0 1 2 3 0' 3 2 1", "2 3 0' 1' 2' 1' 0' 3", "0 3 1 3 2 3 0' 3"],
  },
  // No Shore
  endless: {
    bpm: 104,
    tonic: 'E5',
    scale: [0, 2, 3, 5, 7, 8, 10], // E minor
    sweet: [0, 3, 5, 7, 10],
    parts: {
      calm: {
        chords:
          'E2 B3 D4 F#4 G4 | E2 B3 D4 E4 G4 | C2 G3 B3 D4 E4 | C2 G3 B3 E4 G4 | A1 E3 A3 C4 G4 | A1 E3 C4 E4 G4 | F1 C4 E4 A4 B4 | B1 F#3 A3 E4 B4',
        melody:
          'B5*6 G5*2 F#5*8 | -*4 E5*4 D5*8 | E5*6 G5*2 B5*8 | -*4 D5*4 E5*8 | C5*6 E5*2 G5*8 | -*4 B4*4 C5*8 | E5*6 C5*2 B4*8 | F#5*16',
      },
      a: {
        chords:
          'E1 G3 B3 E4 G4 | E1 G3 B3 D4 E4 | C2 G3 C4 E4 G4 | C2 G3 B3 E4 G4 | G1 G3 B3 D4 G4 | D2 F#3 A3 D4 F#4 | A1 E3 A3 C4 E4 | B1 F#3 A3 B3 D#4',
        melody:
          'B4*3 E5*3 G5*6 F#5*4 | E5*8 D5*4 B4*4 | C5*3 E5*3 G5*6 A5*4 | G5*8 E5*8 | D5*3 G5*3 B5*6 A5*4 | F#5*8 D5*8 | E5*6 D5*2 C5*4 A4*4 | B4*12 D#5*4',
      },
      b: {
        chords:
          'C2 G3 B3 E4 G4 | D2 A3 D4 F#4 A4 | E1 B3 E4 G4 B4 | D2 B3 E4 G4 A4 | C2 E3 G3 D4 E4 | D2 F#3 A3 D4 F#4 | D#2 F#3 B3 D#4 F#4 | B1 F#3 A3 D#4 F#4',
        melody:
          'G5*8 B5*8 | A5*6 F#5*2 D5*8 | E5*4 G5*4 B5*8 | D6*8 B5*4 G5*4 | G5*6 E5*2 C5*8 | A5*8 F#5*8 | B5*8 F#5*4 D#5*4 | F#5*12 B4*4',
      },
      c: {
        chords:
          'F1 A3 C4 E4 A4 | E1 G3 B3 E4 B4 | F1 A3 C4 F4 A4 | G1 B3 D4 G4 A4 | A1 C4 E4 G4 B4 | E1 B3 E4 G4 B4 | F1 C4 F4 A4 B4 | B1 A3 B3 D#4 F#4',
        melody: 'A4*8 C5*4 E5*4 | B4*16 | C5*8 F5*8 | G5*8 D5*8 | E5*8 C5*4 E5*4 | G5*12 B4*4 | A5*8 F5*4 C5*4 | B4*8 D#5*8',
      },
    },
    form: 'a a c b a b c a b',
    shifts: [0, 0, 0, 3, 0, -2, 0],
    bass: ['rrorrrorrrorrror', 'r.r.r.r.r.r.r.o.', 'r..rr..rr..rr.o.', 'r.or.or.r.or.oro'],
    kick: ['x...x...x...x...', 'x...x...x...x.x.', 'x.....x.x.....x.', 'x...x..x.x..x...'],
    snare: ['....x.......x...', '....x..o....x...'],
    hat: ['..x...x...x...x.', 'oox.oox.oox.oox.', 'o.xoo.xoo.xoo.xo'],
    arp: ["0 1 2 3 0' 1' 2' 3'", "0 2 1 3 2 0' 3 1'", "0 0 2 0 3 0 0' 0", "3' 2' 3 2 1' 0' 1 0"],
  },
};

/** @typedef {ReturnType<typeof readScore>} Piece the same with numbers instead of words */
/** @param {Score} score */
const readScore = ({ tonic, form, arp, parts, ...rest }) => ({
  ...rest,
  tonic: readNote(tonic),
  form: form.split(' '),
  arp: arp.map(readArpeggio),
  parts: Object.fromEntries(
    Object.entries(parts).map(([name, { chords, melody }]) => [name, { chords: readChords(chords), melody: readMelody(melody) }]),
  ),
});
export const PIECES = Object.fromEntries(Object.entries(SCORES).map(([id, score]) => [id, readScore(score)]));

/** little tunes for the worlds: steps of the scale and their length in sixteenths. Every world keeps its own */
export const MOTIFS = [
  '0*2 4*2 7*8',
  '4*2 5*2 4*2 2*2 0*8',
  '0*3 1*3 2*2 4*8',
  '7*2 6*2 4*4 2*8',
  '2*2 4*2 6*2 7*8',
  '4*4 7*4 8*8',
  '0*2 2*2 4*2 6*2 7*8',
  '9*2 7*2 4*4 7*8',
  '4*3 4*3 7*2 9*8',
  '2*4 1*2 0*2 4*8',
  '7*6 4*2 5*4 2*8',
  '0*4 4*4 2*4 7*8',
  '6*2 7*2 9*4 7*8',
  '4*2 2*2 4*2 7*2 11*8',
].map(readTune);
