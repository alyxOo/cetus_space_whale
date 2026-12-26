// The outline of a body: everything that stands out from it, side fins, tail, back fin, tusk or hammer. Each part is a flat box with round corners
// that holds it in 97 of 100 moments of its movement. test/life-distance.test.mjs compares these boxes with the bodies that are drawn.
import { abs, hypot, lerp, max, min } from '../../core/math.js';
import { axesOf, createAxes } from './axes.js';

/** @import { Axes } from './axes.js' */
/** @import { Body } from './ghost.js' */

/** Shares of the length: how far up and how far ahead the middle of a part lies, half its width, its height, its length. The first one is the body */
const OUTLINE = {
  humpback: () => [
    [-0.02, -0.07, 0.115, 0.1, 0.5],
    [-0.18, 0.02, 0.38, 0.136, 0.142],
    [0.006, -0.535, 0.223, 0.101, 0.12],
    [0.07, -0.252, 0.021, 0.067, 0.082],
  ],
  bluewhale: () => [
    [-0.014, -0.07, 0.073, 0.064, 0.5],
    [-0.072, 0.105, 0.166, 0.047, 0.067],
    [-0.01, -0.551, 0.15, 0.082, 0.086],
  ],
  spermwhale: () => [
    [0, -0.067, 0.089, 0.104, 0.5],
    [-0.078, 0.054, 0.148, 0.043, 0.05],
    [-0.006, -0.526, 0.184, 0.1, 0.109],
    [0.025, 0.3, 0.075, 0.085, 0.14], // the blunt head
  ],
  orca: (bull) => [
    [-0.004, -0.067, 0.104, 0.108, 0.5],
    [-0.1, 0.123, bull ? 0.203 : 0.174, 0.066, 0.096],
    [-0.003, -0.542, 0.185, 0.112, 0.105],
    [bull ? 0.183 : 0.14, -0.052, 0.02, bull ? 0.187 : 0.114, 0.144],
  ],
  dolphin: () => [
    [0, -0.067, 0.087, 0.096, 0.5],
    [-0.092, 0.16, 0.171, 0.062, 0.083],
    [-0.005, -0.548, 0.177, 0.123, 0.107],
    [0.132, -0.08, 0.019, 0.116, 0.133],
  ],
  narwhal: (bull) => [
    [0, -0.077, 0.088, 0.09, 0.5],
    [-0.057, 0.194, 0.142, 0.034, 0.05],
    [0.003, -0.566, 0.162, 0.112, 0.09],
    ...(bull ? [[-0.02, 0.657, 0.05, 0.05, 0.27]] : []),
  ],
  whaleshark: () => [
    [0, 0.02, 0.1, 0.077, 0.42],
    [-0.077, 0.161, 0.262, 0.049, 0.103],
    [0.06, -0.47, 0.16, 0.195, 0.171],
    [0.101, -0.062, 0.065, 0.083, 0.116],
    [0, 0.33, 0.1, 0.05, 0.1], // the broad mouth
  ],
  hammerhead: () => [
    [0, 0.028, 0.05, 0.057, 0.4],
    [0, 0.365, 0.16, 0.03, 0.055],
    [-0.055, 0.151, 0.174, 0.038, 0.076],
    [0.051, -0.459, 0.189, 0.167, 0.186],
    [0.112, 0.142, 0.037, 0.115, 0.109],
  ],
  manta: () => [
    [0.02, 0, 0.98, 0.23, 0.38],
    [0, -0.705, 0.15, 0.11, 0.42],
    [0, 0.43, 0.25, 0.08, 0.13], // the fins beside its mouth
  ],
};
/** numbers per part: how far to the right, up and ahead its middle lies, half its width, height and length */
export const PART = 6;
const JUMP = 60000; // units a second. Whoever swims with you is as fast as you are, up to 20 000 in the wide open. Only what is faster is a jump

/**
 * @typedef {object} OutlineParts
 * @property {Body} body
 * @property {number} L       the length of the body
 * @property {Float64Array} rest  its parts, PART numbers each, in units. The body itself comes first
 * @property {Float64Array} size  the same as it is right now: fins that sweep round take more room
 * @property {number} r       how far its farthest part reaches from the origin of the body
 * @property {number} x       where it is
 * @property {number} y
 * @property {number} z
 * @property {number} vx      how fast it moves, in units a second
 * @property {number} vy
 * @property {number} vz
 *
 * @typedef {OutlineParts & Axes} Outline
 */

/**
 * The outline of one body. trace() brings it up to date after the body has moved.
 * @param {Body} body
 * @param {boolean} fine  left and right side fin by themselves, for whoever swims close below
 * @returns {Outline}
 */
export function createOutline(body, fine = false) {
  const { length: L } = body;
  const parts = [];
  for (const [up, ahead, w, h, l] of OUTLINE[body.species](!!body.bull)) {
    const fins = parts.length > 0 && w > 0.1 && up < -0.05 && ahead > -0.3;
    // from a little inside the flank to a little beyond the tip
    const thick = (0.7 * body.girth) / L;
    if (fine && fins) for (const side of [1, -1]) parts.push([(side * (w + thick)) / 2, up, ahead, (w - thick) * 0.55, h, l]);
    else parts.push([0, up, ahead, w, h, l]);
  }
  const rest = Float64Array.from(parts.flat(), (x) => x * L);
  // the body itself is as thick as it says, but wings also cover their beat
  if (body.species !== 'manta') [rest[3], rest[4]] = [body.girth, max(body.depth, rest[4])];
  let r = 0;
  for (let i = 0; i < rest.length; i += PART)
    r = max(r, hypot(rest[i], rest[i + 1], rest[i + 2]) + max(rest[i + 3], rest[i + 4], rest[i + 5]));
  return { body, L, rest, size: rest.slice(), r, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ...createAxes() };
}

/** Brings an outline up to date. vx, vy, vz: how fast it moves, in units a second */
export function trace(outline, vx = 0, vy = 0, vz = 0) {
  const { body, rest, size } = outline;
  outline.x = body.position.x;
  outline.y = body.position.y;
  outline.z = body.position.z;
  outline.vx = vx;
  outline.vy = vy;
  outline.vz = vz;
  axesOf(body, outline);
  // fins sweep all the way round a body that rolls over
  const rolls = min(1, abs(body.turnedSpeed) * 1.2);
  for (let i = PART; i < rest.length; i += PART) {
    const round = max(rest[i + 3], rest[i + 4]);
    size[i + 3] = lerp(rest[i + 3], round, rolls);
    size[i + 4] = lerp(rest[i + 4], round, rolls);
  }
  return outline;
}

/**
 * The outline of a body that swims by itself, up to date and with its speed. A new body gets a new one
 * @param {Outline | null} outline  the last one
 * @param {Body} body
 */
export function retrace(outline, body, dt) {
  if (outline?.body !== body) return trace(createOutline(body));
  const x = body.position.x - outline.x;
  const y = body.position.y - outline.y;
  const z = body.position.z - outline.z;
  // a jump is no swimming
  const rate = hypot(x, y, z) > JUMP * dt ? 0 : 1 / dt;
  return trace(outline, x * rate, y * rate, z * rate);
}
