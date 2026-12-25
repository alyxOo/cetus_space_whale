// What it sounds like inside each kind of nebula: a breath of wind in its own colour, and a few thin tones that swell and fade. All of it stays
// far behind the music.
import { ringing } from './ringing.js';

/**
 * wind: [pitch, how narrow, how loud, how many times a second it rises and falls], as many as there are. tones: see ringing.js
 * @param {number} level @param {number[][]} wind @param {number[][]} [tones]
 */
const hum = (level, wind, tones = []) => ({
  level,
  build(engine, to) {
    const { noise, gain, filter, swing, play } = engine;
    for (const [pitch, narrow, loud, speed] of wind) {
      const colour = filter('bandpass', pitch, narrow, gain(loud, to));
      swing(speed, gain(pitch * 0.3, colour.frequency));
      play(noise, { to: colour, loop: true, speed: 0.6 });
    }
    return ringing(engine, to, 0.1, tones);
  },
});

/** by the kinds in data/nebulae.js */
export const NEBULAE_HUM = {
  // a far fire
  pillars: hum(
    0.1,
    [
      [130, 0.8, 1.6, 0.13],
      [420, 1.5, 0.4, 0.31],
    ],
    [[50, 0.09]],
  ),
  // air between strings
  silk: hum(
    0.07,
    [[1900, 2, 0.35, 0.09]],
    [
      [81, 0.17],
      [86, 0.23],
      [93, 0.11],
    ],
  ),
  // nearly nothing, very low
  dark: hum(0.09, [[70, 1.4, 2.2, 0.05]], [[38, 0.07]]),
  // glass
  rings: hum(
    0.07,
    [[700, 3, 0.4, 0.07]],
    [
      [74, 0.13],
      [79, 0.19],
    ],
  ),
  // wires that hum
  web: hum(
    0.06,
    [[2600, 5, 0.4, 0.41]],
    [
      [62, 0.29],
      [69, 0.37],
      [88, 0.53],
    ],
  ),
  // wind through a narrow place
  hourglass: hum(0.1, [
    [360, 7, 1.6, 0.11],
    [820, 9, 0.8, 0.17],
  ]),
  // hollow
  bubble: hum(
    0.08,
    [
      [240, 11, 2, 0.06],
      [480, 14, 1, 0.09],
    ],
    [[67, 0.1]],
  ),
};
