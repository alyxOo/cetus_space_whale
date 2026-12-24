// The numbers that shape how the game feels. Change them here, not in the logic.
export const FLIGHT = {
  slow: 42, // units a second without pushing
  fast: 104, // while Shift is held
  openSlow: 0.13, // how much faster per unit of free space around you
  openFast: 0.27,
  turn: 1.28, // radians a second at full stick
  turnFast: 1.0,
  gateBoost: 1.5, // a gate multiplies the speed by 1 + this, fading
  minAltitude: 0.014, // how close to the ground you can get, in planet radii
  soundSpeed: 820, // units a second, 1500 m/s in sea water
};
export const SONG = {
  perKrill: 0.45, // percent of a full song
  spend: 22, // percent a second while singing to a sleeping world
  earshot: 1.0, // a world hears you within this many of its radii above the ground
};
export const FEEDING = {
  swarms: 16,
  perSwarm: 64,
  reach: 1.9, // food this many body lengths before the mouth is drawn in while it is open
  herd: 170, // a singer gathers food from this far away into a ball before its nose
  enough: 9, // a lunge feeder opens its mouth for this many
  lungeSeconds: 1.5,
  strainSeconds: 2.6,
};
export const CAMERA = { back: 22, backTall: 28, height: 5.2, tilt: 0.115, side: 0.3 };
export const PACE = { slowFrame: 18.8, goodFrame: 17.8, lowest: 0.42 };
export const EDGE = 64000; // beyond this distance from the origin a current turns you round
export const GATES = { first: 380, growth: 1.62, count: 6, radius: 24, radiusGrowth: 1.28 };
export const ROCKS = { count: 90, near: 260, far: 2600 };
