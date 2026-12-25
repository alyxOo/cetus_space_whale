// How plants are drawn: thousands of them with a few meshes. The vertex shader puts each one on its place, turns it, lets it sway and bend, and the fragment
// shader lights it: the sun, also through its leaves, the sky, its own light, and the song that has just passed.
import * as THREE from 'three';
import { v3 } from '../../core/math.js';
import { add, createMaterial } from '../../render/material.js';
import { CROPS, ROOTS } from './roots.js';
import { createShape, FINE } from './shape.js';
import { PAINT_PARTS } from './skins.js';
import { colourOf } from './tones.js';

const TONES = 5; // colours of each crop: stem, two for the leaves, two for the light

const VERTEX = `${ROOTS}
attribute vec4 aK;attribute vec3 aL;attribute float aId;
uniform float uR;uniform vec3 uSunHere,uTones[${CROPS * TONES}];uniform vec4 uSway[${CROPS}];uniform float uRest[${CROPS}],uWet[${CROPS}];
varying vec3 vN,vE,vL;varying vec4 vK;varying vec2 vF;
flat varying vec3 vStem,vLeaf,vLight;flat varying vec4 vAir,vS;
void main(){
  ivec2 at=plantAt(aId);vec4 stand=texelFetch(uStand,at,0);
  if(stand.z<.004){gl_Position=vec4(2.,2.,2.,1.);return;} // nothing stands there
  vec4 a=texelFetch(uPlants,ivec2(at.x*2,at.y),0),b=texelFetch(uPlants,ivec2(at.x*2+1,at.y),0),lean=texelFetch(uLean,at,0),song=texelFetch(uSong,at,0);
  int crop=int(b.z);float own=fract(b.z),size=a.w*stand.z,part=aK.x,y=max(position.y,0.);
  vec3 P=a.xyz,T=normalize(cross(vec3(0.,1.,0.),P)+1e-6),B=cross(P,T);
  vec3 up=normalize(P+T*lean.z+B*lean.w),X=normalize(T-up*dot(T,up)),Z=cross(X,up);
  float c=cos(b.x),s=sin(b.x);mat2 turn=mat2(c,s,-s,c);
  vec3 p=position,n=normal;
  // nothing alive is quite still: leaves nod, each one in its own time
  float loose=part<.5||part>4.5?0.:aK.y,nod=sin(uT*uSway[crop].w+aL.z*31.+own*19.)*uSway[crop].z;
  p.y+=nod*loose;
  p.xz=turn*p.xz;n.xz=turn*n.xz;
  vec3 q=X*p.x+up*p.y+Z*p.z;
  // it bends in an arc and does not get any longer
  float far=min(length(lean.xy)*aK.w,.93*max(y,.02));
  q+=normalize(T*lean.x+B*lean.y+1e-6)*far-up*(y-sqrt(max(y*y-far*far,0.)));
  vec4 m=modelViewMatrix*vec4(P*(uR+stand.x+stand.y),1.);m.xyz+=mat3(modelViewMatrix)*(q*size);
  vec3 N=X*n.x+up*n.y+Z*n.z;
  // a thread and a small light are turned to the eye, and never thinner than a pixel can show
  bool isThread=part>2.5&&part<3.5,isSpark=part>4.5&&part<5.5;
  if(isThread){vec3 e=normalize(cross(mat3(modelViewMatrix)*N,m.xyz)+1e-6);m.xyz+=e*aK.z*max(aL.x*size,-m.z*.0005);}
  if(isSpark)m.xyz+=vec3(aK.yz,.5)*max(aL.x*size,-m.z*.0009);
  if(isThread||isSpark)N=-m.xyz*mat3(modelViewMatrix);
  gl_Position=projectionMatrix*m;
  vE=-m.xyz*mat3(viewMatrix);vN=mat3(modelMatrix)*N;vK=vec4(part,aK.yz,aL.y);vL=vec3(isThread||isSpark?1.:aL.x,aL.z,own);
  // a song climbs from the root to the tips: a flash, and a glow that stays for a while
  float t=song.y-y*.30,late=max(t,0.);
  vF=vec2(song.x*(smoothstep(-.14,.02,t)*exp(-late*3.4)*2.1+smoothstep(-.05,.35,t)*exp(-late*.55)*.42)+song.z*.32,uWet[crop]);
  float night=1.-smoothstep(-.12,.16,dot(P,uSunHere));
  vS=vec4(stand.w,night,song.w,uRest[crop]);vAir=texelFetch(uAirs,at,0);
  int tone=crop*${TONES};float hue=b.y;
  vStem=uTones[tone];vLeaf=mix(uTones[tone+1],uTones[tone+2],hue)*(.8+.4*own);vLight=mix(uTones[tone+3],uTones[tone+4],step(.68,own));
}`;

