// What stays behind on a ground where somebody has touched it: furrows, cracks, foam and light.

/** Shader code for bodies/ground.js. head: uniforms and functions. code: runs after the recipe and may change alb, rough, gloss, glow and fine (slopes) */
export const MARKS = { head: '', code: '' };

/** one set for all worlds of a voyage, around the eye */
export const createMarks = () => ({
  /** the shaders of all worlds take these */
  uniforms: {},
  /** @param {number} dt @param {import('three').Vector3} eye */
  update(dt, eye) {},
  dispose() {},
});
