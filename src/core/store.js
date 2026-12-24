// Keeps small things in the browser. Every access may fail (private windows, strict settings), and the game must not mind.
const PREFIX = 'cetus2-';
export const store = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(PREFIX + key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* nothing is lost but the memory of it */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* same here */
    }
  },
};

/** what the player can change in the pause menu */
export const prefs = Object.assign(
  { sound: true, invert: false, sharpness: 'auto', calm: !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches },
  store.get('prefs'),
);
export const savePrefs = () => store.set('prefs', prefs);
