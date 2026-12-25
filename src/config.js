// The numbers that shape how the game feels. Change them here, not in the logic.
import { GROWTH, SPREAD } from './data/scale.js';

export const FLIGHT = {
  slow: 42, // units a second without pushing
  fast: 104, // while Shift is held
  openSlow: 0.13, // how much faster per unit of free space around you
  openFast: 0.27,
  turn: 1.28, // radians a second at full stick
  turnFast: 1.0,
  gateBoost: 1.5, // a gate multiplies the speed by 1 + this, fading
  smell: 2600, // food ahead within this many units makes it swim slower
  minAltitude: 0.0045, // the air that is left below whoever swims along low, in planet radii. Whoever steers down gets all the way to the ground
  soundSpeed: 1364, // units a second, 1500 m/s in sea water. A unit is 1.1 metres
};
export const SONG = {
  perBite: 0.45, // percent of a full song
  spend: 22, // percent a second while singing to a sleeping world
  earshot: 1.0, // a world hears you within this many of its radii above the ground
};
export const FEEDING = {
  swarms: 16,
  perSwarm: 64,
  reach: 29, // food this many units before the mouth of a humpback is drawn in while it is open. Other animals reach as far as they are large
  herd: 170, // a singer gathers food from this far away into a ball before its nose
  enough: 9, // a lunge feeder opens its mouth for this many
  lungeSeconds: 2,
  strainSeconds: 1.9,
};
export const CHILDHOOD = 75 * 60; // seconds of swimming until your calf is grown
export const CAMERA = { back: 22, backTall: 28, height: 5.2, tilt: 0.165, side: 0.3 };
/** in milliseconds. picture, easy: a graphics card that works no longer than this on one has time enough, and one that is through so early has time left */
export const PACE = { slowFrame: 18.8, goodFrame: 17.8, picture: 10, easy: 8, lowest: 0.42 };
export const EDGE = 64000 * SPREAD; // beyond this distance from the origin a current turns you round
export const GATES = { first: 420, growth: 1.66, count: 8, radius: 24, radiusGrowth: 1.26 };
export const FULL_SIZE = 1200 * GROWTH; // a world this large needs a whole song
export const ROCKS = { count: 90, near: 260, far: 2600 };
