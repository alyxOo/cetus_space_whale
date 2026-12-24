// The surface of a body as functions: the place on the skin for every s (nose to tail) and f (back to belly), and what the jaws make of it.
import { abs, atan2, bump, clamp, cos, exp, lerp, max, min, PI, pow, sin, smoothstep as step, v3 } from '../../core/math.js';
import { END } from './drawing.js';

/** @typedef {import('./drawing.js').TubeDrawing} TubeDrawing */
/** @typedef {(s: number, f: number, below?: boolean) => number[]} Skin  a place on the left half. below: the skin of the lower jaw */
/** @typedef {ReturnType<typeof createJaws>} Jaws */
/** @typedef {ReturnType<typeof createHull>} Hull */

/**
 * @param {TubeDrawing} form
 * @returns {Skin}
 */
export function createSkin(form) {
  const { mouth } = form;
  const [upperHalf, lowerHalf] = form.square;
  return (s, f, below = false) => {
    const width = form.wide(s);
    const mid = form.middle(s);
    const boxy = (f <= 0.5 ? upperHalf : lowerHalf)(s);
    const angle = abs(0.5 - f) * PI;
    const out = pow(max(0, cos(angle)), 2 / boxy);
    const away = pow(sin(angle), 2 / boxy);
    const p = [width * out, f <= 0.5 ? mid + (form.top(s) - mid) * away : mid - (mid - form.low(s)) * away, form.nose - form.tube * s];
    if (mouth.upper && !below) p[0] *= mouth.upper(s);
    if (mouth.upper && below) {
      // the lower lip rises a little over the upper one
      const lip = exp(-max(0, f - mouth.lip(s)) / 0.03) * step(0, 0.02, s) * (1 - step(mouth.corner * 0.8, mouth.corner, s));
      p[0] *= 1 + 0.025 * lip;
      p[1] += 0.006 * form.length * lip;
    }
    form.shape?.(p, s, f);
    return p;
  };
}

/**
 * Where the jaws part, and how the skin below the lips goes along with them
 * @param {TubeDrawing} form
 * @param {Skin} skin
 */
export function createJaws({ mouth }, skin) {
  const { from, corner, pouch, rod } = mouth;
  /** from the tip of the lower jaw (0) to the corner of the mouth (1) */
  const share = (s) => clamp((s - from) / (corner - from));
  /** the f where the lips meet. Before the mouth begins there is no lower jaw */
  const lip = (s) => (s < from ? 1 : mouth.lip(s));
  /** how much the skin below the lips follows the jaw */
  const follow = (s) => (s < from ? 0 : 1 - step(corner * 0.86, corner * 1.22, s));
  /** how much the throat takes a place along when it fills with water */
  const swell = (s, f) =>
    pouch
      ? step(pouch.from, 0.2, s) *
        (1 - step(0.27, pouch.to, s)) *
        (1 + 0.22 * bump(s, corner, 0.06)) *
        pow(sin(PI * clamp(f - 0.5, 0, 0.5)), 1.5)
      : 0;
  /** a lower jaw that is a rod under the head */
  const rodAt = (s, k) => {
    const t = share(s);
    const under = skin(s, lip(s));
    const angle = (1 - k) * PI * 0.5;
    return [rod.wide(t) * sin(angle), under[1] - 0.02 - rod.deep(t) * pow(cos(angle), 0.8) - 0.05 * bump(t, 0.25, 0.3), under[2]];
  };
  /** the skin of the lower jaw and of the belly behind it. k: from the lip (0) to the middle of the belly (1) */
  const below = (s, k) => {
    const f = lip(s);
    const p = skin(s, f + (1 - f) * k, true);
    const blend = !rod || s < from ? 0 : 1 - step(corner - 0.02, corner + 0.035, s);
    if (blend === 0) return p;
    const r = rodAt(clamp(s, from, corner), k);
    return [lerp(p[0], r[0], blend), lerp(p[1], r[1], blend), p[2]];
  };
  return { share, lip, follow, swell, below };
}

/** the same place on the left half for an f that ran on past the middle of the back or of the belly */
export const toLeft = (f) => abs(f > 1 ? 2 - f : f);

/**
 * The body as a ground for fins to grow on. f runs from the back (0) round the left side to the belly (1), and on along the right side:
 * -0.2 is the place across from 0.2, 1.2 the one across from 0.8
 * @param {TubeDrawing} form
 * @param {Skin} skin
 * @param {(s: number, f: number) => number} swell
 */
export function createHull(form, skin, swell) {
  const at = (s, f) => {
    const p = skin(s, toLeft(f));
    if (f < 0 || f > 1) p[0] = -p[0];
    return p;
  };
  const minus = (a, b) => v3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return {
    length: form.length,
    tube: form.tube,
    at,
    swell,
    normal(s, f) {
      const around = minus(at(s, f + 0.004), at(s, f - 0.004));
      return around
        .cross(minus(at(min(1, s + 0.002), f), at(s - 0.002, f)))
        .normalize()
        .toArray();
    },
    /** how far it is round the body, for one unit of f */
    round: (s, f) => minus(at(s, f + 0.01), at(s, f - 0.01)).length() / 0.02,
    /**
     * The place on the skin next to a point. side: 1 left, -1 right. out: below 1 the point lies inside the body
     * @param {number[]} point
     */
    find([x, y, z]) {
      const s = (form.nose - z) / form.tube;
      if (s <= 0 || s >= END) return { s: clamp(s, 0, END), f: 0.5, side: 1, out: 9 };
      const middle = form.middle(s);
      const boxy = form.square[y > middle ? 0 : 1](s);
      const high = y > middle ? form.top(s) - middle : middle - form.low(s);
      const across = pow(abs(x) / max(1e-3, form.wide(s)), boxy / 2);
      const up = pow(abs(y - middle) / max(1e-3, high), boxy / 2);
      const angle = atan2(up, across) / PI;
      return { s, f: y > middle ? 0.5 - angle : 0.5 + angle, side: x < 0 ? -1 : 1, out: pow(across * across + up * up, 1 / boxy) };
    },
  };
}
