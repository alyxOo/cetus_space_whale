// The loops of fire on a star: arcs of glowing gas that stand on its ground in pairs of feet, above dark spots, as on the real Sun. They turn with the star. A song
// makes them rise and shine, whoever swims through one tears it, and after a while it grows again. How they look stands in strands.js.
import { Matrix3, Vector4 } from 'three';
import { abs, acos, clamp, cos, damp, ease, floor, max, min, PI, sin, smoothstep, sqrt, v3 } from '../../core/math.js';
import { chance, createRandom } from '../../core/random.js';
import { globe } from '../bodies/spin.js';

export const MOST = 6; // of one star. The shader of its ground knows no more of their feet
export const OPENS = 0.22; // a loop is so much wider half way up than between its feet
const BELTS = [9, 25]; // degrees north and south of the equator. The spots of the Sun lie there as well
const TURNED = [4, 17]; // degrees: the foot that goes ahead stands closer to the equator, as with real pairs of spots
const ASIDE = 0.2; // how far a loop may stand beside its even share of the way round the star
const LEAN = 0.28; // radians. None of them stands quite upright
export const SPOT = 0.062; // radians, half as wide as the dark spot under a foot
const GROWS = 12; // seconds until a new one is as high as it gets
const RESTS = [26, 48]; // seconds until a torn one grows again
const HURRIES = 9; // times as fast as that while somebody sings to it
const GONE = 5; // seconds until nothing is left of a torn one
const STANDS = 0.55; // grown so far it can be torn
const SHINES = { up: 2.4, down: 0.22, higher: 0.16 }; // how quickly it answers a song and forgets it, per second, and how much higher it gets
const HEARS = { full: 1.3, none: 3.4 }; // so many of its own heights away a song is heard in full, and from where on not at all
const THICK = { foot: 0.02, top: 0.035 }; // radii around the middle of its gas, and somebody has touched it
const STEPS = 12; // so many places along a loop are asked for the closest one
const WAKES = { first: 1, every: 0.8 }; // seconds after a star has woken up until the first one rises, and from one to the next

/**
 * One of them. Everything stands in the space of the star and counts in its radii, but for `place` and `radius`
 * @typedef {object} Loop
 * @property {number} index
 * @property {import('three').Vector3[]} feet  two directions
 * @property {import('three').Vector3} middle  half way between the feet, a little below the ground
 * @property {import('three').Vector3} along  from foot to foot, of length 1
 * @property {import('three').Vector3} rise  where its top stands, of length 1
 * @property {import('three').Vector3} aside  across it, of length 1. That is the way through it
 * @property {number} wide  half of the way between its feet
 * @property {number} high  from `middle` to its top, once it is grown
 * @property {number} grown  0 to 1
 * @property {number} shine  0 to 1, how strongly it answers a song
 * @property {number} heard  how much of a song has come to it
 * @property {number} torn  seconds since somebody has swum through it, or below 0
 * @property {number} way  to which side of it that was, 1 along `aside`, -1 against it
 * @property {number} waits  seconds until it begins to grow
 * @property {import('three').Vector3} place  the middle of its opening, in space
 * @property {number} radius  about how large that opening is, in units
 */

const towards = v3();
const from = v3();
const to = v3();
const spot = v3();

/** how high it stands right now */
const tallOf = ({ high, grown, shine }) => high * ease(grown) * (1 + SHINES.higher * shine);
const isWhole = ({ grown, torn }) => torn < 0 && grown > STANDS;

/** a place on the middle of its gas, in radii from the middle of the star. u: 0 at one foot, 1 at the other. strands.js draws the same */
export function pointOn(loop, u, out) {
  const rises = sin(PI * u);
  return out
    .copy(loop.middle)
    .addScaledVector(loop.along, -cos(PI * u) * loop.wide * (1 + OPENS * rises * rises))
    .addScaledVector(loop.rise, tallOf(loop) * rises);
}

