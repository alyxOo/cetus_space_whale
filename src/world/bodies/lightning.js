// Lightning in the clouds of a giant, somewhere around whoever swims in there: now and then two or three flashes right after each other.
import { exp, max, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { shared } from '../../render/stage.js';

const PAUSE = [2.2, 7.5]; // seconds between two strikes
const FAR = [110, 420]; // units from the eye
const FADES = 13; // how quickly a flash goes out, as a rate per second
const AGAIN = [0.05, 0.16]; // seconds until the next flash of the same strike

/** flash: x, y, z of a strike, seen from the eye, and how bright it is right now. often: 0 to 1, how much of a storm it is. In calm motion one only hears it */
export function createLightning(flash, often) {
  const place = v3(); // where it strikes, in space
  let wait = chance.span(...PAUSE);
  let more = 0; // flashes that are still to come
  let bright = 0;
  const strike = {
    /** how many there have been, and how far away the last one was. Whoever wants to hear them looks here */
    count: 0,
    far: 0,
    /** @param {number} dt @param {import('three').Vector3} eye */
    update(dt, eye) {
      bright *= exp(-dt * FADES);
      if ((wait -= dt) < 0) {
        if (!more) {
          chance
            .ball(place)
            .normalize()
            .multiplyScalar(chance.span(...FAR))
            .add(eye);
          more = 1 + Math.floor(chance() * 3);
          strike.count++;
          strike.far = place.distanceTo(eye);
        }
        bright = chance.span(0.55, 1.1);
        more--;
        wait = more ? chance.span(...AGAIN) : chance.span(...PAUSE) / max(0.2, often);
      }
      flash.set(place.x - eye.x, place.y - eye.y, place.z - eye.z, bright > 0.01 && !shared.uStill.value ? bright : 0);
    },
  };
  return strike;
}
