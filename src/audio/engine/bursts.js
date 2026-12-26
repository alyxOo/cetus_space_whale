// The two short sounds that waves, breath and drums are made of: a burst of filtered noise and a round thud that falls.
import { max } from '../../core/math.js';

const MIDDLE = 480; // Hz, half way between what the loudspeaker of a phone begins to play and what does not belong to a deep sound any more

/**
 * @param {BaseAudioContext} context
 * @param {ReturnType<typeof import('./nodes.js').createNodes>} nodes
 * @param {{ noise: AudioBuffer, random: import('../synth.js').Random }} source
 */
export function createBursts(context, { filter, play }, { noise, random }) {
  const send = (node, to) => [to].flat().forEach((target) => node.connect(target));
  /**
   * shape: [seconds after the start, loudness], ascending. pitch, q: the filter. sweep: [seconds after the start, Hz], where its pitch goes
   * @param {{ at: number, shape: [number, number][], type?: BiquadFilterType, pitch: number, q?: number, to: AudioNode | AudioNode[],
   *   sweep?: [number, number][] }} burst
   */
  const hiss = ({ at, shape, type = 'bandpass', pitch, q = 0.7, to, sweep }) => {
    const level = context.createGain();
    const end = shape.at(-1)[0];
    level.gain.setValueAtTime(0, at);
    shape.forEach(([time, value]) => level.gain.linearRampToValueAtTime(value, at + max(time, 0.001)));
    send(level, to);
    const color = filter(type, pitch, q, level);
    if (sweep) {
      color.frequency.setValueAtTime(pitch, at);
      sweep.forEach(([time, value]) => color.frequency.exponentialRampToValueAtTime(value, at + time));
    }
    play(noise, { at, to: color, from: random.span(0, 0.2), loop: end > 1.9, seconds: end + 0.03 });
  };
  /**
   * high, low: from which pitch to which it falls, in Hz. rough: how much of a breath in the middle goes with it, compared with level. It is all that is left of such
   * a sound on a phone, see research/sound.md
   * @param {{ at: number, high: number, low: number, seconds: number, level: number, to: AudioNode | AudioNode[], rough?: number }} stroke
   */
  const thud = ({ at, high, low, seconds, level, to, rough = 0 }) => {
    const swing = context.createOscillator();
    const loud = context.createGain();
    swing.frequency.setValueAtTime(high, at);
    swing.frequency.exponentialRampToValueAtTime(low, at + seconds * 0.45);
    loud.gain.setValueAtTime(level, at);
    loud.gain.exponentialRampToValueAtTime(0.0008, at + seconds);
    swing.connect(loud);
    send(loud, to);
    swing.start(at);
    swing.stop(at + seconds + 0.02);
    if (!rough) return;
    /** @type {[number, number][]} */
    const shape = [
      [0.006, level * rough],
      [seconds * 0.2, level * rough * 0.35],
      [seconds * 0.7, 0],
    ];
    hiss({ at, shape, pitch: MIDDLE, to, sweep: [[seconds * 0.6, MIDDLE * 0.6]] });
  };
  return { hiss, thud };
}
