// On the way to a world or a landmark: through the gates, with a bite that lies beside the way, and down on the sunny side.
import { max, sin, v3 } from '../../core/math.js';
import { state } from '../state.js';
import { isWorld, songFor } from '../story.js';

const STUCK = 25; // seconds without coming any closer until it gives up
const BITE = { below: 60, within: 1300, ahead: 0.86 }; // as long as its song is shorter than this it takes food this close, in this cone before it
const OPEN = 1200; // with so much room around it always swims fast
const LANDING = { sun: 0.7, high: 1.2, settled: 3 }; // how far toward the sun, how high in radii, and from which distance on the spot stays the same

export function createJourney({ world, flight, ways, errand, meals }) {
  const place = v3();
  const sun = v3();

  /** it gets no closer: something is in the way, or the thing swims off */
  function isStuck(far, dt) {
    const { goal } = errand;
    goal.stuck = far < goal.closest * 0.98 ? 0 : goal.stuck + dt;
    if (!goal.stuck) goal.closest = far;
    return goal.stuck > STUCK;
  }
  /** close to things it swims fast and slowly in turns */
  const isHurrying = ({ hurry }) => sin(errand.clock * 0.23 + 1) > 1 - 2 * hurry;
  /** the next gate, or the thing itself. On a world it comes down where the sun shines, not on the night side */
  function nextPlace(thing, far) {
    const { goal, road } = errand;
    const p = flight.animal.position;
    while (road.length && place.subVectors(road[0].position, p).dot(road[0].direction) < 0) road.shift();
    if (road.length) return road[0].position;
    if (!isWorld(thing)) return thing.position;
    if (!goal.spot || far > thing.radius * LANDING.settled) {
      sun.subVectors(world.sun.position, thing.position).normalize();
      goal.spot = (goal.spot ?? v3()).subVectors(p, thing.position).normalize().addScaledVector(sun, LANDING.sun).normalize();
    }
    return place.copy(thing.position).addScaledVector(goal.spot, thing.radius * LANDING.high);
  }

  return {
    step(dt, temper) {
      const { thing } = errand.goal;
      const far = flight.animal.position.distanceTo(thing.position);
      if (isStuck(far, dt)) errand.goOn(1);
      if (state.song < max(BITE.below, songFor(thing))) {
        const bite = meals.find(BITE.within, BITE.ahead);
        if (bite) return meals.eat(bite, temper, dt);
      }
      return { ...ways.head(nextPlace(thing, far), thing), fast: flight.room > OPEN || isHurrying(temper) };
    },
  };
}
