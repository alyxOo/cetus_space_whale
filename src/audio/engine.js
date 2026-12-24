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
  const effects = gain(0.9, master); // what you do yourself is heard through your own body and stays clear
  const voices = gain(1, water);
  const aside = gain(1, water); // the music steps aside while an animal speaks
  const music = gain(0.5, aside);

  const noise = createNoise(context, random);
  const room = context.createConvolver();
  room.buffer = createDeepWater(context, { noise, random, seconds: light ? 2.6 : 4.8 });
  room.connect(gain(0.9, water));
  const reverb = gain(1, room);
  const { echo, follow } = createEcho(nodes, water, reverb);

  let presence = 0; // how strongly an animal is speaking right now, 0..1
  return {
    context,
    light,
    random,
    noise,
    ...nodes,
    ...createBursts(context, nodes, { noise, random }),
    out: { music, voices, effects, reverb, echo, water },
    /** the echo follows the beat of the music */
    setEcho: follow,
    /** 0 silent, 1 as loud as it should be */
    setVolume(value, seconds = 0.12) {
      master.gain.setTargetAtTime(value, context.currentTime, seconds / 3);
    },
    /** the muffled world inside a cloud of gas */
    muffle(on) {
      water.frequency.setTargetAtTime(on ? MUFFLED : OPEN, context.currentTime, on ? 0.08 : 0.12);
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
