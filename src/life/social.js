// How the animals live with each other: group sizes, distances, touch, their day, their young, and who gets along with whom.
// The numbers follow the real animals (research/animals.md). Times are shortened: a nap of ten minutes lasts half a minute here.
import { PI } from '../core/math.js';

// angles round a body: 0 beside it, on whichever side
export const BELOW = -PI / 2;
export const ABOVE = PI / 2;

/**
 * cast      how many swim together in the game, smallest and largest group
 * largest   a group that grows beyond this splits up again
 * together  seconds a group stays with you before it goes its own way
 * gap       free water between two flanks, in body lengths
 * touch     share of the quiet and social spells in which two of them close the gap to zero
 * shape     formation in each mood, see life/groups.js
 * day       share of the time spent on each mood
 * spell     seconds a mood lasts
 * cruise, dash   calm and hurried speed in body lengths a second
 * height    how far above the ground they like to be, lowest and highest, in units
 * near      how close they come to look at you, in body lengths
 * answer    seconds until they answer after they heard you
 * tint      colour of the rings when they sound
 *
 * life      'resident': stays around one world. 'nomad': travels from world to world, rests and feeds there for a while and moves on, see life/homes.js
 * habitat   the grounds it likes (world/surfaces.js), the best first. feeds: those of them where a nomad finds its food in the cold. It goes back and
 *           forth between these and the warm ones, where the males sing
 * likes     what residents keep to at home: the highest 'peak' around, or the 'shore'
 * rovers    how many swim together in groups of its kind that have no home at all
 * talk      its voice in the wild. every: seconds of silence between two conversations, calls: how many calls one of them has, pause: seconds from one
 *           call to the next. Fish have no voice
 *
 * own: how much each one swims for itself.
 * stray     how far it drifts out of its place, ahead and back, to the side, up and down, in body lengths. slow: seconds for one such way
 * late      seconds until it notices that the others turn
 * every     seconds between two ideas of its own. whims: what these are, see WHIMS in life/groups.js, the usual ones more than once
 * pairs     share of the time in which two neighbours rise, dive and breathe at the same moment
 * breath    seconds between two blows of one adult. Fish have none
 *
 * calf: where a young one swims. All lengths are shares of the length of its mother. How all of this changes while it grows up stands in calf/growing.js
 * leaves    who goes its own way when it is grown: 'all', 'sons' or 'none'. The others stay with their mother all their life
 * places    angle: round her body, from beside (0) to below (-90 degrees) or above. along: how far ahead of her middle. gap: free water between
 *           the two. share: of its time there. tilt: how far it points its nose up at her
 * side      1: always on her right, otherwise it changes
 * stay      seconds at one place
 * drink     every, lasts: seconds. along: where her milk is
 * breath    seconds between two breaths
 * bold      how far it dares to go when it plays, in lengths of the mother. play: 0 shy .. 1 always up to something
 * quiet     its place while she rests
 */
