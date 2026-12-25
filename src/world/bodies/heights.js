// Reads the painted heights of a world back from the graphics card, so that nobody swims through a mountain: once those of the whole world from its
// coarse map, and around the eye, tile by tile, those that are really drawn there.
import { abs, clamp, cos, lerp, max, min, sign, sin, TAU, v3 } from '../../core/math.js';
import { renderer } from '../../render/stage.js';

const TILES = 8; // of the sharp map, along each edge of a side of the cube
const AROUND = [0.12, 0.05]; // radians from the eye. So far around it the tiles have to be there, and it looks at two circles to find out which these are
const POINTS = 8; // on each circle
const MOVED = 0.02; // radians. When the eye is so much farther on, it looks again
const MOST = 16; // tiles that are kept
const SEA_LEVEL = 128; // the first byte that is land
const FINE = 256; // steps between two bytes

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

/** the four numbers of every pixel in a part of one side of a cube map, 0..255 */
async function readPixels(target, { side, x = 0, y = 0, width, height }) {
  const pixels = new Uint8Array(width * height * 4);
  renderer.setRenderTarget(null); // three.js cannot go back to a cube map that is just being painted
  await renderer.readRenderTargetPixelsAsync(target, x, y, width, height, pixels, side);
  return pixels;
}
/**
 * The heights in a part of one side of a cube map, 0..255. isFine: below the sea the second channel says what is lost in the first one, see paintCode() in
 * surfaces.js, so here they count in steps of 1 / FINE
 */
async function readRed(target, part, isFine) {
  const { width, height } = part;
  const pixels = await readPixels(target, part);
  const red = isFine ? new Uint16Array(width * height) : new Uint8Array(width * height);
  for (let i = 0; i < red.length; i++) {
    const high = pixels[i * 4];
    red[i] = isFine ? max(0, high * FINE + (high < SEA_LEVEL ? pixels[i * 4 + 1] - FINE / 2 : 0)) : high;
  }
  return red;
}
/** the largest number in there */
const most = (red) => (red instanceof Uint16Array ? 255 * FINE : 255);

/** where a direction lies on a cube map, as OpenGL defines it: on which side, and how far along its two edges, from 0 to 1 */
const spot = { side: 0, x: 0, y: 0 };
function find(d) {
  const x = abs(d.x);
  const y = abs(d.y);
  const z = abs(d.z);
  let u;
  let v;
  let m;
  if (x >= y && x >= z) [spot.side, u, v, m] = d.x > 0 ? [0, -d.z, -d.y, x] : [1, d.z, -d.y, x];
  else if (y >= z) [spot.side, u, v, m] = d.y > 0 ? [2, d.x, d.z, y] : [3, d.x, -d.z, y];
  else [spot.side, u, v, m] = d.z > 0 ? [4, d.x, -d.y, z] : [5, -d.x, -d.y, z];
  spot.x = u / m / 2 + 0.5;
  spot.y = v / m / 2 + 0.5;
  return spot;
}
/** the pixels that a place between 0 and 1 lies between, counted from the middle of the first one */
const pixelAt = (place, size) => clamp(place * size - 0.5, 0, size - 1.001);
/** the height between four pixels, 0..1. width: pixels in a row */
function between(red, width, x, y) {
  const i = x | 0;
  const j = y | 0;
  const a = x - i;
  const b = y - j;
  const k = j * width + i;
  return ((red[k] * (1 - a) + red[k + 1] * a) * (1 - b) + (red[k + width] * (1 - a) + red[k + width + 1] * a) * b) / most(red);
}

const mirrored = v3();
/**
 * Where two sides of the cube meet, the graphics card mixes the pixels to the left and to the right of the seam. Read by itself each side would end with a
 * step there, as high as a cliff. The other side is a mirror image: the two largest numbers of a direction change places.
 * read(direction) gives the height on one side, or null if it is not there
 */
const acrossSeams = (read, size) => (d) => {
  const here = read(d);
  const x = abs(d.x);
  const y = abs(d.y);
  const z = abs(d.z);
  const first = max(x, y, z);
  const second = max(min(x, y), min(max(x, y), z));
  const inside = ((1 - second / first) * size) / 2; // pixels to the seam
  if (inside >= 0.5 || here === null) return here;
  const long = x === first ? 'x' : y === first ? 'y' : 'z';
  const next = long !== 'x' && x === second ? 'x' : long !== 'y' && y === second ? 'y' : 'z';
  mirrored.copy(d);
  mirrored[long] = sign(d[long]) * second;
  mirrored[next] = sign(d[next]) * first;
  const there = read(mirrored);
  return there === null ? here : lerp(there, here, 0.5 + inside);
};

