// The clouds of a world: how much of them is above a place, and the shell that you see from outside and from below.
import * as THREE from 'three';
import { linear } from '../../core/math.js';
import { AIR } from '../../render/glsl.js';
import { add, createMaterial, VEIL } from '../../render/material.js';
import { CHART } from '../surfaces/photographed.js';
import { DOME } from './dome.js';
import { RELIEF } from './relief.js';
import { weather } from './weather.js';

const HEIGHT = 0.009; // above the ground, as a share of the radius
const COVERED = 0.4; // how much of the sky they hide, if nobody says otherwise
const WHITE = '#f2ecf4';
/** where a recipe gets its clouds from (`clouds` in surfaces.js), and the number that the shaders know it by. 0 is a clear sky */
const SOURCES = { noise: 1, mask: 2, map: 3 };

/** Shader code: cloudy(p), how much of the sky is covered above p. From the weather of all worlds, from the painted mask, or from a photograph */
export const COVER = `
uniform float uCover;uniform vec4 uKind;uniform mat3 uDrift;uniform samplerCube uWeather;
float cloudy(vec3 p){
#if CLOUDS==1
  return smoothstep(.66-uCover*.6,1.02-uCover*.6,dot(textureCube(uWeather,uDrift*p),uKind));
#elif CLOUDS==2
  return ground(p,0.).a;
#elif CLOUDS==3
  return smoothstep(.06,.88,textureLod(uExtra,onMap(p),0.).b);
#else
  return 0.;
#endif
}`;

const vertex = `${DOME}uniform float uCloud;
void main(){float gap;vec3 P=dome(gap);vec4 q=vec4(P*uR*(1.+uCloud),1.);vP=P;vW=(modelMatrix*q).xyz;gl_Position=projectionMatrix*modelViewMatrix*q;}`;
const fragment = (map) => `
uniform mat4 modelMatrix;uniform float uWake,uR,uCloud,uAirH;uniform vec3 uDir,uAir,uAirK,uCtr,uCloudTone;
varying vec3 vP,vW;
${RELIEF}${map ? 'uniform sampler2D uExtra;' + CHART : ''}${AIR}${COVER}
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW,L=normalize(uSunP-vW),Lo=normalize(transpose(mat3(modelMatrix))*L);
  float far=length(E),gl=dot(G,L);vec3 V=E/far;
  float much=cloudy(P),fine=1.-smoothstep(150.,1400.,far),fluff=(VOL(P*uR*.0061).g-.5)*.9+(VOL(P*uR*.027).g-.5)*.8;
  much=clamp(much+fluff*(.25+much)*smoothstep(.0,.25,much)*fine,0.,1.);
  if(much<.004)discard;
  float behind=cloudy(normalize(P+(Lo-P*dot(Lo,P))*.012));
  float lit=smoothstep(-.12,.25,gl)*exp(-max(behind*.9-.10,0.)*.9)*(1.-.25*much+.35*(much-behind));
  float glowing=pow(clamp(dot(-V,L),0.,1.),5.)*(1.-much);
  vec3 c=uCloudTone*(SUNLIGHT*lit*(.80+1.6*glowing)+ambient(G,L)*1.5);
#ifdef AIR
  vec3 through,haze=airLight(cameraPosition,-V,far,uCtr,uR,uAirH,uAirK*uWake,L,through);
  c=c*through+haze*.6;
#endif
  float d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159,front=uWake*1.36-.18;
  gl_FragColor=vec4(deep(c,vW),much*(1.-smoothstep(front-.06,front,d))*smoothstep(8.,70.,far)*mix(.55,.97,smoothstep(.1,.7,much)));
}`;

const drift = new THREE.Matrix4();
const angles = new THREE.Euler();

/**
 * What data/voyages.js says about the clouds of a world. Without it they are those of its recipe, null is a clear sky
 * @typedef {{ colour?: string, cover?: number, kind?: number, height?: number } | null} CloudLook kind: which channel of the weather, 0 to 3
 */

/**
 * @param {{ radius: number, seed?: number, clouds?: CloudLook }} spec the description of the world
 * @param {import('../surfaces.js').Recipe} recipe that of its ground
 * @param {number} lift how high its peaks are, as a share of the radius
 */
export function createClouds({ radius, seed = 1, clouds: look }, recipe, lift) {
  const { kind = seed % 4, cover = recipe.cover ?? COVERED, colour = WHITE, height = HEIGHT } = look ?? {};
  const source = look === null || !recipe.clouds ? 0 : SOURCES[recipe.clouds];
  const uniforms = {
    uCloud: { value: height + lift * 0.8 },
    uCover: { value: cover },
    uCloudTone: { value: linear(colour) },
    uKind: { value: new THREE.Vector4(0, 0, 0, 0).setComponent(kind, 1) },
    uWeather: weather,
    uDrift: { value: new THREE.Matrix3() },
  };
  let shell = null;
  return {
    source,
    uniforms,
    /** all: every uniform of the world. geometry: the mesh of the ground, the shell has the same. trim: see dome.js */
    addShell({ uniforms: all, defines, geometry, trim, parent }) {
      if (!source) return;
      const material = createMaterial({
        ...VEIL,
        uniforms: all,
        defines,
        side: THREE.DoubleSide,
        // from far away the clouds and the ground below have the same depth, as far as the graphics card can tell. Clouds win
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -24,
        vs: vertex,
        fs: fragment(recipe.map),
      });
      shell = add(new THREE.Mesh(geometry, material), 3, parent);
      shell.onBeforeRender = trim;
    },
    /** distance: from the eye to the middle of the world. geometry: what the ground is drawn with. awake: a world that sleeps has no clouds */
    update(time, distance, geometry, awake) {
      uniforms.uDrift.value.setFromMatrix4(drift.makeRotationFromEuler(angles.set(seed * 1.3, seed * 2.1 + time * 0.0011, 0)));
      if (!shell) return;
      shell.geometry = geometry;
      shell.visible = awake;
      // the lower side is seen first when you are below, so it has to be drawn on the right side of the air
      shell.renderOrder = distance < radius * (1 + uniforms.uCloud.value) ? 1 : 3;
    },
    dispose() {
      shell?.material.dispose();
    },
  };
}
