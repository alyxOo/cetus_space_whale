// Settings and controls. They stand on two screens, on their own and in the pause menu.
import { prefs } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { quality } from '../../render/graphics.js';
import { allOf, make, writeWithKeys } from '../page/elements.js';
import { canFillScreen } from '../page/fullscreen.js';
import { state } from '../state.js';
import { linkRow, optionRow, redrawRows } from './options.js';

/** handlers: change(key, value) for prefs, setAuto(on), fullscreen(). saveRow() makes the row of the save file */
export function createSettings({ handlers, screens, saveRow, refresh }) {
  const words = texts.settings;
  const inPause = (box) => !!box.closest('#pause');
  const usesFinger = () => document.body.dataset.device === 'touch';
  const YES_NO = [
    [true, texts.common.on],
    [false, texts.common.off],
  ];
  /** each switch: what it shows, what it does, and when it is offered at all */
  const SWITCHES = {
    auto: { now: () => state.auto, set: handlers.setAuto, isOffered: inPause },
    sound: { now: () => prefs.sound, set: (on) => handlers.change('sound', on) },
    invert: { now: () => prefs.invert, set: (on) => handlers.change('invert', on), isOffered: () => !usesFinger() }, // a finger points at a place, there is no up and down
    calm: { now: () => prefs.calm, set: (on) => handlers.change('calm', on) },
    fullscreen: {
      now: () => !!document.fullscreenElement,
      set: (on) => on !== !!document.fullscreenElement && handlers.fullscreen(),
      // installed on a phone the game fills the screen anyway (manifest.webmanifest), and no page can leave that
      isOffered: () => canFillScreen() && (!!document.fullscreenElement || !matchMedia('(display-mode: fullscreen)').matches),
    },
  };
  function switchRow(key, box) {
    const { now, set, isOffered = () => true } = SWITCHES[key];
    if (!isOffered(box)) return null;
    const choose = (_, on) => {
      set(on);
      refresh();
    };
    return optionRow({ key, label: words[key], options: YES_NO, now: now(), choose });
  }
  const volumeRow = () =>
    linkRow({
      key: 'volume',
      label: texts.volume.heading,
      now: texts.volume.percent(prefs.volumes.all),
      open: () => screens.show('volume'),
    });
  const graphicsRow = () =>
    linkRow({
      key: 'graphics',
      label: texts.graphics.heading,
      now: texts.graphics.names.quality(quality()),
      open: () => screens.show('graphics'),
    });

  function drawControls() {
    const { device } = document.body.dataset;
    const rows = (texts.controls[device] ?? texts.controls.keys)(prefs.invert);
    for (const table of allOf('.controls'))
      table.replaceChildren(
        ...rows.map(([what, does]) => {
          const head = make('th', { scope: 'row' });
          writeWithKeys(head, what);
          return make('tr', {}, head, make('td', {}, does));
        }),
      );
  }
  return {
    draw() {
      for (const box of allOf('.settings')) {
        const [auto, sound, ...rest] = Object.keys(SWITCHES).map((key) => switchRow(key, box));
        redrawRows(box, [auto, sound, volumeRow(), graphicsRow(), ...rest, saveRow()].filter(Boolean));
      }
      drawControls();
    },
  };
}
