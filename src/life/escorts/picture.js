// How the companions of sharks get into the picture: all fish of one kind are drawn at once, wherever their hosts are.
import * as THREE from 'three';
import { min, v3 } from '../../core/math.js';
import { add, createMaterial, instanced } from '../../render/material.js';
import { fishGeometry, fishPaint } from '../fish.js';

// places are counted from a point near the camera, or far out in space the numbers would be too rough for so small a body
const VERTEX = `attribute vec2 aE;attribute vec4 aP,aQ;attribute vec2 aS;uniform vec3 uFrom;varying vec3 vW,vN,vE;varying float vK;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 o=position;float b=aS.x-aE.x*4.4;o.x+=sin(b)*.085*aE.x*aE.x*aS.y;vec3 r=uFrom+aP.xyz+rot(aQ,o*aP.w);vW=cameraPosition+r;vN=rot(aQ,normal);
  vE=vec3(aE.x,position.y,aE.y);vK=fract(aS.x*.013);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);}`;
const LIGHT = 'if(vE.z>.5){m*=.3;c*=.75;}SOLID(deep(scales(c,n,vW,m,.36)+g,vW));';

const lens = v3();
const side = v3();
const above = v3();
const axes = new THREE.Matrix4();
const turned = new THREE.Quaternion();

/**
 * What draws the fish of one kind. In every frame: begin(), draw() for each of them, send()
 * @param {{ most: number, geometry: { high: (u: number) => number, wide: (u: number) => number }, colour: string }} kind see kinds.js
 * @param {THREE.Vector3} base the point that all places are counted from
 */
export function createPicture(kind, base, parent) {
  const g = fishGeometry({ rings: 12, sides: 10, ...kind.geometry });
  const places = instanced(kind.most * 4, 4); // and the size
  const turns = instanced(kind.most * 4, 4);
  const strokes = instanced(kind.most * 2, 2);
  const lists = [places, turns, strokes];
  ['aP', 'aQ', 'aS'].forEach((name, i) => g.setAttribute(name, lists[i].setUsage(THREE.DynamicDrawUsage)));
  g.instanceCount = 0;
  const uFrom = { value: v3() };
  const paint = fishPaint({ high: kind.geometry.high, colour: kind.colour, mirror: '.4', light: LIGHT });
  const material = createMaterial({ side: THREE.DoubleSide, uniforms: { uFrom }, vs: VERTEX, fs: paint });
  const mesh = add(new THREE.Mesh(g, material), 0, parent);
  mesh.onBeforeRender = (renderer, scene, camera) => uFrom.value.copy(base).sub(lens.setFromMatrixPosition(camera.matrixWorld));
  let used = 0;
  return {
    begin() {
      used = 0;
    },
    isFull: () => used >= kind.most,
    /** one more fish where it is now */
    draw({ place, nose, back, size, phase, moves }) {
      side.crossVectors(back, nose).normalize();
      above.crossVectors(nose, side);
      turned.setFromRotationMatrix(axes.makeBasis(side, above, nose));
      places.setXYZW(used, place.x - base.x, place.y - base.y, place.z - base.z, size);
      turns.setXYZW(used, turned.x, turned.y, turned.z, turned.w);
      strokes.setXY(used, phase, min(1.2, moves));
      used++;
    },
    send() {
      g.instanceCount = used;
      mesh.visible = used > 0;
      if (used) for (const list of lists) list.needsUpdate = true;
    },
    dispose() {
      g.dispose();
      material.dispose();
    },
  };
}