const FRAGMENT = `
uniform float uWake,uHum;uniform vec3 uAirK,uAir,uCtr;uniform samplerCube uSky;
varying vec3 vN,vE,vL;varying vec4 vK;varying vec2 vF;
flat varying vec3 vStem,vLeaf,vLight;flat varying vec4 vAir,vS;
${PAINT_PARTS}
void main(){
  float far=length(vE),shade=vL.x,sun=vS.x,night=vS.y,awake=vS.z,near=1.-smoothstep(12.,90.,far);
  vec3 vW=cameraPosition-vE,V=vE/far,N=normalize(vN),L=normalize(uSunP-cameraPosition);
  float outside=step(0.,dot(N,V));if(outside<.5)N=-N;
  // close by nothing is quite smooth
  if(near>0.&&vK.x<2.5){vec3 q=vec3(vK.yz*vec2(3.1,5.3),vL.y+vL.z*3.);if(vK.x<.5)q.xy*=vec2(1.4,1.);N=normalize(N+near*(vec3(VOL(q).g,VOL(q+.31).g,VOL(q+.67).g)-.5)*(vK.x<.5?1.5:.22));}
  vec3 alb,tone;float rough,gloss,soft,mirror,lit,song;
  paintPart(vK.x,vK.y,vK.z,vL.y,vL.z,vK.w,N,V,outside,vStem,vLeaf,vLight,alb,rough,gloss,soft,mirror,tone,lit,song);
  float nl=dot(N,L),ndv=clamp(dot(N,V),0.,1.);
  // in a sea the waves above gather the light in lines that dance over everything
  if(vF.y>.5){vec3 q=cameraPosition-uCtr-vE;float a=VOL(q*.0190+vec3(0.,uT*.021,0.)).g,b=VOL(q*.0233-vec3(uT*.017,0.,uT*.012)).g;sun*=.45+1.9*pow(max(1.-abs(a-b)*4.2,0.),5.);}
  vec3 bright=uSunlight*sun,sky=ambient(N,L)*mix(vec3(1.1),vec3(1.55,.92,1.10),clamp(uTint.r,0.,1.))*(1.55+.5*ndv)*shade*(1.-.35*night);
  // the sun shines on it, and through it where it is thin
  vec3 through=alb*(alb*1.6+.12)*soft*(max(-nl,0.)*1.1+1.6*pow(max(dot(-V,L),0.),5.));
  vec3 c=alb*(bright*max(nl,0.)*(.45+.55*shade)+sky)+bright*(through*(.4+.6*shade)+shine(N,V,L,rough)*gloss);
  if(mirror>0.){ // the sky in its sides, and once more what shines through it, broken and in its colour
    vec3 R=reflect(-V,N),B=refract(-V,N,.68),above=textureCube(uSky,R).rgb,below=textureCube(uSky,B).rgb;float fresnel=.06+.94*pow(1.-ndv,4.);
    c+=mirror*(.3+.7*shade)*(fresnel*(above*above*1.5+glow(R,L)+bright*(.10+.35*max(R.y,0.))*(1.-night))+(1.-fresnel)*(below*below*1.2+glow(B,L)+bright*.16)*(vLeaf*1.5+.05));
  }
  c+=tone*(lit*vS.w*(.06+.94*night)*1.5+song*vF.x*(1.1+1.4*night));
  // asleep it is frozen, as the ground is
  float grey=dot(alb,vec3(.25,.45,.30));
  vec3 z=vec3(.46,.54,.76)*(pow(grey,.8)*.72+.030)*(bright*max(nl,0.)*vec3(.17,.28,.46)+ambient(N,L)*1.55*shade)+uAir*(.05+.20*uHum+.5*vF.x)*pow(1.-ndv,3.4);
  c=mix(z,c,awake);
  c=c*exp(-uAirK*mix(.12+.5*uHum,1.,uWake)*vAir.a)+vAir.rgb;
  SOLID(c);
}`;

