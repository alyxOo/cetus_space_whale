// Good news: gates, worlds that wake, new friends and discoveries. Their notes always fit the music that is playing.
import { min } from '../../core/math.js';
import { hertz } from '../music/notation.js';

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 * @param {() => import('../music.js').Music} currentMusic
 */
export function createFanfares({ context, gain, filter, panner, swing, hiss, thud, out }, { wet, echoing, ping }, currentMusic) {
  /** a warm brass-like chord */
  const brass = (at, notes, seconds, level) => {
    const loud = context.createGain();
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(level, at + 0.05);
    loud.gain.setTargetAtTime(level * 0.6, at + 0.05, 0.4);
    loud.gain.setTargetAtTime(0, at + seconds, 0.3);
    loud.connect(out.effects.clear);
    loud.connect(gain(0.6, out.effects.reverb));
    loud.connect(gain(0.25, out.effects.echo));
    const color = filter('lowpass', 700, 0.8, loud);
    color.frequency.setValueAtTime(600, at);
    color.frequency.linearRampToValueAtTime(3400, at + 0.18);
    color.frequency.setTargetAtTime(900, at + 0.2, seconds * 0.6);
    for (const note of notes)
      for (const cents of [-9, 9]) swing(hertz(note), color, { type: 'sawtooth', cents, at, until: at + seconds + 2 });
  };

  /** so many notes of the five-note scale above this one */
  function climb(note, steps) {
    const { sweet } = currentMusic();
    let k = 0;
    while (sweet(k) <= note) k++;
    return steps ? sweet(k + steps - 1) : note;
  }

  return {
    /** n: how many gates in a row. Each of them sounds a step higher */
    gate(n = 1) {
      const at = context.currentTime;
      const chord = currentMusic().chord();
      chord.forEach((note, i) =>
        ping({ at: at + i * 0.035, note: note + 12, seconds: 0.5, level: 0.06, type: 'sawtooth', bright: 2600, to: echoing }),
      );
      ping({ at: at + 0.14, note: climb(chord.at(-1) + 24, min(n - 1, 5)), seconds: 0.5, level: 0.05, to: echoing });
      hiss({
        at,
        shape: [
          [0.05, 0.2],
          [0.8, 0],
        ],
        pitch: 500,
        q: 1.2,
        to: wet,
        sweep: [[0.45, 4200 + min(n, 8) * 300]],
      });
    },
    /** A world wakes. index: which world, each has its own tune */
    awake(index = 0) {
      const at = context.currentTime;
      const music = currentMusic();
      const root = music.degree(0) - 24;
      brass(at, [root, root + 7, root + 12, ...[2, 4, 7].map((k) => music.degree(k) - 12)], 2.2, 0.028);
      thud({ at, high: 118, low: 28, seconds: 2.4, level: 0.3, to: wet });
      hiss({
        at,
        shape: [
          [0.02, 0.1],
          [0.8, 0.045],
          [3.2, 0],
        ],
        type: 'highpass',
        pitch: 4200,
        q: 0.4,
        to: wet,
      });
      music.motif(index);
    },
    /** a species trusts you */
    friend() {
      const at = context.currentTime;
      const { degree } = currentMusic();
      const steps = [0, 2, 4, 7];
      steps.forEach((k, i) => ping({ at: at + i * 0.13, note: degree(k), seconds: 0.7, level: 0.075, type: 'triangle', to: echoing }));
      brass(
        at + 0.5,
        steps.map((k) => degree(k) - 12),
        1.7,
        0.05,
      );
    },
    /** something you have never seen before */
    discover() {
      const at = context.currentTime;
      const { degree } = currentMusic();
      [4, 8, 11, 9].forEach((k, i) => ping({ at: at + i * 0.24, note: degree(k), seconds: 1.5, level: 0.045, to: echoing }));
      hiss({
        at,
        shape: [
          [0.8, 0.05],
          [2.6, 0],
        ],
        type: 'highpass',
        pitch: 6500,
        q: 0.6,
        to: wet,
      });
    },
    /** somewhere far out something answers a blue whale: three soft notes that come back again and again. pan: -1 left .. 1 right */
    farAnswer(pan = 0) {
      const at = context.currentTime;
      const { degree } = currentMusic();
      const side = panner(pan, gain(1, out.effects.reverb));
      side.connect(out.effects.echo);
      side.connect(gain(0.5, out.effects.clear));
      [7, 4, 9].forEach((k, i) =>
        ping({ at: at + i * 0.42, note: degree(k), seconds: 1.8, level: 0.07, slide: 1, bend: 0.12, to: [side] }),
      );
    },
  };
}
