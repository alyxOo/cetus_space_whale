import { linear, v3 } from '../src/core/math.js';
const rgb = (c, more) => (typeof c === 'string' ? linear(c).toArray() : c).concat(more);
export const numbersOf = (k) =>
  new Float32Array([
    ...v3(...(k.axis ?? [0, 1, 0])).normalize().toArray(), k.comb ?? 0,
    ...(k.seed ?? [0, 0, 0]), k.radial ?? 0,
    ...k.grain, k.wobble ?? 0,
    ...(k.form ?? [0, 1, 0]), k.shell ?? 0,
    ...k.bells,
    ...k.amps, k.opacity, k.dustOpacity ?? 0,
    ...k.line,
    ...(k.ridge ?? [0, 0, 0, 0]),
    k.tex, k.base ?? 1, k.skin ?? 0, k.sunny ?? 0,
    ...(k.dust ?? [0, 0, 0, 0]),
    ...(k.dustLine ?? [0, 0, 0, 0]),
    ...k.hue,
    ...rgb(k.ink[0], k.light[0]), ...rgb(k.ink[1], k.light[1]), ...rgb(k.ink[2], k.light[2]),
    ...rgb(k.rim ?? '#000000', k.rimlight ?? 0),
    ...(k.star ?? [0, 0, 0]), 0,
  ]);
