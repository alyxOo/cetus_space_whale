// The music, written down. Three pieces, one for each kind of voyage.
//
// chords: one bar each, separated by |. The first note is the bass, the others are held by the pads.
// melody: note*length in sixteenths, - is a rest, 16 to a bar.
// rhythms: 16 steps. Bass: r root, o octave, f fifth. Drums: x loud, o soft. Arpeggio: numbers pick notes of the chord, ' lifts them an octave.
// parts: calm for drifting, a verse, b chorus, c the quiet bridge. form: in which order they follow each other while you travel.

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'A4' is 69 */
export const noteNumber = (name) => {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name);
  return 12 * (Number(octave) + 1) + LETTERS[letter] + (sharp ? 1 : 0);
};
const bars = (text) => text.split('|').map((bar) => bar.trim().split(/\s+/));
const readChords = (text) => bars(text).map(([bass, ...notes]) => ({ bass: noteNumber(bass), notes: notes.map(noteNumber) }));
const readMelody = (text) =>
  bars(text).map((bar) => {
    let step = 0;
    return bar.flatMap((word) => {
      const [name, length] = word.split('*');
      const start = step;
      step += Number(length);
      return name === '-' ? [] : [{ step: start, note: noteNumber(name), length: Number(length) }];
    });
  });

const SCORES = {
  cetus: {
    name: 'Belly of the Whale',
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
  solar: {
    name: 'Family of the Sun',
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
  endless: {
    name: 'No Shore',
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

export const PIECES = Object.fromEntries(
  Object.entries(SCORES).map(([id, score]) => [
    id,
    {
      ...score,
      id,
      tonic: noteNumber(score.tonic),
      form: score.form.split(' '),
      arp: score.arp.map((row) => row.split(' ').map((word) => ({ index: parseInt(word, 10), lift: word.endsWith("'") ? 12 : 0 }))),
      parts: Object.fromEntries(
        Object.entries(score.parts).map(([name, part]) => [name, { chords: readChords(part.chords), melody: readMelody(part.melody) }]),
      ),
    },
  ]),
);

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
].map((row) => {
  let step = 0;
  return row.split(' ').map((word) => {
    const [degree, length] = word.split('*').map(Number);
    const start = step;
    step += length;
    return { degree, length, step: start };
  });
});
