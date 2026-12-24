// The worlds of an endless sky: six on a winding path that tells the story, some beside it, and moons.
// The order in which random numbers are drawn belongs to every sky, see grounds.js. Whoever changes it changes all of them.
import { v3 } from '../../../core/math.js';
import { GROWTH, SPREAD } from '../../scale.js';
import { GROUNDS, MOON_GROUNDS } from './grounds.js';
import { shiftHue } from './hue.js';

/** @typedef {import('../../voyages.js').World} World */

const STORY = 6; // worlds on the path
const BESIDE = [3, 7]; // and beside it, fewest and most

// distances on the map
const BEGINNING = 34000; // from the middle of the sky to the first world
const STEP = [12500, 18500]; // from one world of the path to the next
const ASIDE = [11000, 17000]; // from the path to a world beside it
const APART = 5000; // free space between two worlds
const EDGE = 50000; // nothing lies farther out
const TRIES = 400; // to find a place that is free

const RADIUS = { giant: [1700, 3000], planet: [780, 1450], moon: [190, 430] };
const RINGED = { giant: 0.6, planet: 0.12, moon: 0 }; // how many of them have a ring
const RING_INK = ['#b8607c', '#f8caa0', '#a896dc'];
const WITH_MOON = 0.55; // so many of the worlds that are large enough
const LARGE = 1100;

/** its own air, or now and then a thin blue one where nobody expects it. Moons have none */
function inventAir(air, kind, { random, recolour }) {
  if (air && kind !== 'moon') return { ...air, colour: recolour(air.colour) };
  const isLucky = random() < 0.4;
  return isLucky && kind !== 'moon' ? { colour: shiftHue('#a0b0ff', random()), height: 0.012, thick: 0.35 } : null;
}
function inventClouds(random) {
  if (random() >= 0.75) return null;
  return { cover: random.span(0.08, 0.32), kind: Math.floor(random() * 4), colour: shiftHue('#f0dce6', random()) };
}
/** @returns {World['ring']} */
function inventRing(kind, turn, random) {
  if (!RINGED[kind] || random() >= RINGED[kind]) return undefined;
  return {
    profile: 'own',
    seed: Math.floor(random() * 900),
    inner: random.span(1.3, 1.5),
    outer: random.span(1.9, 2.5),
    ink: RING_INK.map((colour) => shiftHue(colour, turn, 0.8)),
  };
}
/** @returns {World} */
function inventWorld({ at, radius, kind, surface, main = false }, { seed, random, nameIt }) {
  const { ink, air, lines } = GROUNDS[surface];
  // one in four keeps nearly the colours of its kind
  const turn = random() < 0.25 ? random.span(-0.05, 0.05) : random();
  const recolour = (colour) => shiftHue(colour, turn, random.span(0.85, 1.15));
  const name = nameIt();
  return {
    id: `e${seed}-${name.toLowerCase()}`,
    name,
    at,
    radius,
    kind,
    main,
    surface,
    seed: 1 + Math.floor(random() * 900),
    ink: ink.map((colour) => recolour(colour)),
    air: inventAir(air, kind, { random, recolour }),
    clouds: inventClouds(random),
    tilt: random.span(-32, 32),
    lean: random.span(-24, 24),
    ring: inventRing(kind, turn, random),
    line: random.pick(lines),
    facts: [],
  };
}

function shuffle(list, random) {
  const rest = [...list];
  return list.map(() => rest.splice(Math.floor(random() * rest.length), 1)[0]);
}

/**
 * All worlds of a sky, the six of the story first.
 * sky: { seed, random, nameIt } with the number of the sky, its random numbers and what gives names to its worlds
 * @returns {World[]}
 */
export function inventWorlds(sky) {
  const { random } = sky;
  const grounds = shuffle(Object.keys(GROUNDS), random);
  /** @type {World[]} */
  const worlds = [];
  const isFree = (place, radius) =>
    place.length() < EDGE * SPREAD &&
    worlds.every((world) => world.at.distanceTo(place) > world.radius * (world.ring ? 2.4 : 1) + radius + APART * SPREAD);
  /** If nothing is free after many tries, the last one has to do */
  function findPlace(radius, propose) {
    let place;
    for (let i = 0; i < TRIES; i++) {
      place = propose();
      if (isFree(place, radius)) break;
    }
    return place;
  }

  const way = random.ball().normalize();
  way.y *= 0.3; // the path is wider than high
  way.normalize();
  const ahead = () => {
    const bend = random.ball(v3()).multiplyScalar(1.15);
    bend.y *= 0.6;
    const direction = v3().copy(way).add(bend).normalize();
    return v3()
      .copy(worlds.at(-1).at)
      .addScaledVector(direction, random.span(...STEP) * SPREAD);
  };
  const beside = () => {
    const from = worlds[Math.floor(random() * STORY)].at;
    const direction = random.ball(v3()).normalize();
    direction.y *= 0.7;
    return v3()
      .copy(from)
      .addScaledVector(direction.normalize(), random.span(...ASIDE) * SPREAD);
  };
  const [fewest, most] = BESIDE;
  const count = STORY + fewest + Math.floor(random() * (most - fewest + 1));
  grounds.slice(0, count).forEach((surface, i) => {
    const kind = GROUNDS[surface].giant ? 'giant' : 'planet';
    const radius = random.span(...RADIUS[kind]) * GROWTH;
    const main = i < STORY;
    const at = i === 0 ? way.clone().multiplyScalar(-BEGINNING * SPREAD) : findPlace(radius, main ? ahead : beside);
    worlds.push(inventWorld({ at, radius, kind, surface, main }, sky));
  });

  // a moon has a ground that its planet does not have
  for (const planet of worlds.filter((world) => world.radius > LARGE * GROWTH)) {
    if (random() > WITH_MOON) continue;
    const surface = random.pick(MOON_GROUNDS.filter((id) => id !== planet.surface));
    const radius = random.span(...RADIUS.moon) * GROWTH;
    const direction = random.ball(v3()).normalize();
    const at = v3()
      .copy(planet.at)
      .addScaledVector(direction, planet.radius * random.span(planet.ring ? 3 : 2.4, 3.8) + radius);
    const isCrowded = worlds.some((world) => world !== planet && world.at.distanceTo(at) < world.radius * 2.6 + radius + 1500 * GROWTH);
    if (!isCrowded) worlds.push(inventWorld({ at, radius, kind: 'moon', surface }, sky));
  }
  return worlds;
}
