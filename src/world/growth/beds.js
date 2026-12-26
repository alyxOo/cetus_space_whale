// What stands around the eye: the cells of the grid become beds with sixteen places each, and what grows on them depends only on the world and the cell. So the
// same plants stand at the same place whenever you come back. Beds are taken from a pool as you swim along and given back behind you. No drawing here either.
import { abs, acos, max, min, smoothstep, sqrt, TAU, v3 } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { noiseAt } from '../../render/noise.js';
import { createGrid } from './grid.js';

const ROW = 4; // places along each edge of a bed
export const PLACES = ROW * ROW;
export const NUMBERS = 8; // that are known about each plant, see below
const LOOSE = 0.86; // how far a plant may stand away from the middle of its place, as a share of the way to the next one
const AGAIN = 0.25; // widths of a bed. When the eye is so much farther on, it looks which beds are needed
const KEEP = 1.12; // a bed is kept until it is so much farther away than it has to be, so that nobody at the border has it dug up again and again
const CLOSER = 0.1; // of the way to the edge of sight. If no bed is free, whoever is closer by that much gets that of the farthest one
const UNSURE = 0.18; // of the mask. The map that is read here is coarse
const FARTHEST = 0.5; // radians. No circle around the eye is larger, not even on the smallest moon
const LONG_AGO = -100; // seconds. What was sown then has grown
const DIVES = { above: 45, below: 12 }; // units over the surface of a sea and under it. In between there is what grows on land and what grows on its floor

/** @typedef {ReturnType<typeof createBeds>} Beds */
/**
 * @typedef {object} Bed
 * @property {number} first  the number of its first plant. The others follow
 * @property {number} count  how many plants stand on it
 * @property {number} cell  its number in the grid, or -1
 * @property {number} crop  what grows on it, the number of an entry in the list that settle() got
 * @property {import('three').Vector3} at  the direction of its middle
 * @property {number} height  how high the ground is there, in units above the radius
 * @property {number} seen
 */

/** every world, every crop and every cell has numbers of its own */
function seedOf(world, crop, cell) {
  let h = Math.imul(world + 1, 0x9e3779b1) ^ Math.imul(crop + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) ^ Math.imul(cell + 1, 0x27d4eb2f);
  return (h ^ (h >>> 13)) | 0;
}

/**
 * How high a place lies, as the recipes of the grounds count: -1 the deepest sea, 0 the shore or the plain, 1 the highest peak. The same as high() in the shaders,
 * see bodies/relief.js, where the heights are packed. height: in units above the radius. wet: it is the floor of a sea
 */
export function shareOf(height, { highest, deep, ice }, wet = false) {
  if (wet && ice) {
    const y = (height / deep + 0.72) / 0.28;
    return y * abs(y);
  }
  const most = height < 0 && wet ? deep : highest;
  return most > 0 ? Math.sign(height) * (abs(height) / most) ** 1.6 : 0;
}

/**
 * Whoever is lower than that is in a sea, in units above the radius: its surface, or the middle of the shell of ice over it. d: the direction. No other world has one
 * @param {import('../bodies/record.js').Body} body
 */
export const surfaceOf = ({ deep, ice, roof, own }, d) => (!deep ? -Infinity : ice ? (own.height(d) + roof) / 2 : 0);

/** how many of the places of a crop are taken in a direction. Groves with clearings between them */
function densityAt({ many, grove }, d, radius) {
  if (!grove) return many;
  const k = radius / (4 * grove.wide);
  return many * smoothstep(0.5 - grove.open, 0.5 + 0.12 - grove.open, noiseAt(d.x * k + 0.37, d.y * k + 0.11, d.z * k + 0.73));
}

/** how far away something is, 1 at the edge of sight. closeness: see grid.js, angle: how far its crop reaches */
const farOf = (closeness, angle) => acos(min(1, closeness)) / angle;
/** whose turn it is to be sown: that of the crop whose next one is the closest. null if nobody waits */
function findNext(crops) {
  let [next, near] = [null, Infinity];
  for (const crop of crops) {
    const far = crop.waiting.length ? farOf(crop.waiting.at(-1).closeness, crop.angle) : Infinity;
    if (far < near) [next, near] = [crop, far];
  }
  return next;
}
/** the number in the list of the bed that is farthest away, or -1 if none is farther than that */
function findFarthest(list, crops, eye, than) {
  let found = -1;
  list.forEach(({ at, crop }, i) => {
    const far = farOf(at.dot(eye), crops[crop].angle);
    if (far > than) [than, found] = [far, i];
  });
  return found;
}

