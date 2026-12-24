// The habits of each species, as far as the autopilot is concerned. A new animal needs a row here.

/**
 * @typedef {object} Temper
 * @property {number} low  how high above the ground it stays near a world, in radii of that world
 * @property {number} hurry  share of the way that it swims fast close to things. In the open it always does
 * @property {{ wide: number, rhythm: number } | null} weave  how far it swings from side to side, and how often a second
 * @property {number} calls  seconds between two calls. They are quiet most of the time
 * @property {number} herds  how eager it is to gather its food by singing first
 * @property {[number, number]} pause  seconds between two tricks, at least and at most
 * @property {{ [trick: string]: number }} tricks  how likely each one is, compared with the others. See tricks.js
 */

/** @type {Record<string, Temper>} */
export const TEMPER = {
  humpback: {
    low: 0.09,
    hurry: 0.8,
    weave: null,
    calls: 80,
    herds: 0.6,
    pause: [14, 24],
    tricks: { loop: 1, belly: 1.4, spin: 1, nap: 0.3, spyhop: 0.3 },
  },
  bluewhale: {
    low: 0.13,
    hurry: 0.9,
    weave: null,
    calls: 150,
    herds: 0.2,
    pause: [34, 60],
    tricks: { loop: 0.1, belly: 0.4, spin: 0.2, nap: 0.1 },
  },
  spermwhale: {
    low: 0.035,
    hurry: 0.6,
    weave: null,
    calls: 80,
    herds: 0,
    pause: [26, 44],
    tricks: { loop: 0.1, belly: 0.5, spin: 0.4, nap: 3, spyhop: 0.4 },
  },
  orca: {
    low: 0.07,
    hurry: 0.85,
    weave: { wide: 0.08, rhythm: 0.16 },
    calls: 60,
    herds: 0,
    pause: [12, 22],
    tricks: { loop: 0.5, belly: 0.8, spin: 1, nap: 0.2, spyhop: 1.6 },
  },
  // never goes straight for long
  dolphin: {
    low: 0.06,
    hurry: 0.9,
    weave: { wide: 0.32, rhythm: 0.34 },
    calls: 45,
    herds: 0,
    pause: [6, 12],
    tricks: { loop: 1.4, belly: 0.5, spin: 2.4, spyhop: 0.3 },
  },
  // on its back along the ground
  narwhal: {
    low: 0.022,
    hurry: 0.7,
    weave: { wide: 0.05, rhythm: 0.12 },
    calls: 65,
    herds: 0,
    pause: [16, 26],
    tricks: { loop: 0.2, belly: 5, spin: 0.6, nap: 0.2, spyhop: 0.6 },
  },
  whaleshark: {
    low: 0.08,
    hurry: 0.55,
    weave: { wide: 0.1, rhythm: 0.08 },
    calls: 90,
    herds: 0,
    pause: [40, 70],
    tricks: { nap: 0.6 },
  },
  hammerhead: {
    low: 0.045,
    hurry: 0.8,
    weave: { wide: 0.26, rhythm: 0.42 },
    calls: 90,
    herds: 0,
    pause: [18, 34],
    tricks: { loop: 0.2, spin: 0.5 },
  },
  manta: {
    low: 0.055,
    hurry: 0.65,
    weave: { wide: 0.12, rhythm: 0.14 },
    calls: 90,
    herds: 0,
    pause: [9, 17],
    tricks: { loop: 3, belly: 0.5, spin: 0.7 },
  },
};
