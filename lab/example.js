import { done, look, scene, snap, THREE } from './kit.js';
import { add, createMaterial } from '../src/render/material.js';
import { paintCube } from '../src/render/bake.js';

// checks that a painted cube map comes back the way it went in: every direction must show its own colour
const cube = paintCube(256, 'vec4 paint(vec3 d){return vec4(d*.5+.5,1.);}', { tiles: 2 });
add(
  new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 48),
    createMaterial({
      uniforms: { uMap: { value: cube.texture } },
      vs: 'varying vec3 vP,vW;void main(){vP=position;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fs: 'varying vec3 vP,vW;uniform samplerCube uMap;void main(){vec3 d=normalize(vP);vec3 e=abs(textureCube(uMap,d).rgb-(d*.5+.5));SOLID(gl_FragCoord.x>400.?e*20.:textureCube(uMap,d).rgb);}',
    }),
  ),
);
look([2, 1.4, 2], [0, 0, 0], 40);
await snap('cube');
done();
