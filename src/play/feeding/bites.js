// Snapping and sucking: these hunters catch one after the other. Orcas, dolphins and hammerheads snap with their jaws, sperm whales and narwhals pull their
// prey in with the tongue. Toothed whales make their sounds in the nose, so they click and eat at the same time, faster and faster as they close in.
import { clamp, max, pow } from '../../core/math.js';
import { chance } from '../../core/random.js';

/**
 * pause, hold  seconds between two bites, and for which the mouth stays open
 * wide         how far it opens, 0..1
 * count        how many portions it may go for in one bite
 */
const BITES = {
  snap: { pause: 0.24, hold: 0.16, wide: 1, count: 4, sound: (audio, species) => audio.snap(species) },
  suction: { pause: 0.5, hold: 0.3, wide: 0.5, count: 7, sound: (audio) => audio.suck() },
};
const HEARS = 220; // units to the middle of the swarm that a toothed whale clicks at
const CALM = 0.9; // seconds from one row of clicks to the next far away from it. Close by they come 0.55 seconds sooner, but one never begins in another

/** swarms: the food, hunter: what they react to, mouth: what is in it, see play/feeding.js */
export function createBites({ swarms, hunter, mouth, audio }) {
  let biteIn = 0; // seconds until the next bite, the pause and the open mouth before it included
  let clickIn = 0;

  /** open and shut, again and again, as long as something is there */
  function bite(dt, animal, more) {
    const { pause, hold, wide, count: usual, sound } = BITES[animal.spec.feeding];
    const count = usual * more;
    biteIn -= dt;
    if (biteIn <= 0 && swarms.inReach > 0) {
      biteIn = pause * chance.span(0.85, 1.3) + hold;
      mouth.portions = 0;
      hunter.grab = count;
      sound(audio, animal.species);
    }
    // a ball that was called is swallowed in one go
    if (biteIn > pause && swarms.drawn > count) biteIn = max(biteIn, pause + 0.05);
    const isOpen = biteIn > pause;
    if (!isOpen) hunter.grab = 0;
    animal.gape = isOpen ? wide : 0;
    mouth.state = isOpen ? 'open' : mouth.portions && biteIn > 0 ? 'full' : 'closed';
  }

  function click(dt, animal) {
    const swarm = swarms.nearest(animal.position, HEARS);
    if (!swarm) {
      clickIn = 0.4;
      return;
    }
    if ((clickIn -= dt) > 0) return;
    const far = max(1, swarm.center.distanceTo(animal.position) - swarm.radius);
    const close = clamp(1 - far / 200);
    const seconds = audio.voice(animal.species, close > 0.8 ? 'buzz' : 'click', {
      seed: animal.seed,
      distance: 0,
      pan: 0,
      strength: 0.25 + 0.25 * close,
    });
    clickIn = max(seconds || 0, CALM - 0.55 * pow(close, 0.6));
  }

  return {
    /** grab: how many times as many it gets at once, because others have stunned them */
    step(dt, { animal, singing, grab = 1 }) {
      bite(dt, animal, grab);
      if (animal.spec.voice === 'nose' && !singing) click(dt, animal);
    },
  };
}
