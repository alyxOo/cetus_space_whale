// The kinds of nebulae, after the real ones: what each of them is made of, what there is to do in it, and what is true about it.
// One formula draws them all, see render/gas.js. What makes a kind what it is are the numbers in its `look`, so another kind is one more entry in
// this table.
import { grownLandmark } from './map.js';
import { GROWTH } from './scale.js';

/**
 * What the gas of a kind looks like. Places and lengths count from the middle of the nebula, in its radius. A noise is a number that changes
 * softly from place to place, around 0 and rarely beyond 0.3. There are four of them, always in this order: the coarse one, the fine one, the
 * finest one, and one of middling size.
 *
 * @typedef {object} Look
 * @property {number[]} grain how fine the coarse, the fine and the finest noise are. The middling one belongs to the fine one
 * @property {number[]} seed x, y, z in the noise. Another place there is another nebula of the same kind
 * @property {number} [rays] 0: lumps. 1: the coarse noise is the same all along each ray from the heart, and makes columns. 2: all of them are
 * @property {number} [comb] 0: lumps, toward 1: strands along the axis
 * @property {number[]} [axis] x, y, z
 * @property {number[]} [heart] x, y, z of the star that lights it. How far something is counts from here
 * @property {number[]} [waist] an hourglass around the axis instead of a ball: the radius of its waist, squared, and how fast it opens. The wall
 *   is at 1 then
 * @property {number} [wobble] how far the coarse noise dents everything
 * @property {number} [thin] the first shell is so thin that a step has to look where it crosses it. 1: the less, the more it runs along it, for soft gas,
 *   in which one would see a circle otherwise. 1000: always, for threads and skins
 * @property {number[][]} shells two of them: how far from the heart, how thick, how bright. One at 0 is no shell but a ball
 * @property {Weave} weave the pattern of the gas
 * @property {Hollows} [hollows] two empty places beside each other, as the eyes of a skull
 * @property {Dust} [dust] dark, and in the way of everything behind it
 * @property {string[]} ink three colours for the gas. The third one is also that of the dust
 * @property {number[]} hue which of them it is, 0 to 1: a number, and how much the distance, the coarse and the middling noise add to it
 * @property {number[]} light everywhere, how much more at the heart, and how fast that fades
 *
 * @typedef {object} Weave
 * @property {number} full how much gas there is where all noises are 0
 * @property {number[]} lumps what each of the noises adds
 * @property {number} [plain] 1, or how much of that is left between the threads
 * @property {number[]} [threads] thin lines where a noise is 0: how fine and how strong those of the coarse one are, and those of the fine one
 * @property {number} opaque how much it hides
 *
 * @typedef {object} Hollows they lie to the right and to the left of the heart and go all the way through, so they are only seen as such from one side and from
 *   the one opposite
 * @property {number[]} toward x, y, z of that side
 * @property {number} wide half of how wide each of them is
 * @property {number} high and half of how high
 *
 * @typedef {object} Dust there is some where the sum is above 0, and from 1 / sharp on it is as thick as it gets
 * @property {number} from the sum begins with this
 * @property {number} grows and gets so much for the distance from the heart
 * @property {number[]} lumps and so much for each of the noises
 * @property {number} reach so far from the middle it ends
 * @property {number} sharp how hard its edge is
 * @property {number} opaque
 * @property {number} skin how bright it is itself
 * @property {string} rim the colour of its edge
 * @property {number} burns how bright that is
 * @property {boolean} [isBehind] its edge is lit from behind and only seen where you can look past it. Otherwise the heart lights it
 */

/**
 * called: what one of them is called in an endless sky. stars: x, y, z and how large they shine, in its radius. sparks: two colours for the sparks
 * around you
 * @type {Record<string, { called: (name: string) => string, todo: string, facts: string[], stars?: number[][], sparks: string[], look: Look }>}
 */
