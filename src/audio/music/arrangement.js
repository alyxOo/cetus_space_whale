// Who plays what at every sixteenth. The passage brings the notes and the rhythms, the mood decides how much of them is played.
import { min } from '../../core/math.js';

const LAST = 7; // the bar that leads into the next part
const TOMS = [235, 235, 190, 190, 145, 145]; // Hz, they fall into the next part from step 10 on
/** near a world the drums play half as much and leave twice the space, the kick has one rhythm for even and one for odd bars */
const HALF_TIME = { kick: ['x...............', 'x.........x.....'], snare: '........x.......' };
const MOST_KICKS = 40; // older ones are forgotten when nobody takes them out
/** how long the others make room for a kick: seconds, but never longer than two sixteenths, when the next one may come */
const DIP = { seconds: 0.3, sixteenths: 1.9 };

/**
 * @typedef {object} Moment one sixteenth of a piece
 * @property {number} at seconds on the clock of the sound card
 * @property {number} bar 0..7
 * @property {number} beat 0..15
 * @property {number} open how far the filters are open, 0..1
 * @property {string} mood
 * @property {import('./form.js').Passage} passage
 */

const isIn = ({ bass, notes }, note) => [bass, ...notes].some((other) => (other - note) % 12 === 0);
/** half a tone beside a note of the chord, which hurts */
const rubs = (chord, note) => !isIn(chord, note) && (isIn(chord, note + 1) || isIn(chord, note - 1));
/**
 * The fifth above the bass. A chord that does not stand on its root has none, there its nearest note takes the place: over A major on C# the fifth would be a
 * G#, beside the key and beside the A
 */
const fifthOf = (chord) => [7, 8, 6, 9, 5].find((k) => isIn(chord, chord.bass + k)) ?? 7;
/** what the letters in a rhythm of the bass mean, in half tones above it: root, octave and fifth */
const BASS = { r: () => 0, o: () => 12, f: fifthOf };
/** the choir sings the upper three */
const sung = ({ notes }) => notes.slice(-3);

/** the nearest note of the chord at least a third below */
const thirdBelow = (note, notes) => {
  for (let k = 3; k < 9; k++) if (notes.some((n) => (n - note + k + 120) % 12 === 0)) return note - k;
  return note - 12;
};

/**
 * @param {import('./instruments.js').Band} band
 * @param {ReturnType<typeof import('./mixer.js').createMixer>} mixer
 */
export function createArrangement(band, { plays, dip }, sixteenth) {
  const wholeBar = sixteenth * 16;
  const kicks = []; // when they will be heard

  /** @param {Moment} moment */
  function playChord({ at, bar, beat, open, passage }) {
    if (beat) return;
    const { chords } = passage;
    const { bass, notes } = chords[bar];
    band.pad(at, wholeBar * 0.98, notes, open);
    band.deep(at, wholeBar * 0.95, bass);
    // the choir holds its notes for two bars. Where they would rub against the second chord it breathes and sings that one too
    const first = bar - (bar % 2);
    const holds = !sung(chords[first]).some((note) => rubs(chords[first + 1], note));
    if (plays('choir') && (bar === first || !holds)) band.choir(at, wholeBar * (holds ? 1.95 : 0.97), sung(chords[bar]));
  }
  /** @param {Moment} moment */
  function playBass({ at, bar, beat, open, passage }) {
    const chord = passage.chords[bar];
    const root = chord.bass + 12;
    const stroke = passage.bass[beat];
    if (plays('pulse') && beat % 2 === 0) band.pulse(at, sixteenth * 1.1, root, open);
    if (plays('bass') && stroke !== '.' && !(bar === LAST && beat >= 14)) band.bass(at, sixteenth * 1.3, root + BASS[stroke](chord), open);
  }
  /** @param {Moment} moment */
  function playKick({ at, bar, beat, mood, passage }) {
    const rhythm = mood === 'near' ? HALF_TIME.kick[bar % 2] : passage.kick;
    if (!plays('kick') || rhythm[beat] !== 'x') return;
    band.drums.kick(at, beat % 4 ? 0.85 : 1);
    dip(at, min(DIP.seconds, sixteenth * DIP.sixteenths));
    kicks.push(at);
    if (kicks.length > MOST_KICKS) kicks.shift();
  }
  /** @param {Moment} moment */
  function playCymbals({ at, bar, beat, mood, passage }) {
    if (!plays('hat')) return;
    const mark = passage.hat[beat];
    if (mark === 'x') band.drums.hat(at, 1, bar % 4 === 3 && beat === 14);
    else if (mark === 'o') band.drums.hat(at, 0.4, false);
    if (beat) return;
    if (bar === 0 && passage.crash && plays('snare')) band.drums.crash(at);
    if (bar === LAST && mood === 'travel') band.drums.riser(at, wholeBar);
  }
  /** @param {Moment} moment */
  function playSnare({ at, bar, beat, mood, passage }) {
    if (!plays('snare')) return;
    const half = mood === 'near';
    const mark = (half ? HALF_TIME.snare : passage.snare)[beat];
    if (bar === LAST && beat >= 10 && passage.crash && !half) band.drums.tom(at, TOMS[beat - 10]);
    else if (mark !== '.') band.drums.snare(at, mark === 'x' ? 1 : 0.4);
  }
  /** @param {Moment} moment */
  function playArpeggio({ at, bar, beat, open, mood, passage }) {
    const slow = mood === 'drift';
    if (!plays('arp') || (slow && beat % 2)) return;
    const { index, lift } = passage.arp[bar >> 2][slow ? beat >> 1 : beat % 8];
    band.arp(at, sixteenth * 0.75, passage.chords[bar].notes[index] + lift + 12, open, beat % 4 ? 0.75 : 1);
  }
  /** @param {Moment} moment */
  function playMelody({ at, bar, beat, mood, passage }) {
    const tone = passage.melody[bar].find(({ step }) => step === beat);
    if (!tone) return;
    const { note } = tone;
    const seconds = sixteenth * tone.length * 0.94;
    if (plays('lead') && (passage.sings || mood === 'finale')) {
      band.lead(at, seconds, note, note - (beat ? 1 : 2));
      if (!plays('harmony')) return;
      const third = thirdBelow(note, passage.chords[bar].notes);
      band.harmony(at, seconds, third, third);
    } else if (plays('bell') && (passage.chimes || passage.calm) && !(mood === 'travel' && plays('lead')))
      band.bell(at, seconds * 1.3, note, 0.8);
  }

  const players = [playChord, playBass, playKick, playCymbals, playSnare, playArpeggio, playMelody];
  return {
    kicks,
    /** @param {Moment} moment */
    play: (moment) => players.forEach((player) => player(moment)),
  };
}
