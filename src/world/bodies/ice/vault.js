// The shape of the underside of a shell of ice: rounded pouches that hang down into the sea, with thin creases between them. What is drawn and what one bumps
// against have to agree about it, so it stands here twice, for shaders and for everybody else.
import { Vector3 } from 'three';
import { abs, min, smoothstep } from '../../../core/math.js';
import { noiseAt } from '../../../render/noise.js';

const TILE = 150; // units after which the pouches come again
const HANGS = 0.065; // of the depth of the sea. So far down hang the largest of them
const RIM = [1, 24]; // units from the edge of a hole. There the ice is as thick as its walls are high, and from the second on it hangs down as everywhere else
const LARGE = 0.76; // the share of the large pouches, the rest are small ones on them
const SMALL = { scale: 1.1, off: 0.3 };
const STEEP = 2.8; // how narrow the creases are

/**
 * Shader code. uVault: x tiles in a radius, y how far the pouches hang down, z how high the ceiling is without them, in units above the radius of the world
 *   vaultAt(P, open)  how high the ceiling is. open: units from P to the edge of the nearest hole, see openAt() in outline.js
 */
export const VAULT = `
uniform vec3 uVault;
float pouch(float n){float x=min(abs(n-.5)*${STEEP.toFixed(2)},1.);return x*(2.-x);}
float vaultAt(vec3 P,float open){
  vec3 q=P*uVault.x;
  return uVault.z
    -uVault.y
      *mix(pouch(VOL(q*${SMALL.scale.toFixed(2)}+${SMALL.off.toFixed(2)}).g),pouch(VOL(q).r),${LARGE.toFixed(2)})
      *smoothstep(${RIM.map((x) => x.toFixed(1)).join()},-open);
}`;

const pouch = (n) => {
  const x = min(abs(n - 0.5) * STEEP, 1);
  return x * (2 - x);
};
/** radius: that of the world, deep: how deep the sea is, roof: how high the underside of the ice is without the pouches, all in units */
export function createVault({ radius, deep, roof }) {
  const tiles = radius / TILE;
  const hangs = deep * HANGS;
  return {
    uniforms: { uVault: { value: new Vector3(tiles, hangs, roof) } },
    /** the same as vaultAt() above. d: a direction in the space of the world */
    at({ x, y, z }, open) {
      const [px, py, pz] = [x * tiles, y * tiles, z * tiles];
      const { scale, off } = SMALL;
      const large = pouch(noiseAt(px, py, pz, 0));
      const small = pouch(noiseAt(px * scale + off, py * scale + off, pz * scale + off, 1));
      return roof - hangs * (LARGE * large + (1 - LARGE) * small) * smoothstep(...RIM, -open);
    },
  };
}
