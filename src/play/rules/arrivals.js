// Its name when you come close to a place for the first time on this voyage, or come back after a while, and a fact about it a little later.
import { later, now } from '../../core/clock.js';
import { chance } from '../../core/random.js';
import { texts } from '../../data/texts.js';
import { notePhenomenon, noteWorld, saveVoyage, state } from '../state.js';
import { isWorld } from '../story.js';

const CLOSE = { world: 0.85, sight: 1.15 }; // you are there: radii above the ground of a world, or from the middle of a landmark
const GONE = 4; // and gone again: radii from the middle
const AGAIN = 150; // seconds until its name is worth showing again
const FACT = { world: 6.5, sight: 5.5, stays: 7 }; // seconds until the fact follows, and how long it can be read
const FINALE = 14; // seconds until the finale if this was the last one to visit

export function createArrivals({ flight, phenomena, audio, hud, progress, course }) {
  const greeted = new Map(); // when you came to each place last
  let here = null; // the place you are at

  /** nobody knows anything about the worlds of an endless sky */
  const tellFact = (fact, seconds) => fact && later(seconds, () => hud.say(fact, FACT.stays));
  /** Some landmarks lie right above the ground of a world, such as the northern lights. So the smaller of the two is the place that you are at. But nothing of
   * them is seen from the sea of that world */
  function placeAt(p) {
    const { near, altitude, sea } = flight;
    if (sea) return sea;
    const world = near && altitude < near.radius * CLOSE.world ? near : null;
    const isAt = ({ position, radius }) => position.distanceTo(p) < radius * CLOSE.sight;
    return phenomena.list.find((sight) => isAt(sight) && (!world || sight.radius < world.radius)) ?? world;
  }

  function greet(place) {
    const isNew = isWorld(place) ? !state.visited.has(place.id) : notePhenomenon(place.id);
    const fact = chance.pick(place.facts) ?? '';
    hud.arrive(place.name, place.gloss ?? place.todo);
    if (!isWorld(place)) {
      if (isNew) audio.discover();
      return tellFact(fact, FACT.sight);
    }
    if (isNew) state.visited.add(place.id);
    if (isNew && !place.sleeps) discover(place, fact);
    else if (place.awake) tellFact(fact, FACT.world);
    else if (isNew) later(4.5, () => place.awake || hud.say(texts.news.asleep(place.name, texts.story.parts[place.id]?.name), 5));
  }
  /** a world that never sleeps counts as done when you have been there */
  function discover(place, fact) {
    noteWorld(place, state.voyage);
    audio.discover();
    audio.layers(progress.count()); // the band grows here too, although nobody has to wake these worlds
    tellFact(fact, FACT.world);
    progress.check(FINALE);
    saveVoyage();
  }

  return {
    step() {
      const p = flight.animal.position;
      const place = placeAt(p);
      if (!place) {
        if (here && here.position.distanceTo(p) > here.radius * GONE) here = null;
        return;
      }
      if (place === here) return;
      here = place;
      course.reach(place);
      const isBack = now() - (greeted.get(place.id) ?? -Infinity) < AGAIN;
      greeted.set(place.id, now());
      if (!isBack) greet(place);
    },
  };
}
