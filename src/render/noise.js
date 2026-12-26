// A small block of tileable noise, for gas, clouds and fine detail. Shaders read it with VOL(p): .r is coarse, .g is fine.
import * as THREE from 'three';
import { clamp, floor, lerp } from '../core/math.js';
import { random } from '../core/random.js';
import { shared } from './stage.js';

const SIZE = 64; // points along each edge of the block
// layers: how many cells one of them has along an edge, and how strong it is
const COARSE = {
  contrast: 0.62,
  layers: [
    [4, 1],
    [8, 0.5],
    [16, 0.25],
  ],
};
const FINE = {
  contrast: 0.68,
  layers: [
    [10, 1],
    [20, 0.55],
  ],
};

/** what the points of the block find along one axis of a grid: the corners on both sides, the way from the first one, and that with soft ends */
function measureCells(cells) {
  const low = new Uint32Array(SIZE);
  const high = new Uint32Array(SIZE);
  const way = new Float64Array(SIZE);
  const soft = new Float64Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    const at = (i / SIZE) * cells;
    const t = at - floor(at);
    low[i] = floor(at) % cells;
    high[i] = (floor(at) + 1) % cells;
    way[i] = t;
    soft[i] = t * t * t * (t * (t * 6 - 15) + 10);
  }
  return { low, high, way, soft };
}

/** adds gradient noise: every corner of a grid has a direction, and each point in between listens to the eight corners around it */
function addLayer(sum, cells, strength) {
  const directions = new Float32Array(cells ** 3 * 3);
  for (let i = 0; i < directions.length; i += 3) random.ball().normalize().toArray(directions, i);
  const { low, high, way, soft } = measureCells(cells);
  /** what the two corners say that lie beside point i in one row of the grid. y and z: the way from that row */
  const listen = (row, i, y, z) => {
    const a = (row + low[i]) * 3;
    const b = (row + high[i]) * 3;
    return lerp(
      directions[a] * way[i] + directions[a + 1] * y + directions[a + 2] * z,
      directions[b] * (way[i] - 1) + directions[b + 1] * y + directions[b + 2] * z,
      soft[i],
    );
  };
  let n = 0;
  for (let k = 0; k < SIZE; k++)
    for (let j = 0; j < SIZE; j++) {
      const [y, z] = [way[j], way[k]];
      const [near, far] = [low[k] * cells * cells, high[k] * cells * cells];
      const [below, above] = [low[j] * cells, high[j] * cells];
      for (let i = 0; i < SIZE; i++)
        sum[n++] +=
          strength *
          lerp(
            lerp(listen(near + below, i, y, z), listen(near + above, i, y - 1, z), soft[j]),
            lerp(listen(far + below, i, y, z - 1), listen(far + above, i, y - 1, z - 1), soft[j]),
            soft[k],
          );
    }
}

function createBlock() {
  const points = new Uint8Array(SIZE ** 3 * 2);
  for (const [channel, { contrast, layers }] of [COARSE, FINE].entries()) {
    const sum = new Float32Array(SIZE ** 3);
    for (const [cells, strength] of layers) addLayer(sum, cells, strength);
    for (let i = 0; i < sum.length; i++) points[i * 2 + channel] = clamp(0.5 + sum[i] * contrast) * 255;
  }
  return points;
}

// Made while the files load, because it takes the first numbers out of `random`: whoever draws from it later relies on that
const block = createBlock();

const texture = new THREE.Data3DTexture(block, SIZE, SIZE, SIZE);
Object.assign(texture, {
  internalFormat: 'RG8',
  format: THREE.RGFormat,
  type: THREE.UnsignedByteType,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  wrapR: THREE.RepeatWrapping,
  unpackAlignment: 1,
  needsUpdate: true,
});
shared.uVol.value = texture;

/** where a place lies on the block, which repeats, counted in points */
const onBlock = (t) => (t - floor(t)) * SIZE - 0.5;
/** the point beside the last one is the first one again */
const around = (i) => (i + SIZE) % SIZE;
const point = (i, j, k, channel) => block[(around(i) + around(j) * SIZE + around(k) * SIZE * SIZE) * 2 + channel];
const inRow = (x, j, k, channel) => {
  const i = floor(x);
  return lerp(point(i, j, k, channel), point(i + 1, j, k, channel), x - i);
};
const inSheet = (x, y, k, channel) => {
  const j = floor(y);
  return lerp(inRow(x, j, k, channel), inRow(x, j + 1, k, channel), y - j);
};
/** the same noise on the processor side. channel 0 is coarse, 1 is fine */
export function noiseAt(x, y, z, channel = 0) {
  const at = onBlock(z);
  const k = floor(at);
  return lerp(inSheet(onBlock(x), onBlock(y), k, channel), inSheet(onBlock(x), onBlock(y), k + 1, channel), at - k) / 255;
}