/** Resolves to a function that gives the height in direction d as it was painted, 0..1, with 0.5 as the sea. Beside a wall it is that of the wall already */
export async function readHeights(target, size, isFine = false) {
  const sides = await Promise.all(
    [0, 1, 2, 3, 4, 5].map(async (side) => {
      const red = await readRed(target, { side, width: size, height: size }, isFine);
      return widen(widen(red, size, 1), size, size);
    }),
  );
  return acrossSeams((d) => {
    const { side, x, y } = find(d);
    return between(sides[side], size, pixelAt(x, size), pixelAt(y, size));
  }, size);
}

/** Resolves to a function that gives the mask in direction d, 0..1. What it means stands in the recipe: cracks, lakes of fire, lights of a city */
export async function readMask(target, size) {
  const sides = await Promise.all(
    [0, 1, 2, 3, 4, 5].map(async (side) => {
      const pixels = await readPixels(target, { side, width: size, height: size });
      return pixels.filter((_, i) => i % 4 === 3);
    }),
  );
  return (d) => {
    const { side, x, y } = find(d);
    return sides[side][((y * size) | 0) * size + ((x * size) | 0)] / 255;
  };
}

/**
 * The heights around the eye, exactly as they are drawn: narrow rivers are open down to the water, and small islands are where you see them.
 * The sharp map is too large to be kept a second time, so only a few tiles of it are read back. target: that of the sharp map
 */
export function createCloseUp(target, size, isFine = false) {
  const pixels = size / TILES; // along the edge of a tile
  const tiles = new Map(); // by their number, null while one is on its way. Those that were around the eye last stand at the end
  const last = v3();
  const a = v3();
  const b = v3();
  const point = v3();
  const numberOf = (side, column, row) => (side * TILES + row) * TILES + column;
  /** a tile holds one more column and row, the first of its neighbours, unless the side ends there */
  const wide = (place) => min(pixels + 1, size - place * pixels);

  async function fetch(side, column, row) {
    const number = numberOf(side, column, row);
    tiles.set(number, null);
    const part = { side, x: column * pixels, y: row * pixels, width: wide(column), height: wide(row) };
    const red = await readRed(target, part, isFine).catch(() => null);
    if (!tiles.has(number)) return; // too late, the eye is somewhere else
    if (red) tiles.set(number, red);
    else tiles.delete(number);
  }
  function want(d) {
    const { side, x, y } = find(d);
    const column = (pixelAt(x, size) / pixels) | 0;
    const row = (pixelAt(y, size) / pixels) | 0;
    const number = numberOf(side, column, row);
    const tile = tiles.get(number);
    if (tile === undefined) return void fetch(side, column, row);
    tiles.delete(number);
    tiles.set(number, tile);
  }

  return {
    /** d: the direction of the eye. Reads the tiles around it that are not there yet, and lets go of those that have been far away for the longest time */
    fetchAround(d) {
      if (last.distanceToSquared(d) < MOVED ** 2) return;
      last.copy(d);
      a.set(-d.z, 0, d.x);
      if (a.lengthSq() < 0.01) a.set(0, d.z, -d.y);
      a.normalize();
      b.crossVectors(d, a);
      for (const far of AROUND)
        for (let i = 0; i < POINTS; i++) {
          const angle = (i / POINTS) * TAU;
          point.copy(d).addScaledVector(a, far * cos(angle));
          want(point.addScaledVector(b, far * sin(angle)));
        }
      want(d);
      for (const number of tiles.keys()) if (tiles.size > MOST) tiles.delete(number);
    },
    /** as readHeights(), or null where no tile is there */
    at: acrossSeams((d) => {
      const { side, x, y } = find(d);
      const across = pixelAt(x, size);
      const down = pixelAt(y, size);
      const column = (across / pixels) | 0;
      const row = (down / pixels) | 0;
      const tile = tiles.get(numberOf(side, column, row));
      return tile ? between(tile, wide(column), across - column * pixels, down - row * pixels) : null;
    }, size),
  };
}
