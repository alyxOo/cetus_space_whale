// The voyage through the solar system. The planets and the moons stand where they really stand on the day you swim, in their true directions and in their
// true order, only closer together: distances from the Sun are drawn as their square roots. So Neptune, which is thirty times as far away as Earth,
// is five and a half times as far away here, and the giants still have more room between them than the small planets by the Sun.
import { sqrt, UP, v3 } from '../../core/math.js';
import { beside, grownWorld, spot } from '../map.js';
import { GROWTH, SPREAD } from '../scale.js';
import { axisOf, placeOfMoon, planetOf } from './solar/moons.js';
import { placeOfPlanet, placeOnOrbit, PLANETS, wayOfPlanet } from './solar/planets.js';
import { WORLDS } from './solar/worlds.js';

const UNIT = 34000; // on the map: how far Earth is from the Sun, which is one astronomical unit
const START = { sunward: 4100, aside: 2300, above: 900 }; // on the map of a world: where you begin, seen from Earth

/** There are no nebulae here, only two thin clouds of dust without a name. For the numbers in `look` see ../nebulae.js @returns {any} */
const cloudOfDust = (position, radius, stretch, ink) => ({
  position,
  radius: radius * GROWTH,
  stretch,
  look: {
    grain: [0.6, 1.4, 6],
    seed: [0.4, 0.7, 0.1],
    wobble: 0.6,
    shells: [
      [0, 0.55, 1],
      [0, 1, 0],
    ],
    weave: { full: 0.25, lumps: [1.4, 0.7, 0.4, 1.6], opaque: 2.4 },
    ink,
    hue: [0.1, 0.7, -1, 0.6],
    light: [0.5, 0, 0],
  },
});
const STEPS = 120; // points of an orbit on the chart

/** how far from the Sun something is on the map that is so many astronomical units away */
export const farFromSun = (units) => UNIT * sqrt(units);
/** from a place in astronomical units to the space you swim through */
export function placed(place) {
  const units = place.length();
  const k = units ? farFromSun(units) / units : 0;
  return spot(place.x * k, place.y * k, place.z * k);
}
/** the way of something that circles the Sun, see placeOnOrbit(). Begins `from` units away from the Sun, on its way in */
export function wayRound(orbit, count, from) {
  const begin = -Math.acos((1 - from / orbit.size) / orbit.round);
  return Array.from({ length: count }, (_, i) => placed(placeOnOrbit(orbit, begin + (i / count) * 2 * Math.PI)));
}

/**
 * What all worlds here have in common: nobody has to wake them, the sunlight on their ground is nearly white, and without clouds there are none
 */
const real = (world) => grownWorld({ sleeps: false, light: [2.05, 1.95, 1.8], clouds: null, ...world });

/** in the open between Earth and the Sun, and on the side where our moon is not */
function findStart(earth, moon) {
  const sunward = earth.clone().negate().normalize();
  const aside = v3().crossVectors(sunward, UP).normalize();
  if (moon.clone().sub(earth).dot(aside) > 0) aside.negate();
  const { x, y, z } = sunward.multiplyScalar(START.sunward).addScaledVector(aside, START.aside).addScaledVector(UP, START.above);
  return beside(earth, x, y, z);
}

/**
 * The voyage on a day
 * @param {Date} date
 * @returns {import('../voyages.js').Voyage}
 */
export function createSolar(date) {
  const places = { sun: v3() };
  for (const id of PLANETS) places[id] = placed(placeOfPlanet(id, date));
  const radiusOf = (id) => WORLDS.find((world) => world.id === id).radius;
  for (const { id } of WORLDS)
    places[id] ??= placeOfMoon(id, date)
      .multiplyScalar(radiusOf(planetOf(id)) * GROWTH)
      .add(places[planetOf(id)]);
  /** opposite of a planet, so many astronomical units from the Sun */
  const across = (planet, units) => places[planet].clone().setLength(-farFromSun(units) * SPREAD);

  return {
    id: 'solar',
    name: 'The Solar System',
    sky: { natural: 1, stars: 1.25, seed: 0, tint: [0.22, 0.9, 0.16], haze: 0.0000012 / SPREAD },
    sun: { style: 'body', position: v3(), radius: radiusOf('sun') * GROWTH, light: v3(2.5, 2.38, 2.2) },
    start: { position: findStart(places.earth, places.moon), lookAt: places.earth },
    edge: farFromSun(215) * SPREAD,
    bodies: WORLDS.map((world) => real({ ...world, at: places[world.id], ...axisOf(world.id) })),
    clouds: [
      // dust outside the belt of asteroids, and far out beyond Neptune
      cloudOfDust(across('jupiter', 3.7), 2400, [1.3, 0.6, 1.1], ['#e8c090', '#a07860', '#3c2c34']),
      cloudOfDust(across('pluto', 41), 2100, [1.1, 0.8, 1], ['#90b8f0', '#5870a0', '#28304c']),
    ],
    ways: PLANETS.map((id) => wayOfPlanet(id, date, STEPS).map(placed)),
    homes: {
      dolphin: 'earth',
      manta: 'earth',
      hammerhead: 'mars', // round the highest mountains of all
      spermwhale: 'jupiter',
      narwhal: 'europa',
      orca: 'neptune',
      humpback: ['earth', 'europa', 'titan', 'enceladus'],
      bluewhale: ['earth', 'jupiter', 'saturn', 'uranus', 'neptune'],
      whaleshark: ['earth', 'jupiter', 'saturn', 'titan'],
    },
    main: ['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'mercury', 'venus'],
  };
}
