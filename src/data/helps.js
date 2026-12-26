// What the animals that swim with you do for you, each kind what it is really good at: how often, for how long, and how much comes of it. They do it by
// themselves as soon as it is of use to you, and rest afterwards, so that they also just swim with you. All numbers of it stand here. What it says about it
// stands in texts/animals.js, who carries it out in play/company/, and where it comes from in research/animals.md.

/**
 * @typedef {object} Help
 * @property {number} lasts  seconds that it goes on
 * @property {number} rests  seconds after it until they do it again. A call of yours brings them to it a little earlier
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
  dolphin: { lasts: 15, rests: 24, within: 430, tight: 0.6, bite: 1.5, grab: 2 },
  orca: { lasts: 14, rests: 24, within: 380, reach: 1.5, grab: 2 },
  humpback: { lasts: 9, rests: 45, chorus: 1.5, alone: 1.5 },
  bluewhale: { lasts: 17, rests: 42 },
  spermwhale: { lasts: 16, rests: 30, within: 1500 },
  narwhal: { lasts: 22, rests: 26, within: 620, force: 2 },
  whaleshark: { lasts: 13, rests: 26, within: 400, portions: 0.38 },
  hammerhead: { lasts: 12, rests: 30, stream: 0.6, push: 1 },
  manta: { lasts: 14, rests: 24, within: 480, portions: 0.7 },
};

/**
 * What all of that is worth right now. The flight, the mouth, the voice and the ice read it, see play/company.js
 * @typedef {{ bite: number, reach: number, grab: number, chorus: number, stream: number, force: number }} Now
 */
/** and with nobody who helps you @type {Readonly<Now>} */
export const ALONE = Object.freeze({ bite: 1, reach: 1, grab: 1, chorus: 1, stream: 0, force: 1 });

/** Your own young that are grown and stay with you all their life rest so many times as long. Or nobody would need the wild ones */
export const FAMILY_RESTS = 3;
/** After this share of their rest a call of yours brings them to it already */
export const ASKED = 0.6;
/** Whoever has helped you stays with you so many seconds longer, and at most so many in all */
export const STAYS_LONGER = { each: 10, most: 40 };
