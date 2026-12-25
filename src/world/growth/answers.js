// Who is heard when a song runs over a world: a few of the plants that it meets, spread evenly over its way, for the ears. For the eyes all of them answer.
import { floor, log, max, min, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { NUMBERS } from './beds.js';

const FIRST = 0.1; // seconds. Nobody answers sooner
const SIZES = [1.2, 38]; // units. The smallest and the largest plant there is, for how high it sounds
const small = log(SIZES[0]);
const span = log(SIZES[1]) - small;

/** @typedef {{ rings: string, wait: number, size: number, place: import('three').Vector3, strength: number }} Heard size: 0 to 1. place: in space */

const root = v3();
/**
 * from: where the song begins, in space. speed, reach, strength: those of its ring, see bodies/waves.js. count: so many answer at most, one after the other
 * @param {{ beds: import('./beds.js').Beds, body: import('../bodies/record.js').Body, crops: import('./grounds.js').Crop[], isUnder: boolean }} around isUnder:
 *   the eye is in a sea, and what grows on land cannot be heard there
 * @param {import('three').Vector3} from
 * @param {{ speed: number, reach: number, strength: number, count: number }} ring
 * @returns {Heard[]}
 */
export function answersTo({ beds, body, crops, isUnder }, from, { speed, reach, strength, count }) {
  const isSea = body.deep > 0;
  const picked = Array.from({ length: count }, () => ({ weight: 0, bed: null, wait: 0 }));
  let last = FIRST;
  for (const { kind } of crops) last = max(last, min(reach, kind.reach) / speed);
  const placeOf = (d, height) =>
    root
      .copy(d)
      .applyQuaternion(body.group.quaternion)
      .multiplyScalar(body.radius + height)
      .add(body.position);
  for (const bed of beds.list) {
    const { kind } = crops[bed.crop];
    if (!bed.count || (isSea && isUnder === !kind.wet)) continue;
    const wait = placeOf(bed.at, bed.height).distanceTo(from) / speed;
    const slot = picked[floor(((wait - FIRST) / (last - FIRST)) * count)];
    if (!slot) continue;
    // every bed has its chance to be the one of its moment, those with large plants a better one
    const weight = kind.tall[1] ** 0.6;
    slot.weight += weight;
    if (chance() * slot.weight < weight) Object.assign(slot, { bed, wait });
  }
  return picked.flatMap(({ bed, wait }) => {
    if (!bed) return [];
    const i = (bed.first + floor(chance() * bed.count)) * NUMBERS;
    const [x, y, z, tall] = beds.plants.subarray(i, i + 4);
    const size = min(1, max(0, (log(tall) - small) / span));
    const place = placeOf(root.set(x, y, z), bed.height).clone();
    return [{ rings: crops[bed.crop].kind.rings, wait, size, place, strength: strength * (1 - (0.6 * wait) / last) }];
  });
}
