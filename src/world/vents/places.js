// Finds out where on an invented world the ground suits a geyser or a volcano: in a crater full of fire, on a crack in the ice, on flat land by the water.
import { abs, cos, max, sin, sqrt, TAU, v3 } from '../../core/math.js';

const LOOKS = 5000; // places it looks at, and
const LOOKS_AT_ONCE = 700; // so many of them before the game goes on for a moment
const APART = 1.5; // two of them are at least so far apart, times the room that each would have if they stood in a grid
const STEP = 0.004; // radians to a neighbour that tells how steep the ground is
const RIM = 0.05; // radians around a place in which the middle of a crater is looked for
const AROUND = { radians: 0.035, rings: 7, spokes: 16 }; // so far from its true place a real one may stand, if the ground there suits it better

const side = v3();
const over = v3();
const near = v3();

/** two directions along the ground at d */
function frame(d) {
  side.set(-d.z, 0, d.x);
  if (side.lengthSq() < 0.01) side.set(0, d.z, -d.y);
  side.normalize();
  over.crossVectors(d, side);
}
const beside = (d, x, y) => near.copy(d).addScaledVector(side, x).addScaledVector(over, y).normalize();
/** units up or down for a unit along the ground */
function steepness(height, radius, d) {
  frame(d);
  const here = height(d);
  let most = 0;
  for (const [x, y] of [
    [STEP, 0],
    [-STEP, 0],
    [0, STEP],
    [0, -STEP],
  ])
    most = max(most, abs(height(beside(d, x, y)) - here));
  return most / (STEP * radius);
}
/** the middle of a spot in the mask that d lies in */
function middleOf(mask, d) {
  frame(d);
  let x = 0;
  let y = 0;
  let count = 0;
  for (let i = 1; i <= 5; i++)
    for (let j = 0; j < 10; j++) {
      const far = (i / 5) * RIM;
      const angle = (j / 10) * TAU;
      if (mask(beside(d, far * cos(angle), far * sin(angle))) < 0.6) continue;
      x += far * cos(angle);
      y += far * sin(angle);
      count++;
    }
  return count ? beside(d, x / count, y / count).clone() : d.clone();
}

/**
 * A real one stands where it really is. But our maps are coarse, so it moves a little: a geyser to level land, a volcano to the top of its mountain
 * @param {import('../bodies/record.js').Body} body
 * @param {import('three').Vector3} d
 * @param {boolean} isHigh
 */
export function settle(body, d, isHigh) {
  const { height } = body.own;
  const middle = d.clone();
  const spot = v3();
  let most = -Infinity;
  for (let i = 0; i <= AROUND.rings; i++)
    for (let j = 0; j < AROUND.spokes; j++) {
      const far = (i / AROUND.rings) * AROUND.radians;
      const angle = (j / AROUND.spokes) * TAU;
      frame(middle);
      spot.copy(beside(middle, far * cos(angle), far * sin(angle)));
      const high = height(spot);
      if (high <= 0 && body.deep > 0) continue; // in the sea
      const worth = isHigh ? high : -steepness(height, body.radius, spot) - far;
      if (worth > most) ((most = worth), d.copy(spot));
    }
  return d;
}

/**
 * How well a place suits, by the ground. 0: not at all. high: 0 at the sea or at the lowest level, 1 on the highest peak. steep: units up for each unit along.
 * mask: see the recipe of that ground
 * @type {Record<string, (place: { high: number, steep: number, mask: number }) => number>}
 */
const SUITS = {
  lava: ({ high, mask }) => (mask > 0.75 && high > 0.12 ? high : 0), // the mouth of a cone. Lakes of fire lie low
  ice: ({ mask }) => (mask > 0.45 ? mask : 0),
  eyeball: ({ high, steep }) => (high > 0 && high < 0.5 ? 1 - steep : 0),
  city: ({ mask, steep }) => (mask > 0.35 ? 1 - steep : 0),
};
/** on land, not far above the water, where it is flat */
const flat = ({ high, steep }) => (high > 0.03 && high < 0.45 && steep < 0.5 ? 1 - steep - high * 0.5 : 0);

/**
 * directions in the space of the world, as many as asked for if there is room for them
 * @param {import('../bodies/record.js').Body} body
 * @param {{ ground: string, count: number, random: ReturnType<typeof import('../../core/random.js').createRandom>, breathe: () => Promise<void> }} wish ground: its
 *   surface. breathe(): lets the game go on in between
 */
export async function findPlaces(body, { ground, count, random, breathe }) {
  const { height } = body.own;
  const { radius, highest } = body;
  const mask = SUITS[ground] ? await body.own.readMask() : () => 0;
  const suits = SUITS[ground] ?? flat;
  const found = [];
  for (let i = 1; i <= LOOKS; i++) {
    const d = random.ball().normalize();
    const worth = suits({ high: height(d) / highest, steep: steepness(height, radius, d), mask: mask(d) });
    if (worth > 0) found.push({ d, worth: worth * random.span(0.8, 1) });
    if (i % LOOKS_AT_ONCE === 0) await breathe();
  }
  found.sort((a, b) => b.worth - a.worth);
  const apart = APART / sqrt(count);
  const taken = [];
  for (const { d } of found) {
    if (taken.length === count) break;
    const place = ground === 'lava' ? middleOf(mask, d) : d;
    if (taken.every((other) => other.distanceTo(place) > apart)) taken.push(place);
  }
  return taken;
}
