// What the notes of all instruments are made of: a loudness that rises, falls to a level it holds and fades out, and waves that run until then.
import { hertz } from '../notation.js';

/**
 * Begins a note. Whatever is connected to its `body` is heard with it.
 * level: how loud it is at its peak, attack: seconds to get there. hold: the share that stays after the first moment.
 * decay, release: about how many seconds it takes to fall to that, and to fade in the end
 * @param {import('../../engine.js').Engine} engine
 * @param {AudioNode} fader
 * @param {{ at: number, seconds: number, level?: number, attack?: number, hold: number, decay?: number, release: number }} shape
 */
export function createNote({ context, filter, swing }, fader, { at, seconds, level = 1, attack = 0.005, hold, decay = 0.12, release }) {
  const until = at + seconds + release * 6;
  const body = context.createGain();
  body.gain.setValueAtTime(0, at);
  body.gain.linearRampToValueAtTime(level, at + attack);
  body.gain.setTargetAtTime(level * hold, at + attack, decay);
  body.gain.setTargetAtTime(0, at + seconds, release);
  body.connect(fader);
  return {
    body,
    until,
    /** cents: how far it is out of tune, 100 are a half tone */
    wave: (type, note, target, cents = 0) => swing(hertz(note), target, { type, cents, at, until }),
    /** a filter that closes behind the stroke. slow: about how many seconds that takes */
    closing(target, { from, to, slow, q }) {
      const node = filter('lowpass', from, q, target);
      node.frequency.setValueAtTime(from, at);
      node.frequency.setTargetAtTime(to, at + 0.004, slow);
      return node;
    },
  };
}
