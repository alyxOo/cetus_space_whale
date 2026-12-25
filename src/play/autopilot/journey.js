// On the way to a world or a landmark: through the gates, with a bite that lies beside the way, and down on the sunny side.
import { max, min, sin, v3 } from '../../core/math.js';
import { state } from '../state.js';
import { isWorld, songFor } from '../story.js';

const STUCK = { seconds: 25, closer: 500, share: 0.02 }; // it gives up after so long without coming so many units, or this share of the way, any closer
const BITE = { below: 60, within: 1300, ahead: 0.86 }; // as long as its song is shorter than this it takes food this close, in this cone before it
const OPEN = 1200; // with so much room around it always swims fast
const LANDING = { sun: 0.7, high: 1.2, settled: 3 }; // how far toward the sun, how high in radii, and from which distance on the spot stays the same
// a current of so many units a second would carry it off on its way down, it is measured so many radii from the middle, and how far beside it it comes down
const STREAM = { strong: 100, heights: [1.35, 1.7, 2.2], aside: 1.2 };

export function createJourney({ world, phenomena, flight, ways, errand, meals }) {
  const place = v3();
  const sun = v3();
  const flow = v3();
  const there = v3();

  /** it gets no closer: something is in the way, or the thing swims off */
  function isStuck(far, dt) {
    const { goal } = errand;
    goal.stuck = far < goal.closest - min(STUCK.closer, goal.closest * STUCK.share) ? 0 : goal.stuck + dt;
    if (!goal.stuck) {
      goal.closest = far;
      if (!goal.wasThere) goal.age = 0; // slow swimmers need five minutes and more from one end of the sky to the other
    }
    return goal.stuck > STUCK.seconds;
  }
  /** close to things it swims fast and slowly in turns */
  const isHurrying = ({ hurry }) => sin(errand.clock * 0.23 + 1) > 1 - 2 * hurry;
  /** where it comes down on a world, seen from its middle: on this side, where the sun shines, and not where a current carries it off again */
  function findSpot({ position, radius }, spot) {
    sun.subVectors(world.sun.position, position).normalize();
    spot.subVectors(flight.animal.position, position).normalize().addScaledVector(sun, LANDING.sun).normalize();
    flow.set(0, 0, 0);
    for (const high of STREAM.heights) {
      phenomena.current(place.copy(position).addScaledVector(spot, radius * high), there.set(0, 0, 0));
      if (there.length() > flow.length()) flow.copy(there);
    }
    if (flow.length() > STREAM.strong) spot.addScaledVector(flow.normalize(), -STREAM.aside).normalize();
    return spot;
  }
  /** the next gate, or the thing itself */
  function nextPlace(thing, far) {
    const { goal, road } = errand;
    const p = flight.animal.position;
    while (road.length && place.subVectors(road[0].position, p).dot(road[0].direction) < 0) road.shift();
    if (road.length) return road[0].position;
    if (!isWorld(thing)) return thing.position;
    if (!goal.spot || far > thing.radius * LANDING.settled) goal.spot = findSpot(thing, goal.spot ?? v3());
    return place.copy(thing.position).addScaledVector(goal.spot, thing.radius * LANDING.high);
  }

  return {
    step(dt, temper) {
      const { thing } = errand.goal;
      const far = flight.animal.position.distanceTo(thing.position);
      const isHungry = state.song < max(BITE.below, songFor(thing));
      const bite = isHungry ? meals.find(BITE.within, BITE.ahead) : null;
      if (bite) return meals.eat(bite, temper, dt); // which may take a while, and nothing is wrong with that
      meals.swarm = null;
      if (isStuck(far, dt)) errand.goOn(1);
      return { ...ways.head(nextPlace(thing, far), thing), fast: flight.room > OPEN || isHurrying(temper) };
    },
  };
}
