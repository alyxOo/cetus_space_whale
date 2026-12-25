// Reads the painted heights of a world back from the graphics card, so that nobody swims through a mountain.
import { abs, clamp } from '../../core/math.js';
import { renderer } from '../../render/stage.js';

/**
 * Every pixel becomes as high as the higher one of its two neighbours, along a row (step 1) or along a column (step size). What you see close by is painted
 * much finer than this map: a wall, a bank or a small island may lie between two of its pixels, and an animal would swim right through
 */
function widen(heights, size, step) {
  const wide = heights.slice();
  for (let k = 0, next = step; next < heights.length; k++, next++) {
    if (step === 1 && next % size === 0) continue; // it stands in the next row
    if (heights[next] > wide[k]) wide[k] = heights[next];
    if (heights[k] > wide[next]) wide[next] = heights[k];
  }
  return wide;
}

/** the red channel of all six sides of a cube map */
const readRed = (target, size) =>
  Promise.all(
    [0, 1, 2, 3, 4, 5].map(async (face) => {
      const pixels = new Uint8Array(size * size * 4);
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, pixels, face);
      const red = new Uint8Array(size * size);
      for (let i = 0; i < red.length; i++) red[i] = pixels[i * 4];
      return widen(widen(red, size, 1), size, size);
    }),
  );

/** Resolves to a function that gives the height in direction d as it was painted, 0..1, with 0.5 as the sea. Beside a wall it is that of the wall already */
export async function readHeights(target, size) {
  const faces = await readRed(target, size);
  return (d) => {
    const x = abs(d.x);
    const y = abs(d.y);
    const z = abs(d.z);
    let face;
    let u;
    let v;
    let m;
    if (x >= y && x >= z) [face, u, v, m] = d.x > 0 ? [0, -d.z, -d.y, x] : [1, d.z, -d.y, x];
    else if (y >= z) [face, u, v, m] = d.y > 0 ? [2, d.x, d.z, y] : [3, d.x, -d.z, y];
    else [face, u, v, m] = d.z > 0 ? [4, d.x, -d.y, z] : [5, -d.x, -d.y, z];
    const fx = clamp((u / m / 2 + 0.5) * size - 0.5, 0, size - 1.001);
    const fy = clamp((v / m / 2 + 0.5) * size - 0.5, 0, size - 1.001);
    const i = fx | 0;
    const j = fy | 0;
    const a = fx - i;
    const b = fy - j;
    const red = faces[face];
    const k = j * size + i;
    return ((red[k] * (1 - a) + red[k + 1] * a) * (1 - b) + (red[k + size] * (1 - a) + red[k + size + 1] * a) * b) / 255;
  };
}
