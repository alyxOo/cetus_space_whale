// What the graphics card gets of a crowd, and how its shader finds the place of each body in between two steps.

/** numbers for one body: place, seed and fear, movement, stroke, heading, beat, turning, extra */
export const STRIDE = 16;
/**
 * Writes every body into one of two lists: the ones closer to the eye than `reach` into `close`, as long as there is room, the others into `far`.
 * Returns how many are in `close`
 * @param {import('../crowd.js').Crowd} crowd
 * @param {{ x: number, y: number, z: number }} eye seen from the same point as the places
 * @param {number} reach
 * @param {Float32Array} close
 * @param {Float32Array} far
 */
export function show(crowd, eye, reach, close, far) {
  const { n, x, y, z, mx, my, mz, hx, hy, hz, tx, ty, tz, seed, fear, stroke, beat, extra } = crowd;
  const room = close.length / STRIDE;
  const r2 = reach * reach;
  let near = 0;
  let rest = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - eye.x;
    const dy = y[i] - eye.y;
    const dz = z[i] - eye.z;
    const here = near < room && dx * dx + dy * dy + dz * dz < r2;
    const list = here ? close : far;
    const o = (here ? near++ : rest++) * STRIDE;
    list[o] = x[i];
    list[o + 1] = y[i];
    list[o + 2] = z[i];
    // the seed fills the fraction, the fear the whole steps
    list[o + 3] = seed[i] * 0.99 + ((fear[i] * 15.9) | 0);
    list[o + 4] = mx[i];
    list[o + 5] = my[i];
    list[o + 6] = mz[i];
    list[o + 7] = stroke[i];
    list[o + 8] = hx[i];
    list[o + 9] = hy[i];
    list[o + 10] = hz[i];
    list[o + 11] = beat[i];
    list[o + 12] = tx[i];
    list[o + 13] = ty[i];
    list[o + 14] = tz[i];
    list[o + 15] = extra[i];
  }
  return near;
}
/**
 * The other end of show(), for the vertex shader. uFrom: the point the places are counted from, seen from the camera. uAxes: the axes they are counted
 * along. uLate: seconds since the last step, never above 0. uUp: where the back points before it leans. uLean: how much it leans into a turn.
 * place(roll) gives the axes of the body (left, up, ahead), how fast it turns to the left, and returns its middle as seen from the camera.
 * All of this stays near zero, or far out in space the numbers would be too rough for so small a body.
 */
export const PLACE = `attribute vec4 aP,aM,aH,aT;uniform mat3 uAxes;uniform vec3 uFrom,uUp;uniform float uLate,uLean;
vec3 place(float roll,out vec3 X,out vec3 Y,out vec3 F,out float turn){
  F=normalize(aH.xyz+aT.xyz*uLate);
  X=normalize(cross(uUp,F));
  turn=dot(aT.xyz,X);
  Y=cross(F,X);
  float a=roll-clamp(turn*uLean,-.9,.9),c=cos(a),s=sin(a);vec3 L=X*c+Y*s;Y=uAxes*(Y*c-X*s);X=uAxes*L;F=uAxes*F;return uFrom+uAxes*(aP.xyz+aM.xyz*uLate);}
`;
