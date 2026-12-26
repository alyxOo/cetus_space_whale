// How a calf grows up. Its age runs from 0, just born, to 1, when its kind is weaned or leaves its mother. Everything changes softly on the way: its
// size, how far it swims from her, how often it drinks, breathes and plays, what it learns from her, and its voice. The place to change all that.
import { abs, clamp, exp, floor, lerp, max, min } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { SPECIES } from '../../data/species.js';

export const EATS = 0.45; // from this age on it tries to eat by itself
export const ALONE = 0.85; // from here on it swims like a small adult, who neither hides below its mother nor lies on her chest, and has a grown voice
export const WEANED = 0.9; // and does not drink any more

/** at these ages the numbers of its temper hold, in between they change evenly */
const AGES = [0, 0.12, EATS, ALONE, 1];
/**
 * What is different at these ages. 1 is what life/social.js says about its kind, for everything that has a number there
 * near     free water between the two, and apart: so much more, in lengths of the mother
 * stay     how long it keeps to one place
 * flank    how much it prefers her side to all other places
 * thirst   how long it waits until it drinks again, and sip: how long it drinks then
 * air      how long it holds its breath. In the end nearly as long as she does
 * lull     how long it waits until it plays again, and game: how long that lasts
 * dares    how far away from her it goes then
 * copies   how many of her rolls it copies, 0..1
 * eats     how often it opens its mouth when she eats, 0..1
 */
const TEMPER = {
  near: [0.4, 0.8, 1.5, 2.6, 3],
  apart: [0, 0, 0.01, 0.08, 0.2],
  stay: [1.6, 1, 1, 1.2, 1.5],
  flank: [1, 1, 1.5, 5, 12],
  thirst: [0.5, 0.8, 1.5, 3, 4],
  sip: [0.6, 1, 1, 0.8, 0.6],
  air: [0.7, 1, 1.6, 2.3, 2.8],
  lull: [3, 1.3, 0.8, 0.9, 1.8],
  game: [0.7, 1, 1.4, 1.5, 1.2],
  dares: [0.35, 0.8, 1.4, 1.5, 1.2],
  copies: [0.25, 0.6, 1, 1, 0.7],
  eats: [0, 0, 0, 0.9, 1],
};
/** @typedef {Record<keyof typeof TEMPER, number>} Temper */
const NAMES = /** @type {(keyof typeof TEMPER)[]} */ (Object.keys(TEMPER));

/** what holds at this age, written into `out` @returns {Temper} */
export function temperAt(age, out = /** @type {Temper} */ ({})) {
  let i = 0;
  while (i < AGES.length - 2 && age > AGES[i + 1]) i++;
  const share = clamp((age - AGES[i]) / (AGES[i + 1] - AGES[i]));
  for (const name of NAMES) out[name] = lerp(TEMPER[name][i], TEMPER[name][i + 1], share);
  return out;
}

const FULL = 1.5; // childhoods later it has made up for two thirds of what it still lacked when it was grown
/**
 * How long it is, as a share of an adult. It grows fastest right after its birth, and slowly goes on when its childhood is over, at ages above 1.
 * most: how long it will be in the end. Bulls of some kinds grow longer than their mother
 */
export function shareAt(species, age, most = 1) {
  const { young, grown } = SPECIES[species];
  return age > 1 ? lerp(most, grown, exp((1 - age) / FULL)) : lerp(young, grown, 1 - (1 - max(0, age)) ** 1.4);
}
/** Its proportions and its skin follow in a few stages, because each of them needs a new body: 1 is a newborn .. 0 is built like its mother */
export const YOUTH = [1, 0.5, 0];
export const youthAt = (age) => YOUTH[min(floor(age * YOUTH.length), YOUTH.length - 1)];

/** what createAnimal() and createGhost() have to know to make a calf of this age */
export const bodyAt = (species, age) => ({
  age: /** @type {const} */ ('calf'),
  youth: youthAt(age),
  scale: shareAt(species, age) / SPECIES[species].young,
});
/** makes a body that long, whether it is drawn or only a ghost. False if it has been that long before */
export function growTo(body, length) {
  const more = length / body.length;
  if (abs(more - 1) < 1e-6) return false;
  body.length = length;
  body.girth *= more;
  body.depth *= more;
  body.mesh?.scale.setScalar(length / body.spec.length);
  return true;
}

const OLDEST = 0.8; // of the wild ones. Older ones would be on their own before long
/** a wild calf does not grow. It keeps the age that its seed gives it */
export const ageOf = (seed) => createRandom(seed * 53 + 17)() * OLDEST;
