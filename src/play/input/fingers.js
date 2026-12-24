// Fingers on the picture. One swims to where it points. Two turn the camera, and bring it closer when they move apart.
import { hypot } from '../../core/math.js';
import { at, restart } from '../page/elements.js';

const TURN = 0.0062; // radians a pixel
const DOUBT = 90; // milliseconds in which a second finger may still come down. Until then nobody knows what the first one wants
const LEAST = 20; // pixels between two fingers. Closer than that they do not zoom

/** @param {import('./hands.js').Hands} hands @param {{ turn: (x: number, y: number, zoom?: number) => void }} eyes */
export function createFingers(hands, eyes, canvas) {
  const mark = at('finger');
  const down = new Map(); // pointer -> { x, y }
  const finger = { id: null, x: 0, y: 0, fresh: false }; // the one that swims. fresh: nobody has asked for it since it came down
  let doubt = null; // the timer of a first finger
  const draw = () => (mark.style.transform = `translate(${finger.x}px,${finger.y}px)`);

  /** it stays the only one, so it swims */
  function begin(id) {
    clearTimeout(doubt);
    doubt = null;
    hands.takeOver('touch');
    Object.assign(finger, { id, ...down.get(id), fresh: true });
    mark.classList.remove('marked');
    restart(mark, 'down'); // a ring spreads from where it touched
    draw();
  }
  function lift() {
    clearTimeout(doubt);
    doubt = null;
    finger.id = null;
    mark.classList.remove('down');
  }
  hands.onLetGo(() => {
    down.clear();
    lift();
  });
  /** turns with the middle between two fingers, and zooms with the space between them */
  function lookAround(e) {
    const [other] = [...down].filter(([id]) => id !== e.pointerId).map(([, place]) => place);
    const { x, y } = down.get(e.pointerId);
    const before = hypot(x - other.x, y - other.y);
    const after = hypot(e.clientX - other.x, e.clientY - other.y);
    eyes.turn(((e.clientX - x) / 2) * TURN, ((e.clientY - y) / 2) * TURN, before > LEAST && after > LEAST ? before / after : 1);
  }

  const isFinger = (e) => e.pointerType !== 'mouse';
  canvas.addEventListener('pointerdown', (e) => {
    if (!isFinger(e) || !hands.isPlaying()) return;
    hands.touched();
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size > 1) lift();
    else doubt = setTimeout(begin, DOUBT, e.pointerId);
  });
  addEventListener('pointermove', (e) => {
    if (!isFinger(e) || !down.has(e.pointerId)) return;
    hands.touched();
    if (down.size === 2) lookAround(e);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerId !== finger.id) return;
    Object.assign(finger, { x: e.clientX, y: e.clientY });
    draw();
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (/** @type {any} */ e) => {
      if (!down.has(e.pointerId)) return;
      hands.touched();
      if (doubt && type === 'pointerup') begin(e.pointerId); // a short tap
      down.delete(e.pointerId);
      if (e.pointerId === finger.id || !down.size) lift();
    });
  return {
    get isDown() {
      return finger.id !== null;
    },
    /** where the finger is on the picture, from 0 to 1, or null. Even the shortest tap is told once */
    take() {
      if (finger.id === null && !finger.fresh) return null;
      finger.fresh = false;
      return { x: finger.x / innerWidth, y: finger.y / innerHeight };
    },
    /** a ring at a place that was marked with the mouse. x, y from 0 to 1 */
    ring({ x, y }) {
      Object.assign(finger, { x: x * innerWidth, y: y * innerHeight });
      restart(mark, 'marked');
      draw();
    },
  };
}