const OF_THE_WORLD = ['uR', 'uCtr', 'uAirK', 'uAir', 'uWake', 'uHum', 'uSunlight'];

/** @typedef {ReturnType<typeof createPicture>} Picture */

/**
 * roots: see roots.js. parent: the group that turns with the world. most: how many plants there can be
 * @param {{ roots: import('./roots.js').Roots, parent: THREE.Group, most: number }} around
 */
export function createPicture({ roots, parent, most }) {
  const uniforms = {
    ...Object.fromEntries(OF_THE_WORLD.map((name) => [name, { value: null }])),
    ...roots.uniforms,
    uTones: { value: Array.from({ length: CROPS * TONES }, () => v3()) },
    uRest: { value: new Array(CROPS).fill(1) }, // how much each crop shines by itself at night
    uWet: { value: new Array(CROPS).fill(0) }, // 1: it lives in a sea
  };
  const material = createMaterial({ side: THREE.DoubleSide, uniforms, vs: VERTEX, fs: FRAGMENT });
  /** the three meshes of each kind, by FINE @type {Map<import('./kinds.js').Kind, THREE.Mesh[]>} */
  const meshes = new Map();
  /** @type {THREE.Mesh[][]} */
  let used = [];
  function takeFrom(body) {
    for (const name of OF_THE_WORLD) material.uniforms[name] = body.uniforms[name];
  }

  return {
    /** The shaders are built while nobody is close to a world, and they need the numbers of one, no matter which */
    takeFrom,
    /** builds the shapes of a kind, which are hidden until somebody draws them. Returns what has to get ready */
    build(kind) {
      const group = new THREE.Group();
      const list = Object.values(FINE).map((fine) => {
        const shape = createShape(fine);
        kind.build(shape);
        const mesh = new THREE.Mesh(shape.finish(most), material);
        mesh.visible = false;
        // plants stand in front of the ground, so they are drawn before it, the closest ones first. What they hide costs nothing then
        return add(mesh, -1 - fine, group);
      });
      parent.add(group);
      meshes.set(kind, list);
      return group;
    },
    has: (kind) => meshes.has(kind),
    /**
     * Another world, or none
     * @param {import('../bodies/record.js').Body | null} body
     * @param {import('./grounds.js').Crop[]} crops
     */
    settle(body, crops) {
      for (const list of used) for (const mesh of list) mesh.visible = false;
      used = crops.map(({ kind }) => meshes.get(kind));
      if (!body) return;
      takeFrom(body);
      const { value: ink } = body.uniforms.uInk;
      crops.forEach(({ kind, tones, glows = 1 }, i) => {
        uniforms.uRest.value[i] = glows;
        uniforms.uWet.value[i] = kind.wet ? 1 : 0;
        tones.forEach((tone, k) => uniforms.uTones.value[i * TONES + k].copy(colourOf(tone, ink)));
      });
    },
    /** where the numbers of the plants of a crop are written that are drawn, a list for each fineness @returns {Float32Array[]} */
    ids: (crop) => used[crop].map(({ geometry }) => /** @type {Float32Array} */ (geometry.getAttribute('aId').array)),
    /** hands them to the graphics card. counts: how many there are, by FINE */
    show(crop, counts) {
      used[crop].forEach((mesh, fine) => {
        const geometry = /** @type {THREE.InstancedBufferGeometry} */ (mesh.geometry);
        const ids = /** @type {THREE.InstancedBufferAttribute} */ (geometry.getAttribute('aId'));
        geometry.instanceCount = counts[fine];
        mesh.visible = counts[fine] > 0;
        if (!mesh.visible) return;
        ids.clearUpdateRanges();
        ids.addUpdateRange(0, counts[fine]);
        ids.needsUpdate = true;
      });
    },
    dispose() {
      for (const list of meshes.values()) for (const mesh of list) mesh.geometry.dispose();
      material.dispose();
    },
  };
}
