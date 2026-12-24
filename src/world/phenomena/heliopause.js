// The edge of the solar wind: the skin of the bubble that it blows around all planets.
import * as THREE from 'three';
import { abs, max, smoothstep, v3 } from '../../core/math.js';
import { GLOW } from '../../render/material.js';
import { addPart, createGroup, disposeGroup } from './parts/space.js';

const RADIUS = 58500;
const SIGHT = 16000; // how far inside you begin to see it
const HOLD = 34; // units a second, how strongly the wind from between the stars holds against you

export function heliopause({ scale }, { world }) {
  const group = createGroup(world.sun.position, scale);
  addPart(
    new THREE.SphereGeometry(RADIUS, 128, 80),
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: 'varying vec3 vP,vE;void main(){vP=position;vE=position-uEye;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // it shows only near you, like a soap film that catches the light where you touch it. Close by it has finer lines
      fs: `varying vec3 vP,vE;void main(){float l=length(vE),k=exp(-l/4200.),g=1.-abs(dot(normalize(vP),vE/l)),near=1.-smoothstep(200.,1500.,l);vec3 q=vP*.000105;float a=VOL(q+uT*.0016).r,b=VOL(q*2.9+a*.8-uT*.0022).r,film=a*2.2+b*1.1+g*.9,line=pow(clamp(1.-abs(b-.5)*9.,0.,1.),3.);
        line+=near*.8*pow(clamp(1.-abs(VOL(q*13.+a*.8+uT*.006).g-.5)*6.,0.,1.),4.);
        vec3 c=.5+.5*cos(6.2832*(film+vec3(.0,.33,.62)));c=mix(vec3(.10,.55,1.),vec3(1.,.12,.55),c.r)*(.35+.9*c.g);gl_FragColor=vec4(c*(.035+.16*line+.30*g*g*b),k*smoothstep(6.,130.,l));}`,
    },
    5,
    group,
  );
  const position = group.localToWorld(v3(0, 0, -RADIUS));
  return {
    group,
    position,
    update(dt, eye) {
      const d = eye.length();
      if (d > 1) group.localToWorld(position.copy(eye).multiplyScalar(RADIUS / d));
      group.visible = d > RADIUS - SIGHT;
    },
    current(p, out) {
      const d = p.length();
      return out.copy(p).multiplyScalar((-HOLD * (1 - smoothstep(0, 1500, abs(d - RADIUS)))) / max(d, 1));
    },
    room: (p) => 700 + abs(p.length() - RADIUS),
    dispose: () => disposeGroup(group),
  };
}
