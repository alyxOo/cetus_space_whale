// The page about sound: a switch, a fader for everything, and one each for the music, the animals and all other sounds. You hear at once what you change.
import { prefs } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { faderRow, switchRow } from './options.js';

const PARTS = ['all', 'music', 'animals', 'sounds'];

/** setVolume(part, share) while a fader moves, tryVolume(part) when it was let go, change(key, value) for the switch */
export function createVolume({ setVolume, tryVolume, change }) {
  const words = texts.volume;
  const row = (part) =>
    faderRow({
      key: part,
      label: words[part],
      about: words.about[part],
      now: prefs.volumes[part],
      tell: words.percent,
      move: (share) => setVolume(part, share),
      done: () => tryVolume(part),
    });
  return {
    rows: () => [
      switchRow({
        key: 'sound',
        label: texts.settings.sound,
        about: prefs.sound ? undefined : words.off,
        now: prefs.sound,
        set: (on) => change('sound', on),
      }),
      ...PARTS.map(row),
    ],
  };
}
