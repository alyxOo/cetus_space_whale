// The row about the save file in the settings: a switch, a sentence about what happens, and buttons. What it does stands in play/savefile.js.
import { texts } from '../../data/texts.js';
import { at, make } from '../page/elements.js';
import { optionRow } from './options.js';

const DROP_SCREENS = ['title', 'settings', 'pause']; // where a save file may be dropped onto the page

export function createSaveTools({ saving, screens, ask }) {
  const words = texts.save;
  const chooser = at('chooseSave');
  const load = () => chooser.click();
  /** brings the row into view, because there it says what happened */
  const seeRow = () => at(screens.open)?.querySelector('.below')?.parentElement.scrollIntoView({ block: 'center' });
  const thenSee = (action) => () => {
    seeRow();
    action();
  };
  function turn(on) {
    if (!on || !saving.couldReplace) return void saving.turn(on);
    ask(words.question, { yes: thenSee(() => saving.turn(true)), no: thenSee(load) }, { yes: words.makeNew, no: words.load });
  }
  /** where files do not work, the save goes out and in as text */
  function textField(text) {
    const field = make('textarea', { 'data-id': 'saveText', rows: 3, spellcheck: 'false', 'aria-label': words.text });
    field.value = text;
    field.onfocus = () => field.select();
    field.oninput = () => saving.load(field.value);
    field.oncontextmenu = (e) => e.stopPropagation(); // play/input.js switches this menu off, but it is needed for pasting
    return field;
  }
  async function copyText() {
    const field = at(screens.open).querySelector('.setting textarea');
    const isCopied = await navigator.clipboard?.writeText(field.value).then(
      () => true,
      () => false,
    );
    if (!isCopied) field.focus(); // which marks everything
    saving.say(isCopied || document.execCommand('copy') ? words.copied : words.copyYourself);
  }
  function below() {
    const { text } = saving;
    const button = (id, label, onclick) => make('button', { class: 'plain', 'data-id': id, onclick }, label);
    const buttons = [
      text && button('saveCopy', words.copy, copyText),
      !saving.isStuck && button('saveNow', words.now, saving.download),
      button('saveLoad', words.load, load),
    ];
    return make('div', { class: 'below' }, make('p', {}, saving.note), text && textField(text), make('div', {}, ...buttons));
  }

  chooser.onchange = () => {
    if (chooser.files[0]) saving.load(chooser.files[0]);
    chooser.value = ''; // or nobody would hear of it when the same file is chosen again
  };
  // a file may also be dropped onto the page. Without this the browser would leave the game to show it
  for (const type of ['dragover', 'drop'])
    addEventListener(type, (/** @type {any} */ e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      const isWelcome = DROP_SCREENS.includes(screens.open);
      e.dataTransfer.dropEffect = isWelcome ? 'copy' : 'none';
      if (type === 'drop' && isWelcome && e.dataTransfer.files[0]) saving.load(e.dataTransfer.files[0]).then(seeRow);
    });
  return {
    row() {
      const options = [
        [true, words.automatic],
        [false, texts.common.off],
      ];
      return optionRow(
        { key: 'saveFile', label: texts.settings.saveFile, options, now: saving.isOn, choose: (_, on) => turn(on) },
        below(),
      );
    },
  };
}
