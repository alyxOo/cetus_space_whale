// The places of a body that touch a ground first: its skin from nose to tail, whichever side of it lies below, its flanks, the front edges of its fins and the
// tips of its tail. They follow every stroke and every roll.
import { Quaternion } from 'three';
import { abs, floor, hypot, max, min, sin, v3 } from '../../core/math.js';
import { PART } from '../../life/anatomy/parts.js';
import { bendPoint } from '../../life/motion.js';

const RINGS = 13; // so many slices of a body are looked at, or the top of a narrow rock would slip in between them
const FLANKS = 2; // and every so many of them have a place on both sides too, for walls
const EDGE = [0.2, 0.4, 0.6, 0.8, 0.97]; // places on the front edge of a side fin, from its root (0) to its tip (1). The lowest point of the tip is one more
const LEADS = 2; // every so many of these come first when something steep lies ahead
const REAR = [0.3, 0.55, 0.8]; // and on its rear edge
const TAIL = 2; // where the tips of the tail begin in `tips`, see life/animal.js. A ray has the tips of its wings there first
const WIDER = { belly: 1, flank: 1.15, fin: 1.1 }; // beside a steep wall every inch counts, so flanks and fins count as a little wider than they are
const SKIN = [PART.body, PART.backFin, PART.tusk, PART.smallFin]; // all other parts lie inside of these, or are asked for by themselves
const Z = v3(0, 0, 1);

/** @typedef {{ z: number, wide: number, middle: number, high: number }} Ring a slice of the body at rest: half its width, how high its middle lies, half its height */
/** @typedef {{ rings: Ring[], edge: { at: import('three').Vector3, u: number }[] }} Outline the slices from front to rear, and the edge of the left side fin */
/**
 * One of the places. at: seen from the middle of the animal, along the axes of space. along: 1 is the front end of the body, -1 its rear end. leads: its nose and
 * the edges of its fins, which come to a wall first
 * @typedef {{ at: import('three').Vector3, along: number, kind: 'belly' | 'flank' | 'fin', leads: boolean }} Foot
 */

const kept = new WeakMap();
/** the outline of a shape. All animals of a kind share it @returns {Outline} */
function outlineOf(geometry) {
  if (!kept.has(geometry)) kept.set(geometry, measure(geometry.attributes));
  return kept.get(geometry);
}
function measure({ position, aI }) {
  const points = Array.from({ length: position.count }, (_, i) => i);
  const skin = points.filter((i) => SKIN.includes(aI.getX(i)));
  let front = -Infinity;
  let rear = Infinity;
  for (const i of skin) {
    front = max(front, position.getZ(i));
    rear = min(rear, position.getZ(i));
  }
  const slices = Array.from({ length: RINGS }, () => ({ z: 0, count: 0, wide: 0, top: -Infinity, low: Infinity }));
  for (const i of skin) {
    const z = position.getZ(i);
    const slice = slices[min(RINGS - 1, floor(((front - z) / (front - rear)) * RINGS))];
    slice.z += z;
    slice.count++;
    slice.wide = max(slice.wide, position.getX(i));
    slice.top = max(slice.top, position.getY(i));
    slice.low = min(slice.low, position.getY(i));
  }
  const rings = slices
    .filter(({ count }) => count)
    .map(({ z, count, wide, top, low }) => ({ z: z / count, wide, middle: (top + low) / 2, high: (top - low) / 2 }));
  // and the very tip of the nose or the tusk
  const [{ wide, middle, high }] = rings;
  rings.unshift({ z: front, wide: wide * 0.3, middle, high: high * 0.3 });

  const fin = points.filter((i) => aI.getX(i) === PART.sideFin && aI.getY(i) > 0);
  /** the point of a part of the fin that is farthest along an axis */
  const farthest = (part, along) => {
    const best = part.reduce((most, i) => (along(i) > along(most) ? i : most), part[0]);
    return { at: v3().fromBufferAttribute(position, best), u: aI.getZ(best) };
  };
  /** the places on its front edge, or on its rear edge */
  const along = (places, way) =>
    places.map((u) =>
      farthest(
        fin.filter((i) => abs(aI.getZ(i) - u) < 0.12),
        (i) => position.getZ(i) * way,
      ),
    );
  const tip = farthest(
    fin.filter((i) => aI.getZ(i) > 0.9),
    (i) => -position.getY(i),
  );
  return { rings, edge: fin.length ? [...along(EDGE, 1), tip, ...along(REAR, -1)] : [] };
}
/** for an animal without a mesh: slender at both ends @returns {Outline} */
const plainOutline = ({ length, girth }) => ({
  rings: Array.from({ length: RINGS }, (_, i) => {
    const wide = girth * sin(((i + 0.6) / RINGS) * 3);
    return { z: length * (0.42 - (0.95 * i) / (RINGS - 1)), wide, middle: 0, high: wide };
  }),
  edge: [],
});

