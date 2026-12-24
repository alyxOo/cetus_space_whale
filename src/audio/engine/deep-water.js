// The deep water around every sound: a few late echoes from far away layers, then a long tail that turns dark, because water swallows high notes first.
import { exp, min, PI, sin } from '../../core/math.js';

const ECHOES = 7;

/**
 * What one clap sounds like down there. The sound card lays it over everything that is sent into the water
 * @param {BaseAudioContext} context
 * @param {{ noise: AudioBuffer, random: import('../synth.js').Random, seconds: number }} options
 */
export function createDeepWater(context, { noise, random, seconds }) {
  const { sampleRate } = context;
  const length = (sampleRate * seconds) | 0;
  const buffer = context.createBuffer(2, length, sampleRate);
  const source = noise.getChannelData(0);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let a = 0;
    let b = 0;
    let open = 0;
    let loud = 0;
    for (let i = 0; i < length; i++) {
      if (i % 64 === 0) {
        const t = i / length;
        open = 0.42 * exp(-t * 5.2) + 0.03;
        loud = (1 - t) ** 3.2 * min(1, i / 700) * (1 + 1.6 * exp(-t * 26));
      }
      a += (source[(i * 7 + side * 31337) % source.length] - a) * open;
      b += (a - b) * open;
      data[i] = b * loud;
    }
    for (let k = 0; k < ECHOES; k++) {
      const at = ((0.045 + 0.06 * k + random.span(0, 0.05)) * sampleRate) | 0;
      const strength = (k % 2 ? -1 : 1) * 0.06 * 0.74 ** k;
      for (let i = 0; i < 90; i++) if (at + i < length) data[at + i] += strength * sin((PI * i) / 90);
    }
  }
  return buffer;
}
