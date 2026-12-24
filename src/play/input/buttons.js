// The buttons on the screen: data-hold acts while it is pressed, data-tap once.
import { allOf } from '../page/elements.js';

const FAST = 1500; // milliseconds that a press without a pointer makes it swim fast

/** @param {import('./hands.js').Hands} hands */
export function watchButtons(hands) {
  for (const button of allOf('[data-hold]')) {
    const action = button.dataset.hold;
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      hands.setDevice('touch');
      button.setPointerCapture?.(e.pointerId);
      button.classList.add('held');
      hands.press(action, 'button' + e.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(name, (e) => {
        button.classList.remove('held');
        hands.release(action, 'button' + e.pointerId);
      });
    // screen readers press buttons without a pointer
    button.addEventListener('click', (e) => {
      if (e.detail || !hands.isPlaying()) return;
      if (action === 'fast') {
        hands.press(action, 'click');
        setTimeout(() => hands.release(action, 'click'), FAST);
      } else hands.tap(action === 'sing' ? 'call' : action);
    });
  }
  for (const button of allOf('[data-tap]'))
    button.addEventListener('click', (e) => {
      hands.tap(button.dataset.tap);
      if (e.detail) button.blur(); // or the next space bar would press it again
    });
}
