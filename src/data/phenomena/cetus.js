// The landmarks of the voyage through Cetus. Those that really stand in this part of the sky are at their real right ascension and declination.
import { place, STARS } from '../constellation.js';
import { between, grownLandmark, spot } from '../map.js';
import { NEBULAE, nebula } from '../nebulae.js';
import { SPREAD } from '../scale.js';
import { KINDS } from './kinds.js';

/** @type {import('../phenomena.js').Landmark[]} */
const LANDMARKS = [
  {
    ...KINDS.galaxy,
    id: 'm77',
    name: 'Messier 77',
    position: place(40.67, -0.01, -9500),
    facts: [
      'A spiral galaxy in Cetus, about 35 million light-years away.',
      'In its heart sits a black hole about as heavy as ten million suns.',
      'In 2022 a detector in the ice of the South Pole reported neutrinos from it.',
    ],
  },
  {
    ...KINDS.lens,
    id: 'abell370',
    name: 'Abell 370',
    position: place(39.97, -1.58, 13200),
    facts: [
      'Several hundred galaxies, about 4 billion light-years away. Their mass bends the light of everything behind them.',
      'The longest arc is called the Dragon Arc.',
      'In 2025 astronomers reported more than 40 single stars inside it, seen with the James Webb telescope.',
    ],
  },
  {
    id: 'earendel',
    kind: 'earendel',
    name: 'Earendel',
    position: place(24.35, -8.45, 8400),
    radius: 900,
    todo: 'Warm yourself at the oldest light on this map',
    facts: [
      'Perhaps the farthest single star seen so far. Hubble found it in 2022.',
      'Its light has travelled for 12.9 billion years.',
      'The name is Old English for morning star. Some astronomers think it may be a small star cluster.',
    ],
  },
  {
    ...KINDS.irregular,
    id: 'ic1613',
    name: 'IC 1613',
    position: place(16.2, 2.13, 2600),
    facts: [
      'A small galaxy without spiral arms, about 2.4 million light-years away.',
      'Max Wolf found it in Heidelberg in 1906.',
      'It holds hardly any dust, so its stars are easy to see one by one.',
    ],
  },
  {
    id: 'miraTail',
    kind: 'miraTail',
    name: "Mira's tail",
    from: 'mira',
    to: 'kaffaljidhma',
    scale: SPREAD,
    radius: 700,
    todo: 'Swim into the stream of sparks and let it carry you',
    facts: [
      'Mira loses gas while it races through space at 130 kilometres a second.',
      'The gas forms a tail 13 light-years long. A space telescope found it in ultraviolet light in 2007.',
    ],
  },
  {
    ...KINDS.pulsar,
    id: 'visitor', // logbooks know it by this name, from the days when an invented one stood close to here
    name: 'The pulsar J0030',
    position: place(7.61, 4.86, -6500),
    facts: [
      ...KINDS.pulsar.facts,
      'This one is about 1,100 light-years away, just across the border to the constellation of the Fishes.',
      'It turns 205 times a second. Here it is much slower, so that you can see it.',
    ],
  },
  {
    ...KINDS.comet,
    id: 'comet',
    name: 'The wandering comet',
    path: [
      spot(16000, 5200, 15500),
      spot(27000, 2500, 11000),
      spot(26000, -3500, -2500),
      spot(12000, -5200, -9000),
      spot(-3500, -1500, -9000),
      spot(-9000, 5600, 2500),
      spot(-9500, 7600, 13500),
      spot(-1500, 9200, 23500),
      spot(8500, 7600, 24500),
    ].map((p) => p.toArray()),
  },
  { ...KINDS.auroraField, id: 'aurora', name: 'The curtains', position: spot(-12200, -8200, 16800) },
  {
    ...KINDS.supernova,
    id: 'flower',
    name: 'The flower of a star',
    position: spot(29800, 9200, -4200),
    facts: [...KINDS.supernova.facts, 'This cloud is invented, but there are many like it.'],
  },
  {
    ...KINDS.wormhole,
    id: 'wormhole',
    name: 'The wormhole',
    position: spot(6900, -8600, -8200),
    exit: spot(-15600, 6800, 24600),
  },
  { ...KINDS.protodisc, id: 'nursery', name: 'The nursery', position: spot(-6400, 8200, -17200) },
  { ...KINDS.meteors, id: 'meteors', name: 'A meteor shower' },
];

