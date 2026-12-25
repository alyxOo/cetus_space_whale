// What stays behind for a while on the ground or on the water around the eye, where somebody has touched it: furrows, cracks, foam and embers.

/** Shader code for bodies/ground.js. head: uniforms and functions. code: runs after the recipe and may change alb, rough, gloss, glow and fine (slopes) */
export const MARKS = { head: '', code: '' };

/** furrow: a dent with a rim. crack: in ice, crystal and salt. foam: on water. ember: it glows and cools down
 * @typedef {'furrow' | 'crack' | 'foam' | 'ember'} Mark */

/** one set for all worlds of a voyage, around the eye */
export const createMarks = () => ({
  /** the shaders of all worlds take these */
  uniforms: {},
  /**
   * leaves something behind on the ground or the water of a world. p: a place close to it. wide: units, strength: 0 to 1, along: the way somebody swims
   * @param {import('./record.js').Body} body
   * @param {import('three').Vector3} p
   * @param {{ kind: Mark, wide: number, strength?: number, along?: import('three').Vector3 }} look
   */
  add(body, p, look) {},
  /** @param {number} dt @param {import('three').Vector3} eye */
  update(dt, eye) {},
  dispose() {},
});
