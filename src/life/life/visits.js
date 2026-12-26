// Who comes by. When you are alone for a while, one of the groups notices you and swims over. Whoever is too far away for that turns up closer first, where
// you cannot see it happen. Residents are only found at home, unless their world still sleeps. Nomads pass by everywhere.
import { max, v3 } from '../../core/math.js';
import { camera } from '../../render/stage.js';
import { gatheringPlace } from '../gathering.js';
import { begin, isWithYou, TOO_FAST } from '../groups.js';
import { dropBy, journey } from '../homes.js';
import { feeling } from '../social.js';
import { hasWoken, homeAt } from './population.js';
import { sightOf } from './wardrobe.js';

const EVERY = 1.5; // seconds between two looks around
const PATIENCE = { first: 2, then: [12, 28] }; // seconds alone until somebody comes. The first ones come soon
const COMPANY = 420; // units: whoever is closer than this keeps you company
const CALLED = 1300; // from so far away a group swims over by itself. Farther out it turns up closer first
const BETWEEN = 2300; // up to here it is on its way anyway
const HOMESICK = 6000; // so far away a resident goes home again
const DEAF_TO_YOU = new Set(['flee', 'guard']);

const spot = v3();
const away = v3();
const line = v3();

/** Would somebody who appears there stay unseen: too far away, behind you, or behind the planet? */
function isUnseen(position, group, planet) {
  line.copy(position).sub(camera.position);
  const d = line.length();
  if (d > sightOf(group)) return true;
  line.divideScalar(d);
  const { elements: e } = camera.matrixWorld;
  if (line.x * e[8] + line.y * e[9] + line.z * e[10] > 0.1) return true;
  if (!planet) return false;
  away.copy(planet.position).sub(camera.position);
  const along = away.dot(line);
  return along > 0 && along < d && away.lengthSq() - along * along < (planet.radius * 0.97) ** 2;
}

/** met: the species you have seen already. random: the same in every visit, chance: different every time */
export function createVisits({ world, landmarks, groups, scene, met, random, chance }) {
  let lonely = 0; // seconds without company
  let patience = PATIENCE.first;
  let lookIn = 0;
  let count = 0; // visits so far
  let lastSent = '';

  const isHome = (group, place) => !!group.own && place?.position === group.own.place.position;
  /** a resident belongs to its home again */
  function settleDown(group) {
    group.home = group.own.place;
    group.body = group.own.place.body ?? null;
  }
  /** they have noticed you and want to have a look */
  function visit(group) {
    group.restless = 0;
    group.eager = true;
    group.speed = max(group.speed, group.cruise * 3);
    group.goal.copy(scene.player.position);
  }

  /** finds a spot around the place, or in open space around you. farthest: from you, in units */
  function seek(place, farthest) {
    const { player } = scene;
    if (!place.body) {
      random.ball(spot).addScaledVector(player.forward, 0.8).normalize().multiplyScalar(random.span(900, 1700)).add(player.position);
      return;
    }
    spot.copy(player.position).sub(place.position).normalize();
    // rather ahead of you than behind, so that you meet
    random.ball(away).addScaledVector(player.forward, 1.1);
    away.addScaledVector(spot, -away.dot(spot)).normalize();
    spot.addScaledVector(away, random.span(700, farthest) / place.radius).normalize();
    spot.multiplyScalar(place.radius * 1.003 + random.span(60, 170)).add(place.position);
  }
  /** Brings a group that nobody can see closer to where you are. From there it swims over by itself. False if there was no spot for it */
  function send(group, place) {
    // on a large world the horizon is farther away
    const farthest = max(2600, place.body ? 0.55 * place.radius : 0);
    for (let i = 0; i < 24; i++) {
      seek(place, farthest);
      const d = spot.distanceTo(camera.position);
      if (d < 750 || d > farthest * 1.2 || !isUnseen(spot, group, place.body)) continue;
      if (place.body && world.altitude(spot, place.body) < 30) continue;
      if (group.route) dropBy(group, place, chance);
      else group.home = isHome(group, place) ? group.own.place : { position: place.position, radius: place.radius, body: place.body };
      group.body = place.body ?? null;
      group.centre.copy(spot);
      if (group.mood !== 'travel' && group.mood !== 'feed') begin(group, 'travel', 40);
      visit(group);
      return true;
    }
    return false;
  }

  /** may this one come by? */
  function isFree(g, place) {
    if (isWithYou(g) || g.eager || (g.mood === 'leave' && g.since < 40) || (g.far > CALLED && g.far < BETWEEN)) return false;
    return !g.own || !hasWoken(g.own) || isHome(g, place);
  }
  /** how much it would like to. The most eager one comes */
  function wishOf(g, place) {
    const tells = feeling(g.species, scene.player.species);
    let wish = chance() + (met.has(g.species) ? 0 : 0.9);
    if (place && isHome(g, place)) wish += 1.4;
    // a nomad that rests here comes first, then those that have this world on their way
    if (g.route && place)
      wish += place.position === g.home.position && !g.underway ? 1.1 : g.route.some((p) => p.body === place.body) ? 0.5 : 0;
    if (DEAF_TO_YOU.has(tells)) wish *= 0.3;
    if (tells === 'kin' || tells === 'friend') wish += count ? 0.35 : 2.5;
    if (g.id === lastSent) wish *= 0.15;
    return wish;
  }
  function choose(place) {
    let best = null;
    let most = 0;
    for (const g of groups) {
      if (!isFree(g, place)) continue;
      const wish = wishOf(g, place);
      if (wish > most) [best, most] = [g, wish];
    }
    return best;
  }
  /** whoever has a home of its own goes back there once you are gone */
  function sendHome() {
    for (const g of groups) if (g.own && !isWithYou(g) && g.far >= HOMESICK && g.home !== g.own.place && hasWoken(g.own)) settleDown(g);
  }
  /** the world that you are close to, or null */
  function findPlanet() {
    const planet = world.nearest(scene.player.position);
    return planet && planet.position.distanceTo(scene.player.position) <= planet.radius * 2.2 ? planet : null;
  }

  return {
    update(dt) {
      if ((lookIn -= dt) > 0) return;
      lookIn = EVERY;
      for (const g of groups) if (g.route) journey(g, EVERY, chance);
      scene.planet = findPlanet();
      sendHome();
      const hasCompany = groups.some((g) => g.far < COMPANY && g.mood !== 'leave' && !g.kin);
      lonely = hasCompany ? 0 : lonely + EVERY;
      if (hasCompany || lonely < patience || scene.carrier.speed > TOO_FAST) return;
      const { position } = scene.player;
      const place = gatheringPlace(world, landmarks, position, 1300) ?? (scene.planet && homeAt(scene.planet));
      if (!place && lonely < 40) return; // far out only nomads pass
      const best = choose(place);
      if (!best) return;
      if (best.far <= CALLED) visit(best);
      else if (!send(best, place ?? { position: position.clone(), radius: 700 })) return;
      lastSent = best.id;
      lonely = 0;
      count++;
      patience = chance.span(...PATIENCE.then);
    },
    /** a world has woken: whoever belongs there comes home */
    homecoming(body) {
      for (const g of groups) {
        if (g.own?.body !== body) continue;
        settleDown(g);
        if (!isWithYou(g) && g.far > 1200 && scene.player) send(g, g.own.place);
        else g.restless = 0;
      }
    },
  };
}
