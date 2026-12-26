// Which plants are in the picture, and how finely each of them is drawn: closer ones with more corners. Whatever lies behind you is left out.
import { Quaternion } from 'three';
import { max, sqrt, v3 } from '../../core/math.js';
import { NUMBERS } from './beds.js';
import { FINE } from './shape.js';

// So many times its own height away a plant is still drawn with its finest shape, and with the next ones
const FARTHEST = { closest: 1.25, near: 3.1, middle: 8 };
const SMALL = 3.6; // units. What is smaller counts as that large, because somebody may nearly touch it
const SLACK = 0.09; // how much wider than the picture it looks, because the camera turns before the picture is drawn
const TURNS = 1.6; // and so many times as far as it has turned since the last one

/** beds: see beds.js, picture: see picture.js, camera: that of three.js. fineness: 1, more on a strong machine */
export function createSight({ beds, picture, camera, fineness }) {
  const back = new Quaternion();
  const before = new Quaternion();
  const borders = Array.from({ length: 4 }, () => v3()); // the four sides of what the camera sees. They point inward
  const right = v3();
  const above = v3();
  const ahead = v3();
  const to = v3();
  const counts = [0, 0, 0, 0];
  const [closest, near, middle] = Object.values(FARTHEST);
  const fineAt = (far) => (far < closest ** 2 ? FINE.closest : far < near ** 2 ? FINE.near : far < middle ** 2 ? FINE.middle : FINE.far);

  /**
   * The sides of the picture in the space of the world. The matrix of the camera says how far it sees to each of them, for every unit ahead: that is not the same to
   * the left and to the right while a menu has moved the picture aside, see play/camera/room.js. group: it turns with the world
   */
  function lookAround(group) {
    const slack = SLACK + TURNS * before.angleTo(camera.quaternion);
    before.copy(camera.quaternion);
    back.copy(group.quaternion).invert();
    camera.matrixWorld.extractBasis(right, above, ahead);
    for (const axis of [right, above, ahead.negate()]) axis.applyQuaternion(back);
    const { elements } = camera.projectionMatrix;
    /** how far it sees to a side. way: -1 to the left or down, 1 to the right or up. moved, narrow: the two numbers of the matrix for that direction */
    const reach = (way, moved, narrow) => ((1 + way * moved) / narrow) * (1 + slack) + slack;
    borders[0]
      .copy(ahead)
      .multiplyScalar(reach(-1, elements[8], elements[0]))
      .add(right)
      .normalize();
    borders[1]
      .copy(ahead)
      .multiplyScalar(reach(1, elements[8], elements[0]))
      .sub(right)
      .normalize();
    borders[2]
      .copy(ahead)
      .multiplyScalar(reach(-1, elements[9], elements[5]))
      .add(above)
      .normalize();
    borders[3]
      .copy(ahead)
      .multiplyScalar(reach(1, elements[9], elements[5]))
      .sub(above)
      .normalize();
  }

  return {
    /**
     * @param {{ body: import('../bodies/record.js').Body, crops: import('./grounds.js').Crop[], hidden: boolean[], here: import('three').Vector3 }} place  hidden:
     *   by crop, whether the surface of a sea lies between the eye and them. here: the eye in the space of the world
     */
    choose({ body, crops, hidden, here }) {
      lookAround(body.own.group);
      const { plants, list } = beds;
      crops.forEach(({ kind }, crop) => {
        counts.fill(0);
        if (hidden[crop]) return picture.show(crop, counts);
        const ids = picture.ids(crop);
        const finely = (fineness * (kind.finely ?? 1)) ** -2;
        const wide = 2.9 * sqrt(kind.each) + kind.tall[1]; // from the middle of a bed to its farthest corner, and a plant above that
        for (const bed of list) {
          if (bed.crop !== crop || !bed.count) continue;
          const ground = body.radius + bed.height;
          to.copy(bed.at).multiplyScalar(ground).sub(here);
          if (borders.some((border) => border.dot(to) < -wide)) continue;
          for (let id = bed.first, i = id * NUMBERS; id < bed.first + bed.count; id++, i += NUMBERS) {
            const x = plants[i] * ground - here.x;
            const y = plants[i + 1] * ground - here.y;
            const z = plants[i + 2] * ground - here.z;
            // each of them changes its shape a little sooner or later than its neighbours, so that no line runs over the land when you come closer
            const own = 0.7 + 0.6 * (plants[i + 6] % 1);
            const fine = fineAt(((x * x + y * y + z * z) * finely * own) / max(SMALL, plants[i + 3]) ** 2);
            ids[fine][counts[fine]++] = id;
          }
        }
        picture.show(crop, counts);
      });
    },
  };
}
