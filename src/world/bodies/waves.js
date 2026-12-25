// Songs that run over the ground: a ring of light grows around the place where they began, and whatever can shine answers when it passes.
import { Vector4 } from 'three';
import { exp, max, smoothstep, v3 } from '../../core/math.js';

const MOST = 8; // rings at once. The one that is seen least makes room
const FADES = 1.1; // how much weaker a ring gets on its way, as a rate for its whole reach
const AFTER = 5; // seconds. So long after the last ring has passed something may still glow

/**
 * Shader code, for the ground and for all that stands on it.
 * uRing: where each of them began and how far it has come, uRingOf: how strong it began, how wide it is, units a second, and its reach. All in units
 *   songAt(w)        0 to 1 and a little more, how strongly rings pass the place w in space right now
 *   songSince(w, after)  how strong the last one was that has passed w, and how many seconds ago. It says -0.2 up to 0 while it is about to come.
 *                    after: how much is left of those before it
 */
export const WAVES = `uniform vec4 uRing[${MOST}],uRingOf[${MOST}];uniform float uRings;
// how strong a ring still is when it comes to a place so far away
float carried(vec4 ring,float far){return ring.x*exp(-far/ring.w*${FADES.toFixed(2)})*(1.-smoothstep(.72*ring.w,ring.w,far));}
float songAt(vec3 w){
  float all=0.;
  if(uRings<.5)return all;
  for(int i=0;i<${MOST};i++){
    if(uRingOf[i].x<=0.)continue;
    // steep in front, and behind it a glimmer that dies away
    float far=distance(w,uRing[i].xyz),behind=(uRing[i].w-far)/uRingOf[i].y;
    all+=carried(uRingOf[i],far)*(behind<0.?exp(-behind*behind*9.):exp(-behind*1.6));
  }
  return min(all,1.6);
}
float left(float seconds){return exp(-max(seconds,0.)*.6);}
vec2 songSince(vec3 w,out float after){
  vec2 last=vec2(0.,99.);after=0.;
  if(uRings<.5)return last;
  for(int i=0;i<${MOST};i++){
    if(uRingOf[i].x<=0.)continue;
    float far=distance(w,uRing[i].xyz),since=(uRing[i].w-far)/uRingOf[i].z;
    if(since<-.2)continue;
    vec2 here=vec2(carried(uRingOf[i],far),since);
    if(since<last.y){after=max(after,last.x*left(last.y));last=here;}
    else after=max(after,here.x*left(since));
  }
  return last;
}
`;

/** one set for all worlds of a voyage */
export function createWaves() {
  const rings = Array.from({ length: MOST }, () => ({ from: v3(), age: 0, strength: 0, wide: 1, speed: 1, reach: 1 }));
  const uniforms = {
    uRing: { value: rings.map(() => new Vector4()) },
    uRingOf: { value: rings.map(() => new Vector4(0, 1, 1, 1)) },
    uRings: { value: 0 }, // how many there are
  };
  /** how strong it still is when it comes to a place so far away. The same as carried() above */
  const carried = ({ strength, reach }, far) => strength * exp((-far / reach) * FADES) * (1 - smoothstep(0.72 * reach, reach, far));
  /** how much is still seen of it */
  const seen = (ring) => ring.strength && carried(ring, ring.speed * ring.age) + 0.2 * exp(-max(0, ring.age - ring.reach / ring.speed));
  return {
    /** the shaders of all worlds take these */
    uniforms,
    /**
     * a ring begins at p. strength: 0 to 1, reach: units after which nothing is left of it, speed: units a second, wide: how wide it is in units
     * @param {import('three').Vector3} p
     * @param {{ strength?: number, reach?: number, speed?: number, wide?: number }} [look]
     */
    send(p, { strength = 1, reach = 600, speed = 180, wide = 26 } = {}) {
      const ring = rings.reduce((weakest, other) => (seen(other) < seen(weakest) ? other : weakest));
      ring.from.copy(p);
      Object.assign(ring, { age: 0, strength, reach, speed, wide });
    },
    /** the same as songAt() in the shaders, for whatever answers a song and is not drawn by itself */
    at(p) {
      let all = 0;
      for (const ring of rings) {
        if (!ring.strength) continue;
        const far = ring.from.distanceTo(p);
        const behind = (ring.speed * ring.age - far) / ring.wide;
        all += carried(ring, far) * (behind < 0 ? exp(-behind * behind * 9) : exp(-behind * 1.6));
      }
      return all;
    },
    /** @param {number} dt */
    update(dt) {
      let count = 0;
      rings.forEach((ring, i) => {
        if (ring.strength) {
          ring.age += dt;
          if (ring.age > ring.reach / ring.speed + AFTER) ring.strength = 0;
          else count++;
        }
        uniforms.uRing.value[i].set(ring.from.x, ring.from.y, ring.from.z, ring.speed * ring.age);
        uniforms.uRingOf.value[i].set(ring.strength, ring.wide, ring.speed, ring.reach);
      });
      uniforms.uRings.value = count;
    },
  };
}
