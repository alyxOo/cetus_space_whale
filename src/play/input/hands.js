// What the hands are doing, on whatever device: which actions are held, what was tapped, and who steers. Every action keeps its own list of what is
// pressing it, so nothing can block anything else: you can steer, sing, roll and swim fast at the same time.
import { allOf } from '../page/elements.js';
import { state } from '../state.js';

const HOLD = 250; // milliseconds. A shorter press is a tap

/** @typedef {ReturnType<typeof createHands>} Hands */

export function createHands() {
  /** action -> what presses it -> since when */
  const pressed = { sing: new Map(), fast: new Map(), rollLeft: new Map(), rollRight: new Map() };
  const releases = []; // what else has to be let go
  let taps = [];
  let lead = 'keys'; // what steers: keys, touch or gamepad
  let lastInput = performance.now();

  const isPlaying = () => state.mode === 'play';
  const heldFor = (action) => performance.now() - Math.min(performance.now(), ...pressed[action].values());
  const hands = {
    isPlaying,
    isAlone: () => state.alone,
    tap: (name) => taps.push(name),
    /** somebody is there */
    touched: () => (lastInput = performance.now()),
    get idle() {
      return (performance.now() - lastInput) / 1000;
    },
    get lead() {
      return lead;
    },
    /** the page shows the help and the buttons that fit the device */
    setDevice: (name) => document.body.dataset.device !== name && (document.body.dataset.device = name),
    /** somebody wants to steer: the autopilot lets go for a moment */
    takeOver(device) {
      lead = device;
      hands.setDevice(device);
      if (state.alone && isPlaying()) taps.push('steer');
    },
    press(action, source) {
      if (!isPlaying() || pressed[action].has(source)) return;
      pressed[action].set(source, performance.now());
      if (action === 'rollLeft' || action === 'rollRight') taps.push(action); // half a roll at once, more while it is held
    },
    release(action, source) {
      const since = pressed[action].get(source);
      if (since === undefined) return;
      pressed[action].delete(source);
      if (action === 'sing' && !pressed.sing.size && performance.now() - since < HOLD) taps.push('call');
    },
    isHeld: (action) => pressed[action].size > 0,
    /** held for longer than a tap */
    isHeldLong: (action) => heldFor(action) >= HOLD,
    onLetGo: (action) => releases.push(action),
    letGo() {
      for (const sources of Object.values(pressed)) sources.clear();
      for (const action of releases) action();
      for (const e of allOf('.held')) e.classList.remove('held');
    },
    takeTaps() {
      if (!isPlaying() && Object.values(pressed).some((sources) => sources.size)) hands.letGo();
      const list = taps;
      taps = [];
      return list;
    },
  };
  return hands;
}
