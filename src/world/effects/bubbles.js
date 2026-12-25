// Bubbles, for the nets that humpback whales blow round their prey, and for whoever dives into a sea or breathes out in there: glassy spheres that wobble
// upward.
import { pow, UP, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { byTier, shared } from '../../render/stage.js';
import { createPool } from './pool.js';

const AROUND = 2.2; // units around the place where they are let go
const STILL = v3();
const HELD = 2.6; // how soon the water stops them when somebody has torn them along, as a rate per second

export function createBubbles() {
  const held = HELD.toFixed(1);
  const pool = createPool(byTier(260, 420, 640), ['aPlace', 'aShape', 'aUp', 'aPush'], {
    order: 6,
    vs: `attribute vec4 aPlace,aShape,aUp,aPush;varying vec2 vQ;varying float vA;varying vec3 vR,vU2,vF;
      void main(){float t=uT-aPlace.w,k=clamp(t/max(aShape.y,.01),0.,1.),on=step(0.,t)*step(k,.999),s=aShape.w;
      vec3 u=aUp.xyz,a=normalize(cross(u,vec3(.31,.89,.33))+1e-4),b=cross(u,a);
      vec3 p=aPlace.xyz+aPush.xyz*(1.-exp(-t*${held}))/${held}+(a*sin(t*2.6+aShape.z*40.)+b*cos(t*2.1+aShape.z*70.))*.5*s*min(1.,t*3.)+u*t*(2.2+aShape.x*2.6)*sqrt(s);
      vec4 m=modelViewMatrix*vec4(p,1.);
      vQ=position.xy*vec2(1.+.12*sin(t*9.+aShape.z*9.),1.-.12*sin(t*9.+aShape.z*9.));m.xy+=vQ*aShape.x*s*on*(1.+k*.6);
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
  const { aShape, aUp, aPush } = pool.slots;
  const p = v3();
  return {
    mesh: pool.mesh,
    /**
     * @param {import('three').Vector3} position
     * @param {number} count
     * @param {{ up?: import('three').Vector3, push?: import('three').Vector3, size?: number, around?: number }} [how]  up: where they rise to. push: units a
     *   second at which they are torn along at first. size: 1 is the breath of a humpback. around: units, how far apart they begin
     */
    add(position, count, { up = UP, push = STILL, size = 1, around = AROUND } = {}) {
      for (let n = 0; n < count; n++) {
        const i = pool.next();
        chance.ball(p).multiplyScalar(around).add(position);
        pool.place(i, p, shared.uT.value + chance() * 0.12);
        // mostly small ones. Radius, seconds, and a number of its own
        aShape.setXYZW(i, 0.12 + pow(chance(), 3) * 0.75, chance.span(4, 8), chance(), size);
        aUp.setXYZW(i, up.x, up.y, up.z, 0);
        aPush.setXYZW(i, push.x * chance.span(0.5, 1), push.y * chance.span(0.5, 1), push.z * chance.span(0.5, 1), 0);
      }
      pool.changed();
    },
  };
}
