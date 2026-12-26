// Whoever tears a loop of fire on a star is thrown out into space: the nose turns up and away from the star, and a push carries the animal far out. It can steer
// all the time.
import { exp, max, v3 } from '../../core/math.js';
import { bendNose } from './facing.js';

/** share, least: the push at its strongest, in radii of the star a second and in units a second. rises, fades: how quickly it comes and goes, per second */
const PUSH = { share: 0.46, least: 900, rises: 5, fades: 0.8 };
const LASTS = 4.5; // seconds until nothing is left of it
const TURNS = { seconds: 1.2, rate: 3.4, climb: 1.5 }; // for so long the nose turns away, how quickly, per second, and how steeply up it points then
const BOOST = 1.4; // how much faster it swims by itself, see flight.boost

export function createThrow() {
  let since = Infinity; // seconds
  let strong = 0;
  let star = null;
  const out = v3();
  const outOf = (position) => out.subVectors(position, star.position).normalize();

  return {
    /** it flies */
    get isOn() {
      return since < LASTS;
    },
    /** @param {{ boost: number }} flight @param {import('../../world/bodies/record.js').Body} body the star */
    begin(flight, body) {
      star = body;
      since = 0;
      strong = max(PUSH.least, body.radius * PUSH.share);
      flight.boost = max(flight.boost, BOOST);
    },
    /** adds what is left of the push to a velocity, in units a second @param {number} dt @param {any} flight @param {import('three').Vector3} velocity */
    push(dt, { animal }, velocity) {
      if (since >= LASTS) return;
      const now = since + dt / 2; // in the middle of the step, so that it carries everybody as far, however long the steps are
      velocity.addScaledVector(outOf(animal.position), strong * exp(-now * PUSH.fades) * (1 - exp(-now * PUSH.rises)));
      if (now < TURNS.seconds) bendNose(animal, out, { climb: TURNS.climb, up: out, share: 1 - exp(-dt * TURNS.rate) });
      since += dt;
    },
    /** somebody was put somewhere else */
    forget() {
      since = Infinity;
    },
  };
}
