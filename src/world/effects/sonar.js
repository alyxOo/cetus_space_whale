// The sonar click of a toothed whale: a cap of a sphere that races ahead at the speed of sound.
import * as THREE from 'three';
import { FLIGHT } from '../../config.js';
import { clamp, max, PI, pow, TAU, v3 } from '../../core/math.js';
import { add, createMaterial, GLOW } from '../../render/material.js';

const FAR = 1600; // units until it has faded, unless somebody says otherwise
const AHEAD = v3(0, 0, 1);

export function createSonar() {
  const wave = { position: v3(), direction: v3(0, 0, 1), radius: 0, range: 0 };
  const uniforms = {
    uAxis: { value: wave.direction },
    uShare: { value: 0 },
    uPing: { value: new THREE.Vector4(0, 0, 0, 0) }, // where it began, and its radius
    uPingPower: { value: 0 },
  };
  const cap = new THREE.SphereGeometry(1, 72, 40, 0, TAU, 0, 0.95).rotateX(PI / 2); // around +z
  const mesh = add(
    new THREE.Mesh(
      cap,
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        uniforms,
        vs: `
          varying vec3 vP,vW;
          void main(){
            vP=position;
            vec4 w=modelMatrix*vec4(position,1.);
            vW=w.xyz;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fs: `uniform vec4 uPing;uniform float uPingPower,uShare;varying vec3 vP,vW;
          void main(){vec3 n=normalize(vW-uPing.xyz),V=normalize(cameraPosition-vW);float a=acos(clamp(vP.z,-1.,1.))/.95,g=1.-abs(dot(n,V));
          // finer rings inside the wave front, like the clicks inside a click
          float rings=pow(.5+.5*cos(a*52.-uT*30.),6.);vec3 c=mix(vec3(.05,.85,1.),vec3(1.,.10,.55),a);
          gl_FragColor=vec4(c*(pow(g,3.)*1.3+.018+rings*.07)*(1.-smoothstep(.55,1.,a)),uPingPower*smoothstep(4.,40.,distance(vW,cameraPosition)));}`,
      }),
    ),
    7,
  );
  mesh.visible = false;
  return {
    mesh,
    send(position, direction, range = FAR) {
      wave.position.copy(position);
      wave.direction.copy(direction).normalize();
      wave.radius = 2;
      wave.range = range;
      mesh.quaternion.setFromUnitVectors(AHEAD, wave.direction);
    },
    update(dt) {
      if (wave.radius < wave.range) wave.radius += FLIGHT.soundSpeed * dt;
      const share = wave.range ? clamp(wave.radius / wave.range) : 1;
      mesh.visible = share < 1;
      uniforms.uPingPower.value = share < 1 ? pow(1 - share, 1.3) : 0;
      uniforms.uPing.value.set(wave.position.x, wave.position.y, wave.position.z, wave.radius);
      uniforms.uShare.value = share;
      mesh.position.copy(wave.position);
      mesh.scale.setScalar(max(wave.radius, 0.01));
    },
  };
}
