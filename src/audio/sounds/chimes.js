// What plants, crystals and lanterns answer when a song runs over them: bells of glass, wooden bars, bowls and chimes. And a star, which hums. They play notes of
// the chord that sounds just then, on the beat of the music, softer and duller the farther away they are, so it is like an echo that comes back from the hills.
import { clamp, exp, min } from '../../core/math.js';
import { FLIGHT } from '../../config.js';
import { closest, hertz } from '../music/notation.js';
import { BRIGHT, slowly } from '../synth.js';
import { createSeats } from '../voices/seats.js';

/**
 * What rings, by the names in world/growth/kinds.js, and a star. base: the pitch at which it is painted, in Hz, seconds: how long it can be heard, swell: seconds
 * until it is loudest, level: how loud it is. tones: how many times higher than the note each tone of the body is, how strong, and the seconds it takes to fade.
 * range: from which note the largest play to that of the smallest ones, 69 is the A at 440 Hz. rate: samples a second, fewer are enough for deep ones
 * @typedef {{ base: number, seconds: number, swell: number, level: number, tones: [number, number, number][], range: [number, number], rate?: number }} Body
 * @type {Record<string, Body>}
 */
const BODIES = {
  // bells of glass, touched with a soft stick
  glass: {
    ...{ base: 523, seconds: 2.6, swell: 0.004, level: 0.9, range: [67, 91] },
    tones: [
      [1, 1, 0.75],
      [2.76, 0.3, 0.34],
      [5.4, 0.1, 0.13],
      [8.93, 0.035, 0.05],
    ],
  },
  // a marimba: the fourth tone above its own is the only one that you hear beside it, and only for a moment
  wood: {
    ...{ base: 262, seconds: 1.1, swell: 0.003, level: 1.25, range: [48, 74] },
    tones: [
      [1, 1, 0.2],
      [3.93, 0.26, 0.055],
      [9.6, 0.09, 0.016],
    ],
  },
  // singing bowls. Two tones that are nearly the same beat against each other
  bowl: {
    ...{ base: 196, seconds: 5.4, swell: 0.05, level: 1, range: [43, 67] },
    tones: [
      [1, 1, 1.7],
      [1.0045, 0.75, 1.7],
      [2.71, 0.34, 0.95],
      [2.722, 0.22, 0.95],
      [5.16, 0.09, 0.4],
    ],
  },
  crystal: {
    ...{ base: 1047, seconds: 3, swell: 0.003, level: 0.55, range: [76, 98] },
    tones: [
      [1, 1, 0.8],
      [1.0032, 0.6, 0.8],
      [2.32, 0.3, 0.42],
      [3.01, 0.16, 0.3],
      [4.25, 0.07, 0.14],
    ],
  },
  // tubes of thin metal, as they hang at a door
  metal: {
    ...{ base: 523, seconds: 2.4, swell: 0.003, level: 0.7, range: [62, 88] },
    tones: [
      [1, 1, 0.55],
      [2.42, 0.5, 0.4],
      [3.91, 0.26, 0.26],
      [5.2, 0.12, 0.15],
      [6.7, 0.06, 0.08],
    ],
  },
  // a whole star, as deep as the ear goes, with sound waves that swell in it and beat against each other. Its upper tones are what a small speaker still plays
  star: {
    ...{ base: 65, seconds: 7.5, swell: 0.8, level: 1.6, range: [31, 46], rate: 12000 },
    tones: [
      [1, 1, 2.6],
      [1.006, 0.7, 2.6],
      [2, 0.62, 2.1],
      [2.009, 0.45, 2.1],
      [3.01, 0.42, 1.7],
      [4.02, 0.44, 1.6],
      [6.03, 0.46, 1.4],
      [8.05, 0.4, 1.2],
    ],
  },
};
const LOUD = 0.1; // one of them right beside you. Your own voice is four to five times as loud
const NEAR = 130; // units after which it is half as loud
const FAINTEST = 0.004;

/** @param {import('../synth.js').Strip} strip @param {Body} body */
function* paintBody(strip, { base, seconds, swell, tones }) {
  for (const [ratio, strength, fades] of tones)
    yield* slowly.tone(strip, {
      seconds,
      pitch: () => base * ratio,
      level: (u) => strength * min(1, (u * seconds) / swell) * exp((-u * seconds) / fades) * min(1, (1 - u) * 12),
      overtones: [1],
    });
}
/** by the names of the bodies @type {Record<string, import('./shelf.js').Painting>} */
const CHIMES = Object.fromEntries(
  Object.entries(BODIES).map(([name, body]) => [
    name,
    {
      name: `chime ${name}`,
      seconds: body.seconds,
      rate: body.rate ?? BRIGHT,
      level: 0.5,
      paint: (strip) => paintBody(strip, body),
    },
  ]),
);

/**
 * One plant that answers. rings: one of BODIES, wait: seconds until the song is there, size: 0 for the smallest of its kind to 1, distance: units, pan: -1 left ..
 * 1 right, strength: how much of the song is left, 0 to 1
 * @typedef {{ rings: string, wait: number, size: number, distance: number, pan: number, strength: number }} Answer
 */

/**
 * @param {import('../engine.js').Engine} engine
 * @param {import('./shelf.js').Shelf} shelf
 * @param {() => import('../music.js').Music} currentMusic
 */
export function createChimes(engine, shelf, currentMusic) {
  const { context, light, gain, filter, panner, play, out } = engine;
  const takeSeat = createSeats(context, light ? 12 : 26);
  shelf.expect(...Object.values(CHIMES));

  /** @param {Answer} answer */
  function ring({ rings, wait, size, distance, pan, strength }) {
    const body = BODIES[rings];
    const loud = (LOUD * body.level * strength) / (1 + distance / NEAR);
    if (loud < FAINTEST) return;
    const at = currentMusic().onBeat(context.currentTime + wait + distance / FLIGHT.soundSpeed);
    const [low, high] = body.range;
    const note = closest(currentMusic().chord(at), high - (high - low) * clamp(size));
    const until = at + body.seconds;
    let stop = null;
    if (!takeSeat({ loud, until, stop: () => stop() })) return;
    const dull = filter('lowpass', 900 + 14000 * exp(-distance / 260), 0.4, panner(clamp(pan, -0.85, 0.85), out.effects.water));
    // the farther away, the more of it comes back from the hills
    const dry = gain(loud, dull);
    const far = gain(loud * (0.5 + min(1.4, distance / 160)), out.effects.reverb);
    const echo = gain(loud * 0.35, out.effects.echo);
    const source = play(shelf.take(CHIMES[rings]), { at, to: dry, speed: hertz(note) / body.base });
    source.connect(far);
    source.connect(echo);
    stop = () => {
      for (const { gain: level } of [dry, far, echo]) level.setTargetAtTime(0, context.currentTime, 0.03);
      source.stop(context.currentTime + 0.15);
    };
  }
  return {
    /** some plants answer a song. They sound when it reaches them @param {Answer[]} answers */
    chimes: (answers) => answers.forEach(ring),
  };
}
