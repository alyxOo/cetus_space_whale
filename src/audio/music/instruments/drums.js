// The drum computer: kick, snare, toms and cymbals, made of falling thuds and filtered noise.

/**
 * @param {import('../../engine.js').Engine} engine
 * @param {Record<string, AudioNode>} faders
 */
export function createDrums({ hiss, thud, out }, faders) {
  return {
    kick(at, loud) {
      thud({ at, high: 155, low: 44, seconds: 0.4, level: loud, to: faders.kick });
      hiss({
        at,
        shape: [
          [0.001, 0.14 * loud],
          [0.018, 0],
        ],
        type: 'highpass',
        pitch: 2600,
        to: faders.kick,
      });
    },
    /** the snare drum in a hall whose door slams shut, the sound of the decade */
    snare(at, loud) {
      thud({ at, high: 225, low: 150, seconds: 0.14, level: 0.7 * loud, to: faders.snare });
      hiss({
        at,
        shape: [
          [0.001, loud],
          [0.15, 0],
        ],
        pitch: 1900,
        q: 0.6,
        to: faders.snare,
      });
      hiss({
        at,
        shape: [
          [0.001, 0.62 * loud],
          [0.2, 0.36 * loud],
          [0.222, 0],
        ],
        pitch: 1300,
        q: 0.4,
        to: faders.snare,
      });
    },
    tom(at, pitch) {
      thud({ at, high: pitch, low: pitch * 0.55, seconds: 0.26, level: 0.9, to: faders.snare });
    },
    /** open: the two cymbals do not touch, so it rings a little longer */
    hat(at, loud, open) {
      hiss({
        at,
        shape: [
          [0.001, loud],
          [open ? 0.16 : 0.045, 0],
        ],
        type: 'highpass',
        pitch: 8200,
        to: faders.hat,
      });
    },
    crash(at) {
      hiss({
        at,
        shape: [
          [0.002, 0.34],
          [0.4, 0.13],
          [2.4, 0],
        ],
        type: 'highpass',
        pitch: 5200,
        q: 0.4,
        to: [faders.hat, out.music.reverb],
      });
    },
    /** noise that rises into the next part */
    riser(at, seconds) {
      hiss({
        at,
        shape: [
          [seconds * 0.95, 0.5],
          [seconds, 0],
        ],
        pitch: 400,
        q: 1.4,
        to: faders.hat,
        sweep: [[seconds, 6500]],
      });
    },
  };
}
