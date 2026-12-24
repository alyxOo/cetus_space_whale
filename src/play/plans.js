// Where the autopilot goes next. It chooses like somebody with a map: the story first, and whatever is worth it and lies beside the way.
import { EDGE, FLIGHT, FULL_SIZE } from '../config.js';
import { clamp, exp, log, max, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { feeling, MANNERS } from '../life/social.js';
import { isFriend, logbook, state } from './state.js';

// what a visit is worth. again: it has been there already. home: animals live there that do not trust it yet
const WORTH = { world: 0.5, sight: 0.62, again: 0.07, home: 0.2 };
const PATIENCE = 26; // a detour of this many seconds cuts the worth of a visit to a third
const ENOUGH = { first: 0.24, more: 0.2 }; // what an aside has to be worth, and how much more after every other one
const MEMORY = 8; // so many places are not visited again right away
const HEARS = 1500; // units. An animal this close is worth getting to know
const FEARS = 650; // and a hunter this close is a reason to leave

/** how much of a full song it takes to wake a world, 0..1 */
export const effortOf = (body) => clamp(body.radius / FULL_SIZE, 0.35, 1);
/** percent of a full song that a world still needs */
export const songFor = (body) => (body.sleeps && !body.awake ? (1 - body.wake) * 100 * effortOf(body) : 0);

export function createPlans({ world, phenomena, life, flight }) {
  const to = v3();
  const met = new WeakSet(); // groups it has tried to talk to
  let lately = [];
  let asides = 0; // how many places in a row did not belong to the story

  const isWorld = (place) => 'wake' in place;
  const isDone = (place) => (isWorld(place) ? (place.sleeps ? place.awake : state.visited.has(place.id)) : place.id in logbook.phenomena);
  const story = world.voyage.main.map((id) => world.bodies.find((body) => body.id === id)).filter(Boolean);
  // a shower of shooting stars happens around you, wherever you are
  const places = [...world.bodies, ...(phenomena?.list ?? []).filter((place) => place.kind !== 'meteors')];

  /** seconds for a way of so many units: slow at both ends, fast in the open space between */
  function seconds(units) {
    const { speed } = flight.animal.spec.swim;
    const open = FLIGHT.openFast * speed;
    return (2 / open) * log(1 + (open * max(0, units)) / (2 * FLIGHT.fast * flight.brisk * speed));
  }
  const between = (p, place) => p.distanceTo(place.position) - place.radius;
  /** 0 straight ahead, 1 right behind it */
  function turnTo(place) {
    to.subVectors(place.position, flight.animal.position).normalize();
    return (1 - to.dot(flight.animal.forward)) / 2;
  }
  function worthOf(place) {
    if (isDone(place)) return WORTH.again;
    const isHome = Object.entries(world.voyage.homes ?? {}).some(
      ([species, homes]) => !isFriend(species) && [homes].flat().includes(place.id),
    );
    return (isWorld(place) ? WORTH.world : WORTH.sight) + (isHome ? WORTH.home : 0);
  }

  return {
    /** The next place. onward: 0..1, how much it wants to go on in the direction it is swimming */
    next(onward = 0) {
      const p = flight.animal.position;
      const cost = (place) => seconds(between(p, place)) + (6 + 60 * onward) * turnTo(place);
      const open = story.filter((body) => !isDone(body)).sort((x, y) => cost(x) - cost(y));
      const [main] = open;
      let best = main ?? null;
      // the first journey goes to the world before your eyes, whatever else there is
      let most = !main ? 0 : lately.length ? ENOUGH.first + ENOUGH.more * asides : Infinity;
      for (const place of places) {
        if (open.includes(place) || lately.includes(place.id) || place.position.length() > EDGE) continue;
        const direct = main ? cost(main) : 0;
        const onFromThere = main ? seconds(between(place.position, main) - place.radius) : 0;
        const detour = max(0, cost(place) + onFromThere - direct);
        const score = worthOf(place) * exp(-detour / PATIENCE) * chance.span(0.8, 1.25);
        if (score > most) [best, most] = [place, score];
      }
      best ??= chance.pick(world.bodies);
      asides = best === main ? 0 : asides + 1;
      return best;
    },
    /** it is on its way there now */
    note(place) {
      lately = [place.id, ...lately.filter((id) => id !== place.id)].slice(0, MEMORY);
    },
    /** what is left of the story, the closest first */
    get ahead() {
      return story.find((body) => !isDone(body)) ?? null;
    },
    /** an animal close by whose kind does not trust you yet, or null */
    stranger() {
      let best = null;
      let least = HEARS;
      for (const group of life.groups) {
        if (!group.near || met.has(group) || group.species === state.species || isFriend(group.species)) continue;
        if (!MANNERS[feeling(group.species, state.species)].answers) continue; // hunters keep silent
        for (const { body } of group.members) {
          if (body.ghost) continue;
          // turning back is a longer way
          const far = body.position.distanceTo(flight.animal.position) * (1 + 2 * turnTo(body));
          if (far < least) [best, least] = [{ group, body }, far];
        }
      }
      return best;
    },
    /** somebody close by who hunts animals like you, or null */
    hunter() {
      for (const group of life.groups) {
        if (!group.near || feeling(group.species, state.species) !== 'hunt') continue;
        const close = group.members.find(({ body }) => !body.ghost && body.position.distanceTo(flight.animal.position) < FEARS);
        if (close) return close.body;
      }
      return null;
    },
    /** it has talked to this group, or given up */
    leave(group) {
      met.add(group);
    },
  };
}
