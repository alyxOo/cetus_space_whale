// Mouse, keyboard, touch and gamepad, all at once. Every action keeps its own list of what is pressing it,
// so nothing can block anything else: you can steer, sing, roll and swim fast at the same time on every device.
import { abs, clamp, hypot, min, pow } from '../core/math.js';
import { prefs } from '../core/store.js';
import { state } from './state.js';

const HOLD = 250; // milliseconds. A shorter press is a tap
const DEAD_ZONE = 0.055;
const MOUSE_WAKES = 40; // pixels the mouse has to travel to take over from the keys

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
const HOLD_KEYS = { Space: 'sing', ShiftLeft: 'fast', ShiftRight: 'fast', KeyQ: 'rollLeft', KeyE: 'rollRight' };
const PAD_HOLDS = { 0: 'sing', 4: 'rollLeft', 5: 'rollRight', 7: 'fast' };
const PAD_TAPS = { 3: 'auto', 9: 'pause' };

export function createInput() {
  const canvas = document.getElementById('view');
  const aim = document.getElementById('aim');
  const fingerMark = document.getElementById('finger');
  const pressed = { sing: new Map(), fast: new Map(), rollLeft: new Map(), rollRight: new Map() }; // action -> source -> since when
  const moving = new Set(); // movement keys that are down
  const pointer = { x: 0, y: 0, inside: false };
  const middle = { x: 0.5, y: 0.5 }; // the point on the screen that the animal swims toward, the mouse steers relative to it
  const finger = { id: null, x: 0, y: 0, fresh: false }; // on the picture. fresh: nobody has asked for it since it came down
  const pad = { x: 0, y: 0, down: [] };
  let taps = [];
  let lead = 'mouse'; // what steers
  let travelled = 0;
  let mouseArmed = false; // a press that began on the picture, not on a button
  let lastInput = performance.now();

  const playing = () => state.mode === 'play';
  const touched = () => (lastInput = performance.now());
  const setDevice = (name) => document.body.dataset.device !== name && (document.body.dataset.device = name);
  setDevice(matchMedia('(pointer:coarse)').matches ? 'touch' : 'mouse');

  /* ---- actions ---- */
  function press(action, source) {
    if (!playing() || pressed[action].has(source)) return;
    pressed[action].set(source, performance.now());
    if (action === 'rollLeft' || action === 'rollRight') taps.push(action); // half a roll at once, more while it is held
  }
  function release(action, source) {
    const since = pressed[action].get(source);
    if (since === undefined) return;
    pressed[action].delete(source);
    if (action === 'sing' && !pressed.sing.size && performance.now() - since < HOLD) taps.push('call');
  }
  const heldFor = (action) => {
    let longest = 0;
    for (const since of pressed[action].values()) longest = Math.max(longest, performance.now() - since);
    return longest;
  };
  /** somebody wants to steer: the autopilot lets go for a moment */
  function takeOver(device) {
    // who steers with keys and clicks to sing wants to go on steering with keys
    if (device !== 'mouse' || !moving.size) {
      lead = device;
      travelled = 0;
      setDevice(device);
    }
    if (state.alone && playing()) taps.push('steer');
  }
  function letGo() {
    for (const sources of Object.values(pressed)) sources.clear();
    moving.clear();
    finger.id = null;
    fingerMark.classList.remove('down');
    mouseArmed = false;
    for (const e of document.querySelectorAll('.held')) e.classList.remove('held');
  }

  /* ---- keyboard. event.code is the place of a key, so WASD works on every layout ---- */
  addEventListener('keydown', (e) => {
    if (e.metaKey) return letGo(); // the system swallows the matching keyup
    if (e.ctrlKey || e.altKey || e.defaultPrevented || e.target.matches?.('input, textarea')) return;
    touched();
    const letter = e.key.toLowerCase();
    if (!e.repeat && (e.code === 'KeyM' || letter === 'm')) return void taps.push('mute');
    if (!e.repeat && (e.code === 'KeyF' || letter === 'f')) return void taps.push('fullscreen');
    if (!playing()) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) taps.push('pause');
    } else if (e.code === 'KeyT') {
      if (!e.repeat) taps.push('auto');
    } else if (MOVES[e.code]) {
      e.preventDefault();
      moving.add(e.code);
      if (!e.repeat) takeOver('keys');
    } else if (HOLD_KEYS[e.code]) {
      // a button that was reached with the tab key keeps its space bar
      if (e.code === 'Space' && e.target.matches?.('button:focus-visible')) return;
      e.preventDefault();
      if (!e.repeat) press(HOLD_KEYS[e.code], e.code);
    }
  });
  addEventListener('keyup', (e) => {
    moving.delete(e.code);
    if (HOLD_KEYS[e.code]) release(HOLD_KEYS[e.code], e.code);
  });

  /* ---- mouse. A second button while the first is down only shows up in event.buttons ---- */
  function readButtons(buttons) {
    if (!mouseArmed) return;
    for (const [bit, action] of [
      [1, 'sing'],
      [2, 'fast'],
    ])
      if (buttons & bit) press(action, 'mouse');
      else release(action, 'mouse');
    if (!buttons) mouseArmed = false;
  }
  function moveMouse(e) {
    travelled += abs(e.movementX || 0) + abs(e.movementY || 0);
    Object.assign(pointer, { x: e.clientX, y: e.clientY, inside: true });
    if (lead !== 'mouse' && travelled < MOUSE_WAKES) return;
    travelled = 0;
    lead = 'mouse';
    setDevice('mouse');
  }
  addEventListener('pointerdown', (e) => {
    touched();
    if (e.target !== canvas || !playing()) return;
    if (e.pointerType === 'mouse') {
      moveMouse(e);
      takeOver('mouse');
      mouseArmed = true;
      canvas.setPointerCapture?.(e.pointerId);
      readButtons(e.buttons);
    } else if (finger.id === null) {
      takeOver('touch');
      Object.assign(finger, { id: e.pointerId, x: e.clientX, y: e.clientY, fresh: true });
      // a ring spreads from where it touched
      fingerMark.classList.remove('down');
      void fingerMark.offsetWidth;
      fingerMark.classList.add('down');
      drawFinger();
    }
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      if (e.movementX || e.movementY) touched();
      moveMouse(e);
      readButtons(e.buttons);
    } else if (e.pointerId === finger.id) {
      touched();
      Object.assign(finger, { x: e.clientX, y: e.clientY });
      drawFinger();
    }
  });
  function endPointer(e) {
    if (e.pointerType === 'mouse') readButtons(e.type === 'pointercancel' ? 0 : e.buttons);
    if (e.pointerId !== finger.id) return;
    touched();
    finger.id = null;
    fingerMark.classList.remove('down');
  }
  addEventListener('pointerup', endPointer);
  addEventListener('pointercancel', endPointer);
  document.documentElement.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && (pointer.inside = false));
  addEventListener('contextmenu', (e) => e.target.matches?.('input') || e.preventDefault());
  addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => document.hidden && letGo());
  const drawFinger = () => (fingerMark.style.transform = `translate(${finger.x}px,${finger.y}px)`);

  /* ---- buttons on the screen ---- */
  for (const button of document.querySelectorAll('[data-hold]')) {
    const action = button.dataset.hold;
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setDevice('touch');
      button.setPointerCapture?.(e.pointerId);
      button.classList.add('held');
      press(action, 'button' + e.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(name, (e) => {
        button.classList.remove('held');
        release(action, 'button' + e.pointerId);
      });
    // screen readers press buttons without a pointer
    button.addEventListener('click', (e) => {
      if (e.detail || !playing()) return;
      if (action === 'fast') {
        press(action, 'click');
        setTimeout(() => release(action, 'click'), 1500);
      } else taps.push(action === 'sing' ? 'call' : action);
    });
  }
  for (const button of document.querySelectorAll('[data-tap]'))
    button.addEventListener('click', (e) => {
      taps.push(button.dataset.tap);
      if (e.detail) button.blur(); // or the next space bar would press it again
    });

  /* ---- gamepad with the standard layout, asked once per frame ---- */
  function readPad() {
    const device = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.axes.length > 1);
    if (!device) return void Object.assign(pad, { x: 0, y: 0 });
    const down = device.buttons.map((b) => b.pressed || b.value > 0.35);
    const x = clamp(device.axes[0] + (down[15] ? 1 : 0) - (down[14] ? 1 : 0), -1, 1);
    const y = clamp(device.axes[1] + (down[13] ? 1 : 0) - (down[12] ? 1 : 0), -1, 1);
    Object.assign(pad, { x, y }); // forward is negative on a pad and dives, like W
    if (hypot(x, y) > 0.3) {
      touched();
      if (lead !== 'gamepad' || state.alone) takeOver('gamepad');
    }
    down.forEach((isDown, i) => {
      const wasDown = pad.down[i] ?? false;
      if (isDown === wasDown) return;
      touched();
      setDevice('gamepad');
      if (PAD_HOLDS[i]) (isDown ? press : release)(PAD_HOLDS[i], 'pad' + i);
      if (PAD_TAPS[i] && isDown && playing()) taps.push(PAD_TAPS[i]);
    });
    pad.down = down;
  }

  function readSteer() {
    let x = 0;
    let y = 0;
    if (lead === 'keys')
      for (const code of moving) {
        x += MOVES[code][0];
        y += MOVES[code][1];
      }
    else if (lead === 'touch')
      return { x, y }; // a finger points at places, see play/pointing.js
    else if (lead === 'gamepad') [x, y] = [pad.x, pad.y];
    else if (pointer.inside) {
      const reach = min(innerWidth, innerHeight) * 0.44;
      x = (pointer.x - innerWidth * middle.x) / reach;
      y = -(pointer.y - innerHeight * middle.y) / reach;
    }
    const far = hypot(x, y);
    const strength = far > 0 ? pow(clamp((min(far, 1) - DEAD_ZONE) / (1 - DEAD_ZONE)), 1.25) / far : 0;
    return { x: x * strength, y: y * strength * (prefs.invert ? -1 : 1) };
  }

  function drawAim() {
    const shows = playing() && !state.alone && lead === 'mouse' && pointer.inside;
    if (aim.hidden === shows) aim.hidden = !shows;
    if (shows) aim.style.transform = `translate(${pointer.x}px,${pointer.y}px)`;
  }

  return {
    pointer,
    letGo,
    /** the camera looks over a shoulder: tell where on the screen (0..1) the animal is heading, and the mouse steers from there */
    center: (x, y) => Object.assign(middle, { x, y }),
    get steer() {
      return playing() ? readSteer() : { x: 0, y: 0 };
    },
    /** mouse, keys, touch or gamepad: the last one that was used to steer */
    get lead() {
      return lead;
    },
    /** where a finger is on the picture, from 0 to 1, or null. Even the shortest tap is told once */
    takeFinger() {
      if (finger.id === null && !finger.fresh) return null;
      finger.fresh = false;
      return { x: finger.x / innerWidth, y: finger.y / innerHeight };
    },
    /** are hands at the controls right now? The mouse counts while it moves or a button is down */
    get steering() {
      if (moving.size || finger.id !== null || hypot(pad.x, pad.y) > 0.3) return true;
      return lead === 'mouse' && (mouseArmed || performance.now() - lastInput < 250);
    },
    get fast() {
      return pressed.fast.size > 0;
    },
    get sing() {
      return heldFor('sing') >= HOLD;
    },
    /** keeps rolling while held: -1 left, 1 right. The first half roll comes as a tap */
    get roll() {
      return (heldFor('rollRight') >= HOLD ? 1 : 0) - (heldFor('rollLeft') >= HOLD ? 1 : 0);
    },
    get device() {
      return document.body.dataset.device;
    },
    get idle() {
      return (performance.now() - lastInput) / 1000;
    },
    /**
     * Once per frame, before anything else is read. Gives what was tapped since the last time:
     * call, rollLeft, rollRight, auto, steer (you want to steer while the autopilot is on), pause, mute, fullscreen
     */
    takeTaps() {
      readPad();
      drawAim();
      if (!playing() && Object.values(pressed).some((sources) => sources.size)) letGo();
      const list = taps;
      taps = [];
      return list;
    },
  };
}
