// How finely the parts of a body are cut: `high` on a strong machine for you and whoever is close, `mid` for them on all others, `low` for everybody else.

/**
 * @typedef {object} FinCut
 * @property {number} rows   from the root to the tip
 * @property {number} foot   how many of them lie where the skin of the body flows up into the fin
 * @property {number} chord  pieces from the front to the rear edge
 */
/** @typedef {typeof DETAIL.high} Detail */
export const DETAIL = {
  high: {
    tube: { rings: 190, lower: 25, upper: 28 }, // pieces from nose to tail, and round each side below and above the lips
    fin: { rows: 60, foot: 13, chord: 16 },
    smallFin: { rows: 22, foot: 6, chord: 10 },
    mouth: { rows: 30, across: 22 }, // from the lips to the throat, from lip to lip
    baleen: { share: 1, rows: 3 }, // how many of its plates there are
    teeth: { rows: 3, sides: 7 },
    tongue: { rows: 20, across: 16 }, // from its tip to its root, from edge to edge
    tusk: { rows: 220, sides: 14 },
    hammer: { rows: 38, chord: 16 },
    eye: { round: 20, rows: 12, lid: 7 },
    wings: { spans: 180, chords: 44 }, // of a manta, from tip to tip and from front to rear
    lobe: { rows: 26, across: 10 },
    thinTail: { rows: 60, sides: 7 },
  },
  // a third of the triangles. From where the camera usually is their edges are still shorter than anybody can see
  mid: {
    tube: { rings: 104, lower: 13, upper: 15 },
    fin: { rows: 32, foot: 7, chord: 9 },
    smallFin: { rows: 13, foot: 4, chord: 6 },
    mouth: { rows: 17, across: 13 },
    baleen: { share: 0.6, rows: 2 },
    teeth: { rows: 2, sides: 5 },
    tongue: { rows: 12, across: 10 },
    tusk: { rows: 110, sides: 8 },
    hammer: { rows: 22, chord: 9 },
    eye: { round: 14, rows: 8, lid: 5 },
    wings: { spans: 100, chords: 24 },
    lobe: { rows: 15, across: 6 },
    thinTail: { rows: 34, sides: 7 },
  },
  low: {
    tube: { rings: 56, lower: 6, upper: 8 },
    fin: { rows: 13, foot: 3, chord: 5 },
    smallFin: { rows: 6, foot: 2, chord: 4 },
    mouth: { rows: 9, across: 8 },
    baleen: { share: 0.3, rows: 1 },
    teeth: { rows: 1, sides: 3 },
    tongue: { rows: 6, across: 6 },
    tusk: { rows: 38, sides: 5 }, // its 15 ridges need more than two rows each, or they break up into patches
    hammer: { rows: 8, chord: 4 },
    eye: { round: 8, rows: 4, lid: 3 },
    wings: { spans: 28, chords: 7 },
    lobe: { rows: 7, across: 3 },
    thinTail: { rows: 12, sides: 7 },
  },
};
