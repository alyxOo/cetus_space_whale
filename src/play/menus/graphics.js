// The graphics options. This screen leaves a part of the picture free, so that you see what you change.
import { CHOICES, QUALITIES, TASTES } from '../../data/graphics.js';
import { texts } from '../../data/texts.js';
import { fitting, graphicsNow, picture, quality } from '../../render/graphics.js';
import { at, make } from '../page/elements.js';
import { optionRow, redrawRows } from './options.js';

/** change(key, value) for every option */
export function createGraphics({ change }) {
  const words = texts.graphics;
  const note = (text) => make('div', { class: 'below' }, make('p', {}, text));
  const row = (key, choices, now, below) =>
    optionRow({ key, label: words[key], options: choices.map((value) => [value, words.names[key](value)]), now, choose: change }, below);

  /** the first row picks a ready mix. A mix of one's own can not be picked, it comes from changing something below */
  function qualityRow() {
    const now = quality();
    const about = now === 'auto' ? words.fits(words.names.quality(fitting())) : now === 'own' ? words.own : null;
    return row(
      'quality',
      QUALITIES.filter((name) => name !== 'own'),
      now,
      about && note(about),
    );
  }
  const NOTES = {
    resolution: () => note(words.pixels(picture.width, picture.height)),
    detail: () => note(words.rebuilds),
  };
  return {
    draw() {
      const now = graphicsNow();
      const rows = (table) => Object.entries(table).map(([key, choices]) => row(key, choices, now[key], NOTES[key]?.()));
      redrawRows(at('graphicsRows'), [qualityRow(), ...rows(CHOICES)]);
      redrawRows(at('tasteRows'), rows(TASTES));
    },
  };
}
