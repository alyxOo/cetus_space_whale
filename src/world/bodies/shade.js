// What stands on the ground throws shade on it, and at night its own light. The ground reads both from a small map of the land around the eye, which
// growth/shade.js draws in every frame.
import { Matrix3 } from 'three';

/** what the ground has to know about that map, the same for all worlds. Until somebody draws it there is none */
export const cast = {
  uCast: { value: null }, // red, green and blue: light that falls on the ground, alpha: how much of the sun is left
  uCastAt: { value: new Matrix3() }, // turns a direction so that the middle of the map lies along z
  uCastWide: { value: 0 }, // half of its width, as a share of the radius. 0: there is no map
};

/** Shader code for bodies/ground.js. head: uniforms. code: runs after the recipe and changes shade, how much sun arrives, alb and glow */
export const SHADE = {
  head: 'uniform sampler2D uCast;uniform mat3 uCastAt;uniform float uCastWide;',
  code: `if(uCastWide>0.&&far<900.){
    vec3 q=uCastAt*P;vec2 at=q.xy/uCastWide;float inside=(1.-smoothstep(.74,.98,max(abs(at.x),abs(at.y))))*step(0.,q.z);
    if(inside>0.){vec4 thrown=texture2D(uCast,at*.5+.5);float left=mix(1.,thrown.a,inside);shade*=left;alb*=.55+.45*left;glow+=(alb+.012)*thrown.rgb*inside;}
  }`,
};
