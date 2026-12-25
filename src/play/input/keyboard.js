// The keyboard steers on a computer. event.code is the place of a key, so W A S D works on every layout.

// x to the right, y up. W pushes the nose down, S pulls it up, as in an aeroplane
const MOVES = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
const HOLDS = { Space: 'sing', ShiftLeft: 'fast', ShiftRight: 'fast', KeyQ: 'rollLeft', KeyE: 'rollRight' };
const TAPS = { KeyT: 'auto', KeyC: 'camera' };
/** these work everywhere, also by the letter on the key */
const ALWAYS = { m: 'mute', f: 'fullscreen' };
const TYPING = 'input:not([type="range"]), textarea'; // here every key belongs to the text. A fader only needs the arrows

/** @param {import('./hands.js').Hands} hands */
export function createKeyboard(hands) {
  const moving = new Set(); // movement keys that are down
  hands.onLetGo(() => moving.clear());

  function whilePlaying(e) {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) hands.tap('pause');
    } else if (TAPS[e.code]) {
      if (!e.repeat) hands.tap(TAPS[e.code]);
    } else if (MOVES[e.code]) {
      e.preventDefault();
      moving.add(e.code);
      if (!e.repeat) hands.takeOver('keys');
    } else if (HOLDS[e.code]) {
      // a button that was reached with the tab key keeps its space bar
      if (e.code === 'Space' && e.target.matches?.('button:focus-visible')) return;
      e.preventDefault();
      if (!e.repeat) hands.press(HOLDS[e.code], e.code);
    }
  }
  /** On some keyboards the letter F stands where E or Q is on others. While you swim that place rolls the animal */
  const isTaken = ({ code }) => hands.isPlaying() && !!(MOVES[code] || HOLDS[code] || TAPS[code]);
  addEventListener('keydown', (/** @type {any} */ e) => {
    if (e.metaKey) return hands.letGo(); // the system swallows the matching keyup
    if (e.ctrlKey || e.altKey || e.defaultPrevented || e.target.matches?.(TYPING)) return;
    hands.touched();
    const everywhere = ALWAYS[e.code.slice(3).toLowerCase()] ?? (isTaken(e) ? undefined : ALWAYS[e.key.toLowerCase()]);
    if (everywhere && !e.repeat) hands.tap(everywhere);
    else if (hands.isPlaying()) whilePlaying(e);
  });
  addEventListener('keyup', (e) => {
    moving.delete(e.code);
    if (HOLDS[e.code]) hands.release(HOLDS[e.code], e.code);
  });
  return {
    get isDown() {
      return moving.size > 0;
    },
    /** the stick that the keys make */
    get stick() {
      let [x, y] = [0, 0];
      for (const code of moving) {
        x += MOVES[code][0];
        y += MOVES[code][1];
      }
      return { x, y };
    },
  };
}