const { diphda, tauCeti, batenKaitos, mira, kaffaljidhma, menkar } = STARS;
/** those of the way to the finale lie beside that way or right on it. The first one is what you see behind the title, to the left of the sun */
const INVENTED = [
  {
    gas: 'silk',
    id: 'silk',
    name: 'The blue silk',
    position: between(diphda.at, tauCeti.at, 0.31, [0, 1500, 2300]),
    radius: 3100,
    stretch: [1.1, 0.9, 1],
  },
  {
    gas: 'pillars',
    id: 'pillars',
    name: 'The burning pillars',
    position: between(diphda.at, tauCeti.at, 0.7, [300, -300, 500]),
    radius: 2900,
  },
  {
    gas: 'dark',
    id: 'blackWhale',
    name: 'The black whale',
    position: between(tauCeti.at, batenKaitos.at, 0.47, [-700, 200, 0]),
    radius: 2300,
    stretch: [1.55, 0.85, 1],
  },
  {
    gas: 'hourglass',
    id: 'hourglass',
    name: 'The hourglass',
    position: between(mira.at, kaffaljidhma.at, 0.52, [1100, -400, 500]),
    radius: 2700,
    facts: [...NEBULAE.hourglass.facts, 'One day Mira, right beside it, will throw off its gas as well.'],
  },
  {
    gas: 'bubble',
    id: 'bubble',
    name: 'The great bubble',
    position: between(kaffaljidhma.at, menkar.at, 0.4, [-900, 300, 1300]),
    radius: 2200,
  },
  {
    gas: 'dark',
    id: 'inkCloud',
    name: 'The ink cloud',
    position: place(37.6, -7.9, 2700), // on the way from Epsilon Ceti to Mira
    radius: 2200,
    stretch: [0.9, 1.15, 0.9],
    look: { seed: [0.21, 0.66, 0.08] },
  },
].map((entry) =>
  nebula({ ...entry, facts: [...(entry.facts ?? NEBULAE[entry.gas].facts), 'This cloud is invented, but there are many like it.'] }),
);

/** and these two really stand in the Whale */
const REAL = [
  nebula({
    gas: 'web',
    id: 'cetusArc',
    name: 'The Cetus Arc',
    position: place(28.6, -5.2, -400), // the loop runs right through the figure. Here stands a piece of it
    radius: 2800,
    facts: [
      'A giant loop that was found with radio telescopes. It is 92 degrees wide, and a part of it runs through the Whale.',
      'It is probably the shell of a very old supernova, only about 300 light-years away.',
      'Here and there its gas glows in faint threads, as in the Veil Nebula. Such a shell is so thin that you only see it where you look along it.',
    ],
  }),
  nebula({
    gas: 'rings',
    id: 'skull',
    name: 'The Skull Nebula',
    position: place(11.76, -11.87, 3000), // so high that it is seen behind the title too, at the right
    radius: 2900,
    stretch: [1, 1.12, 0.94],
    // two dark hollows gave it its name. They look toward Diphda, from where one sees it first
    look: { seed: [0.228, 0.851, 0.37], hollows: { toward: [0.24, -0.2, 0.95], wide: 0.145, high: 0.155 } },
    facts: [
      'The shells of a dying star, about 1,600 light-years away. In catalogues it is called NGC 246.',
      'Three stars belong together in its heart. No nebula of this kind was known to have so many before.',
      'The red light in it comes from hydrogen, the pale blue one from oxygen.',
      'Two dark hollows beside its star look like the eyes of a skull. William Herschel found it in 1785.',
    ],
  }),
];

/** The nebulae come last, because how the others look depends on their numbers in this list @type {import('../phenomena.js').Landmark[]} */
export const CETUS_LANDMARKS = [...LANDMARKS.map(grownLandmark), ...INVENTED, ...REAL];
