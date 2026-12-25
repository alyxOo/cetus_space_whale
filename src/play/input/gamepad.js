// A gamepad with the standard layout, asked once per frame. The left stick steers, the right one turns the camera.
import { clamp, hypot, min } from '../../core/math.js';

const HOLDS = { 0: 'sing', 4: 'rollLeft', 5: 'rollRight', 7: 'fast' };
const TAPS = { 3: 'auto', 9: 'pause', 11: 'camera' };
const AWAKE = 0.3; // how far the stick has to go before it counts as steering
const LOOSE = 0.18; // sticks never rest quite in the middle
const TURN = 2.5; // radians a second
const LONGEST = 0.1; // seconds. More than that never counts at once, however long a frame has taken

/** The first gamepad that is connected. A page around this one can forbid to ask for them, and then the browser throws */
export function findPad() {
  try {
    return [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.axes.length > 1) ?? null;
  } catch {
    return null;
  }
}

/** @param {import('./hands.js').Hands} hands @param {{ turn: (x: number, y: number) => void }} eyes */
export function createGamepad(hands, eyes) {
  const stick = { x: 0, y: 0 };
  let before = [];
  let wasPlaying = false; // when it was asked the last time. A press that has closed a menu since then is used up, see menus/focus.js
  let last = 0; // when that was, in milliseconds
  const isSteering = () => hypot(stick.x, stick.y) > AWAKE;

  function readButtons(down) {
    down.forEach((isDown, i) => {
      if (isDown === (before[i] ?? false)) return;
      hands.touched();
      hands.setDevice('gamepad');
      if (HOLDS[i] && !isDown) hands.release(HOLDS[i], 'pad' + i);
      if (!isDown || !wasPlaying) return;
      if (HOLDS[i]) hands.press(HOLDS[i], 'pad' + i);
      if (TAPS[i] && hands.isPlaying()) hands.tap(TAPS[i]);
    });
    before = down;
    wasPlaying = hands.isPlaying();
  }
  function readCamera({ axes, mapping }, seconds) {
    // where the browser does not know the layout, a trigger may stand here. It rests at -1 and would turn the camera for ever
    const [x, y] = mapping === 'standard' ? [axes[2] ?? 0, axes[3] ?? 0] : [0, 0];
    if (!hands.isPlaying() || hypot(x, y) < LOOSE) return;
    hands.touched();
    eyes.turn(x * TURN * seconds, y * TURN * seconds);
  }
  return {
    stick,
    get isSteering() {
      return isSteering();
    },
    read() {
      const now = performance.now();
      const seconds = min((now - last) / 1000, LONGEST);
      last = now;
      const device = findPad();
      if (!device) {
        Object.assign(stick, { x: 0, y: 0 });
        return readButtons(before.map(() => false)); // its battery may be empty while something is held
      }
      const down = device.buttons.map((b) => b.pressed || b.value > 0.35);
      const side = (minus, plus) => Number(down[plus] ?? false) - Number(down[minus] ?? false);
      // forward is negative on a pad and dives, like W
      Object.assign(stick, { x: clamp(device.axes[0] + side(14, 15), -1, 1), y: clamp(device.axes[1] + side(12, 13), -1, 1) });
      if (isSteering()) {
        hands.touched();
        if (hands.lead !== 'gamepad' || hands.isAlone()) hands.takeOver('gamepad');
      }
      readCamera(device, seconds);
      readButtons(down);
    },
  };
}
