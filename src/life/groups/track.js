// The way a leader has come. Whoever follows in a line swims along it, so that the line bends like a rope and does not swing round like a rod.
import { Quaternion, Vector3 } from 'three';
import { floor, lerp, max, min } from '../../core/math.js';

/** @import { Frame } from './frame.js' */
/** @typedef {ReturnType<typeof createTrack>} Track */

const MARKS = 96; // so many places of the way are remembered

const older = new Vector3();
const way = new Vector3();
const across = new Vector3();
const undo = new Quaternion();

/** step: units from one mark to the next */
export function createTrack(step) {
  const marks = new Float64Array(MARKS * 3);
  const last = new Vector3(); // where the leader is now
  let head = 0; // the newest mark
  let over = 0; // how far the leader is beyond it

  const mark = (i, out) => out.set(marks[i * 3], marks[i * 3 + 1], marks[i * 3 + 2]);

  /** as if it had always swum straight ahead */
  function reset(position, forward) {
    for (let i = 0; i < MARKS; i++) {
      const k = ((MARKS - i) % MARKS) * 3;
      marks[k] = position.x - forward.x * step * i;
      marks[k + 1] = position.y - forward.y * step * i;
      marks[k + 2] = position.z - forward.z * step * i;
    }
    head = over = 0;
    last.copy(position);
  }

  function move(position, forward) {
    const far = position.distanceTo(last);
    if (far > MARKS * step * 0.5) return reset(position, forward);
    const old = over;
    over += far;
    for (let d = step - old; over >= step; d += step) {
      head = (head + 1) % MARKS;
      const k = head * 3;
      const t = d / far;
      marks[k] = lerp(last.x, position.x, t);
      marks[k + 1] = lerp(last.y, position.y, t);
      marks[k + 2] = lerp(last.z, position.z, t);
      over -= step;
    }
    last.copy(position);
  }

  /** the place `s` units back on the way */
  function at(s, out) {
    if (s <= over) return mark(head, out).lerp(last, over > 1e-6 ? 1 - s / over : 0);
    const k = min((s - over) / step, MARKS - 2);
    const i = floor(k);
    mark((head - i - 1 + MARKS) % MARKS, older);
    return mark((head - i + MARKS) % MARKS, out).lerp(older, k - i);
  }

  /**
   * Bends a straight line along the way. place: x to the left of it, y above it and z ahead of the leader, so whoever follows has a z below 0.
   * It becomes the same place as seen from a frame. Ahead of the leader the way is straight
   * @param {Vector3} place
   * @param {Pick<Frame, 'centre' | 'heading' | 'up'>} frame
   */
  function bend(place, { centre, heading, up }) {
    const { x, y, z } = place;
    const back = max(-z, 0);
    at(back, place);
    at(back + 2 * step, way);
    way.subVectors(place, way);
    if (way.lengthSq() < 1e-6) way.set(0, 0, 1).applyQuaternion(heading);
    way.normalize();
    across.crossVectors(up, way).normalize();
    if (z > 0) place.addScaledVector(way, z);
    place.addScaledVector(across, x).addScaledVector(way.cross(across), y);
    place.sub(centre).applyQuaternion(undo.copy(heading).invert());
  }

  return { reset, move, bend };
}
