// The grid that lies over a world, for everything that has its place on the ground: a cube blown up to a ball, each of its sides cut into cells.
// Which cells are around the eye, and where a place in a cell is. No drawing, so tests cover it.
import { asin, atan2, floor, max, min, PI, round, sin, sqrt, tan } from '../../core/math.js';

const SIDE = PI / 2; // so many radians a side of the cube spans, from the middle of one edge to that of the other
const CORNER = 0.82; // from the middle of a cell to its farthest corner at most, as a share of its width. Close to the corners of the cube they are slanted

/** @typedef {ReturnType<typeof createGrid>} Grid */

/** how far to both sides of its middle a circle on a ball reaches, seen from an axis. reach: its radius, off: where its middle lies along this axis, -1 to 1 */
function widthOf(reach, off) {
  const left = sqrt(max(0, 1 - off * off));
  return sin(reach) >= left ? PI : asin(sin(reach) / left);
}

/**
 * radius: that of the world, wide: how wide a cell should be, both in units
 */
export function createGrid(radius, wide) {
  const count = max(1, round((SIDE * radius) / wide)); // cells along an edge of a side
  const turn = SIDE / count; // how wide a cell is, in radians
  const corner = turn * CORNER;
  const cellAt = (angle) => min(count - 1, max(0, floor((angle / SIDE + 0.5) * count)));

  /** writes to out the direction of a place on a side of the cube. x, y: 0 to 1 along its edges. They divide angles and not lengths, so all cells are nearly equal */
  function toward(side, x, y, out) {
    const axis = side >> 1;
    out.setComponent(axis, side & 1 ? -1 : 1);
    out.setComponent((axis + 1) % 3, tan((x - 0.5) * SIDE));
    out.setComponent((axis + 2) % 3, tan((y - 0.5) * SIDE));
    return out.normalize();
  }
  /** writes to out the direction of a place in a cell. x, y: 0 to 1, from one edge of the cell to the other */
  function placeIn(cell, x, y, out) {
    const i = cell % count;
    const rest = (cell - i) / count;
    const j = rest % count;
    return toward((rest - j) / count, (i + x) / count, (j + y) / count, out);
  }

  return {
    /** in radians, from the middle of a cell to its farthest corner */
    corner,
    placeIn,
    /**
     * Calls found(cell, closeness) for every cell that a circle around a direction touches, and for no other. closeness: the cosine of the angle between the
     * direction and the middle of the cell. Cells have a number for ever
     * @param {import('three').Vector3} eye  a direction of length 1, in the space of the world
     * @param {number} reach  the radius of the circle in radians, half a radian at most
     * @param {import('three').Vector3} middle  scratch: the middle of the cell while found() runs
     * @param {(cell: number, closeness: number) => void} found
     */
    around(eye, reach, middle, found) {
      const wanted = reach + corner;
      const least = Math.cos(wanted);
      for (let side = 0; side < 6; side++) {
        const axis = side >> 1;
        const out = eye.getComponent(axis) * (side & 1 ? -1 : 1);
        const right = eye.getComponent((axis + 1) % 3);
        const up = eye.getComponent((axis + 2) % 3);
        const x = atan2(right, out);
        const y = atan2(up, out);
        const wideX = widthOf(wanted, up);
        const wideY = widthOf(wanted, right);
        if (x - wideX > SIDE / 2 || x + wideX < -SIDE / 2 || y - wideY > SIDE / 2 || y + wideY < -SIDE / 2) continue;
        const [i0, i1, j0, j1] = [x - wideX, x + wideX, y - wideY, y + wideY].map(cellAt);
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const cell = (side * count + j) * count + i;
            const closeness = placeIn(cell, 0.5, 0.5, middle).dot(eye);
            if (closeness >= least) found(cell, closeness);
          }
      }
    },
  };
}
