// Short soft tones: food, gates and good news are made of them, and bubbles are many of them at once.
import { hertz } from '../music/notation.js';

/** @param {import('../engine.js').Engine} engine */
export function createTones({ context, random, gain, filter, out }) {
  /** where the sounds of your own body go: straight to the ear, and a little into the deep water */
  const wet = [out.effects.clear, gain(0.45, out.effects.reverb)];
  /** the same with an echo in time with the music */
  const echoing = [...wet, out.effects.echo];

  /**
   * bright: the highest pitch that passes, in Hz. slide: how many half tones lower it begins, bend: about how many seconds it takes to get up there
   * @param {{ at: number, note: number, seconds: number, level: number, type?: OscillatorType, bright?: number, slide?: number, bend?: number,
   *   to?: AudioNode[] }} tone
   */
  const ping = ({ at, note, seconds, level, type = 'sine', bright = 6000, slide = 0, bend = 0.02, to = wet }) => {
    const swing = context.createOscillator();
    const loud = context.createGain();
    swing.type = type;
    swing.frequency.setValueAtTime(hertz(note - slide), at);
    if (slide) swing.frequency.setTargetAtTime(hertz(note), at, bend);
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(level, at + 0.006);
    loud.gain.setTargetAtTime(0, at + seconds * 0.35, seconds * 0.3);
    swing.connect(filter('lowpass', bright, 0.5, loud));
    to.forEach((target) => loud.connect(target));
    swing.start(at);
    swing.stop(at + seconds * 2.4 + 0.05);
  };
  /**
   * spread: seconds in which they rise
   * @param {number} at @param {number} count @param {number} spread @param {number} level @param {AudioNode[]} [to]
   */
  const bubbles = (at, count, spread, level, to = wet) => {
    for (let i = 0; i < count; i++)
      ping({
        at: at + random() * spread,
        note: random.span(58, 84),
        seconds: random.span(0.03, 0.08),
        level: level * random.span(0.4, 1),
        slide: random.span(4, 10),
        bend: 0.025,
        to,
      });
  };
  return { wet, echoing, ping, bubbles };
}
