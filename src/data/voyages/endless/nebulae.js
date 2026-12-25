// The nebulae of an endless sky: one on each way from world to world of the story, and each of them of another kind.
import { createRandom } from '../../../core/random.js';
import { between } from '../../map.js';
import { NEBULAE, nebula } from '../../nebulae.js';
import { shiftHue } from './hue.js';
import { createNames } from './names.js';

const TINT = 0.12; // so far round the colour wheel, at most, two of the same kind differ. With more nobody would know what they are

/**
 * random: the numbers of the whole sky. As many are drawn as ever, or everything after them would change. What was invented later draws from numbers of its own.
 * names: those of the worlds, which are taken
 * @returns {import('../../nebulae.js').Nebula[]}
 */
export function inventNebulae(story, { seed, random, names }) {
  const own = createRandom(seed * 104729 + 71);
  const nameIt = createNames(own, names);
  const kinds = Object.keys(NEBULAE);
  return story.slice(1).map((next, i) => {
    const hue = random();
    const offset = () => random.span(-900, 900);
    const position = between(story[i].at, next.at, random.span(0.4, 0.6), [offset(), offset(), offset()]);
    const radius = random.span(1700, 2900);
    const stretch = [random.span(0.85, 1.3), random.span(0.7, 1), random.span(0.85, 1.2)];
    const places = [random(), random(), hue];
    const [gas] = kinds.splice(Math.floor(own() * kinds.length), 1);
    const { called, look } = NEBULAE[gas];
    return nebula({
      gas,
      id: `${gas}-${seed}`,
      name: called(nameIt()),
      position,
      radius,
      stretch: look.thin ? stretch.map((long) => 1 + (long - 1) / 3) : stretch, // shells are rounder than lumps
      look: {
        seed: places,
        axis: own.ball().normalize().toArray(),
        ink: look.ink.map((colour) => shiftHue(colour, (hue - 0.5) * TINT)),
      },
    });
  });
}
