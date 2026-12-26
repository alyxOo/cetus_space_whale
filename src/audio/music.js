// Plays the pieces: a synthwave band whose players join in as more worlds wake, and who play softer or wilder with the mood.
// Everything is planned a moment ahead on the clock of the sound card, so it stays in time whatever the picture does.
import { clamp, floor, max, sin, TAU } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { createArrangement } from './music/arrangement.js';
import { createForm } from './music/form.js';
import { createInstruments } from './music/instruments.js';
import { createMixer } from './music/mixer.js';
import { MOODS } from './music/moods.js';
import { closest } from './music/notation.js';
import { MOTIFS, PIECES } from './music/pieces.js';

/** @typedef {ReturnType<typeof createMusic>} Music */

const STEPS = 128; // sixteenths of a part, eight bars
const A_MINOR = [57, 60, 64, 69]; // before the first chord sounds

/**
 * seed: which endless sky, and which of the many ways to play a piece
 * @param {import('./engine.js').Engine} engine
 */
export function createMusic(engine, pieceId, { seed = 1 } = {}) {
  const { context } = engine;
  const piece = PIECES[pieceId] ?? PIECES.cetus;
  const sixteenth = 60 / piece.bpm / 4;
  const home = pieceId === 'endless' ? (seed * 5) % 7 : 0; // every endless sky sounds a little higher or lower
  const form = createForm(piece, seed, home);
  const mixer = createMixer(engine);
  const band = createInstruments(engine, mixer.faders, createRandom(seed * 7919 + 3));
  const arrangement = createArrangement(band, mixer, sixteenth);

  let mood = 'drift';
  let awake = 0;
  let push = 0; // how fast the player swims, opens the filters
  let next = context.currentTime + 0.12;
  let step = 0; // counts the sixteenths of the current part
  /** @type {import('./music/form.js').Passage} */
  let passage = null;
  const waiting = []; // worlds whose tune is played on the next bar

  /** step k of a scale as a note, any octave */
  const noteOf = (scale, k) => {
    const size = scale.length;
    return piece.tonic + form.shift + scale[((k % size) + size) % size] + 12 * floor(k / size);
  };
  const degree = (k) => noteOf(piece.scale, k);
  /** all notes of the five-note scale, in one octave */
  const five = () => piece.sweet.map((_, k) => noteOf(piece.sweet, k));
  const tune = (index, at) => {
    for (const { degree: k, length, step: start } of MOTIFS[index % MOTIFS.length])
      band.bell(at + start * sixteenth, sixteenth * length * 2, degree(k), 1.1);
  };
  const plan = (at) => {
    if (step === 0) passage = form.next(mood);
    const beat = step % 16;
    const open = clamp(MOODS[mood].open + 0.35 * push + 0.12 * sin((step / STEPS) * TAU + passage.wave));
    arrangement.play({ at, bar: step >> 4, beat, open, mood, passage });
    if (beat === 0 && waiting.length) tune(waiting.shift(), at);
    step = (step + 1) % STEPS;
  };

  mixer.set(mood, awake);
  return {
    sixteenth,
    /** times of the coming kick drums. Take them out as they pass */
    kicks: arrangement.kicks,
    /** plans everything up to that time */
    schedule(until) {
      if (next < context.currentTime - 0.3) next = context.currentTime + 0.05; // after a pause
      while (next < until) {
        plan(next);
        next += sixteenth;
      }
    },
    /** how many worlds are awake. now: without a fade */
    layers(count, now) {
      awake = count;
      mixer.set(mood, awake, now ? 0.02 : 0.9);
    },
    mood(name) {
      if (name === mood || !MOODS[name]) return;
      if (name === 'finale' || mood === 'finale') step = 0; // start its own part at once
      mood = name;
      mixer.set(mood, awake);
    },
    drive(amount) {
      push = clamp(amount);
    },
    /** the tune of a world, on the next bar */
    motif(index) {
      if (waiting.length < 2) waiting.push(index);
    },
    /** a step of the scale as a note, any octave */
    degree,
    /** a note that always fits: step k of the five-note scale */
    sweet: (k) => noteOf(piece.sweet, k),
    /** the one of these that is closest to another note, for what would like to ring at a certain height */
    tuned: (note) => closest(five(), note),
    /** the first sixteenth from a time on, for whatever wants to sound in time with it */
    onBeat: (at) => next - floor((next - at) / sixteenth) * sixteenth,
    /**
     * The chord that sounds at a time, by default the one of right now. step has moved on already, after the last sixteenth of a part to the beginning of the
     * next one. What that will be nobody knows before it begins, so later on there are only the notes that always fit
     */
    chord(at = next - sixteenth) {
      const k = ((step + STEPS - 1) % STEPS) + floor((at - next) / sixteenth + 1.001);
      if (k >= STEPS) return five();
      return passage?.chords[max(0, k) >> 4].notes ?? A_MINOR;
    },
    stop: (seconds = 1.5) => mixer.close(seconds),
  };
}
