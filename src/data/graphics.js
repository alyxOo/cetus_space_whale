// What the player can choose for the picture, and what the ready mixes are made of. The words for all this stand in data/texts.js.

/** the options that a mix sets, in the order in which the menu shows them. auto: as sharp as it still runs smoothly */
export const CHOICES = {
  resolution: ['auto', 0.5, 0.75, 1, 1.5], // times the pixels of the screen, along each edge
  detail: ['low', 'mid', 'high'], // how fine worlds, skins and landmarks are, and how many small animals there are
  clouds: ['low', 'mid', 'high', 'finest'],
  edges: ['off', 'some', 'full'], // how much is done against stairs along edges
  glow: ['off', 'soft', 'full'],
  shafts: [true, false], // light that falls past things in front of the sun
  film: [true, false], // grain, coloured fringes and darker corners
};
export const MIXES = {
  low: { resolution: 'auto', detail: 'low', clouds: 'low', edges: 'some', glow: 'full', shafts: false, film: true },
  mid: { resolution: 'auto', detail: 'mid', clouds: 'mid', edges: 'full', glow: 'full', shafts: true, film: true },
  high: { resolution: 1, detail: 'high', clouds: 'high', edges: 'full', glow: 'full', shafts: true, film: true },
  ultra: { resolution: 1.5, detail: 'high', clouds: 'finest', edges: 'full', glow: 'full', shafts: true, film: true },
};
/** auto takes the mix that fits the device. own is what somebody put together from single options */
export const QUALITIES = ['auto', ...Object.keys(MIXES), 'own'];

/** what has nothing to do with quality, so no mix changes it */
export const TASTES = {
  brightness: [0.75, 1, 1.35, 1.8], // times the light, before the bright parts are rolled off
  limit: [0, 60, 30], // pictures a second at most, 0 for as many as the screen shows
  rate: [true, false], // shows how many there are
};

/** what the choices mean for the renderer */
export const CLOUDS = {
  low: { scale: 0.36, steps: 14 }, // scale: pixels along an edge compared with the picture. steps: samples along a line of sight
  mid: { scale: 0.42, steps: 20 },
  high: { scale: 0.5, steps: 26 },
  finest: { scale: 0.75, steps: 36 },
};
export const EDGES = { off: { samples: 0, smooth: false }, some: { samples: 2, smooth: true }, full: { samples: 4, smooth: true } };
export const GLOW = { off: 0, soft: 0.5, full: 1 };
/** how many pixels the automatic resolution begins with at most */
export const MOST_PIXELS = { low: 1.7e6, mid: 3.2e6, high: 4.8e6 };
