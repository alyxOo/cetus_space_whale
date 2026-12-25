// Which plants are in the picture, and how finely each of them is drawn: closer ones with more corners. Whatever lies behind you is left out.
import { Quaternion } from 'three';
import { max, PI, sqrt, tan, v3 } from '../../core/math.js';
import { NUMBERS } from './beds.js';
import { FINE } from './shape.js';

// So many times its own height away a plant is still drawn with its finest shape, and with the next one
const CLOSE = 2.7;
const MIDDLE = 8;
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
  const counts = [0, 0, 0];

  /** the sides of the picture in the space of the world. group: it turns with the world */
  function lookAround(group) {
    const slack = SLACK + TURNS * before.angleTo(camera.quaternion);
    before.copy(camera.quaternion);
    const high = tan((camera.fov * PI) / 360) * (1 + slack) + slack;
    const wide = high * camera.aspect;
    back.copy(group.quaternion).invert();
    camera.matrixWorld.extractBasis(right, above, ahead);
    for (const axis of [right, above, ahead.negate()]) axis.applyQuaternion(back);
    borders[0].copy(ahead).multiplyScalar(wide).add(right).normalize();
    borders[1].copy(ahead).multiplyScalar(wide).sub(right).normalize();
    borders[2].copy(ahead).multiplyScalar(high).add(above).normalize();
    borders[3].copy(ahead).multiplyScalar(high).sub(above).normalize();
  }

  return {
    /**
     * @param {{ body: import('../bodies/record.js').Body, crops: import('./kinds.js').Crop[], here: import('three').Vector3 }} place  here: the eye in the space
     *   of the world
     */
    choose({ body, crops, here }) {
      lookAround(body.group);
      const { plants, list } = beds;
      crops.forEach(({ kind }, crop) => {
        counts.fill(0);
        const ids = [FINE.far, FINE.middle, FINE.near].map((fine) => picture.ids(crop, fine));
        const wide = 2.9 * sqrt(kind.each) + kind.tall[1]; // from the middle of a bed to its farthest corner, and a plant above that
        const [close, middle] = [(CLOSE * fineness) ** 2, (MIDDLE * fineness) ** 2];
        for (const bed of list) {
          if (bed.crop !== crop || !bed.count) continue;
          const ground = body.radius + (kind.wet ? bed.height : max(0, bed.height));
          to.copy(bed.at).multiplyScalar(ground).sub(here);
          if (borders.some((border) => border.dot(to) < -wide)) continue;
          for (let id = bed.first, i = id * NUMBERS; id < bed.first + bed.count; id++, i += NUMBERS) {
            const x = plants[i] * ground - here.x;
            const y = plants[i + 1] * ground - here.y;
            const z = plants[i + 2] * ground - here.z;
            const far = (x * x + y * y + z * z) / plants[i + 3] ** 2;
            const fine = far < close ? FINE.near : far < middle ? FINE.middle : FINE.far;
            ids[fine][counts[fine]++] = id;
          }
        }
        picture.show(crop, counts);
      });
    },
  };
}
