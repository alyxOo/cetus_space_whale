// The tusk of a narwhal: its left tooth, which grew through the lip and is wound to the left.
import { cos, pow, sin, smoothstep as step, TAU } from '../../core/math.js';
import { PART } from './parts.js';

/**
 * @param {import('./mesh.js').Builder} build
 * @param {import('./drawing.js').TubeDrawing['tusk']} tusk
 * @param {import('./detail.js').Detail['tusk']} cut
 */
export function buildTusk(build, { at, length, wide, turns }, { rows, sides }) {
  build.patch(rows, sides, (i, j) => {
    const v = i / rows;
    const angle = (j / sides) * TAU;
    const groove = 0.5 + 0.5 * cos(angle * 2 + v * turns * TAU);
    const r = wide * (1 - 0.74 * v) * (1 - pow(v, 26)) * (0.84 + 0.2 * pow(groove, 0.7) * (1 - step(0.9, 1, v)));
    build.vertex([at[0] + cos(angle) * r - 0.02 * v, at[1] + sin(angle) * r - 0.1 * v * v, at[2] + length * v], [PART.tusk, 1, v, groove]);
  });
}
