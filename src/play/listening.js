// What the screen with the volumes does to the sound. Everything can be heard at once, even while the game is paused.
import { audio } from '../audio/audio.js';
import { prefs, savePrefs } from '../core/store.js';
import { SPECIES } from '../data/species.js';
import { state } from './state.js';

export const listening = {
  /** part: all, music, animals or sounds. share: 0..1 */
  setVolume(part, share) {
    prefs.volumes = { ...prefs.volumes, [part]: share };
    savePrefs();
    audio.follow(part);
  },
  /** something to hear of this part. The music plays anyway */
  tryVolume(part) {
    const { species } = state;
    if (part === 'animals') audio.voice(SPECIES[species].voice === 'none' ? 'humpback' : species, 'call', { seed: 1 });
    if (part === 'sounds') audio.gate(2);
  },
  /** the volumes are on the screen, or gone again */
  listen(isOpen) {
    if (isOpen) audio.start();
    else if (state.mode === 'paused') audio.sleep();
  },
};
