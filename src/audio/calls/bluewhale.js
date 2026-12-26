// The voice of the blue whale, played half an octave to one and a half octaves higher than in nature, so that people and small speakers can hear it.
import { sin, TAU } from '../../core/math.js';
import { createStrip, DEEP, pulses, resonate, rush, tone, wander } from '../synth.js';
import { glide, steady, swell } from './curves.js';
import { larynx } from './larynx.js';

/** the hollow spaces of the largest body there is */
const hall = (size) => [
  { pitch: 92 * size, q: 1.6, level: 1 },
  { pitch: 210 * size, q: 2.6, level: 0.9 },
  { pitch: 430 * size, q: 3.5, level: 0.55 },
];

/** the pulsed A call: energy near 90 Hz, broken into pulses, swelling and fading about once a second */
function pulsedCall(who, turn) {
  const seconds = 5.2 / who.haste;
  const strip = createStrip(seconds, DEEP);
  const ends = swell(0.08, 0.12);
  pulses(strip, {
    seconds,
    pulseRate: steady(24 * who.pitch),
    level: (u) => ends(u) * (0.35 + 0.65 * (0.5 + 0.5 * sin(u * seconds * TAU * 1.45)) ** 1.3),
    body: [
      { pitch: 134 * who.pitch, decay: 0.035, level: 1 },
      { pitch: 268 * who.pitch, decay: 0.016, level: 0.42 },
      { pitch: 402 * who.pitch, decay: 0.009, level: 0.2 },
    ],
    jitter: 0.012,
    shimmer: 0.06,
    random: who.random(turn),
  });
  return { strip, pause: 1.6 };
}
/** the B call: one long tone that sinks very slowly. In nature 15 to 20 s at 16 Hz with a strong third harmonic at 48 Hz */
function longTone(who, turn) {
  const random = who.random(turn);
  const seconds = 5.8 / who.haste;
  const strip = createStrip(seconds, DEEP);
  const start = 45 * who.pitch;
  const breath = wander(random, seconds, 2.5);
  const ends = swell(0.1, 0.22);
  const level = (u) => ends(u) * (0.9 + 0.1 * breath(u));
  tone(strip, {
    seconds,
    pitch: glide([0, 0.08, 0.35, 1], [start * 1.06, start, start * 0.985, start * 0.915]),
    level,
    overtones: [0.3, 0.32, 1, 0.42, 0.55, 0.32, 0.36, 0.24, 0.22, 0.16, 0.14, 0.1, 0.09, 0.07],
  });
  rush(strip, { seconds, level: (u) => level(u) * 0.12, low: 60, high: 260, random });
  resonate(strip, hall(who.size), 0.45);
  return { strip, pause: 2.4 };
}
/** D calls: short sweeps down, 90 to 25 Hz in nature, exchanged by animals that feed */
function sweepsDown(who, turn, count) {
  const random = who.random(turn);
  const strip = createStrip(count * 1.75 + 0.3, DEEP);
  for (let i = 0; i < count; i++) {
    const top = random.span(155, 185) * who.pitch;
    larynx(strip, {
      at: i * 1.75,
      seconds: random.span(1.25, 1.6) / who.haste,
      pitch: glide([0, 0.2, 1], [top, top * 0.86, top * 0.38]),
      level: swell(0.12, 0.45),
      slope: 1.05,
      creak: 0.12,
      beats: 19,
      air: 0.06,
      random,
    });
  }
  resonate(strip, hall(who.size), 0.4);
  return { strip, pause: 1.4 };
}

/** @type {import('../calls.js').SpeciesVoice} */
export const bluewhale = {
  level: 0.21,
  carry: 3,
  phrase: { parts: 2, each: 7.4 },
  kinds: {
    call: longTone,
    answer: (who, turn) => sweepsDown(who, turn, 2),
    song: (who, turn) => (turn % 2 ? longTone : pulsedCall)(who, turn),
    click: (who, turn) => sweepsDown(who, turn, 1),
    buzz: (who, turn) => sweepsDown(who, turn, 1),
    whisper: (who, turn) => ({ ...sweepsDown(who, turn, 1), loud: 0.35 }),
  },
};
