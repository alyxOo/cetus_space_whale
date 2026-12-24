// The landmarks of the voyage through the solar system. All of them are real.
import { grownLandmark, spot } from '../map.js';
import { GROWTH, SPREAD } from '../scale.js';
import { BESIDE_YOU, KINDS } from './kinds.js';

/** @type {import('../phenomena.js').Landmark[]} */
const LANDMARKS = [
  {
    id: 'belt',
    kind: 'belt',
    name: 'The asteroid belt',
    from: 'mars',
    to: 'jupiter',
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
    ...KINDS.comet,
    id: 'halley',
    name: "Halley's Comet",
    path: [
      spot(9000, 1500, 5000),
      spot(11500, 3200, -7500),
      spot(1500, 5200, -14500),
      spot(-14500, 7200, -17500),
      spot(-31500, 9500, -12500),
      spot(-39500, 10800, 3500),
      spot(-30500, 8600, 17500),
      spot(-13500, 4600, 18500),
      spot(2000, 1800, 13500),
    ].map((p) => p.toArray()),
    facts: ['It comes back every 75 to 79 years. The next time is 2061.', ...KINDS.comet.facts],
  },
  {
    id: 'solarWind',
    kind: 'solarWind',
    name: 'The solar wind',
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
    scale: GROWTH,
    radius: 700,
    todo: 'Follow the glowing ring around Jupiter',
    facts: [
      "The volcanoes of Io throw out about a ton of matter every second. Jupiter's magnetic field spins it into a glowing ring.",
      'The ring glows mostly in ultraviolet light. Here you can see it.',
    ],
  },
  {
    ...KINDS.auroraOval,
    id: 'earthAurora',
    name: 'The northern lights',
    near: 'earth',
    radius: 500,
    facts: [
      'Particles from the Sun follow the magnetic field down to the poles and make the air glow.',
      'Green light comes from oxygen about 100 kilometres up, violet from nitrogen.',
    ],
  },
  {
    ...KINDS.auroraOval,
    id: 'jupiterAurora',
    name: "Jupiter's northern lights",
    near: 'jupiter',
    radius: 900,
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
    scale: SPREAD,
    radius: 1600,
    todo: 'Touch the skin of the bubble',
    facts: [
      'Here the solar wind meets the gas between the stars. The Sun blows a bubble around all its planets.',
      'Voyager 1 crossed the edge on 25 August 2012, Voyager 2 in November 2018.',
    ],
  },
  { ...KINDS.meteors, id: 'solarMeteors', name: 'A meteor shower' },
];

export const SOLAR_LANDMARKS = LANDMARKS.map(grownLandmark);