export const SOCIAL = {
  humpback: {
    life: 'nomad',
    habitat: ['reef', 'ocean', 'forest', 'haze', 'ice', 'storms', 'eyeball'],
    feeds: ['ice', 'storms', 'eyeball'],
    rovers: [1, 1], // a lone male, who sings
    talk: { every: [90, 180], calls: [1, 3], pause: [3, 6] },
    cast: [2, 3],
    largest: 6,
    together: [110, 200],
    gap: { travel: 1.5, rest: 0.6, social: 0.2, feed: 1, play: 1.2 },
    touch: 0.35,
    shape: { travel: 'loose', rest: 'logs', social: 'close', feed: 'net', play: 'loose', sing: 'singer' },
    day: { travel: 0.34, feed: 0.3, rest: 0.24, social: 0.07, play: 0.05 },
    spell: { travel: [30, 60], feed: [46, 80], rest: [24, 45], social: [20, 36], play: [12, 22], sing: [40, 80] },
    cruise: 1.25,
    dash: 4.6,
    height: [45, 190],
    near: 1.1,
    answer: [0.7, 1.5],
    tint: '#4fd8ff',
    breath: [28, 60],
    own: { stray: [0.5, 0.28, 0.2], slow: 24, late: 1.6, every: [26, 60], whims: ['lag', 'aside', 'roll', 'tilt'], pairs: 0.15 },
    calf: {
      leaves: 'all',
      places: {
        // over her shoulder, clear of her side fins, which are a third as long as she is
        flank: { angle: 0.95, along: -0.1, gap: 0.03, share: 0.7 },
        belly: { angle: BELOW, along: -0.27, gap: 0.03, share: 0.3 },
      },
      stay: [20, 44],
      // it hangs level and almost still below her
      drink: { every: [45, 90], lasts: [7, 12], along: -0.2, tilt: 0 },
      breath: [13, 24],
      bold: 2.4,
      play: 0.5,
      quiet: { angle: BELOW, along: 0.3, gap: 0.02 }, // under her chin
    },
    escorts: [{ kind: 'remora', where: 'back', count: [1, 3] }],
  },
  bluewhale: {
    life: 'nomad',
    habitat: ['ocean', 'eyeball', 'ice', 'storms', 'bands', 'opal'],
    rovers: [1, 1],
    talk: { every: [150, 260], calls: [1, 1], pause: [9, 12] },
    cast: [1, 2],
    largest: 6,
    together: [80, 150],
    gap: { travel: 1.3, rest: 1.2, social: 1, feed: 1.9, play: 1.6 },
    touch: 0,
    shape: { travel: 'pair', rest: 'logs', social: 'pair', feed: 'lunges', play: 'pair' },
    day: { travel: 0.49, feed: 0.27, rest: 0.2, social: 0.03, play: 0.01 },
    spell: { travel: [40, 80], feed: [50, 90], rest: [25, 45], social: [20, 30], play: [10, 16] },
    cruise: 0.95,
    dash: 4.2,
    height: [80, 280],
    near: 1.3,
    answer: [1.6, 3],
    tint: '#6f8cff',
    breath: [30, 65],
    own: { stray: [0.4, 0.22, 0.12], slow: 32, late: 2.4, every: [40, 90], whims: ['lag', 'aside', 'tilt'], pairs: 0.1 },
    calf: {
      leaves: 'all',
      // on her right, a quarter of her length away, now and then under her belly
      places: {
        flank: { angle: -0.12, along: -0.05, gap: 0.2, share: 0.85 },
        belly: { angle: BELOW, along: -0.05, gap: 0.05, share: 0.15 },
      },
      side: 1,
      stay: [35, 70],
      drink: { every: [70, 130], lasts: [7, 11], along: -0.22, tilt: 0.12 },
      breath: [16, 28],
      bold: 1.1,
      play: 0.22,
      quiet: { angle: -0.3, along: -0.14, gap: 0.08 },
    },
    escorts: [{ kind: 'remora', where: 'back', count: [1, 3] }],
  },
  spermwhale: {
    life: 'resident',
    habitat: ['bands', 'storms', 'ember', 'opal', 'haze', 'eyeball', 'ocean'],
    rovers: [1, 1], // grown males travel alone
    talk: { every: [100, 190], calls: [4, 6], pause: [1.9, 3.2] },
    cast: [5, 6],
    largest: 12,
    together: [90, 170],
    gap: { travel: 1, rest: 0.45, social: 0.05, feed: 3.2, play: 0.8 },
    touch: 0.8,
    shape: { travel: 'abreast', rest: 'upright', social: 'close', feed: 'dive', play: 'close' },
    day: { travel: 0.14, feed: 0.48, rest: 0.16, social: 0.19, play: 0.03 },
    spell: { travel: [25, 45], feed: [50, 85], rest: [30, 50], social: [28, 50], play: [12, 20] },
    cruise: 1,
    dash: 3.8,
    height: [60, 260],
    near: 1.2,
    answer: [1.9, 2.8], // the answer falls into the gap after your coda
    tint: '#ffb060',
    breath: [40, 85],
    own: { stray: [0.45, 0.22, 0.18], slow: 26, late: 2, every: [26, 60], whims: ['lag', 'swap', 'aside', 'roll'], pairs: 0.2 },
    calf: {
      leaves: 'sons',
      // under her belly and her tail, skin to skin, and with every female of the group
      places: {
        tail: { angle: BELOW, along: -0.24, gap: 0.012, share: 0.55, tilt: 0.22 },
        belly: { angle: BELOW, along: -0.02, gap: 0.01, share: 0.25 },
        flank: { angle: -0.5, along: -0.2, gap: 0.02, share: 0.2 },
      },
      stay: [16, 36],
      drink: { every: [35, 70], lasts: [8, 14], along: -0.2, tilt: 0.42 },
      breath: [12, 22],
      bold: 1.7,
      play: 0.35,
      quiet: { angle: BELOW, along: -0.05, gap: 0.008 },
      minded: true, // other females look after it too
    },
    escorts: [{ kind: 'remora', where: 'flank', count: [0, 2] }],
  },
  orca: {
    life: 'resident',
    habitat: ['storms', 'ocean', 'ice', 'eyeball', 'bands', 'forest'],
    rovers: [2, 4], // small packs that hunt mammals
    talk: { every: [70, 170], calls: [3, 5], pause: [0.9, 2.4] },
    cast: [4, 6],
    largest: 10,
    together: [100, 180],
    gap: { travel: 0.45, rest: 0.1, social: 0.08, feed: 1.2, play: 0.6 },
    touch: 0.85,
    shape: { travel: 'abreast', rest: 'abreast', social: 'close', feed: ['carousel', 'ranks'], play: 'loose' },
    day: { travel: 0.16, feed: 0.5, rest: 0.17, social: 0.12, play: 0.05 },
    spell: { travel: [25, 50], feed: [36, 60], rest: [22, 40], social: [20, 36], play: [12, 22] },
    cruise: 2,
    dash: 7.5,
    height: [40, 170],
    near: 1,
    answer: [0.4, 1.1],
    tint: '#9fe8ff',
    breath: [26, 55],
    own: {
      stray: [0.55, 0.16, 0.14],
      slow: 15,
      late: 0.9,
      every: [14, 36],
      whims: ['sprint', 'lag', 'swap', 'aside', 'roll'],
      pairs: 0.35,
    },
    calf: {
      leaves: 'none',
      places: {
        // right beside the back fin, where her wave carries it
        flank: { angle: 0.16, along: -0.1, gap: 0.025, share: 0.72 },
        tail: { angle: BELOW, along: -0.26, gap: 0.02, share: 0.28, tilt: 0.18 },
      },
      stay: [14, 30],
      drink: { every: [40, 75], lasts: [4, 6], along: -0.22, tilt: 0.3 },
      breath: [9, 16],
      bold: 3.2,
      play: 0.65,
      quiet: { angle: 0.05, along: -0.05, gap: 0.007 }, // at rest it leans against her
    },
    escorts: [],
  },
  dolphin: {
    life: 'resident',
    habitat: ['ocean', 'reef', 'forest', 'haze', 'eyeball', 'salt', 'city'],
    likes: 'shore',
    rovers: [6, 9], // herds of the open sea
    talk: { every: [60, 160], calls: [3, 6], pause: [0.6, 1.8] },
    cast: [6, 9],
    largest: 14,
    together: [80, 160],
    gap: { travel: 0.42, rest: 0.15, social: 0.08, feed: 0.9, play: 0.7 },
    touch: 0.85,
    shape: { travel: 'band', rest: 'abreast', social: 'close', feed: 'carousel', play: 'band' },
    day: { travel: 0.36, feed: 0.24, rest: 0.16, social: 0.13, play: 0.11 },
    spell: { travel: [20, 40], feed: [25, 45], rest: [20, 34], social: [16, 30], play: [14, 26] },
    cruise: 4.2,
    dash: 13,
    height: [28, 130],
    near: 1.4,
    answer: [0.3, 0.8],
    tint: '#7dffc8',
    breath: [22, 46],
    own: {
      stray: [0.75, 0.22, 0.2],
      slow: 9,
      late: 0.5,
      every: [8, 22],
      whims: ['sprint', 'swap', 'leap', 'lag', 'aside', 'roll'],
      pairs: 0.35,
    },
    calf: {
      leaves: 'all',
      places: {
        // echelon: its back fin level with hers, a hand's breadth from her widest part
        flank: { angle: 0.04, along: -0.07, gap: 0.04, share: 0.7 },
        // below her tail, the forehead lightly on her belly
        tail: { angle: BELOW, along: -0.27, gap: 0.014, share: 0.3, tilt: 0.2 },
      },
      stay: [10, 24],
      drink: { every: [30, 55], lasts: [3, 5], along: -0.23, tilt: 0.25 },
      breath: [6, 11],
      bold: 3.4,
      play: 0.6,
      quiet: { angle: 0.02, along: -0.08, gap: 0.02 },
    },
    escorts: [],
  },
  narwhal: {
    life: 'resident',
    habitat: ['ice', 'eyeball', 'crystal', 'storms', 'craters'],
    talk: { every: [90, 180], calls: [2, 4], pause: [1.2, 3] },
    cast: [4, 6],
    largest: 12,
    together: [70, 130],
    gap: { travel: 0.8, rest: 0.6, social: 0.2, feed: 0.9, play: 0.7 },
    touch: 0.2,
    shape: { travel: 'tight', rest: 'logs', social: 'close', feed: 'backs', play: 'tight' },
    day: { travel: 0.35, feed: 0.37, rest: 0.18, social: 0.08, play: 0.02 },
    spell: { travel: [24, 45], feed: [36, 60], rest: [22, 38], social: [18, 30], play: [10, 16] },
    cruise: 2.1,
    dash: 6,
    height: [16, 90],
    near: 1.8,
    answer: [0.6, 1.4],
    tint: '#d8c4ff',
    breath: [30, 65],
    own: { stray: [0.5, 0.22, 0.16], slow: 16, late: 1.1, every: [16, 42], whims: ['lag', 'swap', 'roll', 'sprint'], pairs: 0.1 },
    calf: {
      leaves: 'all',
      places: {
        tail: { angle: -0.1, along: -0.4, gap: 0.07, share: 0.58 },
        flank: { angle: 0.05, along: -0.08, gap: 0.09, share: 0.3 },
        back: { angle: ABOVE, along: -0.16, gap: 0.05, share: 0.12 },
      },
      stay: [22, 48],
      drink: { every: [60, 110], lasts: [4, 7], along: -0.22, tilt: 0.3 },
      breath: [10, 18],
      bold: 1.5,
      play: 0.28,
      quiet: { angle: -0.1, along: -0.2, gap: 0.05 },
    },
    escorts: [],
  },
  whaleshark: {
    life: 'nomad',
    habitat: ['reef', 'ocean', 'haze', 'bands', 'forest', 'salt', 'opal'],
    rovers: [1, 1],
    cast: [1, 1],
    largest: 1,
    together: [70, 120],
    gap: { travel: 3, rest: 3, social: 3, feed: 3, play: 3 },
    touch: 0,
    shape: { travel: 'loose', rest: 'loose', social: 'loose', feed: 'sieve', play: 'loose' },
    day: { travel: 0.5, feed: 0.4, rest: 0.1, social: 0, play: 0 },
    spell: { travel: [40, 80], feed: [45, 80], rest: [20, 35], social: [15, 20], play: [10, 15] },
    cruise: 1,
    dash: 2.6,
    height: [35, 150],
    near: 1.4,
    answer: [1.2, 2.4],
    tint: '#8fd0ff',
    own: { stray: [0.5, 0.6, 0.35], slow: 40, late: 2, every: [30, 70], whims: ['tilt', 'aside'], pairs: 0 },
    calf: null, // the young are on their own from the day they are born
    escorts: [
      { kind: 'remora', where: 'belly', count: [3, 5] },
      { kind: 'trevally', where: 'mouth', count: [6, 10] },
      { kind: 'pilot', where: 'head', count: [3, 5] },
      { kind: 'cobia', where: 'belly', count: [2, 3] },
    ],
  },
  hammerhead: {
    life: 'resident',
    habitat: ['lava', 'craters', 'dunes', 'crystal', 'forest', 'ocean'],
    likes: 'peak', // by day the schools circle over seamounts
    cast: [10, 14],
    largest: 24,
    together: [60, 110],
    gap: { travel: 1.2, rest: 1.2, social: 1, feed: 2.6, play: 1.2 },
    touch: 0,
    shape: { travel: 'school', rest: 'school', social: 'school', feed: 'sweep', play: 'school' },
    day: { travel: 0.27, feed: 0.33, rest: 0.3, social: 0.1, play: 0 },
    spell: { travel: [35, 70], feed: [35, 60], rest: [35, 60], social: [20, 35], play: [10, 15] },
    cruise: 1.6,
    dash: 7,
    height: [18, 120],
    near: 2.2,
    answer: [0.8, 1.6],
    tint: '#a8c0d8',
    own: { stray: [0.7, 0.4, 0.3], slow: 17, late: 1, every: [14, 40], whims: ['tilt', 'swap', 'aside', 'sprint', 'lag'], pairs: 0 },
    calf: null, // born in shallow bays, without a parent
    escorts: [{ kind: 'remora', where: 'belly', count: [1, 2] }],
  },
  manta: {
    life: 'resident',
    habitat: ['reef', 'ocean', 'forest', 'salt', 'haze', 'eyeball'],
    likes: 'shore',
    cast: [4, 7],
    largest: 14,
    together: [70, 140],
    gap: { travel: 0.9, rest: 0.9, social: 0.7, feed: 0.8, play: 0.9 },
    touch: 0,
    shape: { travel: 'train', rest: 'loose', social: 'stack', feed: ['cyclone', 'train', 'cyclone'], play: 'somersault' },
    day: { travel: 0.32, feed: 0.38, rest: 0.14, social: 0.08, play: 0.08 },
    spell: { travel: [28, 50], feed: [40, 70], rest: [24, 40], social: [20, 34], play: [18, 32] },
    cruise: 3,
    dash: 9,
    height: [24, 120],
    near: 1.6,
    answer: [0.7, 1.5],
    tint: '#ff9ad0',
    own: { stray: [0.5, 0.3, 0.22], slow: 16, late: 1.1, every: [16, 40], whims: ['soar', 'tilt', 'swap', 'lag'], pairs: 0 },
    calf: null, // one pup, on its own at once
    escorts: [
      { kind: 'remora', where: 'back', count: [2, 2] },
      { kind: 'trevally', where: 'mouth', count: [2, 4] },
    ],
  },
};

