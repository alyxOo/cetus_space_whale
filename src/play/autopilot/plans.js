// Where the autopilot goes next. It chooses like somebody with a map: the story first, and whatever is worth it and lies beside the way.
import { EDGE, FLIGHT } from '../../config.js';
import { exp, log, max, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { feeling, MANNERS } from '../../life/social.js';
import { isFriend, logbook, state } from '../state.js';
import { isDone, isWorld, storyOf } from '../story.js';

// What a visit is worth. sun: that of the great sun, when the story is over. again: it has been there already. home: animals live there that do not trust it yet.
// heard: a blue whale has got an answer from there
const WORTH = { world: 0.5, sight: 0.62, sun: 6, again: 0.07, home: 0.2, heard: 0.15 };
const PATIENCE = 26; // a detour of this many seconds cuts the worth of a visit to a third
const ENOUGH = { first: 0.24, more: 0.2 }; // what an aside has to be worth, and how much more after every other one
const TURN = { any: 6, onward: 60 }; // seconds that turning right round counts, and how many more if it wants to go on ahead
const MEMORY = 8; // so many places are not visited again right away
const HEARS = 1500; // units. An animal this close is worth getting to know
const FEARS = 650; // and a hunter this close is a reason to leave
const NEEDS = { closer: 0.55, within: 620 }; // whoever could help it counts as so much closer, and from so far away it invites its friends to come along

export function createPlans({ world, phenomena, life, flight, company }) {
  const to = v3();
  const met = new WeakSet(); // groups it has tried to talk to
  const invited = new WeakMap(); // how often it has called each group because it needs its help
  let lately = [];
  let asides = 0; // how many places in a row did not belong to the story

  const story = storyOf(world);
  // a shower of shooting stars happens around you, wherever you are
  const places = [...world.bodies, ...phenomena.list.filter((place) => place.kind !== 'meteors')];
  /** Nobody gets to a probe beyond the end of the sky, and the great sun is a journey for the time after the story */
  const isTooFar = ({ position, kind }) => position.length() > (world.voyage.edge ?? EDGE) && !(kind === 'greatSun' && state.finished);
  const isKnown = (place) => (isWorld(place) ? isDone(place) : place.id in logbook.phenomena);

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
    if (isKnown(place)) return WORTH.again;
    const isHome = Object.entries(world.voyage.homes).some(([species, homes]) => !isFriend(species) && [homes].flat().includes(place.id));
    const worth = isWorld(place) ? WORTH.world : place.kind === 'greatSun' ? WORTH.sun : WORTH.sight;
    return worth + (isHome ? WORTH.home : 0) + (state.heard?.has(place.id) ? WORTH.heard : 0);
  }

  /** does this kind come along with it, and is it of use right now? */
  const needs = (species) => MANNERS[feeling(species, state.species)].joins > 0 && company.isWanted(species);

  return {
    /** The next place, and not the one it is at, unless nothing else is left. onward: 0..1, how much it wants to go on in the direction it swims */
    next(onward = 0) {
      const p = flight.animal.position;
      const cost = (place) => seconds(between(p, place)) + (TURN.any + TURN.onward * onward) * turnTo(place);
      const open = story.filter((body) => !isDone(body)).sort((x, y) => cost(x) - cost(y));
      const main = open.find((body) => body.id !== lately[0]) ?? open[0];
      let best = main ?? null;
      // the first journey goes to the world before your eyes, whatever else there is
      let most = !main ? 0 : lately.length ? ENOUGH.first + ENOUGH.more * asides : Infinity;
      for (const place of places) {
        if (open.includes(place) || lately.includes(place.id) || isTooFar(place)) continue;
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
    /** the first world of the story that is still to do, or null */
    get ahead() {
      return story.find((body) => !isDone(body)) ?? null;
    },
    /** an animal close by whose kind does not trust you yet, as { group, body }, or null */
    stranger() {
      let best = null;
      let least = HEARS;
      for (const group of life.groups) {
        if (!group.near || met.has(group) || group.species === state.species || isFriend(group.species)) continue;
        if (!MANNERS[feeling(group.species, state.species)].answers) continue; // hunters keep silent
        for (const { body } of group.members) {
          if (body.ghost) continue;
          // turning back is a longer way, and whoever could help it is worth a longer one
          const far = body.position.distanceTo(flight.animal.position) * (1 + 2 * turnTo(body)) * (needs(group.species) ? NEEDS.closer : 1);
          if (far < least) [best, least] = [{ group, body }, far];
        }
      }
      return best;
    },
    /** Is there a friend close by who would come along and is of use now? It is called once more, but no more than so often */
    invite(most) {
      const { position } = flight.animal;
      const timesOf = (group) => invited.get(group) ?? 0;
      const one = life.groups.find((group) => {
        const { species, near, mood, members } = group;
        if (!near || mood === 'follow' || company.stateOf(species) || timesOf(group) >= most) return false;
        if (members[0].body.position.distanceTo(position) > NEEDS.within) return false;
        return (species === state.species || isFriend(species)) && needs(species);
      });
      if (one) invited.set(one, timesOf(one) + 1);
      return !!one;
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
