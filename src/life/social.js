// How the animals live with each other: group sizes, distances, touch, their day, their young, and who gets along with whom.
// The numbers follow the real animals (research/animals.md). Times are shortened: a nap of ten minutes lasts half a minute here.
import { TAU } from '../core/math.js';

const HALF_PI = TAU / 4;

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
 */
export const SOCIAL = {
  humpback: {
    cast: [2, 3],
    largest: 6,
    together: [110, 200],
    gap: { travel: 1.5, rest: 0.6, social: 0.2, feed: 1, play: 1.2 },
    touch: 0.35,
    shape: { travel: 'loose', rest: 'logs', social: 'close', feed: 'net', play: 'loose', sing: 'singer' },
    day: { travel: 0.35, feed: 0.3, rest: 0.18, social: 0.1, play: 0.07 },
    spell: { travel: [30, 60], feed: [46, 80], rest: [24, 45], social: [20, 36], play: [12, 22], sing: [40, 80] },
    cruise: 1.25,
    dash: 4.6,
    height: [45, 190],
    near: 1.1,
    answer: [0.7, 1.5],
    tint: '#4fd8ff',
    calf: {
      angle: -0.5, // beside her and below, in rad from the horizontal
      along: -0.02, // the middle of the calf, ahead of the middle of the mother, as a share of her length
      gap: 0.03, // free water between the two, as a share of her length
      swap: [22, 46], // seconds until it changes sides
      drink: { every: [55, 100], lasts: [6, 10], along: -0.23 },
      breath: [13, 24], // seconds between two breaths
      bold: 2.4, // how far it dares to go when it plays, in lengths of the mother
      play: 0.5, // 0 shy, 1 always up to something
      quiet: 'chin', // where it stays while she rests
    },
    escorts: [{ kind: 'remora', where: 'back', count: [1, 3] }],
  },
  bluewhale: {
    cast: [1, 2],
    largest: 3,
    together: [80, 150],
    gap: { travel: 3, rest: 2, social: 1.2, feed: 3.5, play: 3 },
    touch: 0.04,
    shape: { travel: 'pair', rest: 'logs', social: 'pair', feed: 'lunges', play: 'pair' },
    day: { travel: 0.36, feed: 0.45, rest: 0.12, social: 0.05, play: 0.02 },
    spell: { travel: [40, 80], feed: [50, 90], rest: [25, 45], social: [20, 30], play: [10, 16] },
    cruise: 0.95,
    dash: 4.2,
    height: [80, 280],
    near: 1.3,
    answer: [1.6, 3],
    tint: '#6f8cff',
    calf: {
      angle: -0.22,
      along: -0.05,
      gap: 0.04,
      swap: [35, 70],
      drink: { every: [60, 110], lasts: [7, 11], along: -0.24 },
      breath: [16, 28],
      bold: 1.4,
      play: 0.22,
      quiet: 'flank',
    },
    escorts: [{ kind: 'remora', where: 'back', count: [1, 3] }],
  },
  spermwhale: {
    cast: [5, 6],
    largest: 12,
    together: [90, 170],
    gap: { travel: 1, rest: 0.45, social: 0.05, feed: 3.2, play: 0.8 },
    touch: 0.8,
    shape: { travel: 'abreast', rest: 'upright', social: 'close', feed: 'dive', play: 'close' },
    day: { travel: 0.15, feed: 0.5, rest: 0.12, social: 0.2, play: 0.03 },
    spell: { travel: [25, 45], feed: [50, 85], rest: [30, 50], social: [28, 50], play: [12, 20] },
    cruise: 1,
    dash: 3.8,
    height: [60, 260],
    near: 1.2,
    answer: [1.9, 2.8], // the answer falls into the gap after your coda
    tint: '#ffb060',
    calf: {
      angle: -0.3,
      along: -0.03,
      gap: 0.025,
      swap: [24, 50],
      drink: { every: [60, 110], lasts: [7, 12], along: -0.22 },
      breath: [12, 22],
      bold: 2,
      play: 0.35,
      quiet: 'flank',
    },
    escorts: [{ kind: 'remora', where: 'flank', count: [0, 2] }],
  },
  orca: {
    cast: [4, 6],
    largest: 10,
    together: [100, 180],
    gap: { travel: 0.45, rest: 0.1, social: 0.08, feed: 1.2, play: 0.6 },
    touch: 0.85,
    shape: { travel: 'abreast', rest: 'abreast', social: 'close', feed: 'carousel', play: 'loose' },
    day: { travel: 0.28, feed: 0.42, rest: 0.13, social: 0.11, play: 0.06 },
    spell: { travel: [25, 50], feed: [36, 60], rest: [22, 40], social: [20, 36], play: [12, 22] },
    cruise: 2,
    dash: 7.5,
    height: [40, 170],
    near: 1,
    answer: [0.4, 1.1],
    tint: '#9fe8ff',
    calf: {
      angle: 0.16, // right beside the back fin, where her wave carries it
      along: -0.12,
      gap: 0.025,
      swap: [16, 34],
      drink: { every: [40, 75], lasts: [4, 7], along: -0.24 },
      breath: [9, 16],
      bold: 3.2,
      play: 0.65,
      quiet: 'flank',
    },
    escorts: [],
  },
  dolphin: {
    cast: [6, 9],
    largest: 14,
    together: [80, 160],
    gap: { travel: 0.35, rest: 0.12, social: 0.08, feed: 0.9, play: 0.7 },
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
    calf: {
      angle: 0.02, // echelon: level with the middle of her flank
      along: -0.03,
      gap: 0.02,
      swap: [12, 26],
      drink: { every: [35, 60], lasts: [3, 5], along: -0.24 },
      breath: [6, 11],
      bold: 5,
      play: 0.8,
      quiet: 'flank',
    },
    escorts: [],
  },
  narwhal: {
    cast: [5, 7],
    largest: 12,
    together: [70, 130],
    gap: { travel: 0.5, rest: 0.4, social: 0.15, feed: 0.8, play: 0.6 },
    touch: 0.35,
    shape: { travel: 'tight', rest: 'logs', social: 'close', feed: 'backs', play: 'tight' },
    day: { travel: 0.35, feed: 0.37, rest: 0.18, social: 0.08, play: 0.02 },
    spell: { travel: [24, 45], feed: [36, 60], rest: [22, 38], social: [18, 30], play: [10, 16] },
    cruise: 2.1,
    dash: 6,
    height: [16, 90],
    near: 1.8,
    answer: [0.6, 1.4],
    tint: '#d8c4ff',
    calf: {
      angle: 0.42, // high at her side, close to her back
      along: -0.09,
      gap: 0.035,
      swap: [26, 50],
      drink: { every: [50, 90], lasts: [4, 7], along: -0.24 },
      breath: [10, 18],
      bold: 1.8,
      play: 0.3,
      quiet: 'flank',
    },
    escorts: [],
  },
  whaleshark: {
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
    calf: null, // the young are on their own from the day they are born
    escorts: [
      { kind: 'remora', where: 'belly', count: [3, 5] },
      { kind: 'trevally', where: 'mouth', count: [6, 10] },
      { kind: 'pilot', where: 'head', count: [3, 5] },
      { kind: 'cobia', where: 'belly', count: [2, 3] },
    ],
  },
  hammerhead: {
    cast: [10, 14],
    largest: 24,
    together: [60, 110],
    gap: { travel: 0.9, rest: 1, social: 0.8, feed: 2.4, play: 1 },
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
    calf: null, // born in shallow bays, without a parent
    escorts: [{ kind: 'remora', where: 'belly', count: [1, 2] }],
  },
  manta: {
    cast: [4, 7],
    largest: 14,
    together: [70, 140],
    gap: { travel: 0.9, rest: 0.9, social: 0.7, feed: 0.8, play: 0.9 },
    touch: 0,
    shape: { travel: 'train', rest: 'loose', social: 'train', feed: 'cyclone', play: 'somersault' },
    day: { travel: 0.32, feed: 0.38, rest: 0.14, social: 0.08, play: 0.08 },
    spell: { travel: [28, 50], feed: [40, 70], rest: [24, 40], social: [20, 34], play: [18, 32] },
    cruise: 3,
    dash: 9,
    height: [24, 120],
    near: 1.6,
    answer: [0.7, 1.5],
    tint: '#ff9ad0',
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
  ['dolphin', 'hammerhead', 'wary', 'calm'], // dolphins keep clear of large sharks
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

/** beside: 0 right, straight below: -90 degrees, left: -180 degrees. Used for places around a body */
export const BELOW = -HALF_PI;
