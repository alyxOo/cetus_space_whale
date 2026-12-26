// Where the moons stand on a day, seen from their planet, and how the axes of all worlds lean.
import { cos, PI, sin, v3 } from '../../../core/math.js';
import { daysSince2000, radians } from './planets.js';

const EARTH_LEANS = radians(23.4392911); // the axis of Earth against its orbit

/**
 * From the sky as astronomers divide it, by the equator of Earth, into the space of the game. x: to the point where the Sun stands on the first day of
 * spring, z: to the celestial north pole
 */
const fromEquator = (x, y, z) => v3(x, z * cos(EARTH_LEANS) - y * sin(EARTH_LEANS), -(y * cos(EARTH_LEANS) + z * sin(EARTH_LEANS)));
/** a direction in the sky, given as right ascension and declination in degrees */
export function direction(ascension, declination) {
  const [a, d] = [radians(ascension), radians(declination)];
  return fromEquator(cos(d) * cos(a), cos(d) * sin(a), sin(d));
}

/**
 * Where the axis of each world points to in the sky: right ascension and declination of its north pole, from the working group of the International
 * Astronomical Union, https://doi.org/10.1007/s10569-017-9805-5. Moons that are missing stand upright above the equator of their planet
 */
const POLES = {
  sun: [286.13, 63.87],
  mercury: [281.01, 61.42],
  venus: [272.76, 67.16],
  earth: [0, 90],
  moon: [269.99, 66.54],
  mars: [317.68, 52.89],
  jupiter: [268.06, 64.5],
  saturn: [40.59, 83.54],
  uranus: [257.31, -15.18],
  neptune: [299.36, 43.46],
  pluto: [132.99, -6.16],
};
/** seen from above their north pole they turn clockwise. Triton always shows Neptune the same side, so it turns the way it circles */
const BACKWARDS = ['venus', 'uranus', 'triton'];
/** in how many of our days they turn once: https://ssd.jpl.nasa.gov/planets/phys_par.html, and the Sun as that working group has it. The moons: turnsIn() */
const TURNS = {
  ...{ jupiter: 0.41354, saturn: 0.44401, neptune: 0.67125, uranus: 0.71833, earth: 0.99726968, mars: 1.02595676 },
  ...{ pluto: 6.3872, sun: 25.38, mercury: 58.6462, venus: 243.018 },
};

/**
 * around: the planet. far: how far away it stands, in radii of the planet. That is much closer than in truth, but the order is right
 * start: how far it had come on the first of January 2000, in degrees from the point where its orbit rises through the equator of Earth. day: how many
 * more every day. pole: the pole of its orbit, as in POLES. Without it circles above the equator of its planet. back: it circles backwards
 * Planets and moons, https://ssd.jpl.nasa.gov/sats/elem/. The way of the four large moons of Jupiter: Jean Meeus, Astronomical Algorithms, chapter 44
 */
/** @type {Record<string, { around: string, far: number, start: number, day: number, lean?: number, node?: number }>} */
const MOONS = {
  io: { around: 'jupiter', far: 2.4, start: 20, day: 203.48895579 },
  europa: { around: 'jupiter', far: 2.95, start: 214.4, day: 101.374724735 },
  ganymede: { around: 'jupiter', far: 3.6, start: 221.6, day: 50.317609207 },
  callisto: { around: 'jupiter', far: 4.3, start: 80.3, day: 21.571071177 },
  enceladus: { around: 'saturn', far: 2.75, start: 176.5, day: 262.7318996 },
  titan: { around: 'saturn', far: 3.6, start: 168.6, day: 22.5769768 },
  triton: { around: 'neptune', far: 2.75, start: 63, day: 61.2572637, lean: 157.3, node: 177.7 },
};
/** the planet that a moon circles */
export const planetOf = (moon) => (moon === 'moon' ? 'earth' : MOONS[moon].around);
/** a moon always shows its planet the same side, so it turns once while it circles it once */
const turnsIn = (id) => TURNS[id] ?? 360 / (id === 'moon' ? OURS.mean[1] : MOONS[id].day);
/** how a world stands and turns: { axis: the direction of its north pole, isBackwards, turnsIn: how many of our days that takes } */
export const axisOf = (id) => ({
  axis: direction(...(POLES[id] ?? POLES[planetOf(id)])),
  isBackwards: BACKWARDS.includes(id),
  turnsIn: turnsIn(id),
});

/** Our own moon, for which it matters most. Its orbit is tipped against that of Earth and turns once in 18.6 years, and it is no circle */
const OURS = {
  far: 3.5,
  mean: [218.316, 13.17639648],
  course: [134.963, 13.06499295],
  node: [125.08, -0.05295392],
  lean: 5.145,
  round: 0.0549,
};

function placeOfOurs(days) {
  const [mean, course, node] = [OURS.mean, OURS.course, OURS.node].map(([then, change]) => then + change * days);
  const way = radians(mean - node) + 2 * OURS.round * sin(radians(course)); // from the node
  const [turn, tip] = [radians(node), radians(OURS.lean)];
  const flat = sin(way) * cos(tip);
  return v3(cos(turn) * cos(way) - sin(turn) * flat, sin(way) * sin(tip), -(sin(turn) * cos(way) + cos(turn) * flat));
}
/** a place on a circle round a pole. angle: from where it rises through the equator of Earth, in radians */
function placeOnCircle([ascension, declination], angle) {
  const rises = direction(ascension + 90, 0);
  const highest = direction(ascension + 180, 90 - declination);
  return rises.multiplyScalar(cos(angle)).addScaledVector(highest, sin(angle));
}
/** a place on a circle that leans against the equator of the planet. node: where it rises through that */
function placeOnLeaning(pole, { angle, lean, node }) {
  const along = placeOnCircle(pole, radians(node));
  const across = placeOnCircle(pole, radians(node) + PI / 2);
  return along
    .multiplyScalar(cos(angle))
    .addScaledVector(across, sin(angle) * cos(radians(lean)))
    .addScaledVector(direction(...pole), sin(angle) * sin(radians(lean)));
}
/** where a moon stands on a day, seen from the middle of its planet, in radii of the planet */
export function placeOfMoon(moon, date) {
  const days = daysSince2000(date);
  if (moon === 'moon') return placeOfOurs(days).multiplyScalar(OURS.far);
  const { around, far, start, day, lean, node } = MOONS[moon];
  const angle = radians((start + day * days) % 360);
  const place = lean ? placeOnLeaning(POLES[around], { angle, lean, node }) : placeOnCircle(POLES[around], angle);
  return place.multiplyScalar(far);
}
