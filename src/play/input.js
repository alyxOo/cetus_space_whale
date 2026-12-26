// Keyboard, mouse, fingers and gamepad, all at once. Keys and stick steer, the mouse looks around and marks places, a finger swims to where it points.
import { clamp, hypot, min, pow } from '../core/math.js';
import { prefs } from '../core/store.js';
import { watchButtons } from './input/buttons.js';
import { createEyes } from './input/eyes.js';
import { createFingers } from './input/fingers.js';
import { createGamepad } from './input/gamepad.js';
import { createHands } from './input/hands.js';
import { createKeyboard } from './input/keyboard.js';
import { at } from './page/elements.js';

const DEAD_ZONE = 0.055;

export function createInput() {
  const canvas = at('view');
  const hands = createHands();
  const keyboard = createKeyboard(hands);
  const eyes = createEyes(hands, canvas);
  const fingers = createFingers(hands, eyes, canvas);
  const gamepad = createGamepad(hands, eyes);
  watchButtons(hands);
  hands.setDevice(matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys');
  addEventListener('contextmenu', (/** @type {any} */ e) => e.target.matches?.('input') || e.preventDefault());
  addEventListener('blur', hands.letGo);
  document.addEventListener('visibilitychange', () => document.hidden && hands.letGo());

  function readSteer() {
    // A finger is no stick, it points at places, see play/pointing.js. A key that is still down counts again as soon as nothing else steers
    const { x, y } = hands.lead === 'gamepad' && (gamepad.isSteering || !keyboard.isDown) ? gamepad.stick : keyboard.stick;
    const far = hypot(x, y);
    const strength = far > 0 ? pow(clamp((min(far, 1) - DEAD_ZONE) / (1 - DEAD_ZONE)), 1.25) / far : 0;
    return { x: x * strength, y: y * strength * (prefs.invert ? -1 : 1) };
  }
  return {
    letGo: hands.letGo,
    /** the stick: { x, y } from -1 to 1, x to the right, y up */
    get steer() {
      return hands.isPlaying() ? readSteer() : { x: 0, y: 0 };
    },
    /** keys, touch or gamepad: the last one that was used to steer */
    get lead() {
      return hands.lead;
    },
    takeFinger: fingers.take,
    takeClick: eyes.takeClick,
    takeLook: eyes.takeLook,
    ring: fingers.ring,
    get hover() {
      return eyes.hover;
    },
    /** are hands at the helm right now? */
    get steering() {
      return keyboard.isDown || fingers.isDown || gamepad.isSteering;
    },
    get fast() {
      return hands.isHeld('fast');
    },
    get sing() {
      return hands.isHeldLong('sing');
    },
    /** keeps rolling while held: -1 left, 1 right. The first half roll comes as a tap */
    get roll() {
      return Number(hands.isHeldLong('rollRight')) - Number(hands.isHeldLong('rollLeft'));
    },
    get device() {
      return document.body.dataset.device;
    },
    /** seconds without any input */
    get idle() {
      return hands.idle;
    },
    /**
     * Once per frame, before anything else is read. Gives what was tapped since the last time:
     * call, rollLeft, rollRight, auto, camera, steer (you want to steer while the autopilot is on), pause, mute, fullscreen
     */
    takeTaps() {
      gamepad.read();
      return hands.takeTaps();
    },
  };
}
