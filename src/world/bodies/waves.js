// Songs that run over the ground: a ring of light grows around the place where they began, and whatever can shine answers when it passes.
import { Vector4 } from 'three';
import { exp, max, smoothstep, v3 } from '../../core/math.js';

const MOST = 8; // rings at once. The one that is seen least makes room
const FADES = 1.1; // how much weaker a ring gets on its way, as a rate for its whole reach
const AFTER = 5; // seconds. So long after the last ring has passed something may still glow

/**
 * Shader code, for the ground and for all that stands on it.
 * uSongAt: where each of them began and how far it has come, uSongOf: how strong it began, how wide it is, units a second, and its reach. All in units
 *   songAt(w)        0 to 1 and a little more, how strongly rings pass the place w in space right now
 *   songOn(w, q, alb, air, wet, night)  the light that they bring to a ground of the colour alb. q: the place in units from the middle of the world, in its
 *                    space, air: the colour of its air, wet: 1 on water, night: 1 on the dark side
 *   songSince(w, after)  how strong the last one was that has passed w, and how many seconds ago. It says -0.2 up to 0 while it is about to come.
 *                    after: how much is left of those before it
 */
export const WAVES = `uniform vec4 uSongAt[${MOST}],uSongOf[${MOST}];uniform float uSongs;
// how strong a ring still is when it comes to a place so far away
float carried(vec4 ring,float far){return ring.x*exp(-far/ring.w*${FADES.toFixed(2)})*(1.-smoothstep(.72*ring.w,ring.w,far));}
float songAt(vec3 w){
  float all=0.;
  if(uSongs<.5)return all;
  for(int i=0;i<${MOST};i++){
    if(uSongOf[i].x<=0.)continue;
    // steep in front, and behind it a glimmer that dies away
    float far=distance(w,uSongAt[i].xyz),behind=(uSongAt[i].w-far)/uSongOf[i].y;
    all+=carried(uSongOf[i],far)*(behind<0.?exp(-behind*behind*9.):exp(-behind*1.6));
  }
  return min(all,1.6);
}
vec3 songOn(vec3 w,vec3 q,vec3 alb,vec3 air,float wet,float night){
  float crest=0.,trail=0.;
  for(int i=0;i<${MOST};i++){
    if(uSongOf[i].x<=0.)continue;
    float far=distance(w,uSongAt[i].xyz),behind=(uSongAt[i].w-far)/uSongOf[i].y,much=carried(uSongOf[i],far);
    crest+=much*exp(-behind*behind*(behind<0.?26.:7.));
    trail+=much*step(0.,behind)*exp(-max(behind,0.)*.42); // far away the plain power would have no end, and the ground there would be white
  }
  if(crest+trail<.004)return vec3(0.);
  // behind the crest light runs on through the ground as through veins, and water glitters
  float a=VOL(q*.0127+vec3(0.,uT*.006,0.)).g,b=VOL(q*.0371+a*.4).g,vein=pow(clamp(1.-abs(a-.5)*5.5,0.,1.),3.)+.6*pow(clamp(1.-abs(b-.5)*5.,0.,1.),4.);
  float glitter=pow(VOL(q*.21+vec3(uT*.07,-uT*.05,uT*.06)).g*1.4,9.);
  vec3 light=air*(crest*.95+trail*mix(vein*.55+.05,glitter*1.6+.04,wet))+alb*(crest*.9+trail*mix(vein*.8+.14,.10,wet));
  return min(light,vec3(3.))*(.32+.68*night);
}
float left(float seconds){return exp(-max(seconds,0.)*.6);}
vec2 songSince(vec3 w,out float after){
  vec2 last=vec2(0.,99.);after=0.;
  if(uSongs<.5)return last;
  for(int i=0;i<${MOST};i++){
    if(uSongOf[i].x<=0.)continue;
    float far=distance(w,uSongAt[i].xyz),since=(uSongAt[i].w-far)/uSongOf[i].z;
    if(since<-.2)continue;
    vec2 here=vec2(carried(uSongOf[i],far),since);
    if(since<last.y){after=max(after,last.x*left(last.y));last=here;}
    else after=max(after,here.x*left(since));
  }
  return last;
}
`;

/**
 * The same for the ground of a star, over which rings run like those of a stone in a pond: a few of them, one behind the other. It stands after WAVES.
 *   quakeAt(w)  how high the ground stands at the place w in space, from 1 on a crest down to -0.7 between two of them
 */
export const QUAKES = `float quakeAt(vec3 w){
  float all=0.;
  if(uSongs<.5)return all;
  for(int i=0;i<${MOST};i++){
    if(uSongOf[i].x<=0.)continue;
    float far=distance(w,uSongAt[i].xyz),behind=(uSongAt[i].w-far)/uSongOf[i].y;
    all+=carried(uSongOf[i],far)*(behind<0.?exp(-behind*behind*9.):cos(behind*4.2)*exp(-behind*.5));
  }
  return clamp(all,-.8,1.6);
}
`;

/** one set for all worlds of a voyage */
export function createWaves() {
  const rings = Array.from({ length: MOST }, () => ({ from: v3(), age: 0, strength: 0, wide: 1, speed: 1, reach: 1 }));
  const uniforms = {
    uSongAt: { value: rings.map(() => new Vector4()) },
    uSongOf: { value: rings.map(() => new Vector4(0, 1, 1, 1)) },
    uSongs: { value: 0 }, // how many there are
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
        uniforms.uSongAt.value[i].set(ring.from.x, ring.from.y, ring.from.z, ring.speed * ring.age);
        uniforms.uSongOf.value[i].set(ring.strength, ring.wide, ring.speed, ring.reach);
      });
      uniforms.uSongs.value = count;
    },
  };
}
