// The sound desk: where everything is mixed, the deep water around it, and small tools to build sounds with.
// Works on a running AudioContext and on an OfflineAudioContext, so tests can render what the player would hear.
import { clamp, exp, max } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { createBursts } from './engine/bursts.js';
import { createDeepWater } from './engine/deep-water.js';
import { createNodes } from './engine/nodes.js';

/** @typedef {ReturnType<typeof createEngine>} Engine */

const OPEN = 18000; // Hz, higher than most people hear
const MUFFLED = 460; // what still passes inside a cloud of gas
const UNDER_WATER = 880; // and under water, where sound gets much farther

function press(context, settings, target) {
  const node = context.createDynamicsCompressor();
  for (const [key, value] of Object.entries(settings)) node[key].value = value;
  node.connect(target);
  return node;
}
/** noise to filter waves, wind and drums from */
function createNoise(context, random) {
  const { sampleRate } = context;
  const noise = context.createBuffer(1, (sampleRate * 2.3) | 0, sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  return noise;
}
/** an echo that bounces from left to right */
function createEcho({ gain, filter, panner, delay }, water, reverb) {
  const echo = gain(1);
  const first = delay(0.3, panner(-0.65, gain(0.5, water)), 2);
  const second = delay(0.3, panner(0.65, gain(0.5, water)), 2);
  const dull = filter('lowpass', 3000, 0.3, first);
  echo.connect(dull);
  first.connect(second);
  second.connect(gain(0.38, dull));
  second.connect(gain(0.22, reverb));
  const follow = (seconds) => (first.delayTime.value = second.delayTime.value = seconds);
  return { echo, follow };
}

/** A soft limit for many sounds at once: what is louder than the threshold grows only a third as fast, and it lets go slowly, so nobody hears it breathe */
const CROWD = { threshold: -14, knee: 0, ratio: 3, attack: 0.004, release: 0.5 };
/**
 * Browsers make up for a part of what a compressor may take, as the standard says, also for what it never touches. This takes it back, so soft sounds stay as
 * they are
 */
const MAKES_UP = 10 ** ((0.6 * CROWD.threshold * (1 - 1 / CROWD.ratio)) / 20);

/**
 * A part of the sound that has a fader of its own: the music, the voices of the animals or everything else. Its ways lead through the water, clear
 * through your own body, into the reverb and into the echo, and the fader is on all of them. enter(fader): what stands before the fader
 * @template {string} Way
 * @param {{ context: BaseAudioContext, gain: (value: number, target: AudioNode) => GainNode }} tools
 * @param {Record<Way, AudioNode>} ways
 * @param {(fader: GainNode) => AudioNode} [enter]
 */
function createPart({ context, gain }, ways, enter = (fader) => fader) {
  const names = /** @type {Way[]} */ (Object.keys(ways));
  const all = names.map((way) => gain(1, ways[way]));
  const doors = /** @type {Record<Way, AudioNode>} */ (Object.fromEntries(names.map((way, i) => [way, enter(all[i])])));
  return Object.assign(doors, {
    /** value: 0 silent, 1 as loud as it should be */
    fade: (value, seconds) => all.forEach((fader) => fader.gain.setTargetAtTime(value, context.currentTime, seconds / 3)),
  });
}

/**
 * light: fewer voices and a shorter reverb, for phones
 * @param {BaseAudioContext} context
 */
export function createEngine(context, { light = false } = {}) {
  const random = createRandom(7);
  const nodes = createNodes(context);
  const { gain, filter } = nodes;

  /* the way out: everything -> glue -> limiter -> loudspeaker */
  const limiter = press(context, { threshold: -4, knee: 3, ratio: 20, attack: 0.002, release: 0.09 }, gain(0.62, context.destination));
  const glue = press(context, { threshold: -15, knee: 12, ratio: 2.5, attack: 0.012, release: 0.25 }, limiter);
  const master = gain(1, glue);
  const water = filter('lowpass', OPEN, 0.7, master); // closes when you swim inside a cloud of gas
  const clear = gain(0.9, master); // what you do yourself is heard through your own body and stays clear
  const aside = gain(1, water); // the music steps aside while an animal speaks

  const noise = createNoise(context, random);
  const room = context.createConvolver();
  room.buffer = createDeepWater(context, { noise, random, seconds: light ? 2.6 : 4.8 });
  room.connect(gain(0.9, water));
  const reverb = gain(1, room);
  const { echo, follow } = createEcho(nodes, water, reverb);
  const desk = { context, gain };
  const out = {
    music: createPart(desk, { water: gain(0.5, aside), reverb, echo }),
    voices: createPart(desk, { water, clear, reverb, echo }),
    effects: createPart(desk, { water, clear, reverb, echo }, (fader) => press(context, CROWD, gain(MAKES_UP, fader))),
  };

  let presence = 0; // how strongly an animal is speaking right now, 0..1
  return {
    context,
    light,
    random,
    noise,
    ...nodes,
    ...createBursts(context, nodes, { noise, random }),
    out,
    /** the echo follows the beat of the music */
    setEcho: follow,
    /** part: one of `out`, or 'all'. value: 0 silent, 1 as loud as it should be */
    setVolume(part, value, seconds = 0.12) {
      if (part === 'all') master.gain.setTargetAtTime(value, context.currentTime, seconds / 3);
      else out[part].fade(value, seconds);
    },
    /** the muffled world inside a cloud of gas, or in a sea */
    muffle(on, isSea = false) {
      water.frequency.setTargetAtTime(on ? (isSea ? UNDER_WATER : MUFFLED) : OPEN, context.currentTime, on ? 0.08 : 0.12);
    },
    /** tells the music how strongly an animal is heard. Call it with every new sound, tick() lets it fade */
    speaking(strength) {
      presence = max(presence, clamp(strength));
    },
    tick(dt) {
      aside.gain.setTargetAtTime(1 - 0.45 * presence, context.currentTime, 0.14);
      presence *= exp(-dt / 0.55);
    },
  };
}
