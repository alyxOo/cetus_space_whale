// The hammer of a hammerhead: one flat wing across the head.
import { lerp, max, PI, pow, sin, sqrt } from '../../core/math.js';
import { CHART, onChart, PART } from './parts.js';

/**
 * @param {import('./mesh.js').Builder} build
 * @param {import('./drawing.js').Hammer} hammer
 * @param {import('./surface.js').Hull} hull  the head that it grows out of
 * @param {import('./detail.js').Detail['hammer']} cut
 */
export function buildHammer(build, { reach, lead, trail, thick }, hull, { rows, chord }) {
  for (const side of [1, -1])
    for (const face of [1, -1]) {
      const place = (i, j) => {
        const u = i / rows;
        const v = j / chord;
        const profile = pow(max(0, sin(PI * pow(v, 0.72))), 0.62);
        const round = sqrt(max(0, 1 - pow(u, 14)));
        return [side * reach * u, 0.01 + face * thick(u) * 0.5 * profile * round, lerp(lead(u), trail(u), v)];
      };
      const point = (i, j) => {
        const u = i / rows;
        const v = j / chord;
        // painted like the head beside it: s follows the length, f says over or under
        const picture = onChart(CHART.body, 0.012 + 0.085 * v, 0.5 + side * (face > 0 ? 0.02 + 0.1 * u : 0.47 - 0.1 * u));
        const number = build.vertex(place(i, j), [PART.body, side, 0.03 + 0.09 * v, face > 0 ? 0.12 : 0.88], picture);
        if (i === 0) build.middle(number, 0);
      };
      // what lies inside of the head is left out, or one would see its white skin in the open mouth
      const isInside = (i, j) => hull.find(place(i, j)).out < 0.9;
      const hole = (i, j) => isInside(i, j) && isInside(i + 1, j) && isInside(i, j + 1) && isInside(i + 1, j + 1);
      build.patch(rows, chord, point, side * face > 0, hole);
    }
}
