// How a school gets into the picture. The graphics card draws every fish by itself, the closest ones with a fine shape, all others with a simple one.
import * as THREE from 'three';
import { PLACE, show, STRIDE } from '../../core/crowd.js';
import { clamp, min, TAU, v3 } from '../../core/math.js';
import { add, createMaterial } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { fishGeometry, fishPaint } from '../fish.js';

const PIXEL = 0.0016; // from afar a fish is drawn at least this large per unit of distance, or the school would dissolve into noise
const FINE = 70; // the fine shape reaches at most so many body lengths

const VERTEX = `${PLACE}attribute vec2 aE;uniform float uLong,uShow,uBack,uBeats;varying vec3 vW,vN,vE;varying float vK,vF;
void main(){vec3 X,Y,F;float turn;vec3 r=place(aT.w,X,Y,F,turn);vK=fract(aP.w)/.99;vF=floor(aP.w)/15.;if(uBack>.5){F=-F;X=-X;}
  float size=max(uLong*(.75+.5*vK),length(r)*${PIXEL})*uShow,u=aE.x,beat=aH.w+uLate*uBeats*(.3+.8*aM.w);vec3 o=position;
  if(uBack>.5)o.xy*=1.+.16*sin(beat)*smoothstep(.0,.4,u)*(1.-u);
  o.x+=(sin(beat-u*4.6)*.075*(uBack>.5?.2:aM.w*(1.+.6*vF))+clamp(turn*.05,-.22,.22)*(uBack>.5?-.5:1.))*u*u;
  r+=(X*o.x+Y*o.y+F*o.z)*size;vW=cameraPosition+r;vN=X*normal.x+Y*normal.y+F*normal.z;vE=vec3(u,position.y,aE.y);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);}`;
// fins are duller than the body, and in a fright (vF) the scales flash
const LIGHT = `if(vE.z>.5){m*=.3;c*=.8;}
    vec3 lit=scales(c,n,vW,m*(1.+1.4*vF),.34)+g*(1.+3.*vF+.6*uLife)*step(vE.z,.5);SOLID(deep(lit,vW));`;

/** the two shapes of a kind, shared by all its schools */
export function createShapes({ geometry }) {
  const fine = byTier({ rings: 7, sides: 6 }, { rings: 9, sides: 8 }, { rings: 12, sides: 10 });
  return [fishGeometry({ ...geometry, ...fine }), fishGeometry({ ...geometry, rings: 4, sides: 4, fins: [], eye: 0 })];
}

/** a list of fish for the graphics card, drawn with one shape */
function createList(shape, material, most, parent) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(shape.index);
  for (const [name, corners] of Object.entries(shape.attributes)) g.setAttribute(name, corners);
  const data = new Float32Array(most * STRIDE);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE).setUsage(THREE.DynamicDrawUsage);
  ['aP', 'aM', 'aH', 'aT'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  g.instanceCount = 0;
  const mesh = add(new THREE.Mesh(g, material), 0, parent);
  mesh.visible = false;
  return {
    mesh,
    most,
    data,
    /** hands the first `count` over to the graphics card */
    send(count) {
      g.instanceCount = count;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * STRIDE);
      buffer.needsUpdate = count > 0;
    },
  };
}

const from = v3();
const seen = v3();
/**
 * What draws one school
 * @param {import('../school.js').School} school
 * @param {{ geometry: { high: (u: number) => number }, colour: string }} look see LOOKS in looks.js
 * @param {THREE.InstancedBufferGeometry[]} shapes from createShapes()
 */
export function createPicture(school, look, shapes, parent) {
  const { crowd, spec, base } = school;
  const upright = spec.shape === 'upright';
  const uniforms = {
    uFrom: { value: v3() },
    uAxes: { value: new THREE.Matrix3() },
    uUp: { value: upright ? v3(0, 0, 1) : v3(0, 1, 0) },
    uLate: { value: 0 },
    uLean: { value: upright ? 0 : 0.24 },
    uLong: { value: spec.size },
    uShow: { value: 0 },
    uBack: { value: spec.pulses ? 1 : 0 },
    uBeats: { value: spec.beat * TAU },
  };
  const material = createMaterial({
    side: THREE.DoubleSide,
    uniforms,
    vs: VERTEX,
    fs: fishPaint({ high: look.geometry.high, colour: look.colour, mirror: '.5', light: LIGHT, varyings: ',vF' }),
  });
  const close = createList(shapes[0], material, min(crowd.n, byTier(120, 260, 500)), parent);
  const far = createList(shapes[1], material, crowd.n, parent);
  const lists = [close, far];
  // places are counted from the camera, or far out in space the numbers would be too rough for so small a body
  for (const { mesh } of lists)
    mesh.onBeforeRender = (renderer, scene, camera) => uniforms.uFrom.value.copy(base).sub(from.setFromMatrixPosition(camera.matrixWorld));
  let visible = false;
  let reach = spec.size * FINE; // so far from the eye they get the fine shape
  return {
    lists,
    show(on) {
      if (on === visible) return;
      visible = on;
      for (const { mesh } of lists) mesh.visible = on;
    },
    /** the fish have new places */
    send(eye) {
      const near = show(crowd, seen.copy(eye).sub(base), reach, close.data, far.data);
      close.send(near);
      far.send(crowd.n - near);
      // the closest ones are drawn best, as many as there is room for
      reach = clamp(reach * (near === close.most ? 0.88 : 1.04), 1, spec.size * FINE);
    },
    /** in every frame they glide on from one place to the next. share: 0 not to be seen .. 1 fully there */
    glide(share) {
      uniforms.uLate.value = school.late - school.step;
      uniforms.uShow.value = share;
    },
    dispose() {
      for (const { mesh } of lists) mesh.geometry.dispose();
      material.dispose();
    },
  };
}
