// What you hear of your own way through the water: the wind of your speed, splashes, rolls and bumps.
import { clamp, log, max, min } from '../../core/math.js';

const FAINTEST = 0.01; // the strength of a splash that nobody would notice
const FOAMS = 0.25; // and that of one with all its bubbles

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 */
export function createSwimming({ context, gain, filter, panner, play, whileAsked, hiss, thud, noise, out }, { wet, bubbles }) {
  const wind = gain(0, out.effects.clear);
  const windColor = filter('bandpass', 300, 0.7, wind);
  play(noise, { to: windColor, loop: true });

  return {
    /**
     * out of a cloud (up) or into it. Or somebody else goes through the surface of a sea: from far away with little strength, and pan tells the side, -1 left ..
     * 1 right
     */
    splash(strength = 1, up = false, pan = null) {
      const power = clamp(strength);
      if (power < FAINTEST) return;
      const at = context.currentTime;
      const seconds = 0.9 + power;
      const to = pan === null ? wet : [panner(clamp(pan, -0.9, 0.9), gain(1, out.effects.water, gain(0.45, out.effects.reverb)))];
      hiss({
        at,
        shape: [
          [0.01, 0.31 * power],
          [seconds * 0.3, 0.1 * power],
          [seconds, 0],
        ],
        type: 'lowpass',
        pitch: up ? 900 : 5200,
        q: 0.5,
        to,
        sweep: [[0.5, up ? 7000 : 340]],
      });
      thud({ at, high: 95, low: 31, seconds: 1, level: 0.38 * power, to });
      if (up) bubbles(at + 0.2, 8, 0.9, 0.03 * min(1, power / FOAMS), to);
    },
    roll() {
      hiss({
        at: context.currentTime,
        shape: [
          [0.55, 0.17],
          [1.65, 0],
        ],
        pitch: 240,
        q: 1.1,
        to: wet,
        sweep: [
          [0.7, 1300],
          [1.6, 260],
        ],
      });
    },
    bump() {
      const at = context.currentTime;
      thud({ at, high: 190, low: 60, seconds: 0.22, level: 0.49, to: wet });
      hiss({
        at,
        shape: [
          [0.002, 0.28],
          [0.12, 0],
        ],
        pitch: 900,
        q: 1,
        to: wet,
      });
    },
    /** v in units a second. The faster, the brighter. Call it in every frame, the wind calms down by itself when you stop */
    speed(v) {
      const fast = clamp(log(max(v, 30) / 30) / log(90));
      whileAsked(wind.gain, 0.085 * fast ** 1.6, 0.2);
      windColor.frequency.setTargetAtTime(230 + 1100 * fast ** 1.5, context.currentTime, 0.2);
    },
  };
}
