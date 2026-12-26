// Paints the calls of the animals when they are needed and keeps the latest ones, because painting takes a few milliseconds.
import { paintSound } from '../calls.js';

const MOST = 48;

/** @typedef {{ buffer: AudioBuffer, seconds: number, pause: number }} Sound pause: how long this animal would wait before the next part of a song */

/** @param {import('../engine.js').Engine} engine */
export function createShelf({ bufferOf }) {
  /** @type {Map<string, Sound>} */
  const shelf = new Map();
  let sea = 0;

  return {
    /** the song of this sea. Another voyage, another song */
    setSea(number) {
      sea = number;
    },
    /**
     * @param {string} species
     * @param {string} kind
     * @param {{ seed: number, turn: number, calf: boolean, to?: number, heard?: number, pod?: number }} options see paintSound()
     */
    painted(species, kind, options) {
      const { seed, turn, calf, to, heard, pod } = options;
      const key = [species, kind, seed, turn, calf, to, heard, pod, sea].join();
      let sound = shelf.get(key);
      if (!sound) {
        const { samples, rate, seconds, pause } = paintSound(species, kind, { ...options, sea });
        sound = { buffer: bufferOf(samples, rate), seconds, pause };
        if (shelf.size > MOST) shelf.delete(shelf.keys().next().value);
        shelf.set(key, sound);
      }
      return sound;
    },
  };
}