/** most: so many beds at once */
export function createBeds(most) {
  /**
   * For each plant: x, y, z of the direction in which it stands, seen from the middle of the world, and its height in units. Then how it is turned round itself in
   * radians, 0 to 1 for its colour, the number of its crop with 0 to 1 behind the point that is its own, and when it was sown
   */
  const plants = new Float32Array(most * PLACES * NUMBERS);
  /** @type {Bed[]} */
  const pool = Array.from({ length: most }, (_, i) => ({ first: i * PLACES, count: 0, cell: -1, crop: 0, at: v3(), height: 0, seen: 0 }));
  /** @type {Bed[]} */
  const free = [...pool].reverse(); // the first ones are taken first
  /** @type {Bed[]} */
  const list = [];
  const fresh = []; // beds that were sown and that the graphics card has not heard of
  let body = null;
  let maskAt = null; // reads the mask of its ground
  let crops = []; // { kind, high, many, grove, grid, beds, bare, waiting, last, angle }
  let stamp = 0;
  const eye = v3();
  const middle = v3();
  const p = v3();
  const q = v3();

  /** how high the ground is in a direction, from the coarse map. It is the same wherever the eye is, so nobody comes or goes when the sharp one is there */
  function heightAt(d, wet) {
    if (!wet) return body.own.height(d);
    return body.floor(body.own.outward(q.copy(d)).multiplyScalar(body.radius).add(body.position));
  }

  /** Would it like to live there? Only roughly, because the map is coarse: the shader looks once more and closely, see roots.js */
  function likes({ kind: { wet }, high: [low, top], north: [from, to], mask }, d) {
    const height = heightAt(d, wet);
    const isSea = body.deep > 0 && !body.ice;
    if (abs(d.y) < from || abs(d.y) > to || (isSea && (wet ? height >= 0 : height <= 0))) return false;
    if (mask) {
      const there = maskAt(d);
      if (there < mask[0] - UNSURE || there > mask[1] + UNSURE) return false;
    }
    const slack = 0.1 * (top - low) + 0.01;
    const share = shareOf(height, body, wet);
    return share > low - slack && share < top + slack;
  }
  function sow(bed, crop, time) {
    const { grid, kind } = crop;
    const random = createRandom(seedOf(body.spec.seed ?? 1, crop.number, bed.cell));
    grid.placeIn(bed.cell, 0.5, 0.5, bed.at);
    bed.height = heightAt(bed.at, kind.wet);
    bed.count = 0;
    for (let k = 0; k < PLACES; k++) {
      const x = ((k % ROW) + 0.5 + (random() - 0.5) * LOOSE) / ROW;
      const y = ((k >> 2) + 0.5 + (random() - 0.5) * LOOSE) / ROW;
      // everybody draws the same number of times, so that none of them changes when its neighbour does
      const [size, turn, hue, own, luck] = [random(), random(), random(), random(), random()];
      grid.placeIn(bed.cell, x, y, p);
      if (luck > densityAt(crop, p, body.radius) || !likes(crop, p)) continue;
      const i = (bed.first + bed.count++) * NUMBERS;
      const [least, largest] = kind.tall;
      plants[i] = p.x;
      plants[i + 1] = p.y;
      plants[i + 2] = p.z;
      plants[i + 3] = least + (largest - least) * size * size; // most are small, a few tower above them
      plants[i + 4] = turn * TAU;
      plants[i + 5] = hue;
      plants[i + 6] = crop.number + 0.001 + 0.998 * own;
      plants[i + 7] = time;
    }
    // the places that stay empty have no size, so nothing is drawn there
    for (let k = bed.count; k < PLACES; k++) plants[(bed.first + k) * NUMBERS + 3] = 0;
  }
  /** i: its number in the list */
  function giveBack(i) {
    const bed = list[i];
    crops[bed.crop].beds.delete(bed.cell);
    list[i] = list.at(-1);
    list.pop();
    free.push(Object.assign(bed, { cell: -1, count: 0 }));
  }
  /** Is there a bed for the next one that waits? If none is free, the one that is farthest away is given back for it */
  function hasRoom({ waiting, angle }) {
    if (free.length) return true;
    const i = findFarthest(list, crops, eye, farOf(waiting.at(-1).closeness, angle) + CLOSER);
    if (i >= 0) giveBack(i);
    return i >= 0;
  }
  /** sows the next one that waits. Where nothing grows no bed is needed, and at a coast that is half of the cells and more */
  function dig(crop, time) {
    const { cell } = crop.waiting.pop();
    const bed = Object.assign(free.pop(), { cell, crop: crop.number, seen: stamp });
    sow(bed, crop, time);
    if (!bed.count) {
      crop.bare.add(cell);
      return void free.push(bed);
    }
    crop.beds.set(cell, bed);
    list.push(bed);
    fresh.push(bed);
  }

  /** how far on the ground this crop reaches, in radians. height: that of the eye above the ground */
  const angleOf = ({ kind }, height) => min(FARTHEST, sqrt(max(0, kind.reach ** 2 - height ** 2)) / body.radius);

  /** which beds does it need now, and which ones not any more? */
  function look(crop, height) {
    const { grid, beds, bare, waiting, last } = crop;
    const angle = angleOf(crop, height);
    last.copy(eye);
    waiting.length = 0;
    Object.assign(crop, { angle, lastHeight: height, bare: new Set() }); // bare cells that are out of sight are forgotten
    stamp++;
    if (angle > 0)
      grid.around(eye, angle, middle, (cell, closeness) => {
        const bed = beds.get(cell);
        if (bed) bed.seen = stamp;
        else if (bare.has(cell)) crop.bare.add(cell);
        else waiting.push({ cell, closeness });
      });
    waiting.sort((a, b) => a.closeness - b.closeness); // the closest one stands at the end
    const farthest = angle * KEEP + grid.corner;
    for (let i = list.length - 1; i >= 0; i--) {
      const bed = list[i];
      if (bed.crop === crop.number && bed.seen !== stamp && acos(min(1, bed.at.dot(eye))) >= farthest) giveBack(i);
    }
  }

  return {
    plants,
    /** the beds that are planted now */
    list,
    /** those that have changed. Whoever has handed them on empties this list */
    fresh,
    /**
     * Another world, or none
     * @param {import('../bodies/record.js').Body | null} next
     * @param {import('./grounds.js').Crop[]} planted  what grows on it
     * @param {((d: import('three').Vector3) => number) | null} mask  see readMask() in bodies/record.js. Only for those who look for one
     */
    settle(next, planted = [], mask = null) {
      while (list.length) giveBack(0);
      fresh.length = 0;
      body = next;
      maskAt = mask;
      crops = planted.map(({ kind, high, mask: wanted = null, north = [0, 1], many = 1, grove = null }, number) => ({
        ...{ kind, high, mask: wanted, north, many, grove, number, lastHeight: -1 },
        grid: createGrid(body.radius, sqrt(kind.each * PLACES)),
        beds: new Map(),
        bare: new Set(), // cells on which nothing of it grows
        waiting: [],
        last: v3(),
        angle: 0,
      }));
    },
    /**
     * Once in every frame. here: the eye, seen from the middle of the world and in its space. time: seconds. count: so many beds may be sown now
     * @param {import('three').Vector3} here
     */
    tend(here, time, count) {
      if (!body?.own.isReady()) return;
      const above = here.length() - body.radius;
      eye.copy(here).normalize();
      const surface = surfaceOf(body, eye);
      for (const crop of crops) {
        const { wet } = crop.kind;
        // on land nobody needs what grows in the sea, unless it is about to dive, and the other way round
        const isWanted = wet ? above < surface + DIVES.above : above > surface - DIVES.below;
        const height = isWanted ? max(0, above - heightAt(eye, wet)) : Infinity;
        const moved = crop.last.distanceTo(eye) * body.radius;
        const wide = sqrt(crop.kind.each) * ROW;
        const isElsewhere = height === Infinity ? crop.lastHeight < Infinity : abs(height - crop.lastHeight) > 0.05 * crop.kind.reach;
        if (isElsewhere || (isWanted && moved > AGAIN * wide)) look(crop, height);
      }
      for (let left = count; left > 0; left--) {
        const crop = findNext(crops);
        if (!crop || !hasRoom(crop)) return;
        dig(crop, time);
      }
    },
    /** everything at once and full grown, for tests and pictures */
    finish(here) {
      this.tend(here, LONG_AGO, Infinity);
    },
  };
}
