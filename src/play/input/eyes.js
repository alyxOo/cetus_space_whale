// The free camera and what you point at with a mouse. The mouse never steers: dragging turns the camera, the wheel brings it closer,
// and a click marks a place. Two fingers do the same as the mouse, one finger swims (fingers.js).
import { exp, hypot } from '../../core/math.js';

const CLICK = 6; // pixels. Whoever moves farther with the button down is dragging
const TURN = 0.0052; // radians a pixel
const WHEEL = 0.0013; // how much closer the wheel brings it, for each pixel that a page would scroll
const LINE = 18; // pixels in a line, for browsers that count the wheel in lines

/** @param {import('./hands.js').Hands} hands */
export function createEyes(hands, canvas) {
  const look = { x: 0, y: 0, zoom: 1, held: false }; // since the last frame: radians to the right and down, times the distance
  const mouse = { x: 0, y: 0, isOver: false, button: null, way: 0 };
  let click = null;
  const place = ({ x, y }) => ({ x: x / innerWidth, y: y / innerHeight });
  const show = () => canvas.classList.toggle('dragging', look.held);

  function letGo() {
    Object.assign(mouse, { button: null, way: 0 });
    look.held = false;
    show();
  }
  hands.onLetGo(letGo);

  const isMouse = (e) => e.pointerType === 'mouse';
  canvas.addEventListener('pointerdown', (e) => {
    if (!isMouse(e) || !hands.isPlaying() || mouse.button !== null) return;
    hands.touched();
    hands.setDevice('keys');
    Object.assign(mouse, { button: e.button, way: 0 });
    canvas.setPointerCapture?.(e.pointerId);
  });
  addEventListener('pointermove', (e) => {
    if (!isMouse(e)) return;
    const [dx, dy] = [e.clientX - mouse.x, e.clientY - mouse.y];
    Object.assign(mouse, { x: e.clientX, y: e.clientY, isOver: e.target === canvas });
    if (dx || dy) hands.touched();
    if (mouse.button === null || !hands.isPlaying()) return;
    mouse.way += hypot(dx, dy);
    if (mouse.way < CLICK) return;
    look.held = true;
    look.x += dx * TURN;
    look.y += dy * TURN;
    show();
  });
  addEventListener('pointerup', (e) => {
    // it only comes when the last button is up, and that may be another one than the first
    if (!isMouse(e) || mouse.button === null) return;
    if (mouse.way < CLICK && mouse.button === 0 && e.button === 0 && hands.isPlaying()) click = place(mouse);
    letGo();
  });
  addEventListener('pointercancel', (e) => isMouse(e) && letGo());
  document.documentElement.addEventListener('pointerleave', (e) => isMouse(e) && (mouse.isOver = false));
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!hands.isPlaying()) return;
      e.preventDefault(); // or a browser would zoom the page
      hands.touched();
      look.zoom *= exp(e.deltaY * (e.deltaMode === 1 ? LINE : 1) * WHEEL);
    },
    { passive: false },
  );
  return {
    /** other devices turn the camera as well. x, y: radians. zoom: times the distance */
    turn(x, y, zoom = 1) {
      look.x += x;
      look.y += y;
      look.zoom *= zoom;
    },
    /** what the camera was asked for since the last time: { x, y, zoom, held } */
    takeLook() {
      const now = { ...look };
      Object.assign(look, { x: 0, y: 0, zoom: 1 });
      return now;
    },
    /** where somebody has clicked, from 0 to 1, or null */
    takeClick() {
      const now = click;
      click = null;
      return now;
    },
    /** where the mouse rests on the picture, or null */
    get hover() {
      return mouse.isOver && mouse.button === null ? place(mouse) : null;
    },
  };
}