/** they stand all round the star, one north and the next south of its equator. spec: how many, how high and how wide in radii, see data/voyages.js */
function place({ count, high, wide }, random) {
  return Array.from({ length: min(count, MOST) }, (_, index) => {
    const belt = index % 2 ? -1 : 1;
    const latitude = belt * random.span(...BELTS);
    const longitude = (360 * (index + random.span(-ASIDE, ASIDE))) / count;
    const up = globe(latitude, longitude);
    const east = v3(-sin((longitude * PI) / 180), 0, -cos((longitude * PI) / 180));
    const north = v3().crossVectors(up, east);
    const turned = (-belt * random.span(...TURNED) * PI) / 180;
    const along = v3().addScaledVector(east, cos(turned)).addScaledVector(north, sin(turned));
    const aside = v3().crossVectors(along, up).normalize();
    const half = random.span(...wide);
    const lean = random.span(-LEAN, LEAN);
    return /** @type {Loop} */ ({
      index,
      feet: [-1, 1].map((side) =>
        v3()
          .copy(up)
          .multiplyScalar(cos(half))
          .addScaledVector(along, side * sin(half)),
      ),
      middle: v3().copy(up).multiplyScalar(cos(half)),
      along,
      rise: v3().copy(up).multiplyScalar(cos(lean)).addScaledVector(aside, sin(lean)),
      aside: v3().copy(aside).multiplyScalar(cos(lean)).addScaledVector(up, -sin(lean)),
      wide: sin(half),
      high: random.span(...high) + 1 - cos(half),
      ...{ grown: 0, shine: 0, heard: 0, torn: -1, way: 1, waits: 0, place: v3(), radius: 0 },
    });
  });
}

/**
 * spec: `loops` of a star in data/voyages.js. star: { radius, position, inward, outward, seed }, see bodies/spin.js
 * @param {{ count: number, high: [number, number], wide: [number, number] }} spec
 */
