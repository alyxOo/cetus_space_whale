// How the autopilot eats: which swarm is the quickest to reach, and whether it sings first to gather it.
import { FEEDING, FLIGHT } from '../../config.js';
import { v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

const ENOUGH = 0.25; // a swarm with less than this share left is not worth the way
const STREAM = 0.7; // and one in a current that is faster than this share of its own speed is out of reach, it would swim on the spot before it
const HERD = { within: 150, seconds: 2.4, pause: 40 }; // it sings to a swarm this close, for so long, and not again before the pause is over

export function createMeals({ swarms, phenomena, flight, ways }) {
  let herding = 0; // seconds that it goes on singing
  let herdIn = 0; // seconds until it may do that again
  const to = v3();
  const streams = new Map(); // swarm -> { center, speed }: how fast the current is there. The same swarm turns up again elsewhere

  function streamAt(swarm) {
    const { center } = swarm;
    const known = streams.get(swarm);
    if (known?.center.equals(center)) return known.speed;
    const speed = phenomena.current(center, to.set(0, 0, 0)).length();
    streams.set(swarm, { center: center.clone(), speed });
    return speed;
  }

  const meals = {
    /** the swarm it is after, or null */
    swarm: null,
    tick(dt) {
      herding -= dt;
      herdIn -= dt;
    },
    /** The swarm that is quickest to reach. It keeps to the one it is after. ahead: only what lies in this cone before it, as a cosine */
    find(within, ahead = -1) {
      const { animal, brisk } = flight;
      const strong = STREAM * FLIGHT.fast * brisk * animal.spec.swim.speed;
      let best = null;
      let least = Infinity;
      for (const swarm of swarms.list) {
        if (swarm.left < FEEDING.perSwarm * ENOUGH || streamAt(swarm) > strong) continue;
        const far = to.subVectors(swarm.center, animal.position).length();
        const straight = to.dot(animal.forward) / (far || 1);
        if (far > within || straight < ahead) continue;
        const cost =
          (far + (1 - straight) * 150 * brisk) * (1.5 - (0.5 * swarm.left) / FEEDING.perSwarm) * (swarm === meals.swarm ? 0.6 : 1);
        if (cost < least) [best, least] = [swarm, cost];
      }
      return (meals.swarm = best);
    },
    /** the stick that leads into a swarm */
    eat(swarm, { herds }, dt) {
      const far = swarm.center.distanceTo(flight.animal.position);
      if (herds > 0 && herdIn <= 0 && far < HERD.within && chance() < herds * dt * 3) {
        herding = HERD.seconds;
        herdIn = HERD.pause;
      }
      return { ...ways.into(swarm), sing: herding > 0 };
    },
  };
  return meals;
}
