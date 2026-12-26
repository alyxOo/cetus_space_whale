// Filtering: whale sharks and mantas swim through a swarm with the mouth open, and the song fills all the time.
import { clamp } from '../../core/math.js';

const PATIENCE = 1.3; // seconds for which the mouth stays open when nothing comes in any more
const DENSE = 12; // portions in reach with which the water rushes loudest

/** swarms: the food, mouth: what is in it, see play/feeding.js */
export function createFilter({ swarms, mouth, audio }) {
  return {
    step(dt, { animal }) {
      if (swarms.inReach > 1) mouth.clock = 0;
      const isOpen = mouth.clock < PATIENCE;
      if (!isOpen) mouth.portions = 0;
      animal.gape = isOpen ? 1 : 0;
      mouth.state = !isOpen ? 'closed' : mouth.portions > 0 ? 'full' : 'open';
      audio.filterRush(isOpen ? clamp(swarms.inReach / DENSE) : 0);
    },
  };
}
