// Songs that run over the ground: a ring of light grows around the place where they began, and whatever can shine answers when it passes.
import { Vector4 } from 'three';
import { exp, max, v3 } from '../../core/math.js';

const MOST = 6; // rings at once. The weakest one makes room
const FADES = 0.55; // how quickly a ring gets weaker, as a rate per second
const GONE = 0.02; // it is over when it is as weak as this

/**
 * Shader code, for the ground and for all that stands on it: songAt(w), 0 to 1 and a little more, how strongly a ring passes the place w in space.
 * uRing: where each of them began and how far it has come, uRingOf: how strong and how wide it is. Both count in units
 */
export const WAVES = `uniform vec4 uRing[${MOST}],uRingOf[${MOST}];uniform float uRings;
float songAt(vec3 w){
  float all=0.;
  if(uRings<.5)return all;
  for(int i=0;i<${MOST};i++){
    if(uRingOf[i].x<=0.)continue;
    // steep in front, and behind it a glimmer that dies away
    float behind=(uRing[i].w-distance(w,uRing[i].xyz))/uRingOf[i].y;
    all+=uRingOf[i].x*(behind<0.?exp(-behind*behind*9.):exp(-behind*1.6));
  }
  return min(all,1.6);
}
`;

/** one set for all worlds of a voyage */
export function createWaves() {
  const rings = Array.from({ length: MOST }, () => ({ from: v3(), far: 0, strength: 0, wide: 1, speed: 0, reach: 1 }));
  const uniforms = {
    uRing: { value: rings.map(() => new Vector4()) },
    uRingOf: { value: rings.map(() => new Vector4()) },
    uRings: { value: 0 }, // how many there are
  };
  return {
    /** the shaders of all worlds take these */
    uniforms,
    /**
     * a ring begins at p. strength: 0 to 1, reach: units after which nothing is left of it, speed: units a second, wide: how wide it is in units
     * @param {import('three').Vector3} p
     * @param {{ strength?: number, reach?: number, speed?: number, wide?: number }} [look]
     */
    send(p, { strength = 1, reach = 600, speed = 180, wide = 26 } = {}) {
      const ring = rings.reduce((weakest, other) => (other.strength < weakest.strength ? other : weakest));
      ring.from.copy(p);
      Object.assign(ring, { far: 0, strength, reach, speed, wide });
    },
    /** the same as songAt() in the shaders, for whatever answers a song and is not drawn by itself */
    at(p) {
      let all = 0;
      for (const { from, far, strength, wide } of rings) {
        if (!strength) continue;
        const behind = (far - from.distanceTo(p)) / wide;
        all += strength * (behind < 0 ? exp(-behind * behind * 9) : exp(-behind * 1.6));
      }
      return all;
    },
    /** @param {number} dt */
    update(dt) {
      let count = 0;
      rings.forEach((ring, i) => {
        if (ring.strength) {
          ring.far += ring.speed * dt;
          ring.strength *= exp(-dt * FADES) * (ring.far > ring.reach ? max(0, 1 - dt * 3) : 1);
          if (ring.strength < GONE) ring.strength = 0;
          else count++;
        }
        uniforms.uRing.value[i].set(ring.from.x, ring.from.y, ring.from.z, ring.far);
        uniforms.uRingOf.value[i].set(ring.strength, ring.wide, 0, 0);
      });
      uniforms.uRings.value = count;
    },
  };
}
