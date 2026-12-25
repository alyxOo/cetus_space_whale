// The wind of the Sun: streams of particles, wound up by its turning like the water of a lawn sprinkler.
import { atan2, cos, floor, hypot, log, max, min, PI, round, sin, smoothstep, TAU, v3 } from '../../core/math.js';
import { byTier, shared } from '../../render/stage.js';
import { createGrains } from './parts/grains.js';
import { createGroup, disposeGroup } from './parts/space.js';
import { createStream, createTube } from './parts/streams.js';

const STREAMS = 4;
const WIND = 1.15; // how strongly the spiral is wound
const SPIN = 0.0022; // radians a second
const FLOW = 480; // units a second
const PUSH = 210; // what a swimmer gets of that
const RIM = 1.1; // a stream thins out toward its rim and ends there, so many girths from its middle

/**
 * The way of the streams at distance r from the Sun, k is the number of a stream. start: where they leave the Sun. bearing: the angle around the Sun, from x to z.
 * The Sun turns the way its planets go, for whom this angle shrinks. So do the streams, and the farther out they are, the more they lag behind
 */
const spiralFrom = (start) =>
  `float bearing(float r,float k){return k*${(TAU / STREAMS).toFixed(5)}+${WIND.toFixed(3)}*log(r/${start.toFixed(1)})-uT*${SPIN};}
    float lift(float r,float k){return sin(k*2.4+r*.00016)*r*.075;}float girth(float r){return 420.+r*.045;}`;
// the same for the processor
const liftOf = (r, k) => sin(k * 2.4 + r * 0.00016) * r * 0.075;
const girthOf = (r) => 420 + r * 0.045;

/** reach: how far from the Sun it is felt */
export function solarWind({ reach, scale }, { random, world }) {
  const { sun } = world;
  const group = createGroup(sun.position, scale);
  const START = (sun.radius / scale) * 1.15;
  const spiral = spiralFrom(START);
  createStream(byTier(1800, 3800, 6400), random, {
    parent: group,
    speed: FLOW / (reach - START),
    small: 4.4,
    share: 0,
    path: `
      ${spiral}
      vec3 path(float t,float a,float s){
        float r=mix(${START.toFixed(1)},${reach.toFixed(1)},t),k=floor(fract(a*7.31)*${STREAMS.toFixed(1)}),
          b=bearing(r,k),g=girth(r)*s;
        return vec3(cos(b)*r-sin(b)*cos(a)*g,lift(r,k)+sin(a)*g,sin(b)*r+cos(b)*cos(a)*g);
      }`,
    colour: `
        vec4 tone(float t,float s){
          return vec4(
            mix(vec3(1.,.62,.24),mix(vec3(1.,.16,.42),vec3(.28,.30,1.),smoothstep(.3,.9,t)),smoothstep(0.,.35,t)),
            (1.-.6*s)*smoothstep(0.,.04,t)*(1.-smoothstep(.8,1.,t)));
        }`,
  });
  // from far away: soft arms, wound up like the water of a lawn sprinkler
  createTube({
    parent: group,
    number: STREAMS,
    whole: reach - START,
    long: 34000,
    flow: FLOW,
    path: `${spiral}float far(float t){return mix(${START.toFixed(1)},${reach.toFixed(1)},t);}float wide(float t){return girth(far(t));}
      vec3 middle(float t){float r=far(t),b=bearing(r,stream);return vec3(cos(b)*r,lift(r,stream),sin(b)*r);}`,
    colour: `
        vec4 tone(float t){
          return vec4(
            mix(vec3(1.,.55,.20),mix(vec3(1.,.14,.40),vec3(.26,.28,1.),smoothstep(.3,.9,t)),smoothstep(0.,.35,t)),
            .22*smoothstep(0.,.08,t)*pow(max(1.-t,1e-4),1.2));
        }`,
  });
  const drift = v3();
  createGrains(byTier(200, 380, 620), random, {
    parent: group,
    box: 900,
    size: 0.7,
    drawn: 60,
    drift,
    inside: `
      ${spiral}
      float inside(vec3 p){
        float r=length(p.xz),b=atan(p.z,p.x),best=1e9;
        for(float k=0.;k<${STREAMS.toFixed(1)};k++){
          float d=mod(b-bearing(r,k)+3.14159,6.28318)-3.14159;
          best=min(best,length(vec2(d*r,p.y-lift(r,k))));
        }
        return (1.-smoothstep(.4,${RIM},best/girth(r)))*smoothstep(${START.toFixed(1)},${(START * 1.2).toFixed(1)},r);
      }`,
    colour: 'vec3 grain(float h){return h<.5?vec3(1.,.5,.2):h<.8?vec3(1.,.2,.45):vec3(.5,.6,1.);}',
  });
  const position = v3();
  /** the stream next to p: r and at are the distance and the angle of its middle, y its height, distance how far away it is, wide how far it reaches */
  const nearest = (p) => {
    const far = hypot(p.x, p.z);
    const r = min(reach, max(START, far));
    const b = atan2(p.z, p.x);
    const turn = WIND * log(r / START) - shared.uT.value * SPIN;
    const k = round(((b - turn) / TAU) * STREAMS);
    const at = (k * TAU) / STREAMS + turn;
    const y = liftOf(r, ((k % STREAMS) + STREAMS) % STREAMS);
    const off = b - at - TAU * floor((b - at + PI) / TAU);
    return { r, at, y, distance: hypot(off * r, p.y - y, far - r), wide: girthOf(r) }; // beyond its reach the stream is over
  };
  return {
    group,
    position,
    grainsWithin: girthOf(reach) * RIM,
    update(dt, eye) {
      const { r, at, y } = nearest(eye);
      group.localToWorld(position.set(cos(at) * r, y, sin(at) * r));
      drift
        .copy(eye)
        .setY(0)
        .normalize()
        .multiplyScalar(FLOW * 0.5);
    },
    current(p, out) {
      const { distance, wide } = nearest(p);
      return out
        .copy(p)
        .normalize()
        .multiplyScalar(PUSH * (1 - smoothstep(0.4, RIM, distance / wide)));
    },
    dispose: () => disposeGroup(group),
  };
}
