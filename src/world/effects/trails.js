// Ribbons of light behind the tips of the fins.
import * as THREE from 'three';
import { floor, max, min, smoothstep, v3 } from '../../core/math.js';
import { add, attribute, createMaterial, LAMP } from '../../render/material.js';

const SAMPLES = 64; // points along a ribbon
const EVERY = 1 / 36; // seconds from one point to the next
const SOFT = 16; // this many widths behind the fin it shines in full

/** as many ribbons as there are tips to follow. They have no width until set() gives them one */
export function createTrails(count) {
  const past = Array.from({ length: count }, () => Array.from({ length: SAMPLES }, () => v3(0, -9e5, 0))); // where the tips have been, the latest first
  const widths = new Float32Array(count);
  const corners = count * SAMPLES * 2;
  const place = attribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const along = attribute(new Float32Array(corners * 4), 4).setUsage(THREE.DynamicDrawUsage); // which way it runs, and how much light is there
  const tone = attribute(new Float32Array(corners * 4), 4);
  const edge = new Float32Array(corners * 2);
  const index = [];
  for (let r = 0; r < count; r++)
    for (let i = 0; i < SAMPLES; i++) {
      const o = (r * SAMPLES + i) * 2;
      edge.set([-1, i / (SAMPLES - 1), 1, i / (SAMPLES - 1)], o * 2);
      if (i < SAMPLES - 1) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', place);
  geometry.setAttribute('aAlong', along);
  geometry.setAttribute('aEdge', attribute(edge, 2));
  geometry.setAttribute('aTone', tone);
  geometry.setIndex(index);
  const mesh = add(
    new THREE.Mesh(
      geometry,
      createMaterial({
        ...LAMP,
        side: THREE.DoubleSide,
        vs: `attribute vec4 aAlong,aTone;attribute vec2 aEdge;varying vec2 vK;varying vec4 vC;
          void main(){vec3 p=(modelViewMatrix*vec4(position,1.)).xyz,s=normalize(cross(mat3(modelViewMatrix)*aAlong.xyz+1e-5,normalize(p)));
          vK=aEdge;vC=vec4(aTone.rgb,pow(1.-aEdge.y,1.8)*aAlong.w);
          gl_Position=projectionMatrix*vec4(p+s*aEdge.x*aTone.w*(1.-aEdge.y*.6),1.);}`,
        fs: `varying vec2 vK;varying vec4 vC;
          void main(){float x=abs(vK.x);gl_FragColor=vec4(vC.rgb*(exp(-x*x*6.)*.55+1.3*exp(-x*x*70.)),vC.a*(1.-x));}`,
      }),
    ),
    6,
  );

  const at = v3();
  /** one ribbon in its new shape, counted from the origin of the mesh */
  function draw(r, origin) {
    const points = past[r];
    const soft = widths[r] * SOFT;
    let way = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const o = (r * SAMPLES + i) * 2;
      const pace = i ? points[i].distanceTo(points[i - 1]) : 0;
      way += pace;
      at.copy(points[i]);
      // at full speed the second point already lies far behind the eye. It moves up, so that you see the ribbon begin
      if (i === 1 && pace > soft) at.lerpVectors(points[0], points[1], soft / pace);
      at.sub(origin);
      place.setXYZ(o, at.x, at.y, at.z).setXYZ(o + 1, at.x, at.y, at.z);
      at.subVectors(points[max(0, i - 1)], points[min(SAMPLES - 1, i + 1)]);
      const light = smoothstep(0, soft, way);
      along.setXYZW(o, at.x, at.y, at.z, light).setXYZW(o + 1, at.x, at.y, at.z, light);
    }
  }

  let wait = 0;
  return {
    mesh,
    set(i, colour, width) {
      widths[i] = width;
      for (let k = 0; k < SAMPLES * 2; k++) tone.setXYZW(i * SAMPLES * 2 + k, colour.x, colour.y, colour.z, width);
      tone.needsUpdate = true;
    },
    /** forgets the ribbon and starts it anew at a point */
    fill(i, position) {
      past[i].forEach((p) => p.copy(position));
    },
    /** moves everything along, for jumps through a wormhole */
    shift(offset) {
      past.forEach((points) => points.forEach((p) => p.add(offset)));
    },
    step(dt, tips) {
      wait += dt;
      const due = floor(wait / EVERY); // new points. Two at once when the pictures come slowly, or the ribbons would be longer on a slow machine
      wait -= due * EVERY;
      // counted from the first fin, or the thin ribbons of a small animal would tremble far out in space
      mesh.position.copy(tips[0]);
      for (let r = 0; r < count; r++) {
        if (!widths[r] || !tips[r]) continue;
        const points = past[r];
        const last = points[0];
        for (let n = 1; n <= due; n++) {
          points.unshift(points.pop());
          points[0].lerpVectors(last, tips[r], n / due);
        }
        points[0].copy(tips[r]);
        draw(r, tips[0]);
      }
      place.needsUpdate = along.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}
