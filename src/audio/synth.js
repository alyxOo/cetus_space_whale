// Paints sound sample by sample, for what oscillators and filters alone cannot do: folds that creak, clicks that bounce inside a head.
// Needs no browser, so test/calls.test.mjs can check every call.
import { abs, ceil, cos, exp, floor, max, min, PI, sin, sqrt, TAU, tan } from '../core/math.js';

/**
 * @typedef {{ rate: number, samples: Float32Array }} Strip a sound that is being painted. rate: samples a second
 * @typedef {(u: number) => number} Curve something that changes during a sound. u runs from 0 at its start to 1 at its end
 * @typedef {{ pitch: number, decay: number, level: number }} Ring one tone of a body that was struck, in Hz, and the seconds it takes to fade
 * @typedef {ReturnType<typeof import('../core/random.js').createRandom>} Random
 */

/** samples a second. Enough for folds of skin, breath and water, less work than the other one */
export const DEEP = 24000;
/** samples a second. What whistles and clicks need */
export const BRIGHT = 44100;

const STEP = 32; // curves are read every so many samples and joined by straight lines
const PERIOD = 2048;
const BIT = 4096; // samples in one go, for whoever paints slowly

/** @returns {Strip} */
export const createStrip = (seconds, rate) => ({ rate, samples: new Float32Array(ceil(seconds * rate)) });

const periods = new Map();
/** one period of a wave, given the strength of each overtone */
function periodOf(overtones) {
  const key = overtones.map((x) => x.toFixed(3)).join();
  let wave = periods.get(key);
  if (!wave) {
    wave = new Float32Array(PERIOD + 1);
    overtones.forEach((strength, k) => {
      for (let i = 0; i <= PERIOD; i++) wave[i] += strength * sin(((k + 1) * TAU * i) / PERIOD + k * 0.7);
    });
    if (periods.size > 60) periods.clear();
    periods.set(key, wave);
  }
  return wave;
}

/** overtones that fall off like 1 / k^slope. A small slope buzzes, a large one hums */
export const falling = (count, slope) => Array.from({ length: count }, (_, k) => (k + 1) ** -slope);

/**
 * a line that wanders between -1 and 1 and turns so many times a second. Nothing alive holds a perfectly steady note
 * @param {Random} random
 * @returns {Curve}
 */
export function wander(random, seconds, turns) {
  const points = Array.from({ length: ceil(seconds * turns) + 2 }, () => random.span(-1, 1));
  return (u) => {
    const x = max(0, min(1, u)) * (points.length - 2);
    const i = floor(x);
    const k = (x - i) * (x - i) * (3 - 2 * (x - i));
    return points[i] * (1 - k) + points[min(i + 1, points.length - 1)] * k;
  };
}

const span = (strip, at, seconds) => {
  const from = floor(at * strip.rate);
  return { from, count: min(floor(seconds * strip.rate), strip.samples.length - from) };
};

/* ---------- four brushes. Each of them stops after a little while, for whoever has something else to do in between, see slowly ---------- */

/** the next samples of a tone. phase: how far it is on its wave. Returns how far it is then */
function ride(samples, from, end, { wave, phase, speed, faster, loud, louder }) {
  for (let i = from; i < end; i++) {
    const k = phase | 0;
    samples[i] += (wave[k] + (wave[k + 1] - wave[k]) * (phase - k)) * loud;
    phase += speed;
    if (phase >= PERIOD) phase -= PERIOD;
    speed += faster;
    loud += louder;
  }
  return phase;
}
/**
 * a voiced tone. pitch in Hz
 * @param {Strip} strip
 * @param {{ at?: number, seconds: number, pitch: Curve, level: Curve, overtones: number[] }} sound
 */
function* toneSlowly(strip, { at = 0, seconds, pitch, level, overtones }) {
  const { samples, rate } = strip;
  const { from, count } = span(strip, at, seconds);
  let highest = 0;
  for (let i = 0; i <= 24; i++) highest = max(highest, pitch(i / 24));
  const wave = periodOf(overtones.slice(0, max(1, floor((rate * 0.46) / highest))));
  const perSample = PERIOD / rate;
  let phase = 0;
  for (let i = 0; i < count; i += STEP) {
    if (i && i % BIT === 0) yield;
    const next = min(1, (i + STEP) / count);
    const speed = pitch(i / count) * perSample;
    const loud = level(i / count);
    const [faster, louder] = [(pitch(next) * perSample - speed) / STEP, (level(next) - loud) / STEP];
    phase = ride(samples, from + i, from + min(i + STEP, count), { wave, phase, speed, faster, loud, louder });
  }
}

