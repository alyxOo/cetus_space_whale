// The breath of whales: warm air out of their blowholes that turns to glowing mist, slows down, spreads and hangs for a moment. Each species blows its
// own way.
import { cos, sin, TAU, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { byTier, shared } from '../../render/stage.js';
import { createPool } from './pool.js';

/**
 * height   how high it rises, in body depths
 * spread   how wide it opens
 * lean     how far forward it goes, left: how far to its left
 * puffs    how many, size: how large each one grows, in body depths
 * seconds  how long it hangs
 * The blue whale has the tallest column, the humpback a bushy one, the sperm whale's single hole sits front left, so it blows forward and to the left. As it
 * leans that far, its breath rises to three fifths of its height
 */
const BREATH = {
  humpback: { height: 2.6, spread: 0.34, lean: 0.12, left: 0, puffs: 16, size: 0.9, seconds: 3.2 },
  bluewhale: { height: 6, spread: 0.13, lean: 0.06, left: 0, puffs: 26, size: 0.8, seconds: 4.2 },
  spermwhale: { height: 4.4, spread: 0.36, lean: 1.0, left: 0.75, puffs: 16, size: 0.75, seconds: 3 },
  orca: { height: 2.2, spread: 0.36, lean: 0.1, left: 0, puffs: 11, size: 0.65, seconds: 2.2 },
  dolphin: { height: 1.7, spread: 0.3, lean: 0.1, left: 0, puffs: 6, size: 0.5, seconds: 1.1 },
  narwhal: { height: 1.4, spread: 0.45, lean: 0.05, left: 0, puffs: 7, size: 0.55, seconds: 1.6 },
};
const FADES = 3.4; // how fast the push of a breath is spent, as a rate per second

export function createBreath() {
  const fades = FADES.toFixed(1);
  const pool = createPool(byTier(180, 300, 420), ['aPlace', 'aSpeed', 'aShape'], {
    order: 6,
    vs: `attribute vec4 aPlace,aSpeed,aShape;varying vec2 vQ;varying vec3 vK;varying float vA;
      void main(){float t=uT-aPlace.w,k=clamp(t/max(aSpeed.w,.01),0.,1.),on=step(0.,t)*step(k,.999);
      // the push is spent after a moment, then the mist only drifts and swells
      vec3 p=aPlace.xyz+aSpeed.xyz*(1.-exp(-t*${fades}))/${fades};
      p+=(vec3(VOL(p*.03+aShape.z).r,VOL(p*.03+.4).r,VOL(p*.03+.7+aShape.z).r)-.5)*k*aShape.y*1.6;
      vec4 m=modelViewMatrix*vec4(p,1.);vec3 w=(modelMatrix*vec4(p,1.)).xyz;
      float r=mix(aShape.x,aShape.y,1.-exp(-t*2.2))*on,c=cos(aShape.z*6.+t*.3),s=sin(aShape.z*6.+t*.3);vQ=position.xy;m.xy+=mat2(c,s,-s,c)*vQ*r;
      gl_Position=projectionMatrix*m;vec3 L=normalize(uSunP-w),V=normalize(w-cameraPosition);
      vK=vec3(aShape.z,k,pow(clamp(dot(V,L),0.,1.),4.));
      vA=aShape.w*on*smoothstep(0.,.05,t)*pow(1.-k,1.6)*smoothstep(uSize,8.*uSize,-m.z);}`,
    fs: `varying vec2 vQ;varying vec3 vK;varying float vA;
      void main(){float r=dot(vQ,vQ);if(r>1.)discard;
      float n=VOL(vec3(vQ*.22,vK.x*3.+uT*.03)).r*.6+VOL(vec3(vQ*.7,vK.x*5.)).g*.4,d=smoothstep(.30,.72,n*(1.15-r*.55));
      vec3 c=mix(vec3(.42,.66,1.),vec3(1.,.62,.55),.35+.65*vK.z)*(.55+1.6*vK.z);gl_FragColor=vec4(c*d*(1.-r)*(1.-r),vA);}`,
  });
  const { aSpeed, aShape } = pool.slots;
  const push = v3();
  /** small, large: its radius at the beginning and in the end */
  function puff(from, { seconds, small, large, power }) {
    const i = pool.next();
    pool.place(i, from, shared.uT.value + chance() * 0.25);
    aSpeed.setXYZW(i, push.x, push.y, push.z, seconds);
    aShape.setXYZW(i, small, large, chance(), power);
  }
  return {
    mesh: pool.mesh,
    /** out of the real blowholes, for animals that have any. strength 0..1 */
    blow(animal, strength = 1) {
      const breath = BREATH[animal.species];
      const holes = animal.blowholes;
      if (!breath || !holes?.length) return;
      const { depth, speed, up, forward, right } = animal;
      const fast = breath.height * depth * FADES * (0.7 + 0.3 * strength); // so it rises as high as it should before the push is spent
      for (let n = 0; n < breath.puffs; n++) {
        // from the wide foot to the tip of the column
        const high = (n + 0.5) / breath.puffs;
        const wide = breath.spread * (0.4 + high);
        const angle = chance() * TAU;
        push
          .copy(up)
          .addScaledVector(forward, breath.lean + cos(angle) * wide * chance())
          .addScaledVector(right, -breath.left + sin(angle) * wide * chance())
          .normalize()
          .multiplyScalar(fast * (0.25 + 0.75 * high))
          .addScaledVector(forward, speed * 0.55);
        puff(holes[n % holes.length], {
          seconds: breath.seconds * chance.span(0.75, 1.15),
          small: depth * 0.12,
          large: depth * breath.size * (0.5 + 0.8 * high),
          power: 0.5 + 0.5 * strength,
        });
      }
      pool.changed();
    },
  };
}
