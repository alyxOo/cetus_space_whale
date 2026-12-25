// A long tail of sparks that you can swim in: Mira's, and those of comets. It begins in the middle of its group.
import { clamp, lerp, max, min, PI, sin, smoothstep, TAU, v3 } from '../../../core/math.js';
import { byTier } from '../../../render/stage.js';
import { createGrains } from './grains.js';
import { createStream, createTube } from './streams.js';

/**
 * axis (whole length), side, up: Vector3, may change every frame. side and up stand at right angles to the axis.
 * bend: in units, how far the middle swings along side (wave), rises along up (arch), and curls away along side (curl).
 * wide: [at the start, at the end] radius. tint: three colours as GLSL vec3, from start to end. flow: units a second that the current carries you.
 * count: how many sparks and puffs for a weak, a normal and a strong machine, sparks and puffs: how large they are.
 * drawn: how far the grains close to you are drawn out along the flow, see grains.js. glow: how strongly the tail shines as a whole
 */
export function createTail(
  random,
  { axis, side, up, bend: { wave = 0, arch = 0, curl = 0 } = {}, wide, tint, flow, count, sparks, puffs, drawn = 0, glow = 0.4, parent },
) {
  const uniforms = { uLine: { value: axis }, uSide: { value: side }, uUpward: { value: up }, uStrength: { value: 1 } };
  const curve = `uniform vec3 uLine,uSide,uUpward;
    vec3 middle(float t){return uLine*t+uSide*(sin(t*6.2832)*${wave.toFixed(1)}+t*t*${curl.toFixed(1)})+uUpward*sin(t*3.1416)*${arch.toFixed(1)};}
    float wide(float t){return mix(${wide[0].toFixed(1)},${wide[1].toFixed(1)},t);}`;
  const tone = `
    uniform float uStrength;
    vec3 tint(float t){
      return mix(mix(${tint[0]},${tint[1]},smoothstep(0.,.4,t)),${tint[2]},smoothstep(.4,1.,t));
    }`;
  const whole = axis.length();
  createTube({
    parent,
    uniforms,
    whole,
    long: whole * 0.7,
    flow,
    path: curve,
    colour: `${tone}vec4 tone(float t){return vec4(tint(t),${glow.toFixed(2)}*uStrength*smoothstep(0.,.08,t)*pow(max(1.-t,1e-4),.8));}`,
  });
  createStream(byTier(...count), random, {
    parent,
    uniforms,
    speed: flow / whole,
    small: sparks,
    big: puffs,
    share: 0.09,
    path: `${curve}vec3 path(float t,float a,float s){a+=uT*.12+t*5.;return middle(t)+(uSide*cos(a)+uUpward*sin(a))*wide(t)*s;}`,
    colour: `${tone}vec4 tone(float t,float s){return vec4(tint(t)*(1.25-.7*s),uStrength*smoothstep(0.,.05,t)*(1.-smoothstep(.72,1.,t)));}`,
  });
  const drift = v3();
  createGrains(byTier(240, 480, 800), random, {
    parent,
    uniforms,
    box: 640,
    size: 0.9,
    drawn,
    drift,
    inside: `
      ${curve}
      uniform float uStrength;
      float inside(vec3 p){
        float t=dot(p,uLine)/dot(uLine,uLine);
        return t<.004||t>1.?0.
          :uStrength*(1.-smoothstep(.55,1.05,distance(p,middle(t))/wide(t)))*(1.-smoothstep(.75,1.,t));
      }`,
    colour: `vec3 grain(float h){return h<.5?${tint[1]}:h<.8?${tint[0]}:${tint[2]};}`,
  });
  const middle = v3();
  const before = v3();
  const place = (t, out) =>
    out
      .copy(axis)
      .multiplyScalar(t)
      .addScaledVector(side, sin(t * TAU) * wave + t * t * curl)
      .addScaledVector(up, sin(t * PI) * arch);
  return {
    uniforms,
    /** how the grains move, in units a second */
    drift,
    /** the point of the middle line next to p, and how deep p is inside: 0 outside, 1 in the middle. It begins and ends softly, as its light does */
    at(p, out = middle) {
      const t = p.dot(axis) / axis.lengthSq();
      const distance = p.distanceTo(place(clamp(t), out));
      const radius = lerp(wide[0], wide[1], clamp(t));
      return {
        t,
        distance: max(0, distance - radius),
        depth: (1 - smoothstep(0.6, 1.05, distance / radius)) * smoothstep(0, 0.02, t) * (1 - smoothstep(0.85, 1, t)),
      };
    },
    /** direction of the flow at t */
    along(t, out) {
      place(max(0, t - 0.01), before);
      return place(min(1, t + 0.01), out)
        .sub(before)
        .normalize();
    },
    place,
  };
}
