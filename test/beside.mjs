// For the tests of those who swim with you: the whole game, somebody at your side, and a nose that follows a swarm.
import { Vector3 } from 'three';
import { SPECIES_IDS } from '../src/data/species.js';
import { begin } from '../src/life/groups.js';
import { feeling, MANNERS } from '../src/life/social.js';
import { game, hands, placeOf, putOver, run } from './whole.mjs';

const { state, logbook } = game;
const SIZES = ['dolphin', 'humpback', 'bluewhale'];
const way = new Vector3();

/** as whom one can have their help: small, middle and large. Orcas only swim with orcas */
export function yousOf(species) {
  const some = SIZES.filter((you) => MANNERS[feeling(species, you)].joins > 0);
  return some.length ? some : [species];
}
/** how large you are, as the swarms and the ways see it */
export const brisk = () => Math.max(0.5, game.parts.flight.brisk);
export const call = () => void hands.taps.push('call');
export const helpOf = (species) => game.parts.company.stateOf(species);
export const steerTo = (place) => (hands.steer = game.parts.flight.toward(way.subVectors(place, game.player.position).normalize()));
export const steerAway = (place) => (hands.steer = game.parts.flight.toward(way.subVectors(game.player.position, place).normalize()));

/** the first two worlds of a voyage with a ground. In Cetus these are Diphda, a world of dolphins where there is food, and Tau Ceti */
export const worldsHere = () => game.parts.world.bodies.filter(({ kind }) => kind !== 'star').slice(0, 2);
/** halfway to the next world, far from everything */
export function putOut() {
  const [here, there] = worldsHere();
  game.parts.flight.put(way.lerpVectors(here.position, there.position, 0.35).clone(), there.position);
  game.parts.view.jump();
}
/** A new voyage as this animal, low over its first world. isOut: far from everything */
export async function start(species, { isOut = false, voyage = 'cetus', seed = 1 } = {}) {
  for (const id of SPECIES_IDS) logbook.animals[id] = 9; // everybody trusts you, so you can be anybody
  Object.assign(hands, { steer: { x: 0, y: 0 }, fast: false, sing: false });
  hands.taps.length = 0;
  await game.start({ voyage, seed, species, fresh: true });
  if (isOut) putOut();
  else putOver(worldsHere()[0], 220);
  run(2);
}
/** a wild group of this kind is all around you */
export function bring(species, mood) {
  const { player } = game;
  const wild = game.parts.life.groups.filter((one) => one.species === species && !one.kin);
  const group = wild.find((one) => one.mood !== 'follow') ?? wild[0];
  group.centre.copy(player.position);
  group.members.forEach(({ body }, i) => {
    const aside = (i % 2 ? 1 : -1) * (player.length + group.L * (1.2 + 0.7 * i));
    body.position.copy(player.position).addScaledVector(player.right, aside);
    body.heading.copy(player.heading);
  });
  begin(group, mood, Infinity);
  return group;
}
/** It swims with you, and you have noticed. until: seconds on the clock of all animals when it leaves */
export function join(species, { until = 1e6, kin = false } = {}) {
  let group;
  do {
    group = Object.assign(bring(species, 'follow'), { until, kin, carried: 1 });
    run(0.6);
  } while (group.mood !== 'follow' || group.centre.distanceTo(game.player.position) > 500); // it was on its way to somewhere else
  return group;
}
/** the swarm that they work at, or the closest one */
export function swarmOf(group) {
  const { swarms } = game.parts;
  return swarms.list.find(({ center }) => center === group?.task?.place) ?? swarms.nearest(game.player.position);
}
/** the nose toward the closest swarm, which is so many units away for a humpback */
export function faceFood(far = 280) {
  const { swarms, flight } = game.parts;
  const swarm = swarms.nearest(game.player.position);
  const up = way.subVectors(swarm.center, flight.near.position).normalize();
  const along = new Vector3(up.y, -up.x, 0).normalize();
  flight.put(swarm.center.clone().addScaledVector(along, far * brisk()), swarm.center);
  return swarm;
}
/** from one swarm to the next, as somebody who is hungry */
export function graze() {
  const swarm = game.parts.swarms.nearest(game.player.position);
  if (swarm) steerTo(swarm.center);
}
/**
 * You eat and call until they do something for you. You may just be eating up what they could do something for, then nothing comes of the first call. Returns
 * whether they are at it
 */
export function askFor(species, seconds = 60) {
  run(seconds, () => {
    graze();
    if (helpOf(species) === 'ready') {
      call();
      run(0.1);
    }
    return helpOf(species) === 'on';
  });
  return helpOf(species) === 'on';
}
export { game, hands, placeOf, putOver, run, state, logbook };
