// Fingers on the picture. One swims to where it points. Two turn the camera, and bring it closer when they move apart.
import { hypot } from '../../core/math.js';
import { at, restart } from '../page/elements.js';

const TURN = 0.0062; // radians a pixel

/** @param {import('./hands.js').Hands} hands @param {{ turn: (x: number, y: number, zoom?: number) => void }} eyes */
export function createFingers(hands, eyes, canvas) {
  const mark = at('finger');
  const down = new Map(); // pointer -> { x, y }
  const finger = { id: null, x: 0, y: 0, fresh: false }; // the one that swims. fresh: nobody has asked for it since it came down
  const draw = () => (mark.style.transform = `translate(${finger.x}px,${finger.y}px)`);

  function lift() {
    finger.id = null;
    mark.classList.remove('down');
  }
  hands.onLetGo(() => {
    down.clear();
    lift();
  });
  const isFinger = (e) => e.pointerType !== 'mouse';
  canvas.addEventListener('pointerdown', (e) => {
    if (!isFinger(e) || !hands.isPlaying()) return;
    hands.touched();
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size > 1) {
      finger.fresh = false; // the first finger only came a little earlier than the second
      return lift();
    }
    hands.takeOver('touch');
    Object.assign(finger, { id: e.pointerId, x: e.clientX, y: e.clientY, fresh: true });
    restart(mark, 'down'); // a ring spreads from where it touched
    draw();
  });
  /** turns with the middle between two fingers, and zooms with the space between them */
  function lookAround(e) {
    const [other] = [...down].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    const p = down.get(e.pointerId);
    const before = hypot(p.x - other.x, p.y - other.y);
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    const after = hypot(p.x + dx - other.x, p.y + dy - other.y);
    eyes.turn((dx / 2) * TURN, (dy / 2) * TURN, before > 20 && after > 20 ? before / after : 1);
  }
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
      down.delete(e.pointerId);
      if (e.pointerId !== finger.id) return;
      hands.touched();
      lift();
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
