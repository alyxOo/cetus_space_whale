// The landmarks between the worlds. Plain data: how they are built stands in world/phenomena/, keyed by `kind`.
//
// position  a Vector3, or `near: bodyId` for things that belong to a planet, or `moving: true` for things that travel
// scale     how many times as large as on the map it is, and as fast. Without it LANDMARK. What belongs to a planet grows like the planets,
//           what lies along an orbit or between two worlds like the ways between them
// radius    how close you must come to have been there, on the map
// todo      what there is to do, one line for the screen
// facts     short and true. Invented places say so
import { v3 } from '../core/math.js';
import { place } from './constellation.js';
import { GROWTH, LANDMARK, SPREAD } from './scale.js';

/** a place on the map */
const spot = (x, y, z) => v3(x, y, z).multiplyScalar(SPREAD);
/** a landmark in its real size */
const grown = ({ scale = LANDMARK, ...entry }) => ({ ...entry, scale, radius: entry.radius * scale });
/** doors and machines have to fit those who come to them */
const BESIDE_YOU = 2;

const GALAXY_FACTS = [
  'A spiral galaxy in Cetus, about 47 million light years away.',
  'In its heart sits a black hole as heavy as about 15 million suns.',
  'In 2022 a detector in the ice of the South Pole reported neutrinos from it.',
];
const LENS_FACTS = [
  'Several hundred galaxies, about 4 billion light years away. Their mass bends the light of everything behind them.',
  'The longest arc is called the Dragon Arc.',
  'In 2025 astronomers reported more than 40 single stars inside it, seen with the James Webb telescope.',
];
const PULSAR_FACTS = [
  'What is left of a heavy star: more mass than our Sun in a ball about 20 kilometres wide.',
  'Its beams sweep round like those of a lighthouse. Jocelyn Bell Burnell found the first one in 1967.',
  'The fastest one known turns 716 times a second.',
];
const COMET_FACTS = [
  'A lump of ice and dust, often only a few kilometres wide.',
  'The blue tail is gas and always points away from the sun. The pale one is dust and bends along the way it came.',
];
const AURORA_FACTS = [
  'Auroras glow where fast particles from a star hit thin gas.',
  'Green light comes from oxygen, blue and violet from nitrogen.',
  'A field of them without a planet is invented for this journey.',
];
const SUPERNOVA_FACTS = [
  'A star blew up here. Its gas flies outward at thousands of kilometres a second.',
  'Clouds like this carry the oxygen, calcium and iron that planets and whales are made of.',
];
const WORMHOLE_FACTS = [
  'A tunnel through space. Einstein and Rosen worked out the idea in 1935.',
  'Nobody has ever seen one. This one is invented, and it works.',
];
const DISC_FACTS = [
  'Planets are born in discs of gas and dust like this one.',
  'The dark gaps are most likely swept clear by young planets.',
  'In 2014 the ALMA telescopes in Chile saw such rings around the star HL Tauri.',
];
const METEOR_FACTS = [
  'Most shooting stars are grains no larger than a grain of sand.',
  'A shower comes when a world crosses the dust that a comet has left behind.',
];