export const NEBULAE = {
  /** hydrogen that glows, with columns of dust, as in the Eagle Nebula */
  pillars: {
    called: (name) => `The Pillars of ${name}`,
    todo: 'Swim between the pillars, their edges burn',
    facts: [
      'Hot young stars make this gas glow. Most of it is hydrogen, which shines red.',
      'The pillars are dust that the light of these stars has not worn away yet. New stars are born inside them.',
      'The most famous ones stand in the Eagle Nebula. One of them is about four light-years long.',
    ],
    stars: [
      [0.05, 0.42, 0, 0.2],
      [0.13, 0.48, 0.05, 0.12],
      [-0.04, 0.39, -0.07, 0.13],
      [0.02, 0.51, 0.08, 0.09],
    ],
    sparks: ['#ffb070', '#ff4f90'],
    look: {
      heart: [0.05, 0.42, 0],
      seed: [0.1, 0.4, 0.7],
      rays: 1,
      grain: [0.55, 0.9, 4.5],
      wobble: 0.4,
      shells: [
        [0, 0.2, 1.3],
        [0.68, 0.24, 2],
      ],
      weave: { full: 0.2, lumps: [0, 0.6, 0.5, 3.2], opaque: 1.3 },
      dust: {
        ...{ from: -0.4, grows: 0.31, lumps: [1, 0.08, 0.02, 0.25], reach: 0.78, sharp: 28 },
        ...{ opaque: 40, skin: 0.35, rim: '#ff8a50', burns: 6 },
      },
      ink: ['#20d0ff', '#ff2f74', '#a80c30'],
      hue: [-0.2, 1, 0, 0.8],
      light: [0.25, 2.2, 7],
    },
  },
  /** fine dust in the light of a few bright stars, as around the Pleiades */
  silk: {
    called: (name) => `The ${name} Silk`,
    todo: 'Glide along the strands from star to star',
    facts: [
      'This dust does not glow by itself. It throws back the light of the stars in it.',
      'It is blue for the same reason as the sky on Earth: fine dust scatters blue light better than red.',
      'The Pleiades wear such a veil. They only happen to pass through that cloud.',
    ],
    stars: [
      [0, 0, 0, 0.2],
      [0.24, 0.1, -0.08, 0.17],
      [-0.2, 0.06, 0.16, 0.16],
      [0.1, -0.24, 0.12, 0.14],
      [-0.3, -0.14, -0.1, 0.15],
      [0.3, 0.26, 0.14, 0.12],
      [0.36, 0.2, 0.18, 0.1],
    ],
    sparks: ['#dcecff', '#5a9cff'],
    look: {
      axis: [0.75, 0.5, 0.35],
      comb: 0.94,
      seed: [0.3, 0.9, 0.2],
      grain: [0.7, 2, 7],
      wobble: 1.1,
      thin: 1,
      shells: [
        [0.45, 0.09, 2.2],
        [0, 0.3, 0.5],
      ],
      weave: { full: 0.35, lumps: [0.3, 0.7, 0.6, 1.8], plain: 0.12, threads: [9, 1.3, 9, 1.4], opaque: 0.5 },
      ink: ['#d8ecff', '#3f8cff', '#1a2ad0'],
      hue: [0, 0.95, 0, 0.5],
      light: [0.5, 1.8, 7],
    },
  },
  /** so much dust that no light gets through, as in Barnard 68 and the Horsehead */
  dark: {
    called: (name) => `The Shadow of ${name}`,
    todo: 'Dive into the dark, whatever glows is at its most beautiful there',
    facts: [
      'Dust so thick that no star shines through it. Barnard 68 is such a cloud, about half a light-year wide.',
      'It is one of the coldest places there are, about 257 degrees below zero.',
      'In about 200,000 years Barnard 68 will fall together and become a star.',
    ],
    sparks: ['#40ffd0', '#3868ff'],
    look: {
      seed: [0.62, 0.13, 0.35],
      grain: [0.4, 1.2, 5],
      shells: [
        [0, 0.62, 0.35],
        [0.9, 1, 0],
      ],
      weave: { full: 0.35, lumps: [0.9, 0.3, 0.2, 1.2], opaque: 0.4 },
      dust: {
        ...{ from: 0.33, grows: -0.72, lumps: [1.6, 0.08, 0.04, 0.45], reach: 0.86, sharp: 22 },
        ...{ opaque: 44, skin: 5, rim: '#ff9a58', burns: 7, isBehind: true },
      },
      ink: ['#ff4a28', '#b01838', '#241060'],
      hue: [0.1, 0.8, 0, 0.5],
      light: [0.2, 0, 0],
    },
  },
  /** the shells that a dying star has thrown off, as in the Ring and the Helix */
  rings: {
    called: (name) => `The Eye of ${name}`,
    todo: 'Swim through both shells to the small star in the middle',
    facts: [
      'An old star has blown off its shells. What is left of it, small, white and very hot, makes them glow.',
      'It is called a planetary nebula, but it has nothing to do with planets. It only looked like one through a small telescope.',
      'Our Sun will end like this in a few billion years.',
    ],
    stars: [[0, 0, 0, 0.13]],
    sparks: ['#80ffd0', '#ff5070'],
    look: {
      seed: [0.2, 0.5, 0.9],
      rays: 1.7,
      grain: [0.6, 2, 6],
      wobble: 0.16,
      thin: 1,
      shells: [
        [0.5, 0.05, 2.6],
        [0.78, 0.06, 0.9],
      ],
      weave: { full: 0.42, lumps: [1.8, 0.35, 0.25, 0.8], opaque: 1 },
      ink: ['#0898e0', '#50ffb0', '#ff2048'],
      hue: [-1.35, 3.2, 0.5, 0.2],
      light: [0.4, 1, 6],
    },
  },
  /** what is left of a supernova after thousands of years, as in the Veil */
  web: {
    called: (name) => `The Web of ${name}`,
    todo: 'Follow a thread, sparks run along it',
    facts: [
      'A star blew up here thousands of years ago, and its shell still flies outward.',
      'That shell is extremely thin. You only see it where you look along it, and that makes the threads.',
      'The Veil Nebula is such a shell, about 130 light-years wide. William Herschel found it in 1784.',
    ],
    sparks: ['#ffd8a0', '#50d8ff'],
    look: {
      seed: [0.5, 0.1, 0.8],
      rays: 2,
      grain: [0.6, 1.1, 4],
      wobble: 0.5,
      thin: 1000,
      shells: [
        [0.7, 0.035, 2.6],
        [0, 0.6, 0.02],
      ],
      weave: { full: 0.45, lumps: [0, 0.6, 0.8, 2.4], plain: 0.02, threads: [34, 2.6, 22, 2.2], opaque: 0.4 },
      ink: ['#ff2040', '#ffb060', '#20c8ff'],
      hue: [0.5, 0, 13, 0.9],
      light: [1, 0, 0],
    },
  },
  /** a dying star that blows to two sides, as the Butterfly Nebula does */
  hourglass: {
    called: (name) => `The ${name} Hourglass`,
    todo: 'Swim through the waist from one bell into the other',
    facts: [
      'A dying star blows its gas away to two sides, because a ring of dust lies round its waist.',
      'The Butterfly Nebula has such wings. Its star is more than 200,000 degrees hot.',
      'At the tips of its wings the gas is more than 600 kilometres a second fast.',
    ],
    stars: [[0, 0, 0, 0.17]],
    sparks: ['#ffe0a0', '#ff8030'],
    look: {
      axis: [0.35, 0.9, 0.2],
      waist: [0.014, 0.42],
      seed: [0.4, 0.2, 0.6],
      rays: 2,
      grain: [0.7, 1.4, 5],
      wobble: 0.45,
      thin: 1000,
      shells: [
        [1, 0.09, 3.6],
        [0.3, 0.45, 0.45],
      ],
      weave: { full: 0.34, lumps: [1.8, 0.4, 0.3, 1.6], opaque: 1 },
      dust: {
        ...{ from: -0.75, grows: 0.36, lumps: [0.6, 0.04, 0, 0.5], reach: 0.2, sharp: 14 },
        ...{ opaque: 30, skin: 0.6, rim: '#ff5a28', burns: 1.6 },
      },
      ink: ['#ffe2a0', '#ff6a1c', '#a81890'],
      hue: [-0.5, 0.75, 1.4, 0.8],
      light: [0.3, 2.4, 8],
    },
  },
  /** what the wind of one hot star has blown up, as the Bubble Nebula */
  bubble: {
    called: (name) => `The ${name} Bubble`,
    todo: 'Swim through the skin, it does not burst',
    facts: [
      'The wind of a single hot star has blown this bubble into the gas around it.',
      'The Bubble Nebula in Cassiopeia is about seven light-years wide, and its star is as heavy as 45 Suns.',
      'The wind of that star is more than six million kilometres an hour fast.',
    ],
    stars: [[0.24, 0.2, 0.12, 0.17]],
    sparks: ['#a0f0ff', '#ff90d8'],
    look: {
      seed: [0.7, 0.3, 0.1],
      rays: 2,
      grain: [0.35, 0.9, 5],
      wobble: 0.14,
      thin: 1000,
      shells: [
        [0.7, 0.012, 6],
        [0.86, 0.05, 0.25],
      ],
      weave: { full: 0.42, lumps: [1.4, 0.2, 0.2, 1], opaque: 0.35 },
      ink: ['#70f0ff', '#4878ff', '#ff58c8'],
      hue: [0.35, 0, 2.2, 1.4],
      light: [0.7, 0, 0],
    },
  },
};

/**
 * One nebula of a sky. It is a landmark like the others, and the picture marches through it as well
 * @typedef {import('./phenomena.js').Landmark & { gas: string, look: Look, stretch: number[], position: import('three').Vector3 }} Nebula
 */
/**
 * a nebula in its real size
 * @param {{ gas: string, id: string, name: string, position: import('three').Vector3, radius: number, stretch?: number[], look?: Partial<Look>,
 *   facts?: string[], todo?: string }} entry gas: its kind. stretch: how much longer it is along x, y and z. look, facts, todo: what is different
 * from others of its kind
 * @returns {Nebula}
 */
export function nebula({ gas, look, stretch = [1, 1, 1], ...own }) {
  const { todo, facts, look: usual } = NEBULAE[gas];
  const whole = grownLandmark({ kind: 'nebula', scale: GROWTH, todo, facts, ...own });
  return /** @type {Nebula} */ ({ ...whole, gas, stretch, look: { ...usual, ...look } });
}
