// The page about steering: what every key, finger or button does, on the device that is in use.
import { prefs } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { make, writeWithKeys } from '../page/elements.js';
import { switchRow } from './options.js';

/** change(key, value) for the switch */
export function createControls({ change }) {
  const line = ([what, does]) => {
    const head = make('th', { scope: 'row' });
    writeWithKeys(head, what);
    return make('tr', {}, head, make('td', {}, does));
  };
  return {
    rows() {
      const { device } = document.body.dataset;
      const lines = (texts.controls[device] ?? texts.controls.keys)(prefs.invert);
      const table = make('table', { class: 'controls' }, make('tbody', {}, ...lines.map(line)));
      if (device === 'touch') return [table]; // a finger points at a place, there is no up and down
      return [table, switchRow({ key: 'invert', label: texts.settings.invert, now: prefs.invert, set: (on) => change('invert', on) })];
    },
  };
}
