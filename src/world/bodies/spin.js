// How a world stands in space and turns about its axis.
import * as THREE from 'three';
import { cos, min, PI, sin, TAU, v3 } from '../../core/math.js';

const NORTH = v3(0, 1, 0);
const FASTEST = 0.0032; // radians a second, and
const GROUND_SPEED = 2.6; // units a second at the equator, which holds large worlds back
/**
 * The worlds of our solar system turn as they really do, only so many times faster. Any more, and the clouds of Jupiter, which are the fastest of all, would go by
 * faster than the wind blows in them, see render/fog.js. All others leave you behind even more slowly
 */
const HURRY = 3;
const DAY = 86400; // seconds
/** how fast a world turns, in radians a second. spec: see World in data/voyages.js */
export const turningOf = ({ radius, turnsIn }) => (turnsIn ? (HURRY * TAU) / (turnsIn * DAY) : min(FASTEST, GROUND_SPEED / radius));

/** direction of a place given by latitude and longitude (east is positive) */
export const globe = (latitude, longitude) => {
  const a = (latitude * PI) / 180;
  const b = (longitude * PI) / 180;
  return v3(cos(a) * cos(b), sin(a), -cos(a) * sin(b));
};

/** how far a world has to be turned for a famous place to lie in the sun */
function turnToDay(place, tilt, toSun) {
  let best = -2;
  let angle = 0;
  for (let i = 0; i < 180; i++) {
    const turn = (i / 180) * TAU;
    const lit = place.clone().applyAxisAngle(NORTH, turn).applyQuaternion(tilt).dot(toSun);
    if (lit > best) [best, angle] = [lit, turn];
  }
  return angle;
}

const turned = new THREE.Quaternion();
const back = new THREE.Quaternion();
const way = v3();

/** how a world stands: with its axis in a known direction, or tilted by so many degrees forward and to the side */
export const standOf = ({ axis, tilt = 14, lean = 8 }) =>
  axis
    ? new THREE.Quaternion().setFromUnitVectors(NORTH, axis)
    : new THREE.Quaternion().setFromEuler(new THREE.Euler((tilt * PI) / 180, 0, (lean * PI) / 180));

/** spec: see World in data/voyages.js, show: [latitude, longitude] of a place that starts in the sun. toSun: direction. still: it does not turn */
export function createSpin(spec, { position, toSun, still = false }) {
  const { show = null, isBackwards = false } = spec;
  const stand = standOf(spec);
  const sense = isBackwards ? -1 : 1;
  const speed = still ? 0 : turningOf(spec) * sense;
  const axis = v3(0, 1, 0).applyQuaternion(stand);
  let angle = show ? turnToDay(globe(show[0], show[1]), stand, toSun) : 0;
  const group = new THREE.Group();
  group.position.copy(position);
  const settle = () => group.quaternion.copy(stand).multiply(turned.setFromAxisAngle(NORTH, angle));
  settle();
  return {
    /** what belongs to this group turns with the world */
    group,
    /** how it stands, without the turning */
    stand,
    /** toward its north pole */
    axis,
    /** 1: seen from above that pole it turns counterclockwise, as most worlds do, -1: clockwise */
    sense,
    turn(dt) {
      angle += speed * dt;
      settle();
      group.updateMatrixWorld();
    },
    /** takes a direction in space, or a way from the middle, into the space of the world */
    inward: (v) => v.applyQuaternion(back.copy(group.quaternion).invert()),
    /** and out of it */
    outward: (v) => v.applyQuaternion(group.quaternion),
    /** takes a place in space along for so many seconds, as the ground below it goes. What drifts in the air or in the sea of a world turns with it */
    carry: (p, dt) => p.addScaledVector(way.subVectors(p, position).cross(axis), -speed * dt),
  };
}
