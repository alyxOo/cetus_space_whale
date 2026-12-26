// The skin of a body with a spine: rings from the nose to the tail, each of them from the belly up over the back and down again, with a seam at both lips.
import { abs, lerp, pow } from '../../core/math.js';
import { END } from './drawing.js';
import { CHART, heightOnBody, onChart, PART } from './parts.js';

const STEP = 1e-3; // in s, to find a slope

/**
 * @param {import('./mesh.js').Builder} build
 * @param {import('./drawing.js').TubeDrawing} form
 * @param {import('./surface.js').Skin} skin
 * @param {import('./surface.js').Jaws} jaws
 * @param {import('./detail.js').Detail['tube']} cut
 */
export function* buildTube(build, { mouth, tube, spacing = 1.32 }, skin, jaws, cut) {
  const ring = columnsOf(cut);
  const last = ring.length - 1;
  const stations = Array.from({ length: cut.rings + 1 }, (_, i) => END * pow(i / cut.rings, spacing));
  // one ring goes right to the tip of a jaw that begins farther back
  const chin = mouth.from > 0 ? stations.findIndex((s) => s > mouth.from) : -1;
  if (chin > 0) stations[chin] = mouth.from + 1e-4;
  // and one to the corner of the mouth, where the opening ends
  const distance = (s) => abs(s - mouth.corner);
  stations[stations.reduce((best, s, i) => (distance(s) < distance(stations[best]) ? i : best), 0)] = mouth.corner;

  const underLip = (s, k) => lerp(jaws.lip(s), 1, k);
  const point = (i, j) => {
    const s = stations[i];
    const { side, k, below } = ring[j];
    const f = below ? underLip(s, k) : jaws.lip(s) * k;
    const p = below ? jaws.below(s, k) : skin(s, f);
    p[0] *= side;
    build.vertex(p, [PART.body, side, s, f], onChart(CHART.body, s, heightOnBody(side, k, below)), below ? movesAt(s, k) : undefined);
  };
  /** how much a place on the lower jaw and on the throat goes along with them, and how fast that changes toward the tail */
  const movesAt = (s, k) => {
    const jaw = (at) => jaws.follow(at, k);
    const pouch = (at) => jaws.swell(at, underLip(at, k));
    const slope = (share) => (share(s + STEP) - share(s - STEP)) / (2 * STEP * tube);
    return { jaw: jaw(s), pouch: pouch(s), grows: [slope(jaw), slope(pouch)] };
  };
  const meetsLip = (j) => ring[j].below !== ring[j + 1].below;
  // between the lips there is no skin, or the mouth could not open, and none hangs from the head to the tip of the jaw
  const hole = (i, j) => {
    const s = (stations[i] + stations[i + 1]) / 2;
    if (i === chin - 1 && (ring[j].below || ring[j + 1].below)) return true;
    return meetsLip(j) && s > mouth.from && s < mouth.corner;
  };
  const first = yield* build.spread(cut.rings, last, point, false, hole);

  for (let i = 0; i <= cut.rings; i++) {
    const start = first + i * (last + 1);
    build.seam(start, start + last);
    if (stations[i] > mouth.corner) for (let j = 0; j < last; j++) if (meetsLip(j)) build.seam(start + j, start + j + 1);
  }
}

/** the columns of a ring. below: under the lips, k: from the lip to the belly there, from the back to the lip above */
function columnsOf({ lower, upper }) {
  const ring = [];
  for (let j = 0; j <= lower; j++) ring.push({ side: -1, k: 1 - j / lower, below: true });
  for (let j = 0; j <= upper; j++) ring.push({ side: -1, k: 1 - j / upper, below: false });
  for (let j = 1; j <= upper; j++) ring.push({ side: 1, k: j / upper, below: false });
  for (let j = 0; j <= lower; j++) ring.push({ side: 1, k: j / lower, below: true });
  return ring;
}