/** how far a call carries, in units. Low voices carry farthest */
export const HEARING = {
  humpback: 1500,
  bluewhale: 2600,
  spermwhale: 1700,
  orca: 1200,
  dolphin: 900,
  narwhal: 1000,
  whaleshark: 700,
  hammerhead: 700,
  manta: 700,
};

// How two species get along in the sea. Each line: the one that acts, the other, what the first does, what the second does.
//   friend  swims along, plays      calm    minds its own business      strange  they never meet in nature, so both keep a polite distance
//   wary    keeps clear             flee    swims for its life          drive    goes for the other and chases it off
//   guard   closes ranks around the young                               hunt     follows silently
const PAIRS = [
  ['humpback', 'bluewhale', 'calm', 'calm'], // both feed on krill in the same places without contact
  ['humpback', 'spermwhale', 'calm', 'calm'], // one feeds near the surface, the other hunts in the deep
  ['humpback', 'orca', 'drive', 'wary'], // adult humpbacks mob orcas on the hunt
  ['humpback', 'dolphin', 'friend', 'friend'], // dolphins ride in front of the head and play
  ['humpback', 'narwhal', 'strange', 'strange'], // narwhals stay in the Arctic ice
  ['humpback', 'whaleshark', 'calm', 'calm'],
  ['humpback', 'hammerhead', 'calm', 'calm'],
  ['humpback', 'manta', 'calm', 'calm'],
  ['bluewhale', 'spermwhale', 'calm', 'calm'],
  ['bluewhale', 'orca', 'flee', 'hunt'], // a blue whale runs at full speed
  ['bluewhale', 'dolphin', 'calm', 'friend'], // dolphins ride the bow wave
  ['bluewhale', 'narwhal', 'strange', 'strange'],
  ['bluewhale', 'whaleshark', 'calm', 'calm'],
  ['bluewhale', 'hammerhead', 'calm', 'calm'],
  ['bluewhale', 'manta', 'calm', 'calm'],
  ['spermwhale', 'orca', 'guard', 'hunt'], // sperm whales form a wheel around their young
  ['spermwhale', 'dolphin', 'friend', 'friend'], // a group once took in a dolphin with a crooked spine
  ['spermwhale', 'narwhal', 'strange', 'strange'],
  ['spermwhale', 'whaleshark', 'calm', 'calm'],
  ['spermwhale', 'hammerhead', 'calm', 'calm'],
  ['spermwhale', 'manta', 'calm', 'calm'],
  ['orca', 'dolphin', 'hunt', 'flee'],
  ['orca', 'narwhal', 'hunt', 'flee'], // narwhals hug the shore when orcas are near
  ['orca', 'whaleshark', 'hunt', 'flee'],
  ['orca', 'hammerhead', 'hunt', 'flee'],
  ['orca', 'manta', 'hunt', 'flee'],
  ['dolphin', 'narwhal', 'strange', 'strange'], // warm water and Arctic ice
  ['dolphin', 'whaleshark', 'calm', 'calm'], // they meet at bait balls
  ['dolphin', 'hammerhead', 'calm', 'calm'],
  ['dolphin', 'manta', 'calm', 'calm'],
  ['narwhal', 'whaleshark', 'strange', 'strange'],
  ['narwhal', 'hammerhead', 'strange', 'strange'],
  ['narwhal', 'manta', 'strange', 'strange'],
  ['whaleshark', 'hammerhead', 'calm', 'calm'], // both pass the same seamounts
  ['whaleshark', 'manta', 'friend', 'friend'], // they filter the same plankton side by side
  ['hammerhead', 'manta', 'calm', 'calm'],
];
const FEELINGS = new Map();
for (const [a, b, first, second] of PAIRS) {
  FEELINGS.set(a + '|' + b, first);
  FEELINGS.set(b + '|' + a, second);
}
/** what an animal of species a does when it meets one of species b */
export const feeling = (a, b) => (a === b ? 'kin' : (FEELINGS.get(a + '|' + b) ?? 'calm'));
export const PAIR_COUNT = PAIRS.length;

