// Voyager 1, simply modelled: the big dish, the ten-sided body, three booms, the power source, and the golden record on its side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, UP, v3 } from '../../core/math.js';
import { attribute } from '../../render/material.js';
import { createGlow } from './parts/glow.js';
import { addPart, createGroup, disposeGroup } from './parts/space.js';

const SIZE = 5; // half as wide as the dish. The real one is 3.7 metres wide, 3.4 units, but next to a whale it should still be seen

// what a part is made of, for the shader
const METAL = 0;
const DISH = 1;
const GOLD = 2;
const DARK = 3;
const FOIL = 4;

function buildModel() {
  const parts = [];
  const part = (geometry, kind, place = (g) => g) => {
    const g = place(geometry.index ? geometry.toNonIndexed() : geometry);
    g.deleteAttribute('uv');
    g.setAttribute('aKind', attribute(new Float32Array(g.attributes.position.count).fill(kind), 1));
    parts.push(g);
  };
  const rod = (from, to, thick, kind = METAL) => {
    const a = v3(...from);
    const way = v3(...to).sub(a);
    part(new THREE.CylinderGeometry(thick, thick, way.length(), 7), kind, (g) =>
      g
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), way.clone().normalize()))
        .translate(...a.addScaledVector(way, 0.5).toArray()),
    );
  };
  // the dish: a shallow bowl that opens upward
  const bowl = Array.from({ length: 15 }, (_, i) => new THREE.Vector2(i / 14, 0.27 * (i / 14) ** 2));
  part(new THREE.LatheGeometry([...bowl, ...bowl.map((p) => new THREE.Vector2(p.x, p.y - 0.018)).reverse()], 64), DISH);
  rod([0.55, 0.09, 0], [0, 0.62, 0], 0.012);
  rod([-0.28, 0.09, 0.48], [0, 0.62, 0], 0.012);
  rod([-0.28, 0.09, -0.48], [0, 0.62, 0], 0.012);
  part(new THREE.CylinderGeometry(0.1, 0.14, 0.05, 24), DISH, (g) => g.translate(0, 0.62, 0));
  // the body with ten sides, wrapped in foil
  part(new THREE.CylinderGeometry(0.48, 0.48, 0.25, 10), FOIL, (g) => g.translate(0, -0.19, 0));
  part(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 24), DARK, (g) => g.translate(0, -0.36, 0));
  // the golden record on one side
  part(new THREE.CylinderGeometry(0.092, 0.092, 0.012, 48), GOLD, (g) => g.rotateZ(PI / 2).translate(0.462, -0.19, 0));
  // science boom with the cameras, power sources on the other side, the long magnetometer boom, two antennas in a V
  rod([-0.4, -0.2, 0], [-1.35, -0.12, 0.1], 0.022);
  part(new THREE.BoxGeometry(0.2, 0.18, 0.16), FOIL, (g) => g.translate(-1.38, -0.12, 0.1));
  part(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16), DARK, (g) => g.rotateX(PI / 2).translate(-1.38, -0.24, 0.14));
  part(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 16), DARK, (g) => g.rotateX(PI / 2).translate(-1.3, -0.02, 0.18));
  rod([0.38, -0.24, 0.18], [1.25, -0.42, 0.62], 0.02);
  for (let i = 0; i < 3; i++)
    part(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 12), DARK, (g) =>
      g
        .rotateZ(1.2)
        .rotateY(-0.46)
        .translate(0.86 + i * 0.19, -0.34 - i * 0.04, 0.42 + i * 0.096),
    );
  const mast = [
    [0.1, -0.3, -0.4],
    [0.75, -0.55, -3.4],
  ];
  rod(...mast, 0.008);
  rod([0.13, -0.27, -0.4], mast[1], 0.006);
  rod([0.07, -0.27, -0.42], mast[1], 0.006);
  rod([-0.1, -0.3, 0.4], [-1.5, -0.9, 2.6], 0.006);
  rod([-0.1, -0.3, 0.4], [1.1, -1.1, 2.7], 0.006);
  return mergeGeometries(parts);
}

/** Its dish looks at the Earth all the time. It turns about this axis, so that you can see it from all sides */
export function voyager({ position, scale }, { world }) {
  const group = createGroup(position, scale);
  const home = world?.bodies.find(({ id }) => id === 'earth')?.position ?? v3();
  const mesh = addPart(
    buildModel(),
    {
      side: THREE.DoubleSide,
      vs: `
        attribute float aKind;
        varying vec3 vP,vN,vW;varying float vK;
        void main(){
          vK=aKind;vP=position;vN=mat3(modelMatrix)*normal;
          vec4 w=modelMatrix*vec4(position,1.);
          vW=w.xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fs: `
        varying vec3 vP,vN,vW;varying float vK;
        void main(){
          vec3 n=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW);
          if(dot(n,V)<0.)n=-n;
          float k=floor(vK+.5),rough=.45,r=length(vP.xz);
          vec3 c=vec3(.50,.50,.54);
          if(k==1.){c=vec3(.86,.85,.82)*(1.-.10*step(.985,fract(r*9.)));rough=.5;}
          else if(k==2.){
            float g=length(vP.yz-vec2(-.19,0.));
            c=vec3(1.,.66,.20)*(.82+.18*sin(g*900.));
            rough=.22;
            if(g<.016)c=vec3(.10,.07,.02);
          }else if(k==3.){
            c=vec3(.045,.045,.055);
            rough=.35;
          }else if(k==4.){
            vec3 w=vec3(VOL(vP*2.3).g,VOL(vP*2.3+.4).g,VOL(vP*2.3+.7).g)-.5;
            n=normalize(n+w*1.3);
            c=vec3(.30,.26,.22);
            rough=.28;
          }
          vec3 refl=glow(reflect(-V,n),L)*6.;
          float nl=max(dot(n,L),0.);
          vec3 o=c*(uSunlight*nl*.9+ambient(n,L)*1.6)+uSunlight*shine(n,V,L,rough)*(k==2.?vec3(1.,.7,.3)*2.:vec3(.8))
            +refl*c*(1.-rough);
          SOLID(o);
        }`,
    },
    0,
    group,
  );
  mesh.scale.setScalar(SIZE);
  mesh.quaternion.setFromUnitVectors(UP, home.clone().sub(position).normalize());
  // a small light, or nobody would ever find it
  createGlow({
    radius: 420,
    parent: group,
    fall: 'vec3(.55,.80,1.)*(exp(-r*30.)*.8+exp(-r*7.)*.06)*smoothstep(60.,900.,far)*(.75+.25*sin(uT*2.2))',
  });
  let near = false;
  return {
    group,
    sight: 60000,
    /** events: 'record' when you come close enough to hear the golden record */
    update(dt, eye, player, tell) {
      mesh.rotateY(dt * 0.03);
      const close = (player?.position ?? eye).length() < 70;
      if (close && !near) tell?.('record');
      near = close || (near && eye.length() < 400);
    },
    room: (p) => 90 + p.length() * 0.9,
    dispose: () => disposeGroup(group),
  };
}
