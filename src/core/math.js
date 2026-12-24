// Small maths helpers that every other module uses.
import { Vector3 } from 'three';

export const { sin, cos, tan, abs, min, max, exp, log, pow, PI, hypot, sqrt, floor, ceil, round, atan2, asin, acos, sign } = Math;
export const TAU = PI * 2;

export const clamp = (x, low = 0, high = 1) => (x < low ? low : x > high ? high : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** 0..1 in, 0..1 out, soft at both ends */
export const ease = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
/** 0 below a, 1 above b, soft in between */
export const smoothstep = (a, b, x) => ease((x - a) / (b - a));
/** moves a toward b, independent of the frame rate. rate: how much per second */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - exp(-rate * dt));
/** a bell curve around center */
export const bump = (x, center, width) => exp(-(((x - center) / width) ** 2));

export const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const UP = Object.freeze(v3(0, 1, 0));

/** hex colour to linear light, as a Vector3 */
export const linear = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return v3(...[n >> 16, (n >> 8) & 255, n & 255].map((c) => pow(c / 255, 2.2)));
};

/** A smooth curve through points, used for every silhouette: xs ascending, ys the values there */
export const curve = (xs, ys) => {
  const n = xs.length;
  const slope = (i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  const m = xs.map((_, i) => (i === 0 ? slope(0) : i === n - 1 ? slope(n - 2) : (slope(i - 1) + slope(i)) / 2));
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = clamp((x - xs[i]) / h);
    const s = t * t * (3 - 2 * t);
    return ys[i] * (1 - s) + ys[i + 1] * s + h * (m[i] * t * (1 - t) * (1 - t) - m[i + 1] * t * t * (1 - t));
  };
};
