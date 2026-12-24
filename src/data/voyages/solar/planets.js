// Where the planets really stand on a day, seen from the Sun. The plane of Earth's orbit lies flat, y is north of it, and seen from there they circle
// counterclockwise.
// The numbers come from the Jet Propulsion Laboratory of NASA, https://ssd.jpl.nasa.gov/planets/approx_pos.html. From 1800 to 2050 they are right to less
// than half a degree, and after that they go wrong only slowly.
import { cos, PI, sin, sqrt, v3 } from '../../../core/math.js';

const DAY = 86400000; // milliseconds
const EPOCH = Date.UTC(2000, 0, 1, 12); // noon on the first of January 2000, from which all these numbers are counted
/** days since then */
export const daysSince2000 = (date) => (date.getTime() - EPOCH) / DAY;
export const radians = (degrees) => (degrees * PI) / 180;

/**
 * Two numbers each: on the first day of 2000, and how much it changes in a hundred years. Angles in degrees
 * size: half the length of the orbit, in astronomical units: the distance from the Sun to Earth is one. round: 0 a circle, towards 1 ever longer
 * lean: against the orbit of Earth. mean: where it would be if it always swam at the same speed. closest: where it comes closest to the Sun
 * node: where it comes up through the plane of Earth's orbit. All three are counted from the point where the Sun stands on the first day of spring
 */
const ORBITS = {
  mercury: {
    size: [0.38709927, 0.00000037],
    round: [0.20563593, 0.00001906],
    lean: [7.00497902, -0.00594749],
    mean: [252.2503235, 149472.67411175],
    closest: [77.45779628, 0.16047689],
    node: [48.33076593, -0.12534081],
  },
  venus: {
    size: [0.72333566, 0.0000039],
    round: [0.00677672, -0.00004107],
    lean: [3.39467605, -0.0007889],
    mean: [181.9790995, 58517.81538729],
    closest: [131.60246718, 0.00268329],
    node: [76.67984255, -0.27769418],
  },
  earth: {
    size: [1.00000261, 0.00000562],
    round: [0.01671123, -0.00004392],
    lean: [-0.00001531, -0.01294668],
    mean: [100.46457166, 35999.37244981],
    closest: [102.93768193, 0.32327364],
    node: [0, 0],
  },
  mars: {
    size: [1.52371034, 0.00001847],
    round: [0.0933941, 0.00007882],
    lean: [1.84969142, -0.00813131],
    mean: [-4.55343205, 19140.30268499],
    closest: [-23.94362959, 0.44441088],
    node: [49.55953891, -0.29257343],
  },
  jupiter: {
    size: [5.202887, -0.00011607],
    round: [0.04838624, -0.00013253],
    lean: [1.30439695, -0.00183714],
    mean: [34.39644051, 3034.74612775],
    closest: [14.72847983, 0.21252668],
    node: [100.47390909, 0.20469106],
  },
  saturn: {
    size: [9.53667594, -0.0012506],
    round: [0.05386179, -0.00050991],
    lean: [2.48599187, 0.00193609],
    mean: [49.95424423, 1222.49362201],
    closest: [92.59887831, -0.41897216],
    node: [113.66242448, -0.28867794],
  },
  uranus: {
    size: [19.18916464, -0.00196176],
    round: [0.04725744, -0.00004397],
    lean: [0.77263783, -0.00242939],
    mean: [313.23810451, 428.48202785],
    closest: [170.9542763, 0.40805281],
    node: [74.01692503, 0.04240589],
  },
  neptune: {
    size: [30.06992276, 0.00026291],
    round: [0.00859048, 0.00005105],
    lean: [1.77004347, 0.00035372],
    mean: [-55.12002969, 218.45945325],
    closest: [44.96476227, -0.32241464],
    node: [131.78422574, -0.00508664],
  },
  pluto: {
    size: [39.48211675, -0.00031596],
    round: [0.2488273, 0.0000517],
    lean: [17.14001206, 0.00004818],
    mean: [238.92903833, 145.20780515],
    closest: [224.06891629, -0.04062942],
    node: [110.30393684, -0.01183482],
  },
};
export const PLANETS = Object.keys(ORBITS);

/** @typedef {{ size: number, round: number, lean: number, closest: number, node: number }} Orbit as in ORBITS, but one number each */

/**
 * The orbit of a planet on a day
 * @returns {Orbit & { mean: number }}
 */
function orbitOf(planet, date) {
  const centuries = daysSince2000(date) / 36525;
  const now = ([then, change]) => then + change * centuries;
  const { size, round, lean, mean, closest, node } = ORBITS[planet];
  return { size: now(size), round: now(round), lean: now(lean), mean: now(mean), closest: now(closest), node: now(node) };
}
/**
 * A place on an orbit, in astronomical units from the Sun. course: how far it has come since it was closest to the Sun, as an angle at the middle of the
 * orbit, in radians
 * @param {Orbit} orbit
 * @param {number} course
 */
export function placeOnOrbit({ size, round, lean, closest, node }, course) {
  // in the plane of the orbit, the closest point lies on x
  const x = size * (cos(course) - round);
  const y = size * sqrt(1 - round * round) * sin(course);
  // turned in this plane, tipped over and turned to its node
  const turn = radians(closest - node);
  const along = x * cos(turn) - y * sin(turn);
  const across = x * sin(turn) + y * cos(turn);
  const [way, tip] = [radians(node), radians(lean)];
  const flat = across * cos(tip);
  return v3(along * cos(way) - flat * sin(way), across * sin(tip), -(along * sin(way) + flat * cos(way)));
}
/** Kepler's equation: a planet is slow far from the Sun and fast close to it. Returns the course that belongs to a time, both in radians */
function courseAt(time, round) {
  let course = time + round * sin(time);
  for (let i = 0; i < 8; i++) course -= (course - round * sin(course) - time) / (1 - round * cos(course));
  return course;
}
/** where a planet stands on a day, in astronomical units from the Sun */
export function placeOfPlanet(planet, date) {
  const orbit = orbitOf(planet, date);
  return placeOnOrbit(orbit, courseAt(radians(orbit.mean - orbit.closest), orbit.round));
}
/** the whole way of a planet, as so many places */
export function wayOfPlanet(planet, date, count) {
  const orbit = orbitOf(planet, date);
  return Array.from({ length: count }, (_, i) => placeOnOrbit(orbit, (i / count) * 2 * PI));
}
