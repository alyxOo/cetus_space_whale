// Walking through the menus with arrow keys and with a gamepad, which borrows the focus of the keyboard.
import { max, min } from '../../core/math.js';
import { findPad } from '../input/gamepad.js';
import { allOf, at } from '../page/elements.js';

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const REPEAT = { first: 420, next: 160 }; // milliseconds until a held stick goes one further

const isVisible = (e) => !e.disabled && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
const middleOf = (box) => [box.left + box.width / 2, box.top + box.height / 2];
/** how far it is from one box to another in a direction, Infinity if it lies elsewhere. Things that overlap the way count as straight ahead */
function costOf(from, box, dx, dy) {
  const [fx, fy] = middleOf(from);
  const [x, y] = middleOf(box);
  const along = (x - fx) * dx + (y - fy) * dy;
  if (along < 6) return Infinity;
  // up and down the next line counts most, even if what stands there begins farther to the side
  if (dy) return along + max(0, from.left - box.right, box.left - from.right);
  // sideways it stays in its own line as long as there is something
  const isInLine = min(from.bottom, box.bottom) - max(from.top, box.top) > 8;
  return along + max(0, from.top - box.bottom, box.top - from.bottom) * 4 + (isInLine ? 0 : 300);
}

/** back(): what Escape and the B button do */
export function createFocus({ screens, back }) {
  const isIdle = () => !screens.open || screens.open === 'loading';
  const reachable = () => allOf('button, summary, input, textarea, a[href]', at(screens.open)).filter(isVisible);

  /** moves the focus to the nearest thing in a direction */
  function move(dx, dy) {
    const active = document.activeElement;
    const list = reachable();
    if (!active?.closest?.('.screen')) return list[0]?.focus();
    const from = active.getBoundingClientRect();
    const costs = list.map((e) => (e === active ? Infinity : costOf(from, e.getBoundingClientRect(), dx, dy)));
    const least = min(...costs);
    if (!Number.isFinite(least)) return;
    const best = list[costs.indexOf(least)];
    best.focus();
    best.scrollIntoView({ block: 'nearest' });
  }
  /** the tab key stays inside of the open screen */
  function goRound(e) {
    const list = reachable();
    const edge = e.shiftKey ? list[0] : list.at(-1);
    if (!list.length || (document.activeElement !== edge && at(screens.open).contains(document.activeElement))) return;
    e.preventDefault();
    (e.shiftKey ? list.at(-1) : list[0]).focus();
  }
  addEventListener(
    'keydown',
    (/** @type {any} */ e) => {
      if (isIdle() || e.ctrlKey || e.metaKey || e.altKey) return;
      const isTyping = e.target.matches?.('input, textarea');
      if (e.code === 'Escape' || (e.code === 'KeyP' && screens.open === 'pause' && !isTyping)) {
        e.preventDefault(); // tells play/input.js that this key is used up
        if (!e.repeat) back(); // one step for one press, however long it takes
      } else if (ARROWS[e.code] && !(isTyping && ARROWS[e.code][0])) {
        e.preventDefault();
        const [dx, dy] = ARROWS[e.code];
        move(dx, dy);
      } else if (e.code === 'Tab') goRound(e);
    },
    true,
  );

  /** in a list of things to do there is one mark for everybody, so the mouse takes the focus along */
  addEventListener('pointermove', (e) => {
    const line =
      e.pointerType === 'mouse' && /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('.ways button'));
    if (line && line !== document.activeElement) line.focus({ preventScroll: true });
  });

  /* ---- gamepad ---- */
  /** @type {{ x?: number, y?: number, turn?: number, press?: boolean, back?: boolean, busy?: boolean }} */
  let before = {}; // busy: something was held when the menu opened, so wait until it is let go
  let repeatAt = 0;
  function readButtons(pad) {
    const down = (i) => pad.buttons[i]?.pressed ?? false;
    const axis = (i, minus, plus) => Number(down(plus) || pad.axes[i] > 0.6) - Number(down(minus) || pad.axes[i] < -0.6);
    const turn = Number(down(5)) - Number(down(4)); // the shoulder buttons
    return { x: axis(0, 14, 15), y: axis(1, 12, 13), turn, press: down(0), back: down(1) || (down(9) && screens.open !== 'title') };
  }
  function readPad(now) {
    requestAnimationFrame(readPad);
    if (isIdle()) return void (before = { busy: true });
    const pad = findPad();
    if (!pad) return;
    const state = readButtons(pad);
    if (before.busy) before = { ...state, busy: !!(state.x || state.y || state.turn || state.press || state.back) };
    else follow(state, now);
  }
  /** a fader that has the focus takes a step sideways, as it does by itself with the arrow keys. Returns whether there is one */
  function slide(dx) {
    const fader = /** @type {HTMLInputElement} */ (document.activeElement);
    if (fader?.type !== 'range') return false;
    if (dx > 0) fader.stepUp();
    else fader.stepDown();
    for (const type of ['input', 'change']) fader.dispatchEvent(new Event(type));
    return true;
  }
  /** the next tab of the page, or the one before */
  function turnPage(by) {
    const tabs = allOf('[role="tab"]:not(:disabled)', at(screens.open));
    tabs[tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true') + by]?.click();
  }
  function follow(state, now) {
    const isMoving = !!(state.x || state.y);
    const wasMoving = !!(before.x || before.y);
    if (isMoving && (!wasMoving || now > repeatAt)) {
      if (!state.x) move(0, state.y);
      else if (!slide(state.x)) move(state.x, 0);
      repeatAt = now + (wasMoving ? REPEAT.next : REPEAT.first);
    }
    if (state.turn && !before.turn) turnPage(state.turn);
    if (state.press && !before.press) /** @type {HTMLElement} */ (document.activeElement)?.click?.();
    else if (state.back && !before.back) back();
    before = state;
  }
  addEventListener('gamepadconnected', () => requestAnimationFrame(readPad), { once: true });
}
