// Bubbles, for the nets that humpback whales blow round their prey: glassy spheres that wobble upward.
import { pow, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { byTier, shared } from '../../render/stage.js';
import { createPool } from './pool.js';

const AROUND = 2.2; // units around the place where they are let go

export function createBubbles() {
  const pool = createPool(byTier(260, 420, 640), ['aPlace', 'aShape'], {
    order: 6,
    vs: `attribute vec4 aPlace,aShape;varying vec2 vQ;varying float vA;varying vec3 vR,vU2,vF;
      void main(){float t=uT-aPlace.w,k=clamp(t/max(aShape.y,.01),0.,1.),on=step(0.,t)*step(k,.999);
      vec3 p=aPlace.xyz+vec3(sin(t*2.6+aShape.z*40.)*.5,t*(2.2+aShape.x*2.6),cos(t*2.1+aShape.z*70.)*.5);
      vec4 m=vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
      vQ=position.xy*vec2(1.+.12*sin(t*9.+aShape.z*9.),1.-.12*sin(t*9.+aShape.z*9.));m.xy+=vQ*aShape.x*on*(1.+k*.6);
      vQ=position.xy;gl_Position=projectionMatrix*m;
      vR=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
      vU2=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
      vF=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      vA=on*smoothstep(0.,.08,t)*(1.-smoothstep(.75,1.,k))*smoothstep(.8*uSize,5.*uSize,-m.z);}`,
    fs: `varying vec2 vQ;varying float vA;varying vec3 vR,vU2,vF;
      void main(){float r=dot(vQ,vQ);if(r>1.)discard;
      vec3 n=normalize(vR*vQ.x+vU2*vQ.y+vF*sqrt(1.-r)),L=normalize(uSunP-cameraPosition);
      float rim=pow(r,3.);
      vec3 c=mix(vec3(.12,.62,1.),vec3(1.,.20,.52),.5+.5*n.y)*(rim*.9+.05)+uSunlight*.5*pow(max(dot(n,normalize(L+vF)),0.),60.)
        +vec3(.5,.8,1.)*pow(max(dot(-n,L),0.),14.)*.35;
      gl_FragColor=vec4(c,vA*(1.-smoothstep(.93,1.,r)));}`,
  });
  const { aPlace, aShape } = pool.slots;
  const p = v3();
  return {
    mesh: pool.mesh,
    add(position, count) {
      for (let n = 0; n < count; n++) {
        const i = pool.next();
        chance.ball(p).multiplyScalar(AROUND).add(position);
        aPlace.setXYZW(i, p.x, p.y, p.z, shared.uT.value + chance() * 0.12);
        // mostly small ones. Radius, seconds, and a number of its own
        aShape.setXYZW(i, 0.12 + pow(chance(), 3) * 0.75, chance.span(4, 8), chance(), 0);
      }
      pool.changed();
    },
  };
}
