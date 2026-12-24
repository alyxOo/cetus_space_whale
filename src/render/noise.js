// A small block of tileable noise, for gas, clouds and fine detail. Shaders read it with VOL(p): .r is coarse, .g is fine.
import * as THREE from 'three';
import { clamp, floor, lerp } from '../core/math.js';
import { random } from '../core/random.js';
import { shared } from './stage.js';

const VN = 64,
  volume = new Uint8Array(VN ** 3 * 2);
{
  const layer = (P, out, amp) => {
    // gradient noise with period P
    const G = new Float32Array(P * P * P * 3);
    for (let i = 0; i < G.length; i += 3) {
      const v = random.ball().normalize();
      G[i] = v.x;
      G[i + 1] = v.y;
      G[i + 2] = v.z;
    }
    const I = [],
      J = [],
      F = [],
      E = [];
    for (let i = 0; i < VN; i++) {
      const x = (i / VN) * P,
        k = floor(x),
        f = x - k;
      I.push(k % P);
      J.push((k + 1) % P);
      F.push(f);
      E.push(f * f * f * (f * (f * 6 - 15) + 10));
    }
    const d = (i, j, k, x, y, z) => {
      const o = (i + j * P + k * P * P) * 3;
      return G[o] * x + G[o + 1] * y + G[o + 2] * z;
    };
    for (let z = 0, n = 0; z < VN; z++)
      for (let y = 0; y < VN; y++)
        for (let x = 0; x < VN; x++, n++) {
          const a = I[x],
            A = J[x],
            b = I[y],
            B = J[y],
            c = I[z],
            C = J[z],
            f = F[x],
            g = F[y],
            h = F[z],
            u = E[x],
            v = E[y],
            w = E[z];
          const p = lerp(
              lerp(d(a, b, c, f, g, h), d(A, b, c, f - 1, g, h), u),
              lerp(d(a, B, c, f, g - 1, h), d(A, B, c, f - 1, g - 1, h), u),
              v,
            ),
            q = lerp(
              lerp(d(a, b, C, f, g, h - 1), d(A, b, C, f - 1, g, h - 1), u),
              lerp(d(a, B, C, f, g - 1, h - 1), d(A, B, C, f - 1, g - 1, h - 1), u),
              v,
            );
          out[n] += amp * lerp(p, q, w);
        }
  };
  const a = new Float32Array(VN ** 3),
    b = new Float32Array(VN ** 3);
  layer(4, a, 1);
  layer(8, a, 0.5);
  layer(16, a, 0.25);
  layer(10, b, 1);
  layer(20, b, 0.55);
  for (let i = 0; i < a.length; i++) {
    volume[i * 2] = clamp(0.5 + a[i] * 0.62) * 255;
    volume[i * 2 + 1] = clamp(0.5 + b[i] * 0.68) * 255;
  }
}
export const noiseTexture = new THREE.Data3DTexture(volume, VN, VN, VN);
Object.assign(noiseTexture, {
  internalFormat: 'RG8',
  format: THREE.RGFormat,
  type: THREE.UnsignedByteType,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  wrapR: THREE.RepeatWrapping,
  unpackAlignment: 1,
});
noiseTexture.needsUpdate = true;
/** the same noise on the processor side. channel 0 is coarse, 1 is fine */
export const noiseAt = (x, y, z, ch = 0) => {
  const w = (t) => {
      t = (t - floor(t)) * VN - 0.5;
      const i = floor(t);
      return [(i + VN) % VN, (i + 1) % VN, t - i];
    },
    [a, A, u] = w(x),
    [b, B, v] = w(y),
    [c, C, k] = w(z),
    g = (i, j, l) => volume[(i + j * VN + l * VN * VN) * 2 + ch];
  return (
    lerp(
      lerp(lerp(g(a, b, c), g(A, b, c), u), lerp(g(a, B, c), g(A, B, c), u), v),
      lerp(lerp(g(a, b, C), g(A, b, C), u), lerp(g(a, B, C), g(A, B, C), u), v),
      k,
    ) / 255
  );
};

shared.uVol.value = noiseTexture;
