// Whale shark, hammerhead and manta. Fish have no voice, what you hear instead is a large body that moves water.
import { ease, min, PI, sin } from '../../core/math.js';
import { createStrip, DEEP, rush, tone } from '../synth.js';
import { glide } from './curves.js';

/** the deep push of a very large tail */
function boom(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(1.3, DEEP);
  const deep = random.span(70, 82) * who.pitch;
  tone(strip, {
    seconds: 1.1,
    pitch: glide([0, 0.25, 1], [deep * 1.25, deep, deep * 0.55]),
    level: (u) => ease(u / 0.05) * (1 - u) ** 2,
    overtones: [1, 0.55, 0.3, 0.18, 0.1],
  });
  rush(strip, { at: 0.03, seconds: 1.2, level: (u) => 1.1 * ease(u / 0.18) * (1 - u) ** 2, low: 90, high: (u) => 650 - 420 * u, random });
  return { strip, pause: 1.5 };
}
/** two quick strokes of a slim tail */
function swish(who, turn) {
  const random = who.random(turn);
  const every = 0.34;
  const strip = createStrip(2 * every + 0.35, DEEP);
  for (const at of [0, every]) {
    rush(strip, {
      at,
      seconds: 0.42,
      level: (u) => sin(PI * min(1, u * 1.25)) ** 2,
      low: (u) => 240 + 900 * sin(PI * u),
      high: (u) => 1300 + 3600 * sin(PI * u),
      random,
    });
    tone(strip, {
      at: at + 0.1,
      seconds: 0.24,
      pitch: glide([0, 1], [118 * who.pitch, 52 * who.pitch]),
      level: (u) => 0.5 * ease(u / 0.05) * (1 - u) ** 2,
      overtones: [1, 0.4, 0.2],
    });
  }
  return { strip, pause: 1.2 };
}
/** broad wings that clap on the water */
function slap(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(1.1, DEEP);
  rush(strip, { seconds: 0.05, level: (u) => 3 * (1 - u) ** 2, low: 300, high: 7000, random });
  tone(strip, {
    seconds: 0.4,
    pitch: glide([0, 0.2, 1], [210 * who.pitch, 120 * who.pitch, 58 * who.pitch]),
    level: (u) => ease(u / 0.015) * (1 - u) ** 2.4,
    overtones: [1, 0.5, 0.25, 0.12],
  });
  rush(strip, {
    at: 0.04,
    seconds: 1,
    level: (u) => 0.55 * ease(u / 0.1) * (1 - u) ** 2.2,
    low: 350,
    high: (u) => 4200 - 3000 * u,
    random,
  });
  return { strip, pause: 1.4 };
}

const softly = (strike) => (who, turn) => ({ ...strike(who, turn), loud: 0.6 });
/** whatever a fish wants to say, it says with the same stroke */
const everythingWith = (strike) => ({
  call: strike,
  answer: softly(strike),
  song: softly(boom),
  click: softly(strike),
  buzz: softly(strike),
  whisper: softly(strike),
});

/** @type {import('../calls.js').SpeciesVoice} */
export const whaleshark = { level: 0.22, carry: 0.6, kinds: everythingWith(boom) };
/** @type {import('../calls.js').SpeciesVoice} */
export const hammerhead = { level: 0.2, carry: 0.5, kinds: everythingWith(swish) };
/** @type {import('../calls.js').SpeciesVoice} */
export const manta = { level: 0.24, carry: 0.5, kinds: everythingWith(slap) };
