// How the animals eat: lunges, baleen, jaws, sucking, water that runs through an open mouth, and every single krill.
import { clamp, min, PI, sin } from '../../core/math.js';
import { BRIGHT, clicks, DEEP, pulses, rush } from '../synth.js';

/** size of a mouthful, 1 is the humpback */
const MOUTH = {
  humpback: 1,
  bluewhale: 1.5,
  spermwhale: 0.8,
  orca: 0.5,
  dolphin: 0.3,
  narwhal: 0.35,
  whaleshark: 0.9,
  hammerhead: 0.35,
  manta: 0.6,
};

/** thousands of bristles that brush the water */
function paintBristles(strip, random) {
  const arc = (u) => sin(PI * min(1, u * 1.15)) ** 0.8;
  pulses(strip, {
    seconds: 2.5,
    pulseRate: (u) => 85 + 130 * arc(u),
    level: (u) => 0.5 * arc(u),
    body: [
      { pitch: 3300, decay: 0.0009, level: 1 },
      { pitch: 5600, decay: 0.0006, level: 0.8 },
      { pitch: 1700, decay: 0.0015, level: 0.5 },
    ],
    jitter: 0.5,
    shimmer: 0.8,
    random,
  });
  rush(strip, { seconds: 2.5, level: (u) => 0.5 * arc(u), low: 1500, high: (u) => 7500 - 3500 * u, random });
}
/** upper and lower jaw do not quite meet at the same time */
function paintClap(strip) {
  const teeth = [
    { pitch: 980, decay: 0.0035, level: 1 },
    { pitch: 2350, decay: 0.0018, level: 0.9 },
    { pitch: 5200, decay: 0.0007, level: 0.5 },
  ];
  clicks(strip, teeth, [
    { at: 0.001, level: 1 },
    { at: 0.013, level: 0.55 },
  ]);
}

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 * @param {ReturnType<typeof import('./shelf.js').createShelf>} painted
 * @param {() => import('../music.js').Music} currentMusic
 */
export function createEating(engine, { wet, echoing, ping, bubbles }, painted, currentMusic) {
  const { context, random, gain, filter, play, hiss, thud, noise, out } = engine;
  const flow = gain(0, out.effects.clear);
  play(noise, { to: filter('bandpass', 620, 0.8, flow), loop: true, speed: 0.8 });
  play(noise, { to: filter('highpass', 3800, 0.5, gain(0.22, flow)), loop: true, speed: 1.1 });

  let krillRun = 0; // how many krill came quickly after each other
  let lastKrill = -9;
  return {
    /** a lunge: tons of water rush into the throat pouch */
    gulp(species = 'humpback') {
      const at = context.currentTime;
      const size = MOUTH[species];
      const seconds = 0.7 + size * 0.8;
      thud({ at: at + 0.05, high: 120 / size ** 0.4, low: 30 / size ** 0.3, seconds: seconds * 1.1, level: 0.52, to: wet });
      hiss({
        at,
        shape: [
          [0.12, 0.24],
          [seconds * 0.5, 0.3],
          [seconds, 0],
        ],
        type: 'lowpass',
        pitch: 260,
        q: 1.2,
        to: wet,
        sweep: [
          [seconds * 0.35, 1700 / size ** 0.5],
          [seconds, 190],
        ],
      });
      hiss({
        at: at + 0.1,
        shape: [
          [seconds * 0.3, 0.09],
          [seconds * 1.2, 0],
        ],
        pitch: 2600,
        q: 0.6,
        to: wet,
      });
      bubbles(at + seconds * 0.5, 9, seconds * 0.8, 0.05);
    },
    /** water pressed out through the baleen, then the last drops */
    strain(species = 'humpback') {
      const at = context.currentTime;
      const bristles = painted('bristles', { seconds: 2.6, rate: DEEP, level: 0.12 }, (strip) => paintBristles(strip, random));
      play(bristles, { at, to: gain(0.48, ...wet), speed: 1 / MOUTH[species] ** 0.35 });
      bubbles(at + 1.5, 7, 1.3, 0.035);
    },
    /** jaws that clap */
    snap(species = 'dolphin') {
      const at = context.currentTime;
      const clap = painted('clap', { seconds: 0.09, rate: BRIGHT, level: 0.3 }, paintClap);
      play(clap, { at, to: gain(0.42, ...wet), speed: 0.75 + 0.35 / MOUTH[species] ** 0.4 });
      thud({ at, high: 150, low: 62, seconds: 0.1, level: 0.24, to: wet });
    },
    /** prey that disappears with a plop */
    suck() {
      const at = context.currentTime;
      hiss({
        at,
        shape: [
          [0.13, 0.22],
          [0.16, 0],
        ],
        pitch: 500,
        q: 1.1,
        to: wet,
        sweep: [[0.15, 1900]],
      });
      ping({ at: at + 0.14, note: 74, seconds: 0.07, level: 0.3, slide: 14, bend: 0.018 });
    },
    /** water that runs through an open mouth, 0..1. Call it in every frame */
    filterRush(amount) {
      flow.gain.setTargetAtTime(0.09 * clamp(amount), context.currentTime, 0.15);
    },
    /** One krill. Quick ones after each other climb a scale that fits the music */
    blip() {
      const at = context.currentTime;
      if (at - lastKrill < 0.05) return;
      if (at - lastKrill > 1.6) krillRun = 0;
      lastKrill = at;
      const note = currentMusic().sweet((krillRun < 11 ? krillRun : 5 + (krillRun % 7)) - 2);
      krillRun++;
      ping({ at, note, seconds: 0.16, level: 0.1, to: echoing });
      ping({ at, note: note + 12, seconds: 0.06, level: 0.03, type: 'triangle' });
    },
  };
}
