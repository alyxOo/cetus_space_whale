// An endless sky for every number: worlds that nobody has seen, a sun, clouds of gas, and colours of its own. The same number always leads to the same sky,
// so the order in which random numbers are drawn must never change.
import { linear, PI, UP, v3 } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { between, cloud } from '../map.js';
import { GROWTH, SPREAD } from '../scale.js';
import { shiftHue } from './endless/hue.js';
import { createNames } from './endless/names.js';
import { inventWorlds } from './endless/worlds.js';
import { COOL, HAZE, sunAt, SUNSET, WARM } from './outrun.js';

/**
 * the light of a sun with these colours: a little paler than the sun itself, and always equally strong
 * @param {string[]} sunset
 */
function lightOf(sunset) {
  const [, middle, top] = sunset.map(linear);
  const light = middle.add(top).lerp(v3(1, 1, 1), 0.35);
  return light.multiplyScalar(6.4 / (light.x + light.y + light.z));
}

/** one cloud on each way from world to world, now and then a hollow one */
const inventClouds = (story, random) =>
  story.slice(1).map((next, i) => {
    const hue = random();
    const offset = () => random.span(-900, 900);
    return cloud(
      between(story[i].at, next.at, random.span(0.4, 0.6), [offset(), offset(), offset()]),
      random.span(1700, 2900),
      [random.span(0.85, 1.3), random.span(0.7, 1), random.span(0.85, 1.2)],
      [shiftHue('#ff6a8a', hue), shiftHue('#2a1a78', hue + random.span(-0.15, 0.15))],
      random() < 0.25 ? 1 : 0,
    );
  });

/** Where you begin: the first world stands before the sun, and nothing else is in the way. Out of a few places it takes the freest one */
function findStart(first, others, toSun) {
  let best = null;
  let widest = -Infinity;
  for (let i = 0; i < 24 && widest <= 4000 * SPREAD; i++) {
    // farther and farther aside, to the left and to the right in turns
    const place = first.at
      .clone()
      .addScaledVector(toSun, -first.radius * (first.ring ? 5 : 4.1))
      .add(v3(i % 2 ? 1 : -1, 0.6, 1).multiplyScalar(first.radius * 0.12 * i))
      .add(v3(-300 * GROWTH, first.radius * 0.5, 500 * GROWTH));
    const space = Math.min(...others.map((world) => world.at.distanceTo(place) - world.radius));
    if (space > widest) [widest, best] = [space, place];
  }
  return best;
}

/**
 * A new sky for every number
 * @param {number} seed
 * @returns {import('../voyages.js').Voyage}
 */
export function createEndless(seed) {
  const random = createRandom(seed * 7919 + 13);
  const nameIt = createNames(random);
  const bodies = inventWorlds({ seed, random, nameIt });
  const story = bodies.filter((world) => world.main);
  const [first] = story;

  const turn = random();
  const tint = v3(1, 1, 1).lerp(linear(shiftHue('#c080ff', turn)).multiplyScalar(2.2), 0.6);
  const sunTurn = random() < 0.4 ? 0 : random();
  const sunset = SUNSET.map((colour) => shiftHue(colour, sunTurn));
  // the sun waits behind the last world, a little to the side
  const toSun = v3()
    .subVectors(first.at, story.at(-1).at)
    .setY(0)
    .normalize()
    .applyAxisAngle(UP, PI + random.span(-0.7, 0.7))
    .normalize();
  const clouds = inventClouds(story, random);
  return {
    id: 'endless',
    seed,
    name: `The ${nameIt()} Sky`,
    sky: {
      cool: COOL.map((colour) => shiftHue(colour, turn)),
      warm: WARM.map((colour) => shiftHue(colour, turn + random.span(-0.12, 0.12))),
      natural: 0,
      stars: random.span(0.8, 1.3),
      seed: 1 + Math.floor(random() * 60),
      tint: tint.toArray(),
      haze: HAZE,
    },
    sun: { style: 'sliced', position: sunAt(toSun), radius: random.span(22000, 36000) * SPREAD, light: lightOf(sunset), ink: sunset },
    start: { position: findStart(first, bodies.slice(1), toSun), lookAt: first.at },
    bodies,
    clouds,
    homes: {}, // everybody finds the world that suits it, see life/homes.js
    main: story.map((world) => world.id),
  };
}
