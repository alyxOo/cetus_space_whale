// Sends a voice through as much water as lies between: from far away it is softer and duller, and more of it has bounced around for long.
import { clamp, exp } from '../../core/math.js';
import { CALLS } from '../calls.js';
import { createSeats } from './seats.js';

const FAINTEST = 0.012; // softer than this nobody would notice

/** @param {import('../engine.js').Engine} engine */
export function createDistance(engine) {
  const { context, light, gain, filter, panner, play, out } = engine;
  const takeSeat = createSeats(context, light ? 10 : 22);

  /**
   * Nothing happens if there are louder ones already. pan: -1 left .. 1 right, distance: 0 for your own voice
   * @param {import('./shelf.js').Sound} sound
   * @param {{ at: number, species: string, distance: number, pan: number, strength: number }} way
   */
  return function send({ buffer, seconds }, { at, species, distance, pan, strength }) {
    const far = distance / CALLS[species].carry;
    const loud = strength / (1 + far / 90) ** 0.8;
    let stop = null;
    if (loud < FAINTEST || !takeSeat({ loud, until: at + seconds, stop: () => stop() })) return;
    // your own voice, the only one without a distance, goes through your body and stays clear inside a cloud of gas
    const place = panner(clamp(pan * (0.35 + far / 200), -0.9, 0.9), distance ? out.voices.water : out.voices.clear);
    const dry = gain(loud, filter('lowpass', 500 + 17000 * exp(-far / 520), 0.5, place));
    const wet = gain((0.3 * strength) / (1 + far / 420), filter('lowpass', 700 + 9000 * exp(-far / 700), 0.5, out.voices.reverb));
    const source = play(buffer, { at, to: dry });
    source.connect(wet);
    stop = () => {
      for (const level of [dry, wet]) level.gain.setTargetAtTime(0, context.currentTime, 0.02);
      source.stop(context.currentTime + 0.1);
    };
    engine.speaking(loud * 1.3);
  };
}
