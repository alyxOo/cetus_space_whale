// The volumes: a fader for everything, and one each for the music, the animals and all other sounds. You hear at once what you change.
import { prefs } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { at, make } from '../page/elements.js';
import { faderRow, redrawRows } from './options.js';

const PARTS = ['all', 'music', 'animals', 'sounds'];

/** setVolume(part, share) while a fader moves, tryVolume(part) when it was let go */
export function createVolume({ setVolume, tryVolume }) {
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
    draw() {
      const rows = PARTS.map(row);
      redrawRows(at('volumeRows'), prefs.sound ? rows : [make('p', {}, words.off), ...rows]);
    },
  };
}
