// Can you see it at the moment? A calf that is born, or one that gets the body of its next stage, must not change before your eyes.
import { Frustum, Matrix4, Sphere } from 'three';
import { v3 } from '../../core/math.js';
import { camera } from '../../render/stage.js';

const AROUND = 1.4; // a little more than the picture, because the camera moves on
/** Places on a young body that would give it away, on top of the tips of its fins: ahead in its lengths, right and up in halves of its width and height */
const PLACES = [
  { ahead: 0.42, right: 0, up: 0.9 }, // the forehead of a sperm whale is blunt
  { ahead: 0.42, right: 0, up: -0.9 },
  { ahead: 0.15, right: 1.1, up: 0 },
  { ahead: 0.15, right: -1.1, up: 0 },
  { ahead: 0.15, right: 0, up: 1.1 },
  { ahead: 0.15, right: 0, up: -1.1 },
  { ahead: -0.08, right: 0, up: 2.4 }, // as high as the back fin of an orca
];
/** what of its mother surely hides whatever is behind it: an egg around her thickest place. round: of half her width and height, the rest in her lengths */
const COVER = { round: 0.88, middle: 0.05, long: 0.34 };

const picture = new Frustum();
const matrix = new Matrix4();
const ball = new Sphere();
const point = v3();
const eye = v3();
const way = v3();
const foot = v3();

/** a place in the world, seen from the middle of an outline, whose body becomes a ball with radius 1 */
function shrink(place, o) {
  const { rest, L } = o;
  const x = place.x - o.x;
  const y = place.y - o.y;
  const z = place.z - o.z;
  return place.set(
    (x * o.rx + y * o.ry + z * o.rz - rest[0]) / (COVER.round * rest[3]),
    (x * o.ux + y * o.uy + z * o.uz - rest[1]) / (COVER.round * rest[4]),
    (x * o.fx + y * o.fy + z * o.fz - COVER.middle * L) / (COVER.long * L),
  );
}
/** does the way from your eye to this place lead through the mother? */
function isBehind(mother, place) {
  shrink(way.copy(place), mother).sub(eye);
  const along = -eye.dot(way) / way.lengthSq();
  return along > 0 && along < 1 && foot.copy(eye).addScaledVector(way, along).lengthSq() < 1;
}

/**
 * Is all of this body out of the picture or behind its mother? body: a drawn animal that is in its place, see place() in animal.js.
 * mother: her outline, see life/steering.js. shift: how far she has moved since the last picture, for the camera will follow her
 */
export function isHidden(body, mother, shift) {
  const { position, forward, right, up, length, girth, depth, tips } = body;
  picture.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  ball.center.copy(position).sub(shift);
  ball.radius = 0.6 * length * AROUND;
  if (!picture.intersectsSphere(ball)) return true;
  shrink(eye.copy(camera.position).add(shift), mother);
  if (!tips.every((tip) => isBehind(mother, tip))) return false;
  return PLACES.every((at) => {
    point
      .copy(position)
      .addScaledVector(forward, at.ahead * length)
      .addScaledVector(right, at.right * girth)
      .addScaledVector(up, at.up * depth);
    return isBehind(mother, point);
  });
}
