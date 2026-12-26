// What the autopilot does at a world. One that sleeps it wakes: it eats until its song is long enough, then it sings. At all others it looks around
// eats for the next one, and plays with what this one has.
import { max, min } from '../../core/math.js';
import { state } from '../state.js';
import { songFor } from '../story.js';

const SPARE = 2; // percent of a song more than a world needs
const STAR = 0.15; // radii above a star, whoever it is
const SINGING = 0.1; // radii above the ground that it keeps at least while it sings
const LOOKING = 0.24; // radii above a world that has just woken up
const GIVE_UP = { hungry: 50, eating: 200 }; // seconds at a sleeping world, without any food and with some
const LINGER = 25; // seconds more than it wanted, while it still eats for the next world
const NIBBLE = { every: 14, seconds: 6 }; // with a full song it eats only now and then
const PLAYS = { after: 5, most: 2, between: 6 }; // seconds after its first look until it plays with the ground or the sea, how often, and with so many between
const SEES = { singing: 900, ahead: 0.2, eating: 1100 }; // units, and a cone while it sings: how far it looks for food

export function createWorldVisit({ world, flight, ways, plans, errand, meals, games, company }) {
  /** with others who sing along it takes less */
  const isEnoughFor = (place) => state.song >= min(100, songFor(place) / company.chorus + SPARE);
  /** not in the moment it arrives, and not before it has looked at a new world from above */
  const findFood = (thing) =>
    errand.clock > errand.goal.look ? meals.find(SEES.eating + world.altitude(flight.animal.position, thing)) : null;

  function wake(thing, low, temper, dt) {
    const isFull = isEnoughFor(thing);
    errand.isWaking = isFull || (errand.isWaking && state.song > 0); // to the very last note, a large world needs all of it
    if (errand.isWaking) return sing(thing, low, isFull);
    const { goal } = errand;
    const swarm = findFood(thing);
    goal.hungry = swarm ? 0 : (goal.hungry ?? 0) + dt; // the next bite may take a moment to turn up, that is no reason to leave
    if (goal.hungry > GIVE_UP.hungry || errand.clock > GIVE_UP.eating) errand.goOn();
    return swarm ? meals.eat(swarm, temper, dt) : ways.along(thing, low);
  }
  /** if the song will not last, it sings its way toward the next bite */
  function sing(thing, low, isFull) {
    if (isFull) meals.swarm = null;
    const next = isFull ? null : meals.find(SEES.singing, SEES.ahead);
    return { ...ways.along(thing, max(low, thing.radius * SINGING), next?.center), sing: true };
  }
  /** the stick of a game, or null while it plays none. The time for that is not taken from its visit */
  function play(thing, temper, dt) {
    const { goal, clock } = errand;
    goal.plays ??= { left: PLAYS.most, at: goal.look + PLAYS.after };
    if (!games.current) {
      if (!goal.plays.left || clock < goal.plays.at || meals.swarm) return null;
      goal.plays.left = games.begin(thing, temper) ? goal.plays.left - 1 : 0;
      if (!games.current) return null;
    }
    const stick = games.step(dt);
    goal.stay += dt;
    goal.plays.at = clock + PLAYS.between;
    return stick;
  }
  function lookAround(thing, low, temper, dt) {
    const { goal, clock } = errand;
    errand.isWaking = false;
    const stick = play(thing, temper, dt);
    if (stick) return stick;
    const isFull = isEnoughFor(plans.ahead ?? thing);
    const isHungry = !isFull || flight.animal.spec.feeding === 'filter' || clock % NIBBLE.every < NIBBLE.seconds;
    const swarm = isHungry ? findFood(thing) : null;
    if (!swarm) meals.swarm = null;
    if (clock > goal.stay + (swarm && !isFull ? LINGER : 0)) errand.goOn();
    if (swarm) return meals.eat(swarm, temper, dt);
    return ways.along(thing, clock < goal.look ? thing.radius * LOOKING : low);
  }

  return {
    step(dt, temper) {
      const { thing } = errand.goal;
      const low = (thing.kind === 'star' ? STAR : temper.low) * thing.radius + 24;
      return thing.sleeps && !thing.awake ? wake(thing, low, temper, dt) : lookAround(thing, low, temper, dt);
    },
  };
}