/** Answers where the places of an animal are right now, in the pose that it had last. It keeps its list and fills it anew each time */
export function createUnderside() {
  /** @type {Foot[]} */
  const feet = Array.from({ length: 2 * (RINGS + 2) + 2 * (EDGE.length + 1 + REAR.length) + 4 }, () => ({
    ...{ at: v3(), along: 0, kind: 'belly', leads: false },
  }));
  const turn = new Quaternion();
  const roll = new Quaternion();
  const low = v3();
  let count = 0;

  /** a place on the resting body, in its own space. part, u: as in bendPoint() */
  function add({ mesh, uniforms }, kind, along, part, u) {
    const foot = feet[count++];
    foot.at.copy(low);
    if (mesh) bendPoint(uniforms, foot.at, foot.at, part, u).multiplyScalar(mesh.scale.x);
    foot.at.applyQuaternion(turn);
    foot.along = along;
    foot.kind = kind;
    foot.leads = count === 1;
  }
  /** the place of a slice that lies farthest out in a direction, on an ellipse */
  function addRing(animal, { wide, middle, high, z }, [x, y], { kind, along }) {
    const reach = WIDER[kind] / (hypot(wide * x, high * y) || 1);
    low.set(wide * wide * x * reach, middle + high * high * y * reach, z);
    add(animal, kind, along, 'body', 0);
  }
  const toward = v3();
  return {
    /**
     * the places of an animal that hang lowest, the first is that of its nose
     * @param {any} animal
     * @param {import('three').Vector3} down
     * @returns {{ feet: Foot[], count: number }}
     */
    of(animal, down) {
      const { mesh, heading, lean = 0, turned, tips } = animal;
      turn.copy(heading).multiply(roll.setFromAxisAngle(Z, lean + turned));
      toward.copy(down).applyQuaternion(roll.copy(turn).invert());
      const { x, y } = toward;
      const { rings, edge } = mesh ? outlineOf(mesh.geometry) : plainOutline(animal);
      count = 0;
      for (let i = 0; i < rings.length; i++) {
        const along = 1 - (2 * i) / (rings.length - 1);
        addRing(animal, rings[i], [x, y], { kind: 'belly', along });
        if (i && i % FLANKS !== 1) continue;
        addRing(animal, rings[i], [y, -x], { kind: 'flank', along });
        addRing(animal, rings[i], [-y, x], { kind: 'flank', along });
      }
      for (let i = 0; i < edge.length; i++)
        for (const way of [1, -1]) {
          const { at, u } = edge[i];
          low.set(at.x * way * WIDER.fin, at.y, at.z);
          add(animal, 'fin', 0, 'fin', u);
          feet[count - 1].leads = (i % LEADS === 0 && i < EDGE.length) || i === EDGE.length;
        }
      for (let i = edge.length ? TAIL : 0; mesh && i < tips.length; i++) {
        const foot = feet[count++];
        foot.at.copy(tips[i]).sub(mesh.position).applyQuaternion(roll.copy(mesh.quaternion).invert()).applyQuaternion(turn); // it may have turned since
        foot.along = -1;
        foot.kind = 'fin';
        foot.leads = false;
      }
      return { feet, count };
    },
  };
}
