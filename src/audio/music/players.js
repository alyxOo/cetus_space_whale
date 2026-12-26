// Who plays in the band: from how many awake worlds on, how loud, and how much of it goes into reverb and echo.

/**
 * joins, leaves: at how many awake worlds this player comes in, and at how many it goes again
 * loud: how loud it is when it plays out
 * way: steady players are always as loud as they play. Soft ones dip a little with every kick drum, which makes the music breathe.
 *   Strings do the same and run through a chorus
 * reverb, echo: how much of it goes there
 * @typedef {{ joins: number, leaves?: number, loud: number, way: 'strings' | 'soft' | 'steady', reverb?: number, echo?: number }} Player
 */
/** @type {Record<string, Player>} */
export const PLAYERS = {
  pad: { joins: 0, loud: 0.05, way: 'strings', reverb: 0.35 },
  choir: { joins: 0, loud: 0.055, way: 'strings', reverb: 0.7 },
  deep: { joins: 0, loud: 0.075, way: 'steady', reverb: 0.1 },
  bell: { joins: 0, loud: 0.1, way: 'steady', reverb: 0.8, echo: 0.45 },
  pulse: { joins: 0, leaves: 1, loud: 0.075, way: 'soft' }, // until the bass takes over
  bass: { joins: 1, loud: 0.1, way: 'soft' },
  kick: { joins: 2, loud: 0.62, way: 'steady' },
  hat: { joins: 2, loud: 0.24, way: 'steady' },
  arp: { joins: 3, loud: 0.062, way: 'soft', reverb: 0.18, echo: 0.5 },
  snare: { joins: 4, loud: 0.46, way: 'steady', reverb: 0.12 },
  lead: { joins: 5, loud: 0.098, way: 'soft', reverb: 0.4, echo: 0.32 },
  harmony: { joins: 6, loud: 0.056, way: 'soft', reverb: 0.4, echo: 0.2 },
};