/**
 * how one pulse rings: a sum of damped tones
 * @param {Ring[]} body
 */
function ringing(body, rate) {
  const longest = body.reduce((a, b) => max(a, b.decay), 0);
  const shape = new Float32Array(ceil(min(longest * 6, 0.25) * rate) + 2);
  for (const { pitch, decay, level } of body) {
    if (pitch > rate * 0.46) continue;
    const swell = max(1, (rate / pitch) * 0.25); // no knock at the very start
    for (let i = 0; i < shape.length; i++) {
      const start = i < swell ? 0.5 - 0.5 * cos((PI * i) / swell) : 1;
      shape[i] += level * start * sin((TAU * pitch * i) / rate) * exp(-i / (decay * rate));
    }
  }
  return shape;
}
const STAMPS = 6 * BIT; // it is simpler than the other brushes, and quicker
function stamp(samples, shape, position, loud) {
  const first = floor(position);
  const part = position - first;
  const end = min(shape.length, samples.length - first);
  let before = 0;
  for (let i = max(0, -first); i < end; i++) {
    const value = shape[i];
    samples[first + i] += loud * (value * (1 - part) + before * part);
    before = value;
  }
}

/**
 * A train of pulses, each ringing through the body: folds of skin at low rates, clicks at any rate.
 * pulseRate: pulses a second. body: may change while it sounds. jitter: how uneven the pulses come, shimmer: how unequal their loudness is
 * @param {Strip} strip
 * @param {{ at?: number, seconds: number, pulseRate: Curve, level: Curve, body: Ring[] | ((u: number) => Ring[]), jitter?: number, shimmer?: number,
 *   random: Random }} sound
 */
function* pulsesSlowly(strip, { at = 0, seconds, pulseRate, level, body, jitter = 0.02, shimmer = 0.12, random }) {
  const { samples, rate } = strip;
  const moving = typeof body === 'function';
  const shapes = [];
  let t = 0;
  let painted = 0;
  while (t < seconds) {
    const u = t / seconds;
    const k = moving ? min(9, floor(u * 10)) : 0;
    shapes[k] ??= ringing(moving ? body((k + 0.5) / 10) : body, rate);
    stamp(samples, shapes[k], (at + t) * rate, level(u) * (1 + random.span(-shimmer, shimmer)));
    t += (1 + random.span(-jitter, jitter)) / max(0.5, pulseRate(u));
    painted += shapes[k].length;
    if (painted < STAMPS) continue;
    painted = 0;
    yield;
  }
}

/**
 * single clicks at given times
 * @param {Strip} strip
 * @param {Ring[]} body
 * @param {{ at: number, level: number }[]} list
 */
function* clicksSlowly(strip, body, list) {
  const shape = ringing(body, strip.rate);
  const count = ceil(STAMPS / shape.length);
  for (const [i, { at, level }] of list.entries()) {
    if (i && i % count === 0) yield;
    stamp(strip.samples, shape, at * strip.rate, level);
  }
}

/** the next samples of air that rushes through three filters. flow: how far each of them has been filled, and how far they are open */
function blow(samples, from, end, flow) {
  const { random, lowK, highK, louder } = flow;
  let { a, b, under, loud } = flow;
  for (let i = from; i < end; i++) {
    a += (random() * 2 - 1 - a) * highK;
    b += (a - b) * highK;
    under += (b - under) * lowK;
    samples[i] += (b - under) * loud;
    loud += louder;
  }
  Object.assign(flow, { a, b, under });
}
/**
 * air or water rushing. low and high are the edges of the band in Hz
 * @param {Strip} strip
 * @param {{ at?: number, seconds: number, level: Curve, low: number | Curve, high: number | Curve, random: Random }} sound
 */
