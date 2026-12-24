// The animals you can meet, talk to and later swim as. Shape, skin, voice and social life live in their own modules
// (life/anatomy, life/skins, audio/voices, life/social), all of them keyed by the same ids.
//
// length    nose to tail in units (1 unit = 1 fathom = 1.83 m). Small animals are drawn a little larger than life, so that you can see them
// view      how far the camera stays back, 1 is the humpback
// swim      speed, turn and stroke compared with the humpback
// feeding   lunge: gulps a swarm, then strains the water through the baleen. filter: swims through with the mouth open.
//           snap: catches single animals. suction: sucks them in
// voice     larynx: baleen whales sing with the larynx, mouth and blowholes closed, so they cannot sing and feed at once.
//           nose: toothed whales make sound below the blowhole, so they can click while they feed. none: fish have no voice
// blowholes baleen whales have two, toothed whales one, fish none
export const SPECIES = {
  humpback: {
    name: 'Humpback whale',
    kind: 'mammal',
    length: 12.6,
    view: 1,
    swim: { speed: 1, turn: 1, stroke: 1 },
    feeding: 'lunge',
    voice: 'larynx',
    blowholes: 2,
  },
  bluewhale: {
    name: 'Blue whale',
    kind: 'mammal',
    length: 21,
    view: 1.55,
    swim: { speed: 1.1, turn: 0.62, stroke: 0.6 },
    feeding: 'lunge',
    voice: 'larynx',
    blowholes: 2,
  },
  spermwhale: {
    name: 'Sperm whale',
    kind: 'mammal',
    length: 14,
    view: 1.1,
    swim: { speed: 0.95, turn: 0.78, stroke: 0.75 },
    feeding: 'suction',
    voice: 'nose',
    blowholes: 1,
  },
  orca: {
    name: 'Orca',
    kind: 'mammal',
    length: 7.6,
    view: 0.68,
    swim: { speed: 1.2, turn: 1.3, stroke: 1.35 },
    feeding: 'snap',
    voice: 'nose',
    blowholes: 1,
  },
  dolphin: {
    name: 'Bottlenose dolphin',
    kind: 'mammal',
    length: 4,
    view: 0.42,
    swim: { speed: 1.25, turn: 1.7, stroke: 2 },
    feeding: 'snap',
    voice: 'nose',
    blowholes: 1,
  },
  narwhal: {
    name: 'Narwhal',
    kind: 'mammal',
    length: 5.6,
    view: 0.56,
    swim: { speed: 0.95, turn: 1.25, stroke: 1.4 },
    feeding: 'suction',
    voice: 'nose',
    blowholes: 1,
  },
  whaleshark: {
    name: 'Whale shark',
    kind: 'fish',
    length: 10.6,
    view: 0.9,
    swim: { speed: 0.85, turn: 0.75, stroke: 0.7 },
    feeding: 'filter',
    voice: 'none',
    blowholes: 0,
  },
  hammerhead: {
    name: 'Scalloped hammerhead',
    kind: 'fish',
    length: 4.9,
    view: 0.5,
    swim: { speed: 1.1, turn: 1.6, stroke: 1.7 },
    feeding: 'snap',
    voice: 'none',
    blowholes: 0,
  },
  manta: {
    name: 'Giant manta ray',
    kind: 'fish',
    length: 3.6,
    view: 0.62,
    swim: { speed: 0.95, turn: 1.3, stroke: 0.8 },
    feeding: 'filter',
    voice: 'none',
    blowholes: 0,
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);
