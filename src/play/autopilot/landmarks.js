// What the autopilot does at a landmark: right through the middle first, then wherever it carries you, and if it does not, in a wide turn round it.
import { clamp, v3 } from '../../core/math.js';

const MIDDLE = 0.35; // radii: this close it has been in the middle
const CARRIED = 40; // units a second. A current this strong is worth going along
const LONGER = 8; // seconds that it stays longer than at a world
const WAY_IN = { greatSun: 60 }; // seconds more that the way to its middle may take, and only there the visit begins
const SONGS = { auroraField: 5, greatSun: 9 }; // seconds of a song for whatever answers

export function createLandmarkVisit({ phenomena, flight, ways, errand }) {
  const way = v3();
  const out = v3(); // from the middle of the landmark

  return {
    step(dt) {
      const { goal } = errand;
      const { thing } = goal;
      const { animal } = flight;
      const far = out.subVectors(animal.position, thing.position).length();
      goal.from ??= thing.position.clone();
      // out of the other mouth of a wormhole it swims on, the pull would only take it back again and again
      const isThrough = thing.kind === 'wormhole' && thing.position.distanceTo(goal.from) > thing.radius;
      if (isThrough) errand.goOn(1);
      const wayIn = goal.passed ? 0 : (WAY_IN[thing.kind] ?? 0);
      if (!isThrough && errand.clock > goal.stay + LONGER + wayIn) errand.goOn();
      if (!goal.passed && far < thing.radius * MIDDLE) {
        goal.passed = true;
        if (wayIn) errand.clock = 0;
      }
      if (!goal.passed) return ways.head(thing.position, thing);
      goal.song ??= SONGS[thing.kind] ?? 0;
      goal.song -= dt;
      const flow = phenomena.current(animal.position, way.set(0, 0, 0)).length();
      if (flow > CARRIED) way.divideScalar(flow);
      else
        way
          .crossVectors(out, animal.up)
          .normalize()
          .addScaledVector(out.normalize(), clamp(1 - far / thing.radius, -0.6, 0.6))
          .normalize();
      return { ...flight.toward(way), sing: goal.song > 0 };
    },
  };
}
