// Where everybody lives. Residents stay around the one world that suits them best. Nomads swim from world to world, rest and feed there for a while
// and move on, so you meet them under way, and every time somewhere else. What each kind likes stands in social.js. No drawing, so all of it runs in
// node too.
import { SPECIES_IDS } from '../data/species.js';
import { begin, isWithYou, settle } from './groups.js';
import { SOCIAL } from './social.js';

/** @import { Group, Place } from './groups/group.js' */

const STOPS = 5; // so many worlds are on the way of a nomad
const FAR = 260000; // units: this much farther away weighs as much as the difference between the best world and one that does not suit a nomad at all
const STAY = [150, 330]; // seconds a nomad stays at a world

const placeOf = (body) => body.position ?? body.at;
/** what the ground of a world is made of. For a photographed one that is the recipe that stands in for its photograph */
export const groundOf = (body) => {
  const { surface, fallback } = body.spec ?? body;
  return fallback?.surface ?? surface;
};
/** how well a world suits a species: 1 the best, 0 not at all */
export function suits(species, body) {
  const { habitat } = SOCIAL[species];
  const at = body.kind === 'star' ? -1 : habitat.indexOf(groundOf(body));
  return at < 0 ? 0 : 1 - at / habitat.length;
}
/** true if this is one of the cold places where a nomad comes to eat, false if it comes for the warmth, null if its kind does not care */
export const isCold = (species, body) => SOCIAL[species].feeds?.includes(groundOf(body)) ?? null;

/** The way of a nomad: from the first world on to the next that suits it and is not too far */
export function routeFrom(species, bodies, first = null) {
  let left = bodies.filter((body) => suits(species, body) > 0);
  // in a sky without enough of them it passes by the others too
  if (left.length < 3) left = bodies.filter((body) => body.kind !== 'star');
  const best = (score) => left.reduce((most, body) => (!most || score(body) > score(most) ? body : most), null);
  const route = [];
  let at = first && left.includes(first) ? first : best((body) => suits(species, body));
  while (at && route.length < STOPS) {
    route.push(at);
    left.splice(left.indexOf(at), 1);
    const from = at;
    // whoever feeds in the cold and rests in the warmth goes from one to the other
    at = best(
      (body) =>
        suits(species, body) -
        placeOf(body).distanceTo(placeOf(from)) / FAR +
        (isCold(species, body) !== null && isCold(species, body) !== isCold(species, from) ? 1 : 0),
    );
  }
  return route;
}

/**
 * Who lives where: { species: id of a world or a landmark }, for a nomad the list of the worlds on its way.
 * homes: what the voyage says itself. Everybody else finds the world that suits it best, and shares it only if there is no other
 */
export function homesIn(homes = {}, bodies) {
  const found = { ...homes };
  const taken = new Map();
  for (const home of Object.values(found)) if (!Array.isArray(home)) taken.set(home, 1);
  for (const species of SPECIES_IDS) {
    if (found[species]) continue;
    if (SOCIAL[species].life === 'nomad') {
      found[species] = routeFrom(species, bodies).map((body) => body.id);
      continue;
    }
    let most = -Infinity;
    for (const body of bodies) {
      if (body.kind === 'star') continue;
      const score = suits(species, body) - 0.35 * (taken.get(body.id) ?? 0) - (body.kind === 'moon' ? 0.1 : 0);
      if (score > most) [found[species], most] = [body.id, score];
    }
    taken.set(found[species], (taken.get(found[species]) ?? 0) + 1);
  }
  return found;
}

/* ---------------------------------------------------------------- on the way */
/**
 * Makes a group a nomad. It stays at its home for a while, or it is on its way already
 * @param {Group} group
 * @param {Place[]} route  its home is one of them
 */
export function wander(group, route, random) {
  group.route = route;
  group.leg = route.indexOf(group.home);
  group.way = random() < 0.5 ? 1 : -1;
  arrive(group, random);
  group.stay *= random();
  if (route.length < 2 || random() < 0.5) return;
  const from = group.centre.clone();
  goOn(group);
  group.centre.lerpVectors(from, group.home.position, random.span(0.1, 0.8));
  headHome(group);
  settle(group);
}
/** toward the near side of the world it wants to reach */
function headHome({ goal, centre, home }) {
  goal
    .copy(centre)
    .sub(home.position)
    .setLength(home.radius + 200)
    .add(home.position);
}
/** it has reached a world of its route and stays there for a while */
function arrive(group, random) {
  group.home = group.route[group.leg];
  group.underway = false;
  group.stay = random.span(...STAY);
}
/** on to the next world. At the end of its way it turns back */
function goOn(group) {
  const { route } = group;
  if (route.length < 2) return;
  if (!route[group.leg + group.way]) group.way *= -1;
  group.leg += group.way;
  group.home = route[group.leg];
  group.underway = true;
  begin(group, 'travel', 60);
  headHome(group);
}
const isAt = (group, { position, radius }) => group.centre.distanceTo(position) < radius * 1.5 + 700;
/**
 * On its way, or at home until it is time to move on. Call it now and then
 * @param {Group} group
 * @param {number} seconds  since the last time
 */
export function journey(group, seconds, random) {
  const { route } = group;
  if (!route?.length || isWithYou(group) || group.eager || group.mood === 'flee') return;
  if (group.underway) {
    if (isAt(group, group.home)) arrive(group, random);
  } else if (!isAt(group, group.home)) {
    // it has come along with you: from here it goes on to the closest world of its route
    let least = Infinity;
    route.forEach((place, i) => {
      const d = group.centre.distanceTo(place.position) - place.radius;
      if (d < least) [least, group.leg] = [d, i];
    });
    group.home = route[group.leg];
    group.underway = !isAt(group, group.home);
    headHome(group);
  } else if ((group.stay -= seconds) < 0) goOn(group);
}
/**
 * a nomad turns up at this world: if it is one of its route it stays, otherwise it only passes by
 * @param {Group} group
 * @param {Place} place
 */
export function dropBy(group, place, random) {
  const leg = group.route.findIndex((stop) => stop.position === place.position);
  if (leg >= 0) {
    group.leg = leg;
    arrive(group, random);
  } else if (!group.underway) goOn(group);
}
