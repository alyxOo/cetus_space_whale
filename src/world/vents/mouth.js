// The mouth of a geyser or a volcano: terraces of minerals or ice around a hot pool, or a rim of black rock around a lake of lava. It stands exactly on the
// ground, because its corners read the same map. Worlds of lava bring craters of their own.
import * as THREE from 'three';
import { linear, TAU, v3 } from '../../core/math.js';
import { appear } from '../../render/appear.js';
import { AIR } from '../../render/glsl.js';
import { add, attribute, createMaterial, instanced } from '../../render/material.js';
import { RELIEF } from '../bodies/relief.js';

const RINGS = 30;
const SECTORS = 56;
const MOST = 12; // in one world
const SIZE = { geyser: 3.4, volcano: 2.1 }; // how far it reaches, in radii of the mouth
const ROCK = { geyser: linear('#a89a86'), volcano: linear('#2b2629') };
const KINDS = Object.keys(SIZE); // as the shader counts them
const OWN = new Set(['lava', 'ice']); // grounds that have craters or glowing cracks already
const COLD = new Set(['ice', 'snow']); // here the terraces are of ice

const vertex = `${RELIEF}
attribute vec3 aAt;attribute vec4 aLook;
uniform float uR;
varying vec3 vP,vW,vN;varying vec4 vLook;varying vec2 vQ;
vec3 ahead,aside,here;float middle;
vec3 along(vec2 q){return normalize(here+(ahead*q.x+aside*q.y)*aLook.x/uR);}
// how high it stands at q, in units above the radius. In the middle it is as level as water
float top(vec2 q){
  float r=length(q),a=atan(q.y,q.x),own=aLook.z*6.283;
  r*=1.+.13*sin(a*3.+own)+.08*sin(a*7.+own*2.3)+.05*sin(a*13.+own*5.);
  float base=mix(middle,lifted(ground(along(q),.0012).r)*uR,smoothstep(.22,.62,r)),tall,h;
  if(aLook.y>.5){
    tall=aLook.x*.17;
    h=tall*(smoothstep(1.,.44,r)-1.15*smoothstep(.46,.36,r)); // a rim, and the lake a little below the ground around it
  }else{
    tall=aLook.x*.085;
    float t=smoothstep(1.,.34,r)*4.;
    h=tall*(floor(t)+smoothstep(.62,.98,fract(t)))/4.-tall*.30*smoothstep(.36,.31,r)-aLook.x*.35*smoothstep(.13,.02,r);
  }
  return base+h-aLook.x*.03*smoothstep(.80,1.,r);
}
void main(){
  here=aAt;ahead=normalize(cross(vec3(0.,1.,0.),here)+1e-5);aside=cross(here,ahead);middle=lifted(ground(here,.0012).r)*uR;
  vec2 q=vec2(cos(position.y),sin(position.y))*position.x;
  float e=.018,h=top(q);
  vec2 slope=vec2(top(q+vec2(e,0.))-h,top(q+vec2(0.,e))-h)/(e*aLook.x);
  vP=along(q);vec4 at=vec4(vP*(uR+h),1.);
  vW=(modelMatrix*at).xyz;vN=mat3(modelMatrix)*normalize(vP-ahead*slope.x-aside*slope.y);vLook=aLook;vQ=q;
  gl_Position=projectionMatrix*modelViewMatrix*at;
}`;

const fragment = ({ hasAir }) => `
uniform mat4 modelMatrix;uniform vec3 uGlow[2],uRock[2],uAirK,uCtr;uniform float uR,uCold,uAirH;
varying vec3 vP,vW,vN;varying vec4 vLook;varying vec2 vQ;
${hasAir ? AIR : ''}
void main(){
  vec3 L=normalize(uSunP-vW),E=cameraPosition-vW,V=normalize(E),G=normalize(mat3(modelMatrix)*vP),N=normalize(vN),D=vP*uR;
  int kind=int(vLook.y+.5);vec3 lamp=uGlow[kind],rock=uRock[kind];
  float far=length(E),r=length(vQ),a=atan(vQ.y,vQ.x),own=vLook.z*6.283,power=vLook.w,night=1.-smoothstep(-.12,.16,dot(G,L));
  r*=1.+.13*sin(a*3.+own)+.08*sin(a*7.+own*2.3)+.05*sin(a*13.+own*5.);
  float n=VOL(D*.031).g,m=VOL(D*.11).g,rough=.7,gloss=.25;
  vec3 alb,glow=vec3(0.),bump=(vec3(VOL(D*.16).g,VOL(D*.16+.37).g,VOL(D*.16+.71).g)-.5);
  if(vLook.y>.5){
    // black rock, and a lake whose skin breaks up into plates
    float lake=smoothstep(.45,.39,r+.06*(n-.5)),b=VOL(D*.045+vec3(uT*.006,0.,uT*.004)).r,c=VOL(D*.13+b*.4).g;
    float seam=exp(-abs(b-.5)*46.)+.6*exp(-abs(c-.5)*30.);
    alb=mix(rock*(.55+.9*m),vec3(.02),lake);
    glow=lamp*lake*(.10+seam*(2.6+5.*power))+vec3(1.,.8,.45)*lake*pow(clamp(seam,0.,1.),5.)*(1.5+6.*power);
    glow+=lamp*(1.-lake)*smoothstep(.80,.40,r)*(.04+.30*power+.10*night);
    N=normalize(N+bump*.9*(1.-lake));rough=.75;
  }else{
    // rings of colour around the pool, as microbes make them round hot springs, or blue ice
    float pool=smoothstep(.335,.315,r),w=r+.07*(n-.5)+.03*(m-.5);
    vec3 warm=mix(vec3(.10,.42,.40),vec3(.62,.60,.16),smoothstep(.32,.42,w));
    warm=mix(warm,vec3(.72,.30,.05),smoothstep(.42,.54,w));
    warm=mix(warm,rock*1.25,smoothstep(.56,.84,w));
    vec3 cold=mix(vec3(.18,.52,.78),vec3(.72,.86,.97),smoothstep(.32,.62,w));
    alb=mix(warm,cold,uCold)*(.72+.56*m);
    vec3 deepWater=mix(vec3(.02,.20,.28),lamp*.30,.45);
    float edge=smoothstep(.10,.33,r),foam=smoothstep(.55,.95,VOL(D*.21+vec3(uT*.09,uT*.13,0.)).g+power*1.1)*smoothstep(.02,.25,power);
    alb=mix(alb,mix(deepWater*.35,deepWater*1.5,edge),pool);alb=mix(alb,vec3(.85,.93,1.),pool*foam);
    glow=lamp*(pool*(.10+.55*night+1.1*power)*(.35+.65*edge)+(1.-pool)*smoothstep(.62,.32,w)*(.02+.24*night+.35*power));
    N=normalize(N+bump*(pool>.5?.16:.75));rough=mix(.62,.12,pool);gloss=mix(.35,2.4,pool);
  }
  float nl=clamp(dot(N,L),0.,1.)*smoothstep(-.06,.14,dot(G,L));
  vec3 c=alb*(SUNLIGHT*nl+ambient(N,L)*1.9)+SUNLIGHT*shine(N,V,L,rough)*gloss*nl+glow;
${hasAir ? '  vec3 through,haze=airLight(cameraPosition,-V,far,uCtr,uR,uAirH,uAirK,L,through);c=c*through+haze;' : ''}
  SOLID(deep(c,vW));
}`;