const CETUS = [
  {
    id: 'm77',
    kind: 'galaxy',
    name: 'Messier 77',
    position: place(40.67, -0.01, -9500),
    radius: 2400,
    todo: 'Let the black hole fling you around itself',
    facts: GALAXY_FACTS,
  },
  {
    id: 'abell370',
    kind: 'lens',
    name: 'Abell 370',
    position: place(39.97, -1.58, 13200),
    radius: 1900,
    todo: 'Line up a far galaxy with the middle until its light closes to a ring',
    facts: LENS_FACTS,
  },
  {
    id: 'earendel',
    kind: 'earendel',
    name: 'Earendel',
    position: place(24.35, -8.45, 8400),
    radius: 900,
    todo: 'Warm yourself at the oldest light on this map',
    facts: [
      'The farthest single star seen so far. Hubble found it in 2022.',
      'Its light has travelled for 12.9 billion years.',
      'The name is Old English for morning star. Some astronomers think it may be a small star cluster.',
    ],
  },
  {
    id: 'ic1613',
    kind: 'irregular',
    name: 'IC 1613',
    position: place(16.2, 2.13, 2600),
    radius: 1700,
    todo: 'Drift through its loose stars',
    facts: [
      'A small galaxy without spiral arms, about 2.4 million light years away.',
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
    moving: true,
    scale: SPREAD,
    radius: 700,
    todo: 'Swim into the stream of sparks and let it carry you',
    facts: [
      'Mira loses gas while it races through space at 130 kilometres a second.',
      'The gas forms a tail 13 light years long. A space telescope found it in ultraviolet light in 2007.',
    ],
  },
  {
    id: 'visitor',
    kind: 'pulsar',
    name: 'The Visitor, a pulsar',
    position: spot(30500, -6500, -14500),
    radius: 1500,
    todo: 'Ride the push of its beams outward',
    facts: [...PULSAR_FACTS, 'This one is a guest on the map. No pulsar is known at this place.'],
  },
  {
    id: 'comet',
    kind: 'comet',
    name: 'The wandering comet',
    moving: true,
    radius: 900,
    path: [
      [16000, 5200, 15500],
      [27000, 2500, 11000],
      [26000, -3500, -2500],
      [12000, -5200, -9000],
      [-3500, -1500, -9000],
      [-9000, 5600, 2500],
      [-9500, 7600, 13500],
      [-1500, 9200, 23500],
      [8500, 7600, 24500],
    ].map((p) => spot(...p).toArray()),
    todo: 'Dive into the tail and ride along',
    facts: COMET_FACTS,
  },
  {
    id: 'aurora',
    kind: 'auroraField',
    name: 'The curtains',
    position: spot(-12200, -8200, 16800),
    radius: 1700,
    todo: 'Swim between the curtains and sing, they answer',
    facts: AURORA_FACTS,
  },
  {
    id: 'flower',
    kind: 'supernova',
    name: 'The flower of a star',
    position: spot(29800, 9200, -4200),
    radius: 1700,
    todo: 'Swim into the blossom, up to the star in its heart',
    facts: [...SUPERNOVA_FACTS, 'This cloud is invented, but there are many like it.'],
  },
  {
    id: 'wormhole',
    kind: 'wormhole',
    name: 'The wormhole',
    position: spot(6900, -8600, -8200),
    exit: spot(-15600, 6800, 24600),
    scale: BESIDE_YOU,
    radius: 700,
    todo: 'Swim in here and come out far away',
    facts: WORMHOLE_FACTS,
  },
  {
    id: 'nursery',
    kind: 'protodisc',
    name: 'The nursery',
    position: spot(-6400, 8200, -17200),
    radius: 1900,
    todo: 'Glide through the gaps where planets are growing',
    facts: DISC_FACTS,
  },
  {
    id: 'meteors',
    kind: 'meteors',
    name: 'A meteor shower',
    moving: true,
    radius: 1500,
    todo: 'Swim along with the streaks',
    facts: METEOR_FACTS,
  },
];

const SOLAR = [
  {
    id: 'belt',
    kind: 'belt',
    name: 'The asteroid belt',
    from: 'mars',
    to: 'jupiter',
    moving: true,
    scale: SPREAD,
    radius: 1200,
    todo: 'Slalom between the rocks',
    facts: [
      'Most asteroids circle the Sun between Mars and Jupiter.',
      'All of them together weigh far less than our Moon.',
      'In reality they are about a million kilometres apart. Spacecraft fly through without trouble.',
    ],
  },
  {
    id: 'halley',
    kind: 'comet',
    name: "Halley's Comet",
    moving: true,
    radius: 900,
    path: [
      [9000, 1500, 5000],
      [11500, 3200, -7500],
      [1500, 5200, -14500],
      [-14500, 7200, -17500],
      [-31500, 9500, -12500],
      [-39500, 10800, 3500],
      [-30500, 8600, 17500],
      [-13500, 4600, 18500],
      [2000, 1800, 13500],
    ].map((p) => spot(...p).toArray()),
    todo: 'Dive into the tail and ride along',
    facts: ['It comes back every 75 to 79 years. The next time is 2061.', ...COMET_FACTS],
  },
  {
    id: 'solarWind',
    kind: 'solarWind',
    name: 'The solar wind',
    moving: true,
    scale: SPREAD,
    radius: 900,
    todo: 'Turn your back to the Sun and let it push you',
    facts: [
      'The Sun blows a stream of particles into space, 300 to 800 kilometres a second fast.',
      'Because the Sun turns, the streams wind up like the water of a lawn sprinkler.',
    ],
  },
  {
    id: 'ioTorus',
    kind: 'ioTorus',
    name: "Io's ring of plasma",
    near: 'jupiter',
    moon: 'io',
    moving: true,
    scale: GROWTH,
    radius: 700,
    todo: 'Follow the glowing ring around Jupiter',
    facts: [
      "The volcanoes of Io throw out about a ton of matter every second. Jupiter's magnetic field spins it into a glowing ring.",
      'The ring glows mostly in ultraviolet light. Here you can see it.',
    ],
  },
  {
    id: 'earthAurora',
    kind: 'auroraOval',
    name: 'The northern lights',
    near: 'earth',
    pole: 1,
    scale: GROWTH,
    radius: 500,
    todo: 'Dive through the curtain above the pole',
    facts: [
      'Particles from the Sun follow the magnetic field down to the poles and make the air glow.',
      'Green light comes from oxygen about 100 kilometres up, violet from nitrogen.',
    ],
  },
  {
    id: 'jupiterAurora',
    kind: 'auroraOval',
    name: "Jupiter's northern lights",
    near: 'jupiter',
    pole: 1,
    scale: GROWTH,
    radius: 900,
    todo: 'Dive through the curtain above the pole',
    facts: [
      'The strongest auroras of the solar system, and they never stop.',
      'Much of their power comes from Io and from the fast spin of the planet. They shine in ultraviolet and X-rays.',
    ],
  },
  {
    id: 'hexagon',
    kind: 'hexagon',
    name: "Saturn's hexagon",
    near: 'saturn',
    pole: 1,
    scale: GROWTH,
    radius: 900,
    todo: 'Look down on the six-sided storm',
    facts: [
      'A jet stream with six sides runs around the north pole of Saturn.',
      'Each side is longer than the Earth is wide. The pictures of the Voyager probes showed it first.',
    ],
  },
  {
    id: 'voyager',
    kind: 'voyager',
    name: 'Voyager 1',
    position: spot(-24500, 28500, 32500),
    scale: BESIDE_YOU,
    radius: 220,
    todo: 'Listen to its golden record. A humpback whale sings on it',
    facts: [
      'Launched in 1977, and nothing made by people is farther away.',
      'It carries a golden record with sounds of the Earth. The song of humpback whales is one of them.',
      'Its radio signals need about a day to reach us.',
    ],
  },
  {
    id: 'heliopause',
    kind: 'heliopause',
    name: 'The edge of the solar wind',
    moving: true,
    scale: SPREAD,
    radius: 1600,
    todo: 'Touch the skin of the bubble',
    facts: [
      'Here the solar wind meets the gas between the stars. The Sun blows a bubble around all its planets.',
      'Voyager 1 crossed the edge on 25 August 2012, Voyager 2 in November 2018.',
    ],
  },
  {
    id: 'solarMeteors',
    kind: 'meteors',
    name: 'A meteor shower',
    moving: true,
    radius: 1500,
    todo: 'Swim along with the streaks',
    facts: METEOR_FACTS,
  },
];

/** what a generated sky can hold. world/phenomena.js picks some of these by the seed and finds places for them */
export const VISITORS = [
  {
    kind: 'galaxy',
    name: 'A spiral galaxy',
    radius: 2400,
    todo: 'Let the black hole fling you around itself',
    facts: [
      'Most large galaxies have a giant black hole in their heart.',
      'Gas that falls toward it gets so hot that it outshines all the stars.',
    ],
  },
  {
    kind: 'lens',
    name: 'A gravitational lens',
    radius: 1900,
    todo: 'Line up a far galaxy with the middle until its light closes to a ring',
    facts: [
      'Mass bends light. A heavy cluster works like a lens as large as itself.',
      'When everything stands in one line, a far galaxy appears as a ring.',
    ],
  },
  { kind: 'pulsar', name: 'A pulsar', radius: 1500, todo: 'Ride the push of its beams outward', facts: PULSAR_FACTS },
  {
    kind: 'supernova',
    name: 'A supernova remnant',
    radius: 1700,
    todo: 'Swim into the blossom, up to the star in its heart',
    facts: SUPERNOVA_FACTS,
  },
  {
    kind: 'auroraField',
    name: 'A field of curtains',
    radius: 1700,
    todo: 'Swim between the curtains and sing, they answer',
    facts: AURORA_FACTS,
  },
  {
    kind: 'protodisc',
    name: 'A disc of newborn planets',
    radius: 1900,
    todo: 'Glide through the gaps where planets are growing',
    facts: DISC_FACTS,
  },
  {
    kind: 'irregular',
    name: 'A dwarf galaxy',
    radius: 1700,
    todo: 'Drift through its loose stars',
    facts: ['Dwarf galaxies are the most common kind of galaxy.', 'Large galaxies grow by swallowing them.'],
  },
  {
    kind: 'wormhole',
    name: 'A wormhole',
    scale: BESIDE_YOU,
    radius: 700,
    todo: 'Swim in here and come out far away',
    facts: WORMHOLE_FACTS,
  },
].map(grown);
/** always there in a generated sky, wherever it is */
export const COMPANIONS = [
  {
    id: 'comet',
    kind: 'comet',
    name: 'A wandering comet',
    moving: true,
    radius: 900,
    todo: 'Dive into the tail and ride along',
    facts: COMET_FACTS,
  },
  {
    id: 'meteors',
    kind: 'meteors',
    name: 'A meteor shower',
    moving: true,
    radius: 1500,
    todo: 'Swim along with the streaks',
    facts: METEOR_FACTS,
  },
].map(grown);

export const PHENOMENA = { cetus: CETUS.map(grown), solar: SOLAR.map(grown) };
