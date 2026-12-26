// Lunging: a baleen whale gulps a whole swarm in one burst of speed, then strains the water out through the baleen while the song fills.
// It cannot sing with an open mouth, so the two work hand in hand: singing herds the swarms into a ball before the nose, letting go makes the whale lunge
// and gulp it. Start to sing in the middle of it and the mouth simply closes first.
import { FEEDING } from '../../config.js';
import { clamp, damp, max, min, sin, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

const BURST = { ball: 0.75, swarm: 0.4 }; // how much faster it gets for a ball that it has called, and for a swarm that it finds
const LEAST = 0.55; // seconds that a lunge lasts, even if there is nothing left to get
const MUCH = 20; // portions. From here on the display calls the mouth full
const POUCH = 46; // portions that stretch the throat to its limit
const WHOLE = 55; // portions that take all of FEEDING.strainSeconds to strain
const SPRAY = 26; // drops a second while the water runs out
const WATER = v3(0.12, 0.34, 0.42);

/** swarms: the food, hunter: what they react to, mouth: what is in it, see play/feeding.js. fill(portions) puts them into the song */
export function createLunge({ swarms, hunter, mouth, effects, audio, fill }) {
  let stage = 'closed'; // closed, open, straining
  let toStrain = 0; // how much of the mouthful still has to be strained
  let counted = 0; // portions of it that are in there already

  function wait(animal, flight, isWorthIt) {
    animal.gape = 0;
    mouth.state = 'closed';
    if (!isWorthIt) return;
    stage = 'open';
    audio.gulp(animal.species); // the water rushes in
    mouth.clock = 0;
    mouth.portions = 0;
    flight.boost = max(flight.boost, hunter.called > 0 ? BURST.ball : BURST.swarm);
    hunter.called = 0;
  }

  function gulp(dt, animal, singing) {
    hunter.left = FEEDING.lungeSeconds - mouth.clock;
    animal.gape = 1;
    animal.pouch = damp(animal.pouch, clamp(0.25 + mouth.portions / POUCH), 3.2, dt);
    mouth.state = mouth.portions > MUCH ? 'full' : 'open';
    const isOver = singing || mouth.clock > FEEDING.lungeSeconds || (mouth.clock > LEAST && swarms.inReach < 2);
    if (!isOver) return;
    stage = 'straining';
    mouth.clock = 0;
    toStrain = counted = mouth.portions;
    if (toStrain) audio.strain(animal.species);
  }

  /** lips almost closed: the water runs out through the baleen, the swarms stays inside */
  function strain(dt, animal, flight, isWorthIt) {
    animal.gape = 0.07 + 0.03 * sin(mouth.clock * 5);
    // some slip in while the lips are closing
    toStrain += mouth.portions - counted;
    counted = mouth.portions;
    const seconds = FEEDING.strainSeconds * (0.45 + 0.55 * clamp(mouth.portions / WHOLE));
    const part = min(toStrain, (mouth.portions * dt) / seconds);
    toStrain -= part;
    if (part > 0) fill(part);
    animal.pouch = damp(animal.pouch, clamp(toStrain / POUCH) * 0.8, 3, dt);
    mouth.state = 'straining';
    if (toStrain > 0 && chance() < dt * SPRAY) spray(animal, flight);
    // it may already lunge again while the last drops are running
    const isOver = toStrain <= 0.01 || (mouth.clock > seconds * 0.7 && isWorthIt);
    if (!isOver) return;
    if (toStrain > 0) fill(toStrain);
    toStrain = 0;
    stage = 'closed';
  }

  const drop = v3();
  /** a drop of the water that shoots out at one side of the mouth */
  function spray(animal, flight) {
    const side = chance() < 0.5 ? 1 : -1;
    const { size } = hunter;
    effects.sparks(1, () => [
      drop
        .copy(animal.mouth)
        .addScaledVector(animal.right, side * animal.girth * 0.7)
        .addScaledVector(animal.forward, -animal.length * chance.span(0, 0.12)),
      chance
        .ball()
        .multiplyScalar(4 * size)
        .addScaledVector(animal.right, side * 7 * size)
        .addScaledVector(animal.forward, flight.speed * 0.8),
      chance.span(0.5, 1.1),
      WATER,
      chance.span(0.15, 0.32) * size,
    ]);
  }

  return {
    /** another animal begins with a closed and empty mouth */
    reset() {
      stage = 'closed';
      toStrain = 0;
    },
    step(dt, { animal, flight, singing }) {
      // what it has called is on its way to the mouth. Most of that is in reach already, so nobody may count twice
      const food = max(swarms.inReach, hunter.called > 0 ? swarms.herded : 0);
      const isWorthIt = !singing && food >= FEEDING.enough;
      // one stage may lead right on to the next
      if (stage === 'closed') wait(animal, flight, isWorthIt);
      if (stage === 'open') gulp(dt, animal, singing);
      if (stage === 'straining') strain(dt, animal, flight, isWorthIt);
      if (stage === 'closed') animal.pouch = damp(animal.pouch, singing ? 0.16 : 0, 2.6, dt);
      if (singing) animal.gape = 0;
    },
  };
}
