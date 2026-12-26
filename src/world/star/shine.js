// The light that a star throws on whoever is close to it. It fills the sky below them, so they glow from there, also where the sun of a voyage is another one.
import { Vector4 } from 'three';
import { v3 } from '../../core/math.js';

const CARRIES = 9; // radii from its middle. Farther away nobody sees that light any more
const STRONG = 3; // times the colour of its ground

/** for the shaders of animals. uStar: the middle of the star and its radius, uStarlight: its light, black where there is no star */
export const STARLIGHT = { uStar: { value: new Vector4(0, 0, 0, 1) }, uStarlight: { value: v3() } };

/** Shader code: starlight(w, n) is what comes from the star to a surface at w that faces n */
export const SHINE = `uniform vec4 uStar;uniform vec3 uStarlight;
vec3 starlight(vec3 w,vec3 n){
  vec3 d=uStar.xyz-w;float far=max(length(d),uStar.w*.5),near=min(uStar.w/far,1.),a=dot(n,d/far);near*=near;
  // from afar it is a point, and right above its ground it is half of the sky
  return uStarlight*near*mix(max(a,0.),.5+.5*a,near);
}
`;

/** one for each star. ink: the colour of its light */
export function createShine({ position, radius }, ink) {
  let isOurs = false; // the light that the shaders have is that of this star
  return {
    /** far: units from its middle to the eye, strength: 0 while it sleeps, 1 as usual */
    update(far, strength) {
      const isNear = far < radius * CARRIES;
      if (!isNear && !isOurs) return;
      isOurs = isNear;
      STARLIGHT.uStar.value.set(position.x, position.y, position.z, radius);
      STARLIGHT.uStarlight.value.copy(ink).multiplyScalar(isNear ? STRONG * strength : 0);
    },
    /** nobody is lit by a star that is gone */
    putOut() {
      if (isOurs) STARLIGHT.uStarlight.value.set(0, 0, 0);
      isOurs = false;
    },
  };
}
