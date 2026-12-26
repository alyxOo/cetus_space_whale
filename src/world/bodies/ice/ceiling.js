// A shell of ice as one sees it from the sea below: pouches that hang down into the dark, the light of the day where the ice is thin, cracks that glow, and in
// every hole the water with the sky in it.
import * as THREE from 'three';
import { TAU } from '../../../core/math.js';
import { add, attribute, createMaterial, instanced } from '../../../render/material.js';
import { DOME } from '../dome.js';
import { RELIEF } from '../relief.js';
import { FROM_BELOW } from '../underside.js';
import { HOLES, OUTLINE } from './outline.js';
import { VAULT } from './vault.js';

const DISC = { rings: 6, sectors: 40, wider: 1.25 }; // the mesh of the water in a hole, and how much larger than the hole that is

const dome = {
  vs: `${DOME}${OUTLINE}${VAULT}varying vec3 vE;
void main(){
  float gap;vec3 P=dome(gap);vec4 q=vec4(P*(uR+vaultAt(P,openAt(P))),1.),e=modelViewMatrix*q;
  vP=P;vW=(modelMatrix*q).xyz;vE=e.xyz*mat3(viewMatrix);gl_Position=projectionMatrix*e;
}`,
  fs: `uniform mat4 modelMatrix;uniform float uR;uniform vec3 uFloor[4],uInk[6];varying vec3 vP,vW,vE;
${RELIEF}${OUTLINE}${VAULT}
float crag(vec3 q){float n=VOL(q).g;return n*.45+.55-1.1*abs(n-.5);}
vec3 slope(vec3 q){float a=crag(q);return vec3(crag(q+vec3(.012,0.,0.)),crag(q+vec3(0.,.012,0.)),crag(q+vec3(0.,0.,.012)))-a;}
void main(){
  float far=length(vE);
  if(far>7.5/min(uSeaThick.x,min(uSeaThick.y,uSeaThick.z))){SOLID(vec3(0.));return;} // nobody sees so far
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),L=normalize(uSunP-vW),q=P*uR,d=vE/far;
  float open=openAt(P);
  if(open+(VOL(q*.11/uSize).g-.5)*1.3*uSize>0.)discard;
  vec3 side=normalize(cross(vec3(0.,1.,0.),P)+1e-5),over=cross(P,side);
  float wide=max(1.2,far*.004),here=vaultAt(P,open),near=1.-smoothstep(30.,190.,far),close=1.-smoothstep(5.,30.,far);
  vec2 s=vec2(vaultAt(normalize(P+side*wide/uR),open)-here,vaultAt(normalize(P+over*wide/uR),open)-here)/wide;
  // hollows that the water has melted into it, one beside the other
  vec3 fine=vec3(0.);
  if(near>0.)fine+=slope(q*.031)*1.7*near+slope(q*.12)*.8*near;
  if(close>0.)fine+=slope(q*.6)*.45*close;
  vec3 N=normalize(mat3(modelMatrix)*(-P+side*s.x+over*s.y-fine));
  vec4 m=painted(P,0.);
  float thick=max(lifted(m.r)*uR-here,.5),day=smoothstep(-.10,.30,dot(G,L)),crack=m.a;
  // Light of the day comes through where the ice is thin, white first and then only blue. In the creases between the pouches it is thinnest
  float clear=exp(-thick/(uVault.z*-.26)),veins=.6+.8*VOL(q*.045).g+.5*(VOL(q*.19).g-.5)*near;
  vec3 blue=mix(uSeaTop*1.6+vec3(.004,.022,.040),mix(vec3(.10,.42,.62),uInk[1],.35),clear);
  vec3 c=blue*uSunlight*day*(clear*1.5+.012)*veins;
  // what glows in the sea shines on it from below, and the cracks lead light through it by day and by night
  c+=blue*(uFloor[3]*.10+uSeaDark*1.4)*(.35+.65*clamp(dot(N,-G)*.5+.5,0.,1.))*(.6+.6*veins);
  vec3 lamp=mix(uFloor[3],uFloor[2],smoothstep(.40,.60,VOL(P*.8).r));
  c+=lamp*pow(crack,1.4)*(1.+.4*sin(uT*.9+VOL(P*1.7+.2).r*20.))*(.55+.9*veins)*.9;
  // it is bright around a hole, as if somebody had left a door open
  c+=mix(blue,vec3(.50,.72,.86),.5)*uSunlight*day*exp(min(open,0.)/(4.*uSize+3.))*.42*veins;
  // it is wet and smooth, so it mirrors what little light there is
  c+=(seaLight(normalize(reflect(d,N)+uSea.xyz*.2),500.,uSea.w)+lamp*.02)*pow(1.-max(dot(-d,N),0.),4.)*.9;
  SOLID(c);
}`,
};

/** the water in a hole. position: x the angle, y how far from the middle, 0 to 1 */
const window = {
  vs: `attribute float aHole;uniform float uR;varying vec3 vP,vW,vE;
${OUTLINE}
void main(){
  int i=int(aHole+.5);vec4 hole=uHoleAt[i];
  vec3 side=holeSide(hole.xyz),over=cross(hole.xyz,side);
  vec2 q=vec2(cos(position.x),sin(position.x))*position.y*hole.w*${DISC.wider.toFixed(2)};
  vec3 P=normalize(hole.xyz*uR+side*q.x+over*q.y);vec4 at=vec4(P*(uR+uHoleOf[i].w),1.),e=modelViewMatrix*at;
  vP=P;vW=(modelMatrix*at).xyz;vE=e.xyz*mat3(viewMatrix);gl_Position=hole.w>0.?projectionMatrix*e:vec4(9.,9.,9.,1.);
}`,
  fs: `varying vec3 vP,vW,vE;
${FROM_BELOW}${OUTLINE}
void main(){
  vec3 P=normalize(vP);float far=length(vE);
  if(openAt(P)<-4.*uSize)discard;
  SOLID(fromBelow(P,normalize(mat3(modelMatrix)*P),vE/far,far));
}`,
};

function createDisc() {
  const { rings, sectors } = DISC;
  const places = [];
  const index = [];
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j <= sectors; j++) {
      places.push((j / sectors) * TAU, i / rings, 0);
      if (i === rings || j === sectors) continue;
      const k = i * (sectors + 1) + j;
      index.push(k, k + 1, k + sectors + 2, k, k + sectors + 2, k + sectors + 1);
    }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  const numbers = Array.from({ length: HOLES }, (_, i) => i);
  geometry.setAttribute('aHole', instanced(numbers, 1));
  geometry.setIndex(index);
  geometry.instanceCount = HOLES;
  return geometry;
}

/** The same as createUnderside() for a sea under ice. uniforms and defines: all those of the world, geometry: what the ground is drawn with at the moment */
export function createCeiling({ uniforms, defines, geometry, trim, parent }) {
  const draw = (code, shape, side) => add(new THREE.Mesh(shape, createMaterial({ uniforms, defines, ...code, side })), 0, parent);
  const ice = draw(dome, geometry, THREE.BackSide);
  ice.onBeforeRender = trim;
  const water = draw(window, createDisc(), THREE.DoubleSide);
  const show = (isIn) => {
    ice.visible = isIn;
    water.visible = isIn && uniforms.uHoles.value > 0;
  };
  show(false);
  return {
    show,
    /** @param {THREE.BufferGeometry} shape what the ground is drawn with right now */
    update: (shape) => (ice.geometry = shape),
    dispose() {
      ice.material.dispose();
      water.material.dispose();
      water.geometry.dispose();
    },
  };
}
