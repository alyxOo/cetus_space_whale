// The clouds of gas. The shader marches through GAS (post.js), gasAt() answers the same question on the processor side.
// q is the position inside the cloud, -1..1 from edge to edge. kind 0: a full cloud, 1: a hollow shell like a planetary nebula.
import { clamp, exp, max, smoothstep, sqrt } from '../core/math.js';
import { SPREAD } from '../data/scale.js';
import { noiseAt } from './noise.js';

export const MAX_CLOUDS = 8;
const GRAIN = 0.00034 / SPREAD; // size of the billows, one tile of noise per 1 / GRAIN units

export const GAS = `
float shape(vec3 q,float kind,float n){float r=dot(q,q),d=(sqrt(r)-.70)/.15;return kind<.5?.50-r*.86+n:exp(-d*d)*1.15-.62+n*.95;}
float gas(vec3 p,vec3 q,float kind){float r=dot(q,q);vec3 u=p*${GRAIN.toFixed(9)};float a=VOL(u).r,b=VOL(u*3.7+a*.21).g,c=VOL(u*13.+b*.3).g;return clamp(shape(q,kind,(a-.5)*2.7+(b-.5)*.95+(c-.5)*.34)*(1.-smoothstep(.62,1.,r))*1.55,0.,1.);}
float thinGas(vec3 p,vec3 q,float kind){float r=dot(q,q);return clamp(shape(q,kind,(VOL(p*${GRAIN.toFixed(9)}).r-.5)*2.7)*(1.-smoothstep(.62,1.,r))*1.55,0.,1.);}
`;

/**
 * A black hole stands in a picture of its own, which hides all that lies behind it, gas as well, and melts away toward its rim. See world/phenomena/galaxy/black-hole.js.
 * GLSL: hidden(miss, ahead, far), 0..1, how much of that picture a ray meets. It passes the middle at `miss`, `ahead` units away from the eye, which is `far` from the middle.
 * All of them count in radii of the picture. Below 0 the middle lies behind you, and nothing of it is in the way
 */
export const HIDDEN =
  'float hidden(float miss,float ahead,float far){return (1.-smoothstep(.42,.97,miss))*(far<1.?smoothstep(-.042,.293,ahead):step(0.,ahead));}';

/** density of the gas at p, 0..1 */
export function gasAt(clouds, p) {
  let densest = 0;
  for (const c of clouds) {
    const x = ((p.x - c.position.x) / c.radius) * c.stretch.x;
    const y = ((p.y - c.position.y) / c.radius) * c.stretch.y;
    const z = ((p.z - c.position.z) / c.radius) * c.stretch.z;
    const r = x * x + y * y + z * z;
    if (r >= 1) continue;
    const a = noiseAt(p.x * GRAIN, p.y * GRAIN, p.z * GRAIN);
    const k = GRAIN * 3.7;
    const b = noiseAt(p.x * k + a * 0.21, p.y * k + a * 0.21, p.z * k + a * 0.21, 1);
    const n = (a - 0.5) * 2.7 + (b - 0.5) * 0.95;
    const d = (sqrt(r) - 0.7) / 0.15;
    const shape = c.kind ? exp(-d * d) * 1.15 - 0.62 + n * 0.95 : 0.5 - r * 0.86 + n;
    densest = max(densest, clamp(shape * (1 - smoothstep(0.62, 1, r)) * 1.55));
  }
  return densest;
}
