// What the animals that swim with you do for you, each kind what it is really good at: how often, for how long, and how much comes of it. All numbers of it
// stand here. What it says about it stands in texts/animals.js, who carries it out in play/company/, and where it comes from in research/animals.md.

/**
 * @typedef {object} Help
 * @property {[number, number]} every  seconds from one time to the next when they do it by themselves. Without it they do it whenever it is of use
 * @property {number} lasts  seconds that it goes on
 * @property {number} rests  seconds after it until a call of yours can ask for it again
 * @property {number} [within]  units for a humpback: so far away may be what they do it for. Small animals see less far
 *
 * what comes of it. Everything is a share of what it would be without them, so 1 changes nothing
 * @property {number} [tight]  how wide a swarm still is that they drive together
 * @property {number} [bite]  how much more every bite from it brings
 * @property {number} [reach]  from how much farther away your mouth draws in what cannot flee
 * @property {number} [grab]  how many more of them you get with one bite, if you hunt one by one
 * @property {number} [portions]  how large the swarm is that comes along, or how much of an eaten one comes back, compared with a full one
 * @property {number} [chorus]  how much faster a world wakes, with as much less of your song
 * @property {number} [alone]  percent of a song a second that they give to a world while they sing without you
 * @property {number} [force]  how much harder you hit the ice
 * @property {number} [stream]  how much faster you are in open space, on top of what you are
 * @property {number} [push]  the push of the current when you ask for it, see flight.boost
 */

/** @type {Record<string, Help>} */
export const HELPS = {
  dolphin: { every: [22, 38], lasts: 15, rests: 18, within: 430, tight: 0.6, bite: 1.5, grab: 2 },
  orca: { every: [22, 38], lasts: 14, rests: 18, within: 380, reach: 1.5, grab: 2 },
  humpback: { every: null, lasts: 9, rests: 45, chorus: 1.5, alone: 1.5 },
  bluewhale: { every: [34, 60], lasts: 17, rests: 40 },
  spermwhale: { every: [24, 42], lasts: 16, rests: 20, within: 1500 },
  narwhal: { every: [16, 30], lasts: 22, rests: 14, within: 620, force: 2 },
  whaleshark: { every: [24, 40], lasts: 13, rests: 26, within: 400, portions: 0.38 },
  hammerhead: { every: null, lasts: 12, rests: 30, stream: 0.6, push: 1 },
  manta: { every: [18, 32], lasts: 14, rests: 20, within: 480, portions: 0.7 },
};

/**
 * What all of that is worth right now. The flight, the mouth, the voice and the ice read it, see play/company.js
 * @typedef {{ bite: number, reach: number, grab: number, chorus: number, stream: number, force: number }} Now
 */
/** and with nobody who helps you @type {Readonly<Now>} */
export const ALONE = Object.freeze({ bite: 1, reach: 1, grab: 1, chorus: 1, stream: 0, force: 1 });

/** Your own young that are grown and stay with you all their life help you only when you call, and then rest so many times as long. Or nobody would need the wild ones */
export const FAMILY_RESTS = 3;
/** Whoever has helped you stays with you so many seconds longer, and at most so many in all */
export const STAYS_LONGER = { each: 10, most: 40 };