function* rushSlowly(strip, { at = 0, seconds, level, low, high, random }) {
  const { samples, rate } = strip;
  const { from, count } = span(strip, at, seconds);
  const read = (edge, u) => 1 - exp((-TAU * (typeof edge === 'function' ? edge(u) : edge)) / rate);
  const flow = { random, a: 0, b: 0, under: 0, lowK: 0, highK: 0, loud: 0, louder: 0 };
  for (let i = 0; i < count; i += STEP) {
    if (i && i % BIT === 0) yield;
    flow.lowK = read(low, i / count);
    flow.highK = read(high, i / count);
    flow.loud = level(i / count);
    flow.louder = (level(min(1, (i + STEP) / count)) - flow.loud) / STEP;
    blow(samples, from + i, from + min(i + STEP, count), flow);
  }
}

/** The four brushes for sounds that nobody waits for: yield* slowly.tone(strip, sound) */
export const slowly = { tone: toneSlowly, pulses: pulsesSlowly, clicks: clicksSlowly, rush: rushSlowly };
/**
 * and for those that are needed now
 * @template {any[]} Sound
 * @param {(...sound: Sound) => Generator} brush
 * @returns {(...sound: Sound) => void}
 */
const atOnce =
  (brush) =>
  (...sound) => {
    for (const step of brush(...sound)) void step;
  };
export const tone = atOnce(toneSlowly);
export const pulses = atOnce(pulsesSlowly);
export const clicks = atOnce(clicksSlowly);
export const rush = atOnce(rushSlowly);

/**
 * sends the sound through the hollow spaces of a body. dry: how much passes unchanged
 * @param {Strip} strip
 * @param {{ pitch: number, q: number, level: number }[]} rooms
 */
export function resonate(strip, rooms, dry) {
  const { samples, rate } = strip;
  const count = samples.length;
  const sum = new Float32Array(count);
  for (const { pitch, q, level } of rooms) {
    const g = tan((PI * min(pitch, rate * 0.42)) / rate);
    const scale = 1 / (1 + g / q + g * g);
    let low = 0;
    let band = 0;
    for (let i = 0; i < count; i++) {
      const high = (samples[i] - (1 / q + g) * band - low) * scale;
      const middle = band + g * high;
      band = middle + g * high;
      const under = low + g * middle;
      low = under + g * middle;
      sum[i] += (middle / q) * level;
    }
  }
  for (let i = 0; i < count; i++) samples[i] = samples[i] * dry + sum[i];
}

/**
 * takes away what lies below low and above high
 * @param {Strip} strip
 */
export function trim(strip, low, high) {
  const { samples, rate } = strip;
  const lowK = 1 - exp((-TAU * low) / rate);
  const highK = 1 - exp((-TAU * high) / rate);
  let a = 0;
  let b = 0;
  let under = 0;
  for (let i = 0; i < samples.length; i++) {
    a += (samples[i] - a) * highK;
    b += (a - b) * highK;
    under += (b - under) * lowK;
    samples[i] = b - under;
  }
}

/**
 * soft ends, and always the same strength: the loud parts reach level on average, single peaks never pass 0.98. fade: seconds
 * @param {Strip} strip
 */
export function finish(strip, level, fade) {
  const { samples, rate } = strip;
  const count = samples.length;
  // whatever lies below 18 Hz only moves the loudspeaker
  const k18 = (TAU * 18) / rate;
  for (let i = 0, under = 0; i < count; i++) samples[i] -= under += (samples[i] - under) * k18;
  const soft = min(count >> 1, ceil(fade * rate));
  for (let i = 0; i < soft; i++) {
    const k = 0.5 - 0.5 * cos((PI * i) / soft);
    samples[i] *= k;
    samples[count - 1 - i] *= k;
  }
  // strength of the loudest half of all short blocks
  const size = ceil(rate * 0.02);
  const blocks = [];
  let peak = 1e-6;
  for (let i = 0; i < count; i += size) {
    let energy = 0;
    const end = min(count, i + size);
    for (let j = i; j < end; j++) {
      energy += samples[j] * samples[j];
      peak = max(peak, abs(samples[j]));
    }
    blocks.push(energy / size);
  }
  blocks.sort((a, b) => b - a);
  const half = blocks.slice(0, max(1, blocks.length >> 1));
  const strength = sqrt(half.reduce((a, b) => a + b, 0) / half.length) + 1e-6;
  const scale = min(level / strength, 0.98 / peak);
  for (let i = 0; i < count; i++) samples[i] *= scale;
}
