// So that you always see the animal that you are: plants thin out where they stand between it and the eye, and where they nearly touch the lens. Beside that
// gap they stay whole, and their shade stays as well.
import { Matrix3 } from 'three';
import { abs, exp, max, sqrt, v3 } from '../../core/math.js';

const BODY = { long: 6.6, wide: 4.6 }; // units from the middle of a humpback to its nose, and to the tips of its fins
const ROOM = 1.4; // so much larger than the animal is the gap, up to where every plant is whole
const CLEAR = 0.72; // of that is quite empty, which is all of the animal. From there on it gets denser
const BEFORE = [0.8, 1]; // of the way to its middle. Leaves around the animal are not between the two of you
const LENS = 5; // units from the eye behind a humpback. What is closer begins to thin out
const TURNS = 5; // how quickly the gap follows when the animal turns

/**
 * Shader code. isGone(w, far): whether nothing of a plant is drawn at this pixel. w: the way from the eye to that place, far: how long it is. The pattern is the one
 * of fog and gas, and it stands still on the screen, so nothing flickers. See aimAt() for uToMe
 */
export const GAP = `uniform mat3 uToMe;uniform float uLens;
bool isGone(vec3 w,float far){
  vec3 q=w*uToMe;
  float gap=q.z>0.?(1.-smoothstep(${CLEAR.toFixed(2)},1.,length(q.xy)/q.z))*(1.-smoothstep(${BEFORE.map((x) => x.toFixed(2)).join()},q.z)):0.;
  gap=max(gap,1.-smoothstep(uLens*.35,uLens+.001,far));
  return gap>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
}`;

const toMe = v3();
const along = v3();
const across = v3();
/**
 * Sets the matrix whose three columns turn a way from the eye into three numbers. The third one says how far it leads toward the animal, 1 is as far as its middle.
 * The first two, divided by the third one, say how far it leads past it, along the animal and across it. Closer than 1 is the gap
 * @param {Matrix3} matrix
 * @param {{ eye: import('three').Vector3, position: import('three').Vector3, heading: import('three').Vector3, size: number }} sight heading: where the animal
 *   swims, about 1 long
 */
export function aimAt(matrix, { eye, position, heading, size }) {
  const far = max(toMe.subVectors(position, eye).length(), 0.001);
  toMe.divideScalar(far);
  // how much of its length can be seen from there: nothing from behind, all of it from the side
  along.copy(heading).addScaledVector(toMe, -heading.dot(toMe));
  const seen = along.length();
  if (seen < 0.001) along.set(0, 0, 0).setComponent(abs(toMe.y) > 0.7 ? 0 : 1, 1); // then the gap is round, and any direction will do that leads across
  across.crossVectors(toMe, along).normalize();
  along.crossVectors(across, toMe);
  const long = sqrt((BODY.long * seen) ** 2 + BODY.wide ** 2 * max(0, 1 - seen * seen));
  along.divideScalar(ROOM * size * long);
  across.divideScalar(ROOM * size * BODY.wide);
  toMe.divideScalar(far);
  matrix.set(along.x, across.x, toMe.x, along.y, across.y, toMe.y, along.z, across.z, toMe.z);
}

/** the uniforms that GAP needs */
export function createGap() {
  const uniforms = { uToMe: { value: new Matrix3() }, uLens: { value: 0 } };
  const heading = v3(0, 0, 1);
  return {
    uniforms,
    /** once in every frame @param {number} dt @param {import('three').Vector3} eye @param {import('../growth.js').Swimmer | undefined} swimmer nobody: no gap */
    update(dt, eye, swimmer) {
      uniforms.uLens.value = swimmer ? LENS * swimmer.size : 0;
      if (!swimmer) return void uniforms.uToMe.value.elements.fill(0);
      const { position, velocity, size } = swimmer;
      const speed = velocity.length();
      if (speed > size) heading.lerp(toMe.copy(velocity).divideScalar(speed), 1 - exp(-dt * TURNS)); // whoever hardly moves still lies as before
      aimAt(uniforms.uToMe.value, { eye, position, heading, size });
    },
  };
}
