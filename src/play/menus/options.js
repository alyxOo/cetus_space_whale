// The rows on the pages of the settings: a switch, a few values to choose from, or a fader.
import { make } from '../page/elements.js';

const note = (text) => text && make('p', { class: 'note' }, text);

/**
 * On or off. set(on) hears what was picked
 * @param {{ key: string, label: string, about?: string, now: boolean, set: (on: boolean) => void }} row
 */
export const switchRow = ({ key, label, about, now, set }) =>
  make(
    'div',
    { class: 'setting' },
    make('span', {}, label),
    make('button', { class: 'switch', role: 'switch', 'aria-checked': now, 'aria-label': label, 'data-id': key, onclick: () => set(!now) }),
    note(about),
  );

/**
 * options: [[value, label], ...]. choose(key, value) hears what was picked. below: an element that gets a line of its own under the values
 * @param {{ key: string, label: string, about?: string, options: any[][], now: any, choose: (key: string, value: any) => void }} row
 */
export const optionRow = ({ key, label, about, options, now, choose }, below = null) =>
  make(
    'div',
    { class: 'setting' },
    make('span', {}, label),
    make(
      'div',
      { class: 'choices', role: 'radiogroup', 'aria-label': label },
      ...options.map(([value, name]) =>
        make(
          'button',
          { role: 'radio', 'aria-checked': value === now, 'data-id': key + value, onclick: () => choose(key, value) },
          make('span', {}, name),
        ),
      ),
    ),
    note(about),
    below,
  );

/**
 * A row with a fader. now: 0..1. tell(share) writes it down. move(share) hears of every step, done() when it was let go
 * @param {{ key: string, label: string, about?: string, now: number, tell: (share: number) => string, move: (share: number) => void, done: () => void }} row
 */
export function faderRow({ key, label, about, now, tell, move, done }) {
  const value = make('output', {}, tell(now));
  const fader = make('input', { type: 'range', min: 0, max: 100, step: 5, value: now * 100, 'data-id': key, 'aria-label': label });
  const show = (share) => {
    value.textContent = tell(share);
    fader.setAttribute('aria-valuetext', tell(share));
    fader.style.setProperty('--share', share);
  };
  fader.oninput = () => {
    const share = Number(fader.value) / 100;
    show(share);
    move(share);
  };
  fader.onchange = done;
  show(now);
  return make('div', { class: 'setting fader' }, make('span', {}, label), make('div', {}, fader, value), note(about));
}

/** rows that are out of the way until somebody wants them. turned(isOpen) hears when that changes */
export function fold({ label, isOpen, turned }, ...rows) {
  const box = make('details', { class: 'fold', open: isOpen }, make('summary', { 'data-id': 'fold' }, label), ...rows);
  box.ontoggle = () => turned(box.open);
  return box;
}

/** draws the rows anew, and the focus stays where it was */
export function redrawRows(box, rows) {
  const focused = box.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement).dataset.id : null;
  box.replaceChildren(...rows);
  if (focused) box.querySelector(`[data-id="${focused}"]`)?.focus({ preventScroll: true });
}
