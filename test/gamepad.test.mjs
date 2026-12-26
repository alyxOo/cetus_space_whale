// The gamepad without a browser: how fast it turns the camera, and what happens in menus, when it is gone, or when the page may not ask for it.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { createGamepad } from '../src/play/input/gamepad.js';
import { createHands } from '../src/play/input/hands.js';
import { state } from '../src/play/state.js';

const [A, START, TRIGGER] = [0, 9, 7];
let clock = 0; // milliseconds
let pads = [];
let turned = 0; // what the camera was asked for, in radians
let hands;
let gamepad;

/** what somebody does with a gamepad from now on. down: numbers of buttons */
const hold = ({ left = [0, 0], right = [0, 0], down = [], mapping = 'standard' } = {}) =>
  (pads = [
    {
      connected: true,
      mapping,
      axes: [...left, ...right],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })),
    },
  ]);
/** one frame, some milliseconds after the last one. Returns what was tapped */
function frame(ms = 16) {
  clock += ms;
  gamepad.read();
  return hands.takeTaps();
}

beforeEach(() => {
  mock.method(performance, 'now', () => clock);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  globalThis.document = /** @type {any} */ ({ body: { dataset: {} }, querySelectorAll: () => [] });
  state.mode = 'play';
  turned = 0;
  hands = createHands();
  gamepad = createGamepad(hands, { turn: (x) => (turned += x) });
  hold();
  frame();
});
afterEach(() => {
  mock.restoreAll();
  state.mode = 'loading';
});

test('the right stick turns the camera as far in a second on every screen', () => {
  const far = [30, 60, 144].map((rate) => {
    hold({ right: [1, 0] });
    turned = 0;
    for (let i = 0; i < rate; i++) frame(1000 / rate);
    return turned;
  });
  for (const radians of far) assert.ok(Math.abs(radians - far[0]) < 0.01 && radians > 2, far.join(' '));
});

test('in a menu the right stick turns nothing, so the camera does not whirl round afterwards', () => {
  state.mode = 'paused';
  hold({ right: [1, 0] });
  for (let i = 0; i < 60; i++) frame();
  assert.equal(turned, 0);
});

test('a trigger that rests where others have the right stick does not turn the camera', () => {
  hold({ left: [1, 0], right: [-1, 0], mapping: '' });
  for (let i = 0; i < 60; i++) frame();
  assert.equal(turned, 0);
  assert.ok(gamepad.isSteering, 'the left stick is where it always is');
});

test('a gamepad that is gone lets go of everything', () => {
  hold({ left: [1, 0], down: [A, TRIGGER] });
  for (let i = 0; i < 30; i++) frame();
  assert.ok(hands.isHeldLong('sing') && hands.isHeld('fast') && gamepad.isSteering);
  pads = [null];
  frame();
  assert.ok(!hands.isHeldLong('sing') && !hands.isHeld('fast') && !gamepad.isSteering);
});

test('a press that closes a menu does not open it again, nor does it call', () => {
  hold({ down: [START] });
  assert.deepEqual(frame(), ['pause']);
  state.mode = 'paused';
  frame();
  for (const button of [START, A]) {
    state.mode = 'paused';
    hold();
    frame();
    hold({ down: [button] });
    state.mode = 'play'; // the menus have seen the press first, and this frame swims on already
    assert.deepEqual(frame(), []);
    hold();
    assert.deepEqual(frame(), []);
  }
  hold({ down: [START] });
  assert.deepEqual(frame(), ['pause'], 'the next one counts again');
});

test('a page that may not ask for gamepads goes on without one', () => {
  navigator.getGamepads = () => {
    throw new DOMException('Access to the feature "gamepad" is disallowed by permissions policy.', 'SecurityError');
  };
  assert.deepEqual(frame(), []);
  assert.equal(gamepad.isSteering, false);
});
