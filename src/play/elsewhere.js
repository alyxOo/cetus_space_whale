// The game may be open in two tabs. What somebody sets in one of them is heard and seen in the other one at once.
import { audio } from '../audio/audio.js';
import { onPrefs, prefs } from '../core/store.js';
import { graphicsNow, isGraphics } from '../render/graphics.js';
import { resetPace } from '../render/quality.js';

/** redraw(): makes the picture anew, as far as that works in the middle of a voyage. rate, menus: see main.js */
export function followOtherTabs({ rate, menus, redraw }) {
  onPrefs((keys) => {
    audio.mute(!prefs.sound);
    for (const part of Object.keys(prefs.volumes)) audio.follow(part);
    if (keys.some(isGraphics)) {
      rate.show(graphicsNow().rate);
      resetPace();
      redraw();
    }
    menus.refresh();
  });
}
