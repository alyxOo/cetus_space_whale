// Who lives in a sky: every kind once, residents at their home and nomads on their way, and a few rovers without a home that you can meet anywhere.
// What each kind likes stands in life/social.js, how the way of a nomad is found in life/homes.js.
import { max, round } from '../../core/math.js';
import { SPECIES_IDS } from '../../data/species.js';
import { byTier } from '../../render/stage.js';
import { createGroup } from '../groups.js';
import { homesIn, isCold, routeFrom, suits, wander } from '../homes.js';
import { SOCIAL } from '../social.js';

/** groups that travel from world to world, on top of one of every species. How many swim together stands in social.js: rovers */
const rovers = () =>
  byTier(
    ['humpback', 'dolphin'],
    ['humpback', 'dolphin', 'orca', 'spermwhale'],
    ['humpback', 'dolphin', 'orca', 'spermwhale', 'bluewhale', 'whaleshark'],
  );

/**
 * Where a group can live
 * @typedef {object} Home
 * @property {import('three').Vector3} position
 * @property {number} radius
 * @property {object} [body] the world, if it is one
 * @property {boolean | null} [cold] for a nomad: does it come here to eat, or for the warmth?
 */
/** @returns {Home} */
export const homeAt = (body) => ({ position: body.position, radius: body.radius, body });
/** nobody lives on a world that still sleeps */
export const hasWoken = (own) => !own.body?.sleeps || own.body.awake;

/**
 * Fills a sky. landmarks: the places between the worlds. random: the same in every visit, chance: different every time.
 * Returns the groups. group.own is the home of a resident: { place, body }
 */
export function populate(world, landmarks, random, chance) {
  // the same for the logbook and the autopilot
  const homes = (world.voyage.homes = homesIn(world.voyage.homes, world.bodies));
  const share = byTier(0.6, 0.85, 1); // of the animals in a large group
  const bodyOf = (id) => world.bodies.find((b) => b.id === id);

  /** the home of a resident */
  function homeOf(species) {
    const [id] = [homes[species] ?? []].flat();
    const body = bodyOf(id);
    if (body) return { place: homeAt(body), body };
    const spot = landmarks.find((p) => p.id === id);
    return spot ? { place: { position: spot.position, radius: spot.radius } } : null;
  }
  /** the worlds on the way of a nomad, as places. In the cold it eats, in the warmth it rests and sings */
  const wayOf = (species, bodies) => bodies.map((body) => ({ ...homeAt(body), cold: isCold(species, body) }));
  function routeOf(species, roves) {
    if (roves) {
      const fitting = world.bodies.filter((b) => suits(species, b) > 0);
      return wayOf(species, routeFrom(species, world.bodies, chance.pick(fitting)));
    }
    if (SOCIAL[species].life !== 'nomad') return [];
    return wayOf(species, [homes[species]].flat().map(bodyOf).filter(Boolean));
  }
  /** somewhere to be for those whose world still sleeps */
  function camp(species) {
    const solid = world.bodies.filter((b) => b.kind !== 'star' && (!b.sleeps || b.awake));
    const fitting = solid.filter((b) => suits(species, b) > 0);
    const options = [
      ...(fitting.length ? fitting : solid).map(homeAt),
      ...world.clouds.map((c) => ({ position: c.position, radius: c.radius })),
      ...landmarks.map((p) => ({ position: p.position, radius: p.radius })),
    ];
    return options.length ? random.pick(options) : homeAt(random.pick(world.bodies.filter((b) => b.kind !== 'star')));
  }
  /** roves: a group of its kind without a home */
  function settle(species, seed, roves) {
    const social = SOCIAL[species];
    const [least, most] = roves ? social.rovers : social.cast;
    const count = max(1, round(random.span(least, most + 0.49) * (most > 3 ? share : 1)));
    const route = routeOf(species, roves);
    const own = roves || social.life === 'nomad' ? null : homeOf(species);
    const home = route.length ? chance.pick(route) : own && hasWoken(own) ? own.place : camp(species);
    const group = createGroup({
      species,
      count,
      young: count > 1 && social.calf ? 1 : 0,
      bulls: (roves && social.bulls) || undefined,
      home,
      seed,
    });
    if (route.length) wander(group, route, chance);
    return Object.assign(group, { own });
  }

  let seed = 11 + (world.voyage.seed ?? 0) * 101;
  return [
    ...SPECIES_IDS.map((species) => settle(species, (seed += 37), false)),
    ...rovers().map((species) => settle(species, (seed += 37), true)),
  ];
}
