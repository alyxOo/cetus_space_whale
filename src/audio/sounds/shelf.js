// Sounds that oscillators cannot make are painted when they are first needed, and then kept.
import { createStrip, finish } from '../synth.js';

/** @param {import('../engine.js').Engine} engine */
export function createShelf({ bufferOf }) {
  /** @type {Record<string, AudioBuffer>} */
  const shelf = {};
  /**
   * @param {string} name
   * @param {{ seconds: number, rate: number, level?: number }} size level: how strong its loud parts are, see finish()
   * @param {(strip: import('../synth.js').Strip) => void} paint
   */
  return (name, { seconds, rate, level = 0.2 }, paint) => {
    if (!shelf[name]) {
      const strip = createStrip(seconds, rate);
      paint(strip);
      finish(strip, level, 0.002);
      shelf[name] = bufferOf(strip.samples, rate);
    }
    return shelf[name];
  };
}
