// The six-sided jet stream around the north pole of Saturn, a soft band laid over the clouds.
import * as THREE from 'three';
import { TAU, v3 } from '../../core/math.js';
import { VEIL } from '../../render/material.js';
import { turningOf } from '../bodies/spin.js';
import { addPart, createGroup, disposeGroup } from './parts/space.js';

const FLOW = 0.012; // radians a second: how fast the clouds in it run round the pole

/** near: id of the planet, pole: 1 north, -1 south */
export function hexagon({ near, scale, pole }, { world }) {
  const planet = world.bodies.find((body) => body.id === near);
  const turning = turningOf(world.voyage.bodies.find((spec) => spec.id === near));
  const axis = planet.axis.clone().normalize().multiplyScalar(pole);
  const group = createGroup(planet.position, scale);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), axis);
  const R = planet.radius / scale;
  addPart(
    new THREE.SphereGeometry(R * 1.004, 96, 24, 0, TAU, 0, 0.36),
    {
      ...VEIL,
      // from far away the depth of the picture is too coarse to tell the band from the clouds below it, so it is drawn as if it were a little closer
      vs: `
        varying vec3 vP,vW,vN;
        void main(){
          vP=normalize(position);vW=(modelMatrix*vec4(position,1.)).xyz;
          vN=mat3(modelMatrix)*vP;
          gl_Position=projectionMatrix*vec4((modelViewMatrix*vec4(position,1.)).xyz*.985,1.);
        }`,
      // the six sides keep their places on the planet and turn with it, only the clouds run along them
      fs: `
        varying vec3 vP,vW,vN;
        void main(){
          float th=acos(clamp(vP.y,-1.,1.)),a=atan(vP.z,vP.x)+uT*${turning.toFixed(7)},
            k=mod(a,1.047198)-.523599,r=th*cos(k)/.866; // distance measured to the sides of a hexagon
          a+=uT*${FLOW};
          vec2 p=vec2(cos(a),sin(a))*th;
          float n=VOL(vec3(p*7.,.3)).r*.5+VOL(vec3(p*24.,.6)).g*.5,s=r+.010*(n-.5),
            line=exp(-pow(abs((s-.235)/.010),2.)),in1=exp(-pow(abs((s-.205)/.012),2.)),eye=exp(-pow(abs(th/.05),2.)),
            bands=.5+.5*sin(s*150.);
          vec3 L=normalize(uSunP-vW);
          float lit=smoothstep(-.1,.5,dot(normalize(vN),L));
          vec3 c=mix(vec3(.62,.44,.26),vec3(.34,.22,.20),in1+eye*.7);
          c=mix(c,vec3(.92,.74,.48),line*.9);
          float show=(1.-smoothstep(.27,.33,s))*(.32+.45*line+.40*in1+.55*eye+.10*bands);
          // in the long polar night it glows, as the auroras there do
          vec3 night=(1.-lit)*(.12*line+.05*in1+.10*eye)*vec3(.25,.75,.65);
          gl_FragColor=vec4(c*(uSunlight*lit*.8+.03)+night,clamp(show,0.,.85));
        }`,
    },
    4,
    group,
  );
  return {
    group,
    position: planet.position.clone().addScaledVector(axis, planet.radius * 1.05),
    sight: R * 80,
    update() {},
    dispose: () => disposeGroup(group),
  };
}