/**
 * What a feeling leads to when you call.
 * closer    they come and look        distance  how close, as a multiple of `near`
 * answers   chance of an answer       joins     how many exchanges until they swim along, 0 never
 * stays     how long compared with `together`
 */
export const MANNERS = {
  kin: { closer: true, distance: 0.7, answers: 1, joins: 2, stays: 1.4 },
  friend: { closer: true, distance: 1, answers: 1, joins: 2, stays: 1.1 },
  calm: { closer: true, distance: 1.8, answers: 0.95, joins: 3, stays: 0.7 },
  strange: { closer: true, distance: 3, answers: 0.9, joins: 0, stays: 0 },
  wary: { closer: false, distance: 5, answers: 0.8, joins: 0, stays: 0 },
  drive: { closer: true, distance: 2.4, answers: 1, joins: 0, stays: 0 },
  guard: { closer: false, distance: 6, answers: 0.5, joins: 0, stays: 0 },
  hunt: { closer: true, distance: 3.4, answers: 0, joins: 0, stays: 0 }, // hunters keep silent
  flee: { closer: false, distance: 12, answers: 0, joins: 0, stays: 0 },
};

/** animals without a voice answer with their bodies */
export const GESTURE = { whaleshark: 'roll', hammerhead: 'tilt', manta: 'loop' };
