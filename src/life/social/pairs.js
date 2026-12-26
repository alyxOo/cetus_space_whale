// How each two of the nine species get along in the sea, and what comes of it when you call.

// Each line: the one that acts, the other, what the first does, what the second does.
//   friend  swims along, plays      calm    minds its own business      strange  they never meet in nature, so both keep a polite distance, and it takes
//                                                                               longest until one comes along
//   wary    keeps clear             flee    swims for its life          drive    goes for the other and chases it off
//   guard   closes ranks around the young                               hunt     follows silently
export const PAIRS = [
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

/** @type {Record<string, Record<string, string>>} */
const FEELINGS = {};
for (const [a, b, first, second] of PAIRS) {
  (FEELINGS[a] ??= {})[b] = first;
  (FEELINGS[b] ??= {})[a] = second;
}
/** what an animal of species a does when it meets one of species b */
export const feeling = (a, b) => (a === b ? 'kin' : (FEELINGS[a]?.[b] ?? 'calm'));

/**
 * What a feeling leads to when you call.
 * closer    they come and look        distance  how close, as a multiple of `near`
 * answers   they say something        joins     how many exchanges until they swim along, 0 never
 * stays     how long compared with `together`
 */
export const MANNERS = {
  kin: { closer: true, distance: 0.7, answers: true, joins: 2, stays: 1.4 },
  friend: { closer: true, distance: 1, answers: true, joins: 2, stays: 1.1 },
  calm: { closer: true, distance: 1.8, answers: true, joins: 3, stays: 0.7 },
  strange: { closer: true, distance: 3, answers: true, joins: 4, stays: 0.6 }, // a young narwhal has lived among belugas for years, see research/animals.md
  wary: { closer: false, distance: 5, answers: true, joins: 0, stays: 0 },
  drive: { closer: true, distance: 2.4, answers: true, joins: 0, stays: 0 },
  guard: { closer: false, distance: 6, answers: false, joins: 0, stays: 0 }, // whoever closes ranks says nothing
  hunt: { closer: true, distance: 3.4, answers: false, joins: 0, stays: 0 }, // hunters keep silent
  flee: { closer: false, distance: 12, answers: false, joins: 0, stays: 0 },
};
