// Sounds that oscillators cannot make are painted and then kept. Whatever may be needed some time is painted little by little from the first moment with sound, for one
// of them takes as long as several pictures. Whoever needs one before it is through gets the rest of it painted at once.
import { createRandom } from '../../core/random.js';
import { finish as goThrough } from '../../core/slices.js';
import { createStrip, finish } from '../synth.js';

const STROKES = 3; // at every look at the clock, see BEAT in audio.js. One stroke is less than a millisecond, and all of them together are done within half a minute

/**
 * @typedef {object} Painting
 * @property {string} name
 * @property {number} seconds
 * @property {number} rate  samples a second
 * @property {number} [level]  how strong its loud parts are, see finish() in synth.js
 * @property {(strip: import('../synth.js').Strip, random: import('../synth.js').Random) => Generator} paint  stops after every stroke
 */
/** @typedef {ReturnType<typeof createShelf>} Shelf */

/**
 * A sound gets the same luck every time, whenever it is painted. How loud it comes out depends on that, for its one highest peak has to fit. With this number each
 * of them is about as loud as with most others
 */
const LUCK = 547;
const luckOf = (name) => createRandom([...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) | 0, LUCK));

/** @param {{ bufferOf: (samples: Float32Array, rate: number) => AudioBuffer }} engine */
export function createShelf({ bufferOf }) {
  /** @type {Map<string, AudioBuffer>} */
  const shelf = new Map();
  /** what is not through yet, the next one first @type {Map<string, Generator<void, void>>} */
  const begun = new Map();

  /** @param {Painting} painting @returns {Generator<void, void>} */
  function* make({ name, seconds, rate, level = 0.2, paint }) {
    const strip = createStrip(seconds, rate);
    yield* paint(strip, luckOf(name));
    yield;
    finish(strip, level, 0.002);
    shelf.set(name, bufferOf(strip.samples, rate));
    begun.delete(name);
  }
  return {
    /** the sound itself @param {Painting} painting @returns {AudioBuffer} */
    take(painting) {
      const { name } = painting;
      if (!shelf.has(name)) goThrough(begun.get(name) ?? make(painting));
      return shelf.get(name);
    },
    /** they may be needed some time @param {Painting[]} paintings */
    expect(...paintings) {
      for (const painting of paintings) begun.set(painting.name, make(painting));
    },
    /** some strokes more */
    tick() {
      for (let i = 0; i < STROKES; i++) begun.values().next().value?.next();
    },
  };
}
