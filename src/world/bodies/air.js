// The air around a world: a shell that lights up where its star shines into it.
import * as THREE from 'three';
import { linear } from '../../core/math.js';
import { AIR } from '../../render/glsl.js';
import { add, createMaterial, VEIL } from '../../render/material.js';
import { byTier } from '../../render/stage.js';

const HEIGHT = 0.016;
const SCATTER = 0.13; // how much light it catches. With this much you can still see the stars through it
const BARE = '#8899cc'; // the colour in which a world without air hums and wakes

const vertex = `varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fragment = `
uniform float uWake,uHum,uR,uAirH;uniform vec3 uAirK,uCtr;varying vec3 vW;
${AIR}
void main(){
  vec3 through,d=normalize(vW-cameraPosition),
    light=airLight(cameraPosition,d,1e9,uCtr,uR,uAirH,uAirK*mix(.10+.8*uHum,1.,uWake*uWake),normalize(uSunP-uCtr),
      through);
  float a=clamp(1.-dot(through,vec3(.333)),0.,1.);
  gl_FragColor=vec4(light/max(a,.002),a);
}`;
let ball = null; // one for all worlds

/** in how many steps a shader walks through the air, see AIR in render/glsl.js */
export const airSteps = () => byTier(5, 7, 8);

/**
 * height: how fast it thins out, as a share of the radius. thick: 1 is normal
 * @param {{ colour?: string, height?: number, thick?: number } | null} air what data/voyages.js says about it
 */
export function createAir(air) {
  const { height = HEIGHT, thick = 1 } = air ?? {};
  const colour = linear(air?.colour ?? BARE);
  let shell = null;
  return {
    colour,
    uniforms: {
      uAir: { value: colour },
      uAirH: { value: air ? height : 0.01 },
      uAirK: { value: colour.clone().multiplyScalar(air ? (SCATTER * thick) / height : 0) }, // how strongly it scatters each colour
    },
    /** what you see of it from outside, and the sky above you from inside. uniforms: all those of the world. radius: that of its ground */
    addShell(uniforms, radius, parent) {
      if (!air) return;
      ball ??= new THREE.SphereGeometry(1, 72, 48);
      const material = createMaterial({
        ...VEIL,
        uniforms,
        defines: { AIR_STEPS: airSteps() },
        side: THREE.BackSide,
        vs: vertex,
        fs: fragment,
      });
      shell = add(new THREE.Mesh(ball, material), 2, parent);
      shell.scale.setScalar(radius * (1 + 6.5 * height) * 1.004);
    },
    dispose() {
      shell?.material.dispose();
    },
  };
}
