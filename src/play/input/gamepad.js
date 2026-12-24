// A gamepad with the standard layout, asked once per frame. The left stick steers, the right one turns the camera.
import { clamp, hypot } from '../../core/math.js';

const HOLDS = { 0: 'sing', 4: 'rollLeft', 5: 'rollRight', 7: 'fast' };
const TAPS = { 3: 'auto', 9: 'pause', 11: 'camera' };
const AWAKE = 0.3; // how far the stick has to go before it counts as steering
const LOOSE = 0.18; // sticks never rest quite in the middle
const TURN = 0.042; // radians a frame

/** @param {import('./hands.js').Hands} hands @param {{ turn: (x: number, y: number) => void }} eyes */
export function createGamepad(hands, eyes) {
  const stick = { x: 0, y: 0 };
  let before = [];
  const isSteering = () => hypot(stick.x, stick.y) > AWAKE;

  function readButtons(down) {
    down.forEach((isDown, i) => {
      if (isDown === (before[i] ?? false)) return;
      hands.touched();
      hands.setDevice('gamepad');
      if (HOLDS[i]) (isDown ? hands.press : hands.release)(HOLDS[i], 'pad' + i);
      if (TAPS[i] && isDown && hands.isPlaying()) hands.tap(TAPS[i]);
    });
    before = down;
  }
  function readCamera({ axes }) {
    const [x, y] = [axes[2] ?? 0, axes[3] ?? 0];
    if (hypot(x, y) < LOOSE) return;
    hands.touched();
    eyes.turn(x * TURN, y * TURN);
  }
  return {
    stick,
    get isSteering() {
      return isSteering();
    },
    read() {
      const device = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.axes.length > 1);
      if (!device) return void Object.assign(stick, { x: 0, y: 0 });
      const down = device.buttons.map((b) => b.pressed || b.value > 0.35);
      const side = (minus, plus) => Number(down[plus] ?? false) - Number(down[minus] ?? false);
      // forward is negative on a pad and dives, like W
      Object.assign(stick, { x: clamp(device.axes[0] + side(14, 15), -1, 1), y: clamp(device.axes[1] + side(12, 13), -1, 1) });
      if (isSteering()) {
        hands.touched();
        if (hands.lead !== 'gamepad' || hands.isAlone()) hands.takeOver('gamepad');
      }
      readCamera(device);
      readButtons(down);
    },
  };
}
