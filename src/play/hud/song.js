// The song and the head beside it that shows what the mouth is doing.
import { abs, damp, round } from '../../core/math.js';
import { prefs } from '../../core/store.js';
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { at, createLabel, restart } from '../page/elements.js';
import { createWave } from '../page/wave.js';
import { state } from '../state.js';

const HEADS = { bluewhale: 'baleen', humpback: 'baleen', spermwhale: 'toothed', orca: 'toothed', dolphin: 'toothed', narwhal: 'toothed' };
const CALM = 0.7; // seconds that a note stays at least, even when the mouth is quick

function describe(view, { feeding, eats }) {
  const { hud: words } = texts;
  // with nothing left to sing a world hears you, but it does not wake any further
  if (view.singing) return view.hearing && view.song > 0 ? words.waking(view.hearing.name, round(view.hearing.wake * 100)) : words.singing;
  if (view.mouth !== 'closed') return words.mouth[feeding][view.mouth];
  if (view.songNeeded && view.song >= view.songNeeded) return words.enough(view.sleeper);
  if (view.song >= 99.5) return words.full;
  return view.song < 1 ? words.empty(Object.keys(eats)) : '';
}

export function createSong() {
  const wave = createWave(at('wave'));
  const mouth = at('mouth');
  const setNote = createLabel(at('songNote'));
  const setValue = createLabel(at('songValue'));
  const meter = at('songMeter');
  const setHead = (name, value) => mouth.dataset[name] !== value && (mouth.dataset[name] = value);
  const shown = { song: 0, singing: 0, flow: 0 }; // these follow what is so, softly
  let noteWait = 0;
  return {
    /** the head nods when it has got something */
    gulp: () => restart(mouth, 'gulp'),
    /** view: see hud.js. time: seconds */
    update(dt, view, time) {
      const species = SPECIES[state.species];
      const swallows = view.mouth === 'straining' || (species.feeding === 'filter' && view.mouth === 'open');
      shown.song = abs(view.song - shown.song) < 0.05 ? view.song : damp(shown.song, view.song, 9, dt);
      shown.singing = damp(shown.singing, view.singing ? 1 : 0, 9, dt);
      shown.flow = damp(shown.flow, swallows && view.song < 99.9 ? 1 : 0, 7, dt);
      const needed = view.songNeeded ? view.songNeeded / 100 : null;
      const [singing, flow] = prefs.calm ? [0, 0] : [shown.singing, shown.flow]; // or the bars would sway
      wave.draw(shown.song / 100, { needed, singing, flow, time });
      setHead('state', view.mouth);
      setHead('head', HEADS[state.species] ?? 'fish');
      if ((noteWait -= dt) <= 0 && setNote(describe(view, species))) noteWait = CALM;
      if (setValue(texts.hud.percent(round(view.song)))) meter.setAttribute('aria-valuenow', round(view.song));
    },
  };
}
