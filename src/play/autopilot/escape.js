// Away from whoever hunts its kind, for a few seconds and as fast as it can. Nobody runs for ever.
import { v3 } from '../../core/math.js';

const SECONDS = 9; // so long it runs
const LOOK_AROUND = 1; // seconds between two looks for a hunter
const CALM = 40; // seconds until it is afraid again

export function createEscape({ flight, plans }) {
  let lookIn = 3; // seconds until it looks for hunters again
  let left = 0; // seconds until it stops running
  const away = v3();

  const escape = {
    /** the hunter it swims away from, or null */
    hunter: null,
    tick(dt) {
      lookIn -= dt;
    },
    /** looks around. True in the moment it notices a hunter */
    isAlarmed() {
      if (lookIn > 0) return false;
      escape.hunter = plans.hunter();
      if (!escape.hunter) lookIn = LOOK_AROUND;
      else [lookIn, left] = [CALM, SECONDS];
      return !!escape.hunter;
    },
    calmDown() {
      escape.hunter = null;
    },
    step(dt) {
      const { animal } = flight;
      away.subVectors(animal.position, escape.hunter.position).normalize().addScaledVector(animal.forward, 0.6).normalize();
      if ((left -= dt) < 0) escape.hunter = null;
      return { ...flight.toward(away), fast: true };
    },
  };
  return escape;
}
