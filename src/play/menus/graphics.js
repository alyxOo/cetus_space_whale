// The page about the picture. A ready mix and what is a matter of taste come first, the single options are folded away. The panel leaves a part of the
// picture free, so that you see what you change.
import { prefs } from '../../core/store.js';
import { CHOICES, QUALITIES, TASTES } from '../../data/graphics.js';
import { texts } from '../../data/texts.js';
import { fitting, graphicsNow, picture, quality } from '../../render/graphics.js';
import { canFillScreen } from '../page/fullscreen.js';
import { fold, optionRow, switchRow } from './options.js';

/** change(key, value) for every option, fullscreen() turns that on and off, redraw(): the page has more to show or less */
export function createGraphics({ change, fullscreen, redraw }) {
  const words = texts.graphics;
  let isFine = false; // the single options are unfolded
  const isSwitch = (choices) => choices.length === 2 && choices.includes(true);
  const row = (key, choices, now, about) =>
    isSwitch(choices)
      ? switchRow({ key, label: words[key], about, now, set: (on) => change(key, on) })
      : optionRow({
          key,
          label: words[key],
          about,
          options: choices.map((value) => [value, words.names[key](value)]),
          now,
          choose: change,
        });

  /** the first row picks a ready mix. A mix of one's own can not be picked, it comes from changing something below */
  function qualityRow() {
    const now = quality();
    const about = now === 'auto' ? words.fits(words.names.quality(fitting())) : now === 'own' ? words.own : undefined;
    const mixes = QUALITIES.filter((name) => name !== 'own');
    return row('quality', mixes, now, about);
  }
  /** installed on a phone the game fills the screen anyway (manifest.webmanifest), and no page can leave that */
  const canTurn = () => canFillScreen() && (!!document.fullscreenElement || !matchMedia('(display-mode: fullscreen)').matches);
  const fullRow = () =>
    canTurn() && switchRow({ key: 'fullscreen', label: texts.settings.fullscreen, now: !!document.fullscreenElement, set: fullscreen });
  const calmRow = () =>
    switchRow({
      key: 'calm',
      label: texts.settings.calm,
      about: texts.settings.about.calm,
      now: prefs.calm,
      set: (on) => change('calm', on),
    });
  const NOTES = {
    resolution: () => words.pixels(picture.width, picture.height),
    detail: () => words.rebuilds,
  };
  return {
    rows() {
      const now = graphicsNow();
      const rows = (table) => Object.entries(table).map(([key, choices]) => row(key, choices, now[key], NOTES[key]?.()));
      const turned = (isOpen) => {
        if (isOpen === isFine) return;
        isFine = isOpen;
        redraw();
      };
      return [qualityRow(), ...rows(TASTES), fullRow(), calmRow(), fold({ label: words.fine, isOpen: isFine, turned }, ...rows(CHOICES))];
    },
  };
}
