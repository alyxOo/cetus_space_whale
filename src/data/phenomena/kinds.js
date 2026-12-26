// What all landmarks of a kind have in common, wherever they stand. An entry begins with one of these and goes on with what is special about it.
// The kinds that there is only one of stand in the table of their voyage.
import { GROWTH } from '../scale.js';

/** the scale of doors and machines, which have to fit those who come to them */
export const BESIDE_YOU = 2;

/** the great sun behind Cetus and behind every invented sky, see greatSunOf() */
export const GREAT_SUN = {
  id: 'greatSun',
  kind: 'greatSun',
  name: 'The great sun',
  todo: 'It is hollow. Swim in between its slices and sing',
  facts: [
    'No real sun is hollow. The core of ours is about 15 million degrees hot.',
    'Pictures with suns like this one are called outrun, after a racing game from 1986.',
    'The light of the Sun is old. From the core to the surface its energy takes about 170,000 years.',
  ],
};

export const KINDS = {
  galaxy: { kind: 'galaxy', radius: 2400, todo: 'Let the black hole fling you around itself' },
  irregular: { kind: 'irregular', radius: 1700, todo: 'Drift through its loose stars' },
  lens: { kind: 'lens', radius: 1900, todo: 'Line up a far galaxy with the middle until its light closes to a ring' },
  pulsar: {
    kind: 'pulsar',
    radius: 1500,
    todo: 'Ride the push of its beams outward',
    facts: [
      'What is left of a heavy star: more mass than our Sun in a ball about 20 kilometres wide.',
      'Its beams sweep round like those of a lighthouse. Jocelyn Bell Burnell found the first one in 1967.',
      'The fastest one known turns 716 times a second.',
    ],
  },
  supernova: {
    kind: 'supernova',
    radius: 1700,
    todo: 'Swim into the blossom, up to the star in its heart',
    facts: [
      'A star blew up here. Its gas flies outward at thousands of kilometres a second.',
      'Clouds like this carry the oxygen, calcium and iron that planets and whales are made of.',
    ],
  },
  protodisc: {
    kind: 'protodisc',
    radius: 1900,
    todo: 'Glide through the gaps where planets are growing',
    facts: [
      'Planets are born in discs of gas and dust like this one.',
      'The dark gaps may be the tracks of young planets.',
      'In 2014 the ALMA telescopes in Chile saw such rings around the star HL Tauri.',
    ],
  },
  wormhole: {
    kind: 'wormhole',
    scale: BESIDE_YOU,
    radius: 700,
    todo: 'Swim in here and come out far away',
    facts: [
      'A tunnel through space. Einstein and Rosen described such a bridge in 1935.',
      'Nobody has ever seen one. This one is invented, and it works.',
    ],
  },
  auroraField: {
    kind: 'auroraField',
    radius: 1700,
    todo: 'Swim between the curtains and sing, they answer',
    facts: [
      'Auroras glow where fast particles from a star hit thin gas.',
      'Green light comes from oxygen, blue and violet from nitrogen.',
      'A field of them without a planet is invented for this journey.',
    ],
  },
  /** the northern lights of a planet */
  auroraOval: { kind: 'auroraOval', pole: 1, scale: GROWTH, todo: 'Dive through the curtain above the pole' },
  comet: {
    kind: 'comet',
    radius: 900,
    todo: 'Dive into the tail and ride along',
    facts: [
      'A lump of ice and dust, often only a few kilometres wide.',
      'The blue tail is gas and always points away from the sun. The pale one is dust and bends along the way it came.',
      'Real comets only have tails near their sun. Here they keep them, so that you can ride along everywhere.',
    ],
  },
  meteors: {
    kind: 'meteors',
    radius: 1500,
    todo: 'Swim along with the streaks',
    facts: [
      'Most shooting stars are specks of dust, often no larger than a grain of sand.',
      'A shower comes when a world crosses the dust that a comet has left behind.',
    ],
  },
};
