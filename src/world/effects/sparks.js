// Sparks that fly apart and go out. Large ones, above a size of 1, are soft puffs, and so is all mist, also the small puffs around a dolphin.
import { byTier, shared } from '../../render/stage.js';
import { createPool } from './pool.js';

export function createSparks() {
  const pool = createPool(byTier(700, 1200, 1800), ['aPlace', 'aSpeed', 'aColour'], {
    vs: `attribute vec4 aPlace,aSpeed,aColour;varying vec2 vQ;varying vec4 vC;varying float vS;
      void main(){float t=uT-aPlace.w,k=clamp(t/max(aSpeed.w,.01),0.,1.),a=step(0.,t)*(1.-k);
      vec4 m=modelViewMatrix*vec4(aPlace.xyz+aSpeed.xyz*t/(1.+t*.8),1.);
      vQ=position.xy;float r=abs(aColour.w)*(aColour.w<0.?.5+1.8*k:1.-k*.6);m.xy+=vQ*r*step(.001,a);gl_Position=projectionMatrix*m;
      vS=aColour.w;vC=vec4(aColour.rgb,a*a*smoothstep(uSize,6.*uSize,-m.z));}`,
    fs: `varying vec2 vQ;varying vec4 vC;varying float vS;
      void main(){float r=dot(vQ,vQ);
      float f=vS<0.?exp(-r*3.2)*.10*(.4+1.2*VOL(vec3(vQ*.12+vC.rg,uT*.05)).g):exp(-r*7.)+2.*exp(-r*50.);
      gl_FragColor=vec4(vC.rgb*f*(1.-smoothstep(.7,1.,r)),vC.a);}`,
  });
  const { aSpeed, aColour } = pool.slots;
  return {
    mesh: pool.mesh,
    /** make(i) returns [position, velocity, seconds, colour, size], and true at the end if it is mist */
    burst(count, make) {
      for (let n = 0; n < count; n++) {
        const [p, v, seconds, c, size, isSoft = size > 1] = make(n);
        const i = pool.next();
        pool.place(i, p, shared.uT.value);
        aSpeed.setXYZW(i, v.x, v.y, v.z, seconds);
        aColour.setXYZW(i, c.x, c.y, c.z, isSoft ? -size : size); // the shader knows a soft one by its sign
      }
      pool.changed();
    },
  };
}