export function createLoops(spec, { radius, position, inward, outward, seed, isAwake }) {
  const list = place(spec, createRandom(seed * 53 + 11));
  let wasAwake = isAwake();
  for (const loop of list) loop.grown = wasAwake ? 1 : 0;
  const uniforms = {
    /** of each of them: how high it stands as a share of its height, how strongly it shines, the seconds since it was torn, or below 0, and the way it was torn */
    uLoops: { value: Array.from({ length: MOST }, () => new Vector4(0, 0, -1, 1)) },
    /** where the dark spots are, three to a matrix. The longer such a direction, the larger is its spot, and one of length 0 has none */
    uFeet: { value: Array.from({ length: (MOST * 2) / 3 }, () => new Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0)) },
    uSpot: { value: cos(SPOT) },
  };
  /** into the space of the star, counted in its radii */
  const into = (out, p) => inward(out.subVectors(p, position)).divideScalar(radius);
  const outOf = (d) => outward(d).multiplyScalar(radius).add(position);

  /** the place of its gas that is closest to p, and how far that is in radii. It walks along the loop from place to place */
  function closestOn(loop, p) {
    let [least, best] = [Infinity, 0];
    pointOn(loop, 0, from);
    for (let i = 1; i <= STEPS; i++) {
      pointOn(loop, i / STEPS, to);
      towards.subVectors(to, from);
      const share = clamp(spot.subVectors(p, from).dot(towards) / max(towards.lengthSq(), 1e-9));
      const far = spot.addScaledVector(towards, -share).length();
      if (far < least) [least, best] = [far, (i - 1 + share) / STEPS];
      from.copy(to);
    }
    return { far: least, u: best };
  }
  const a = v3(); // where a swimmer was, in the space of the star, and
  const b = v3(); // where it is
  const seen = v3();
  const [was, is] = [v3(), v3()]; // the same two places as a loop sees them
  /** how a place lies to a loop: along it, up and aside */
  const beside = ({ middle, along, rise, aside }, p, out) => {
    seen.subVectors(p, middle);
    return out.set(seen.dot(along), seen.dot(rise), seen.dot(aside));
  };
  /** is a place in its plane below its gas? */
  function isIn(loop, { x, y }) {
    const share = y / tallOf(loop);
    if (share < 0 || share > 1) return false;
    const bend = 1 - share * share;
    return abs(x) < loop.wide * sqrt(bend) * (1 + OPENS * share * share);
  }
  /** To which side somebody tears it who swims from a to b, right through the loop or against its gas: 1 along its `aside`, -1 against that, 0: not at all */
  function tornBy(loop) {
    beside(loop, a, was);
    beside(loop, b, is);
    const way = is.z < was.z ? -1 : 1;
    if (was.z * is.z <= 0 && isIn(loop, was.lerp(is, was.z / (was.z - is.z || 1)))) return way;
    if (is.length() > 1.5 * max(loop.wide * (1 + OPENS), tallOf(loop))) return 0;
    const { far, u } = closestOn(loop, b);
    return far < THICK.foot + (THICK.top - THICK.foot) * sin(PI * u) ? way : 0;
  }

  function grow(loop, dt) {
    loop.heard = max(0, loop.heard - dt * 0.8);
    loop.shine = damp(loop.shine, min(1, loop.heard * 1.6), loop.heard > loop.shine ? SHINES.up : SHINES.down, dt);
    if (loop.torn >= 0) {
      loop.torn += dt;
      if (loop.torn > GONE) Object.assign(loop, { torn: -1, grown: 0, waits: chance.span(...RESTS) });
    } else if (loop.waits > 0) loop.waits -= dt * (loop.heard > 0.2 ? HURRIES : 1);
    else loop.grown = min(1, loop.grown + (dt / GROWS) * (1 + 1.5 * loop.shine));
  }
  function show(loop) {
    const { index, feet, grown, shine, torn, way } = loop;
    uniforms.uLoops.value[index].set(tallOf(loop) / loop.high, shine, torn, way);
    // its spots are there before it rises, and stay when it is torn
    const size = isAwake() ? 0.62 + 0.38 * smoothstep(0, 0.5, max(grown, torn >= 0 ? 1 : 0)) : 0;
    const long = size ? uniforms.uSpot.value + size * size * (1 - uniforms.uSpot.value) : 0;
    feet.forEach((foot, i) => {
      const at = index * 2 + i;
      spot
        .copy(foot)
        .multiplyScalar(long)
        .toArray(uniforms.uFeet.value[floor(at / 3)].elements, (at % 3) * 3);
    });
    const tall = tallOf(loop);
    outOf(loop.place.copy(loop.middle).addScaledVector(loop.rise, tall * 0.5));
    loop.radius = min(loop.wide, tall * 0.5) * radius;
  }

  return {
    list,
    uniforms,
    isWhole,
    /** the way through a loop, in space, of length 1 */
    through: (loop, out) => outward(out.copy(loop.aside)),
    /** where one of its feet stands on the ground, in space */
    footOf: (loop, i, out) => outOf(out.copy(loop.feet[i])),
    /** the loop that somebody tears who swims from one place to the other, or null */
    cross(before, after) {
      into(a, before);
      into(b, after);
      for (const loop of list) {
        const way = isWhole(loop) ? tornBy(loop) : 0;
        if (!way) continue;
        loop.way = way;
        return loop;
      }
      return null;
    },
    /** The one whose gas is closest to a place, and how many units away that is. at: becomes the place of that gas. Null while none of them stands */
    closest(p, at) {
      into(a, p);
      let best = null;
      for (const loop of list) {
        const near = isWhole(loop) ? closestOn(loop, a) : null;
        if (near && !(best?.far < near.far)) best = { loop, ...near };
      }
      if (best && at) outOf(pointOn(best.loop, best.u, at));
      return best && { loop: best.loop, far: best.far * radius };
    },
    /** it snaps. Nobody can swim through it until it has grown again */
    tear(loop) {
      loop.torn = 0;
    },
    /** somebody sings at p, strength: 0 to 1. Those close by rise and shine, and one that was torn grows sooner */
    hear(p, strength) {
      into(a, p);
      for (const loop of list) {
        const far =
          seen
            .copy(loop.rise)
            .multiplyScalar(loop.high * 0.5)
            .add(loop.middle)
            .distanceTo(a) / loop.high;
        loop.heard = max(loop.heard, strength * (1 - smoothstep(HEARS.full, HEARS.none, far)));
      }
    },
    /** 0 in the middle of a dark spot under one of its feet, 1 beside it. d: a direction in the space of the star */
    heat(d) {
      let least = Infinity; // widths of a spot
      for (const { feet } of list) for (const foot of feet) least = min(least, acos(clamp(foot.dot(d), -1, 1)) / SPOT);
      return smoothstep(0.35, 1.05, least);
    },
    /** @param {number} dt */
    update(dt) {
      if (isAwake() && !wasAwake) list.forEach((loop, i) => (loop.waits = WAKES.first + i * WAKES.every)); // they rise one after the other
      wasAwake = isAwake();
      for (const loop of list) {
        if (wasAwake) grow(loop, dt);
        show(loop);
      }
    },
  };
}