/** x: how far from the middle, crowded where the terraces are, y: the angle */
function createShape() {
  const points = [];
  const index = [];
  for (let i = 0; i <= RINGS; i++)
    for (let j = 0; j <= SECTORS; j++) {
      points.push((i / RINGS) ** 0.85, (j / SECTORS) * TAU, 0);
      if (i === RINGS || j === SECTORS) continue;
      const k = i * (SECTORS + 1) + j;
      index.push(k, k + SECTORS + 1, k + SECTORS + 2, k, k + SECTORS + 2, k + 1);
    }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', attribute(points, 3));
  geometry.setIndex(index);
  geometry.setAttribute('aAt', instanced(MOST * 3, 3));
  geometry.setAttribute('aLook', instanced(MOST * 4, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = 0;
  return geometry;
}

/** whether one of these gets a mouth on that world */
const opensOn = ({ spec }, { kind }) => kind in SIZE && !OWN.has(spec.surface);

export function createMouths() {
  const geometry = createShape();
  const { aAt, aLook } = /** @type {Record<string, THREE.InstancedBufferAttribute>} */ (geometry.attributes);
  // One for each world that has had any, and they stay: a shader goes away with the last of its materials, and the picture stops while it is built again
  const meshes = new Map();
  let shown = null; // the one that you see
  let owner = null; // the vents that it shows

  function meshOn(body) {
    const { spec, stuff, uniforms, own } = body;
    if (!meshes.has(body)) {
      const material = createMaterial({
        defines: spec.air ? { AIR: 1 } : {},
        uniforms: {
          ...uniforms,
          uGlow: { value: KINDS.map(() => v3()) },
          uRock: { value: KINDS.map((kind) => ROCK[kind]) },
          uCold: { value: COLD.has(stuff) ? 1 : 0 },
        },
        vs: vertex,
        fs: fragment({ hasAir: !!spec.air }),
      });
      const mesh = add(new THREE.Mesh(geometry, material), 0, own.group);
      mesh.visible = false;
      meshes.set(body, mesh);
    }
    return meshes.get(body);
  }
  function show(body, vents) {
    if (shown) shown.visible = false;
    shown = vents.length ? meshOn(body) : null;
    geometry.instanceCount = vents.length;
    if (!shown) return;
    // each kind has its own light, for on Earth there are hot springs and lakes of lava
    const { uGlow } = shown.material.uniforms;
    KINDS.forEach((kind, i) => uGlow.value[i].copy((vents.find((vent) => vent.kind === kind) ?? vents[0]).glow));
    shown.visible = true;
    vents.forEach(({ direction }, i) => aAt.setXYZ(i, direction.x, direction.y, direction.z));
    aAt.needsUpdate = true;
  }

  return {
    /**
     * builds the shaders for worlds that have any, before you come to the first one. specs: the vents of a world
     * @param {{ body: any, specs: { kind: string }[] }[]} worlds
     */
    async prepare(worlds) {
      const open = worlds.filter(({ body, specs }) => specs.some((vent) => opensOn(body, vent)));
      for (const hasAir of [true, false]) {
        const world = open.find(({ body }) => !!body.spec.air === hasAir);
        if (world) await appear(meshOn(world.body));
      }
    },
    /** body: the world that you are close to, or null. list: its vents */
    update(body, list) {
      const vents = body ? list.filter((vent) => opensOn(body, vent)).slice(0, MOST) : [];
      if (owner !== list || geometry.instanceCount !== vents.length) show(body, vents);
      owner = list;
      vents.forEach(({ kind, wide, power }, i) => aLook.setXYZW(i, wide * SIZE[kind], KINDS.indexOf(kind), (i * 0.618) % 1, power));
      aLook.needsUpdate = vents.length > 0;
    },
    dispose() {
      for (const mesh of meshes.values()) {
        mesh.removeFromParent();
        mesh.material.dispose();
      }
      geometry.dispose();
    },
  };
}
