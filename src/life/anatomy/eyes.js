// The eyes: a ball under two lids.
import { abs, acos, cos, lerp, min, PI, pow, sin, TAU } from '../../core/math.js';
import { CHART, onChart, PART } from './parts.js';

/**
 * Builds both of them. Returns where they are and how large
 * @param {import('./mesh.js').Builder} build
 * @param {import('./drawing.js').Eye} eye
 * @param {number[]} spot  the place of the left one
 * @param {import('./detail.js').Detail['eye']} cut
 */
export function buildEyes(build, { size, sink }, spot, cut) {
  return [1, -1].map((side) => {
    const at = [side * (spot[0] - size * sink), spot[1], spot[2]];
    addBall(build, at, side, size, cut);
    addLids(build, at, side, { size, sink }, cut);
    return { at, size };
  });
}

/** its mark holds the angle from the outward axis and the way around it */
function addBall(build, at, side, size, { round, rows }) {
  const point = (i, j) => {
    const a = (i / round) * TAU;
    const b = (j / rows) * PI * 0.62;
    const p = [at[0] + side * cos(b) * size, at[1] + sin(b) * sin(a) * size, at[2] + sin(b) * cos(a) * size];
    build.vertex(p, [PART.eye, side, b / PI, a]);
  };
  build.patch(round, rows, point, side > 0);
}

function addLids(build, at, side, { size, sink }, { round, lid }) {
  const meet = 0.88 * sin(acos(min(0.95, sink * 0.9))); // the lids meet where the ball sinks into the skin
  for (const up of [1, -1]) {
    const point = (i, j) => {
      const a = (i / round - 0.5) * PI * 1.24;
      const t = j / lid;
      const corner = pow(min(1, sin(min(PI / 2, abs(a))) / meet), 2.6);
      const open = lerp(up > 0 ? 0.5 : -0.56, -0.05, corner);
      const l = lerp(up * 1.66, open, t);
      const r = size * (1.117 + 0.156 * sin(pow(t, 1.4) * PI));
      const p = [at[0] + side * cos(a) * cos(l) * r, at[1] + sin(l) * r, at[2] + sin(a) * cos(l) * r * 1.12];
      build.vertex(p, [PART.lid, side, t, up], onChart(CHART.lid, 0.1 + (0.8 * i) / round, 0.1 + 0.8 * t));
    };
    build.patch(round, lid, point, side * up > 0);
  }
}
