// The landmarks of the voyage through Cetus. Those that really stand in this part of the sky are at their real right ascension and declination.
import { place } from '../constellation.js';
import { grownLandmark, spot } from '../map.js';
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

export const CETUS_LANDMARKS = LANDMARKS.map(grownLandmark);
