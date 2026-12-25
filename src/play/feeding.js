// Eating the way each animal really does it, without ever getting in the way of anything else you do. Every way stands in a file of its own:
//   lunge    baleen whales, feeding/lunge.js
//   filter   whale sharks and mantas, feeding/filter.js
//   snap     orcas, dolphins and hammerheads, feeding/bites.js
//   suction  sperm whales and narwhals, feeding/bites.js
// Here is what they have in common: the hunter that the swarms react to, the mouth, and what happens when something is eaten.
import { SONG } from '../config.js';
import { damp, max, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { ALONE } from '../data/helps.js';
import { colourOf } from '../world/swarms/colours.js';
import { createBites } from './feeding/bites.js';
import { createFilter } from './feeding/filter.js';
import { createLunge } from './feeding/lunge.js';
import { mouthOf } from './feeding/mouth.js';

export { mouthOf };

/**
 * appetite  how much of a song is in a portion. Small mouths need less for it
 * sure      it goes for its prey one by one, and what it went for cannot get away. The others take what flows in
 * steady    1: a gulp, more: a stream that lasts longer
 */
const WAYS = {
  lunge: { appetite: 1, sure: false, steady: 1 },
  filter: { appetite: 1.2, sure: false, steady: 1.5 },
  snap: { appetite: 1.75, sure: true, steady: 1 },
  suction: { appetite: 2.05, sure: true, steady: 1 },
};
const MOUTH_BELOW = ['spermwhale', 'hammerhead']; // whose mouth lies under the head
const BALL = 7.8; // units before the mouth of a humpback, where the ball of a singer gathers
const STAYS = 1.6; // seconds for which it still hangs there after the song
const EMPTIES = 2.6; // how quickly the throat gets slim again when nobody eats, as a rate per second

/** a place in the world, counted from the mouth of an animal: left, up, ahead */
function countFromMouth(place, { mouth, right, up, forward }) {
  place.sub(mouth);
  return place.set(-place.dot(right), place.dot(up), place.dot(forward));
}

export function createFeeding({ swarms, effects, audio, onFill }) {
  /**
   * What all ways share. state: for the display. portions: how much is in it. clock: seconds since it last did something
   * @type {{ state: 'closed' | 'open' | 'full' | 'straining', portions: number, clock: number }}
   */
  const mouth = { state: 'closed', portions: 0, clock: 0 };
  const lips = v3(); // the middle between them, in the world

  /** what others do for you, see company.js. bite: how much more is in a portion, reach: how much farther away the mouth gets it, grab: how many more at once */
  let help = ALONE;
  /** What the swarms react to. What each of these means stands in world/swarms/hunt.js */
  const hunter = {
    mouth: v3(),
    forward: v3(),
    right: v3(),
    up: v3(),
    velocity: v3(),
    point: v3(),
    gate: v3(),
    throat: v3(),
    wide: 1,
    ahead: 1,
    left: Infinity,
    steady: 1,
    size: 1,
    longer: 1,
    open: 0,
    grab: Infinity,
    sure: false,
    herding: false,
    called: 0, // seconds for which the ball of its last song still hangs before the nose
    onEat(hue) {
      mouth.portions++;
      if (feeding.style !== 'lunge') fill(1);
      if (help.bite > 1) fill(help.bite - 1);
      if (chance() < 0.5) glitter(colourOf(hue));
      feeding.eaten++;
    },
  };
  const fill = (portions) => onFill(portions * SONG.perBite * feeding.appetite);
  const glitter = (colour) =>
    effects.sparks(1, () => [
      lips,
      chance
        .ball()
        .multiplyScalar(12 * hunter.size)
        .add(hunter.velocity),
      0.45,
      colour,
      0.24 * hunter.size,
    ]);

  const lunge = createLunge({ swarms, hunter, mouth, effects, audio, fill });
  const bites = createBites({ swarms, hunter, mouth, audio });
  const ways = { lunge, filter: createFilter({ swarms, mouth, audio }), snap: bites, suction: bites };

  const feeding = {
    hunter,
    /** one of the WAYS */
    style: 'lunge',
    appetite: 1,
    /** portions, all in all */
    eaten: 0,
    /** for the display: closed, open, full, straining */
    get mouth() {
      return mouth.state;
    },
    /** another animal is hungry */
    take(animal) {
      const { feeding: style, view } = animal.spec;
      const { appetite, sure, steady } = WAYS[style];
      Object.assign(feeding, { style, appetite });
      // these belong to the animal, so they follow it by themselves
      for (const key of ['mouth', 'forward', 'right', 'up']) hunter[key] = animal[key];
      Object.assign(hunter, { size: view, sure, steady, grab: sure ? 0 : Infinity, ahead: MOUTH_BELOW.includes(animal.species) ? 0 : 1 });
      hunter.point.set(0, 0, BALL * view);
      Object.assign(mouth, { state: 'closed', portions: 0 });
      lunge.reset();
      audio.filterRush(0);
    },
    /** nobody eats on the title and in the finale: the mouth closes, and no water runs through it any more */
    rest(dt, animal) {
      animal.gape = 0;
      animal.pouch = damp(animal.pouch, 0, EMPTIES, dt);
      audio.filterRush(0);
    },

    /** Once a frame, before the swarms. Nothing in here may ever stop the player from steering, singing or rolling. help: see above */
    step(dt, { animal, flight, singing, help: given = ALONE }) {
      help = given;
      hunter.longer = help.reach;
      hunter.velocity.copy(flight.velocity);
      hunter.wide = mouthOf(animal, hunter.gate, hunter.throat);
      lips.copy(hunter.gate);
      countFromMouth(hunter.gate, animal);
      countFromMouth(hunter.throat, animal);
      if (hunter.herding && !singing) hunter.called = STAYS;
      hunter.called = max(0, hunter.called - dt);
      hunter.herding = singing;
      hunter.left = Infinity;
      mouth.clock += dt;
      ways[feeding.style].step(dt, { animal, flight, singing, grab: help.grab });
      // the shader and the swarms want to know how far the mouth is really open, which follows a little later
      hunter.open = damp(hunter.open, animal.gape, animal.gape > hunter.open ? 9 : 12, dt);
    },
  };
  return feeding;
}
