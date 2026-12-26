// A soft light around a point: halos of stars, flashes, the shine of a whole galaxy.
import { v3 } from '../../../core/math.js';
import { GLOW } from '../../../render/material.js';
import { addPart } from './space.js';
import { createCard, SPARK, SPRITE } from './sprites.js';

/**
 * at: the point, in the middle of the landmark if there is none.
 * fall: GLSL expression for the colour, with r (0 in the middle, 1 at the rim), q (-1..1), a (angle) and far (how far away the eye is). uniforms: extra numbers for it
 */
export function createGlow({ at = v3(), radius, fall, uniforms = {}, order = 6, parent }) {
  const declared = Object.keys(uniforms)
    .map((name) => `uniform float ${name};`)
    .join('');
  return addPart(
    createCard(),
    {
      ...GLOW,
      uniforms: { ...uniforms, uAt: { value: at }, uRadius: { value: radius } },
      vs: `uniform vec3 uAt;uniform float uRadius;varying vec2 vQ;varying float vA;${SPRITE}void main(){vQ=position.xy;vA=sprite(uAt,uRadius,vQ);}`,
      fs: `
        ${declared}
        uniform vec3 uAt;
        varying vec2 vQ;varying float vA;
        ${SPARK}
        void main(){
          vec2 q=vQ;
          float r=length(q);
          if(r>1.)discard;
          float a=atan(q.y,q.x),far=distance(uEye,uAt);
          vec3 c=${fall};
          gl_FragColor=vec4(c*(1.-smoothstep(.8,1.,r)),vA);
        }`,
    },
    order,
    parent,
  );
}
