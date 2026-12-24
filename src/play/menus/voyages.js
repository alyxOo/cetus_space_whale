// The three voyages to choose from, the endless one with its number.
import { min } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { at, make } from '../page/elements.js';
import { drawSky, VOYAGE_IDS } from './skies.js';

const LARGEST_SKY = 999999;
export const anySky = () => 1000 + Math.floor(Math.random() * 98999);

export function createVoyages({ choice, progress, screens, ask, start }) {
  const words = texts.voyages;
  function pick(id) {
    choice.voyage = id;
    screens.back();
  }
  function startOver(id) {
    choice.voyage = id;
    start({ auto: false, fresh: true });
  }
  /** the number of the endless sky, to type in or to roll anew */
  function numberField(redraw) {
    const input = make('input', {
      id: 'skyNumber',
      type: 'text',
      inputmode: 'numeric',
      maxlength: 6,
      autocomplete: 'off',
      value: choice.seed,
    });
    const setSky = (seed) => {
      choice.seed = seed;
      redraw();
    };
    input.oninput = () => {
      input.value = input.value.replace(/\D/g, '');
      const seed = Number(input.value);
      if (seed > 0) setSky(min(seed, LARGEST_SKY));
    };
    input.onblur = () => (input.value = choice.seed);
    input.onkeydown = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); // or the same key would press the start button of the title
      pick('endless');
    };
    const another = () => {
      setSky(anySky());
      input.value = choice.seed;
    };
    return make(
      'div',
      { class: 'number' },
      make('label', { for: 'skyNumber' }, words.endless.number),
      input,
      make('button', { class: 'plain', onclick: another }, words.endless.another),
    );
  }
  function card(id) {
    const isChosen = choice.voyage === id;
    const sky = make('svg', { class: 'sky', 'aria-hidden': 'true' });
    const done = make('p', { class: 'done' });
    const again = make(
      'button',
      { class: 'plain', onclick: () => ask(words.freshQuestion, { yes: () => startOver(id), no: null }) },
      words.fresh,
    );
    const redraw = () => {
      drawSky(sky, id, choice.seed);
      done.textContent = progress.lineOf(id, choice.seed);
      done.hidden = !done.textContent;
      again.hidden = !progress.saved(id, choice.seed);
    };
    redraw();
    const choose = make(
      'button',
      { class: 'plate', onclick: () => pick(id), 'data-first': isChosen },
      make('span', {}, isChosen ? words.chosen : words.choose),
    );
    return make(
      'article',
      { class: 'voyage', 'data-chosen': isChosen },
      sky,
      make('h3', {}, words[id].name),
      make('p', {}, words[id].line),
      id === 'endless' && numberField(redraw),
      done,
      make('div', { class: 'row' }, choose, again),
    );
  }
  return { draw: () => at('voyageList').replaceChildren(...VOYAGE_IDS.map(card)) };
}
