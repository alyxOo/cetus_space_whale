// A long tail of sparks that you can swim in: Mira's, and those of comets.
import { lerp, max, PI, sin, smoothstep, TAU, v3 } from '../../core/math.js';
import * as THREE from 'three';
import { add, attribute, createMaterial, GLOW } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createGrains, createStream } from './kit.js';

/**
 * from, axis (whole length), side, up: Vector3, may change every frame. side and up stand at right angles to the axis.
 * bend: { wave, arch, curl } in units, how far the middle swings along side, rises along up, and curls away along side.
 * wide: [at the start, at the end] radius. tint: three colours as GLSL vec3, from start to end. flow: units a second that the current carries you
 */
export function createTail(
  random,
  { from, axis, side, up, bend = {}, wide, tint, flow, strength = 1, count = [1200, 2600, 4200], sparks = 3.2, puffs = 170, parent },
) {
  const { wave = 0, arch = 0, curl = 0 } = bend;
  const uniforms = {
    uFrom: { value: from },
    uLine: { value: axis },
    uSide: { value: side },
    uUpward: { value: up },
    uStrength: { value: strength },
  };
  const curve = `uniform vec3 uFrom,uLine,uSide,uUpward;uniform float uStrength;
    vec3 mid(float t){return uFrom+uLine*t+uSide*(sin(t*6.2832)*${wave.toFixed(1)}+t*t*${curl.toFixed(1)})+uUpward*sin(t*3.1416)*${arch.toFixed(1)};}
    float wide(float t){return mix(${wide[0].toFixed(1)},${wide[1].toFixed(1)},t);}`;
  const speed = flow / max(axis.length(), 1);
  // from far away the tail is a ribbon of streaming light. It fades when you come close, then the sparks take over
  {
    const steps = 72;
    const corners = [];
    const index = [];
    for (let i = 0; i <= steps; i++) {
      corners.push(-1, i / steps, 0, 1, i / steps, 0);
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const strip = new THREE.BufferGeometry();
    strip.setAttribute('position', attribute(corners, 3));
    strip.setIndex(index);
    const stretch = (axis.length() / 2600).toFixed(3);
    add(
      new THREE.Mesh(
        strip,
        createMaterial({
          ...GLOW,
          side: THREE.DoubleSide,
          uniforms,
          vs: `${curve}varying vec3 vK;void main(){float t=position.y;vec3 p=mid(t),e=p-cameraPosition,g=mid(t+.01)-mid(t-.01),s=cross(g,e);float l=length(e);p+=normalize(s+1e-4)*position.x*wide(t)*1.25;
            vK=vec3(position.x,t,smoothstep(2.,5.5,l/wide(t))*smoothstep(.12,.55,length(s)/(length(g)*l)));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
          fs: `uniform float uStrength;varying vec3 vK;void main(){float x=vK.x,t=vK.y,f=t*${stretch}-uT*${((speed * axis.length()) / 2600).toFixed(4)},n=VOL(vec3(x*.45+.06*sin(f*3.),f*.8,.3)).r*.55+VOL(vec3(x*1.3,f*2.1,.7)).g*.45;
            vec3 c=mix(mix(${tint[0]},${tint[1]},smoothstep(0.,.4,t)),${tint[2]},smoothstep(.4,1.,t));float w=max(0.,1.-x*x);gl_FragColor=vec4(c*(w*w*smoothstep(.34,.72,n)*.95+w*w*w*.10+exp(-x*x*60.)*.22),uStrength*vK.z*smoothstep(0.,.04,t)*(1.-smoothstep(.55,1.,t)));}`,
        }),
      ),
      5,
      parent,
    );
  }
  createStream(byTier(...count), random, {
    parent,
    uniforms,
    speed,
    small: sparks,
    big: puffs,
    share: 0.09,
    path: `${curve}vec3 path(float t,float a,float s){a+=uT*.12+t*5.;return mid(t)+(uSide*cos(a)+uUpward*sin(a))*wide(t)*s;}`,
    colour: `vec4 tone(float t,float s){return vec4(mix(mix(${tint[0]},${tint[1]},smoothstep(0.,.4,t)),${tint[2]},smoothstep(.4,1.,t))*(1.25-.7*s),uStrength*smoothstep(0.,.05,t)*(1.-smoothstep(.72,1.,t)));}`,
  });
  const drift = v3();
  createGrains(byTier(220, 420, 700), random, {
    parent,
    uniforms,
    box: 520,
    size: 0.75,
    drift: { value: drift },
    inside: `${curve}float inside(vec3 p){float t=dot(p-uFrom,uLine)/dot(uLine,uLine);return t<.004||t>1.?0.:uStrength*(1.-smoothstep(.55,1.05,distance(p,mid(t))/wide(t)))*(1.-smoothstep(.75,1.,t));}`,
    colour: `vec3 grain(float h){return h<.5?${tint[1]}:h<.8?${tint[0]}:${tint[2]};}`,
  });
  const middle = v3();
  const place = (t, out) =>
    out
      .copy(from)
      .addScaledVector(axis, t)
      .addScaledVector(side, sin(t * TAU) * wave + t * t * curl)
      .addScaledVector(up, sin(t * PI) * arch);
  return {
    uniforms,
    drift,
    /** the point of the middle line next to p, and how deep p is inside: 0 outside, 1 in the middle */
    at(p, out = middle) {
      const t = middle.subVectors(p, from).dot(axis) / axis.lengthSq();
      if (t < 0 || t > 1) return { t, depth: 0, distance: p.distanceTo(place(t < 0 ? 0 : 1, out)) };
      const distance = p.distanceTo(place(t, out));
      const radius = lerp(wide[0], wide[1], t);
      return {
        t,
        distance: max(0, distance - radius),
        depth: (1 - smoothstep(0.6, 1.05, distance / radius)) * (1 - smoothstep(0.85, 1, t)),
      };
    },
    /** direction of the flow at t */
    along(t, out) {
      const before = place(max(0, t - 0.01), v3());
      return place(Math.min(1, t + 0.01), out)
        .sub(before)
        .normalize();
    },
    place,
  };
}
