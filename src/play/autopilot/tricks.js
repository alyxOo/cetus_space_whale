// What the autopilot does for fun, or because its kind does it in the sea: loops, rolls, swimming on its back, a nap standing upright, a look around.
import { TAU, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

const UPRIGHT = { nap: 15, spyhop: 5 }; // seconds. Sperm whales sleep like this, orcas have a look around
const ON_BACK = [6, 14]; // seconds on its back, at least and at most
const LOOP = { height: 90, turn: 0.96 * TAU, seconds: 14 }; // units it needs below it, and when it is over: after so much of a circle or so long
const FOG = 0.1; // in gas thicker than this nobody would see it

/** taps: loops and naps are done with the stick, a roll is a tap like yours. The taps go in here, and main.js reads them */
export function createTricks({ flight, taps }) {
  let trick = null; // { name, seconds, turned }: a loop or something upright, as long as it lasts
  let backIn = 0; // seconds until it turns upright again
  const up = v3();

  const tricks = {
    /** seconds until the next one */
    nextIn: 12,
    /** the name of the one that is going on, or null */
    get current() {
      return trick && trick.name;
    },
    tick(dt) {
      tricks.nextIn -= dt;
      if (backIn > 0 && (backIn -= dt) <= 0 && flight.onBack) taps.push('rollLeft');
    },
    /**
     * Begins one of those that its kind likes. isBusy: whoever has something to do does not stand around
     * @param {import('./temper.js').Temper} temper
     */
    begin({ tricks: likes, pause: [least, most] }, isBusy) {
      const names = Object.keys(likes).filter((name) => !(isBusy && name in UPRIGHT));
      let pick = chance() * names.reduce((sum, name) => sum + likes[name], 0);
      const name = names.find((n) => (pick -= likes[n]) <= 0) ?? names[0];
      tricks.nextIn = chance.span(least, most);
      if (!name || flight.cloud > FOG) return;
      if (name === 'spin') taps.push('spin');
      else if (name === 'belly') turnOnBack();
      else if (name !== 'loop' || flight.altitude >= LOOP.height * flight.brisk) trick = { name, seconds: 0, turned: 0 };
    },
    /** the stick for the one that is going on */
    step(dt) {
      return trick.name === 'loop' ? loop(dt) : standUpright(dt);
    },
    /** something more important has come up */
    stop() {
      trick = null;
    },
    /** a fresh start, with the first one after so many seconds */
    restart(seconds) {
      trick = null;
      backIn = 0;
      tricks.nextIn = seconds;
    },
    /** at once, because somebody else takes over */
    turnUpright() {
      if (backIn > 0 && flight.onBack) taps.push('rollLeft');
      backIn = 0;
    },
  };

  function turnOnBack() {
    if (flight.onBack) return;
    taps.push('rollRight');
    backIn = chance.span(...ON_BACK);
  }
  function loop(dt) {
    trick.seconds += dt;
    trick.turned += Math.abs(flight.lift) * dt;
    if (trick.turned > LOOP.turn || trick.seconds > LOOP.seconds) trick = null;
    return { x: 0, y: 1, fast: true, sing: false };
  }
  function standUpright(dt) {
    trick.seconds += dt;
    if (trick.seconds > UPRIGHT[trick.name]) trick = null;
    up.copy(flight.up).addScaledVector(flight.animal.forward, 0.06).normalize();
    return { ...flight.toward(up), rest: true, sing: false };
  }
  return tricks;
}
