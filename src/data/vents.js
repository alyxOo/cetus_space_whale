// Where the ground of a world throws something up: geysers, volcanoes, fountains of light and whirls of dust.

/**
 * @typedef {'geyser' | 'volcano' | 'sparks' | 'whirl'} VentKind
 *
 * @typedef {object} VentSpec
 * @property {VentKind} kind
 * @property {number[]} [at] latitude and longitude in degrees, east is positive. Else it stands where the ground suits it
 * @property {number} [high] how high it reaches, as a share of the radius
 * @property {boolean} [always] it never rests
 * @property {import('../render/plumes.js').PlumeKind} [cloud] what hangs over it, else what belongs to its kind
 * @property {string[]} [ink] its colours: what flies up, and its glow. Else those that belong to its kind
 * @property {number} [lamp] which ink of its world glows in its mouth, if the ground around it has a light of its own
 */

/** the real ones. What the game says about them, and where it comes from, stands in research/space.md */
export const REAL_VENTS = /** @type {Record<string, VentSpec[]>} */ ({
  earth: [
    { kind: 'geyser', at: [64.31, -20.3], high: 0.034 }, // Strokkur in Iceland, every six to ten minutes
    { kind: 'geyser', at: [44.46, -110.83], high: 0.034 }, // Old Faithful
    { kind: 'geyser', at: [54.43, 160.14], high: 0.034 }, // the valley of geysers in Kamchatka
    { kind: 'geyser', at: [-22.33, -68.01], high: 0.034 }, // El Tatio in the Andes
    { kind: 'volcano', at: [38.79, 15.21] }, // Stromboli, which has hardly ever been quiet for two thousand years
    { kind: 'volcano', at: [19.42, -155.29] }, // Kilauea
    { kind: 'volcano', at: [31.59, 130.66] }, // Sakurajima
    { kind: 'volcano', at: [-19.53, 169.44] }, // Yasur
    { kind: 'volcano', at: [-77.53, 167.15] }, // Erebus in the ice of Antarctica
  ],
  // dust devils, wherever it is warm enough
  mars: Array.from({ length: 12 }, () => ({ kind: 'whirl' })),
  // plumes as high as in reality: 300 to 500 kilometres for those like Pele, less than 100 for those like Prometheus
  io: [
    { kind: 'volcano', at: [-18.7, 104.7], high: 0.2, always: true }, // Pele
    { kind: 'volcano', at: [13, 51.2], high: 0.08 }, // Loki, the largest lake of lava
    { kind: 'volcano', at: [-1.5, -153.9], high: 0.05, always: true }, // Prometheus
    { kind: 'volcano', at: [62.8, -123.5], high: 0.2 }, // Tvashtar
    { kind: 'volcano', at: [-29.3, 150.3], high: 0.06 }, // Marduk
    { kind: 'volcano', at: [24.5, -114.7], high: 0.05, always: true }, // Amirani
    { kind: 'volcano', at: [-45, -57], high: 0.05 }, // Masubi
  ],
  // jets out of the four tiger stripes, which all lie within twenty degrees of the south pole. Where on them is made up
  enceladus: [
    { kind: 'geyser', at: [-81, 35], high: 0.42, always: true, cloud: 'jets', ink: ['#e4f2ff', '#000000'] },
    { kind: 'geyser', at: [-76, 322], high: 0.42, always: true, cloud: 'jets', ink: ['#e4f2ff', '#000000'] },
    { kind: 'geyser', at: [-86, 230], high: 0.42, always: true, cloud: 'jets', ink: ['#e4f2ff', '#000000'] },
    { kind: 'geyser', at: [-78, 140], high: 0.42, always: true, cloud: 'jets', ink: ['#e4f2ff', '#000000'] },
    { kind: 'geyser', at: [-83, 285], high: 0.36, always: true, cloud: 'jets', ink: ['#e4f2ff', '#000000'] },
    { kind: 'geyser', at: [-74, 60], high: 0.36, always: true, cloud: 'jets', ink: ['#e4f2ff', '#000000'] },
  ],
  // eight kilometres high in truth, which is next to nothing beside such a moon. Here you can see them
  triton: [
    { kind: 'geyser', at: [-57, 35], high: 0.1, always: true, cloud: 'ash', ink: ['#3a3840', '#2c3440'] }, // Hili
    { kind: 'geyser', at: [-50.5, 0], high: 0.1, always: true, cloud: 'ash', ink: ['#3a3840', '#2c3440'] }, // Mahilani
    { kind: 'geyser', at: [-62, 340], high: 0.08, cloud: 'ash', ink: ['#3a3840', '#2c3440'] },
  ],
});

/** and the invented ones: how many of which kind stand on which ground, and which ink glows there, see world/surfaces/ */
export const INVENTED_VENTS = /** @type {Record<string, { kind: VentKind, count: number, lamp?: number }>} */ ({
  ocean: { kind: 'geyser', count: 7 },
  forest: { kind: 'geyser', count: 7 },
  reef: { kind: 'geyser', count: 7 },
  haze: { kind: 'geyser', count: 6 },
  eyeball: { kind: 'geyser', count: 8 },
  ice: { kind: 'geyser', count: 12, lamp: 3 },
  city: { kind: 'geyser', count: 9 },
  lava: { kind: 'volcano', count: 12 },
  crystal: { kind: 'sparks', count: 11 },
  salt: { kind: 'whirl', count: 9 },
  dunes: { kind: 'whirl', count: 12 },
});
