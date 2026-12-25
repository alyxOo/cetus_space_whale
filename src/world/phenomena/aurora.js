// Curtains of light: a whole field of them to swim through, and the ovals around the poles of planets. When you sing, they flare up.
import * as THREE from 'three';
import { cos, damp, max, smoothstep, TAU, v3 } from '../../core/math.js';
import { GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createGrains } from './parts/grains.js';
import { createSheet } from './parts/sheet.js';
import { addPart, createGroup, disposeGroup } from './parts/space.js';

// the light of a curtain at (along in units, height 0..1, phase), seen from `away` units: rays above a bright lower edge.
// Right beside you they are finer still, and far away, where they would be thinner than a pixel, they melt into one
const LIGHT = `
  uniform float uSing;
  vec4 curtain(vec3 at,float away){
    float sway=VOL(vec3(at.x*.0013,uT*.012,at.z)).r*1.6,
      near=1.-smoothstep(60.,500.,away),far=smoothstep(3000.,14000.,away),
      ray=VOL(vec3(at.x*.0105+sway,at.y*.05,uT*.022+at.z)).g;
    if(near>0.)ray+=near*(VOL(vec3(at.x*.047+sway*3.,at.y*.06,uT*.04+at.z)).g-.5)*.7;
    if(far>0.)ray=mix(ray,.5+.6*(VOL(vec3(at.x*.0024+sway*.3,at.y*.05,uT*.011+at.z)).r-.5),far);
    // wide: there are gaps between the curtains. low: where the lower edge is, high: from there to the top
    float wide=VOL(vec3(at.x*.0011-uT*.006,at.z,uT*.009)).r,low=.05+.10*VOL(vec3(at.x*.004,at.z*2.,uT*.02)).g;
    // a strong ray reaches farther up than a weak one
    float high=(at.y-low)/(1.-low),fade=smoothstep(0.,.05,high)*pow(max(1.-high,1e-4),1.7+1.6*(1.-ray)),
      rays=smoothstep(.34,.72,ray)*.85+.15;
    // waves of light that run along it while you sing
    float run=pow(.5+.5*cos(at.x*.006-uT*3.2),6.)*uSing;
    // green below, then blue, violet and red
    vec3 c=mix(vec3(.05,1.,.42),vec3(.04,.55,.95),smoothstep(.10,.38,high));
    c=mix(c,vec3(.52,.10,1.),smoothstep(.32,.62,high));
    c=mix(c,vec3(1.,.06,.45),smoothstep(.58,.95,high));
    return vec4(
      c*(fade*rays*smoothstep(.28,.62,wide)*(1.+uSing*.8+run*2.)
        +exp(-pow(abs((high-.02)/.03),2.))*vec3(.3,1.,.6)*.5*smoothstep(.35,.6,wide)),
      1.);
  }`;
/** near: 0..1, how close you are. player: its voice is what they answer, softly rising and falling */
const flareUp = ({ uSing }, near, player, dt) => (uSing.value = damp(uSing.value, near * (player?.voice ?? 0), 2.2, dt));

export function auroraField({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  group.rotation.y = random() * TAU;
  const count = byTier(5, 7, 9);
  const looks = [];
  for (let i = 0; i < count; i++)
    looks.push((i - (count - 1) / 2) * 420 + random.span(-70, 70), random() * 9, random.span(2400, 3600), random.span(620, 1150));
  const curtains = createSheet(byTier(110, 170, 240), 6, { count });
  curtains.setAttribute('aLook', instanced(looks, 4));
  const uniforms = { uSing: { value: 0 } };
  addPart(
    curtains,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      uniforms,
      vs: `
        attribute vec4 aLook;
        varying vec3 vK;varying float vEnd,vD;
        void main(){
          // s: units along it from its middle, x: how far it winds to the side there. Its height is bent a little as well
          float u=position.x,v=position.y,s=(u-.5)*aLook.z;
          float x=sin(s*.0019+aLook.y+uT*.10)*210.+sin(s*.0052-uT*.21+aLook.y*2.)*62.
            +sin(s*.015+uT*.4)*14.+sin(s*.041-uT*.6)*4.;
          vec3 p=vec3(s,(v-.5)*aLook.w+sin(s*.0011+aLook.y)*130.,aLook.x+x+(v-.5)*(v-.5)*60.);
          vK=vec3(s,v,aLook.y);
          vEnd=smoothstep(0.,.18,u)*smoothstep(1.,.82,u); // it fades at both ends
          vD=distance(p,uEye);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fs: `
        varying vec3 vK;varying float vEnd,vD;
        ${LIGHT}
        void main(){
          vec4 c=curtain(vK,vD);
          gl_FragColor=vec4(c.rgb,vEnd*smoothstep(4.,60.,vD)*.95);
        }`,
    },
    6,
    group,
  );
  createGrains(byTier(200, 400, 640), random, {
    parent: group,
    box: 700,
    size: 0.9,
    drift: v3(0, 9, 0),
    inside: 'float inside(vec3 p){vec3 q=p/vec3(1900.,650.,1900.);return .8*(1.-smoothstep(.6,1.,dot(q,q)));}',
    colour: 'vec3 grain(float h){return h<.5?vec3(.1,1.,.5):h<.8?vec3(.1,.6,1.):vec3(.7,.2,1.);}',
  });
  return {
    group,
    update(dt, eye, player) {
      flareUp(uniforms, player ? 1 - smoothstep(1500, 3600, player.position.length()) : 0, player, dt);
    },
    room: (p) => 570 + max(0, p.length() - 1700),
    dispose: () => disposeGroup(group),
  };
}

/** the oval around the pole of a planet. near: its id, pole: 1 north, -1 south */
export function auroraOval({ near, scale, pole }, { random, world }) {
  const planet = world.bodies.find((body) => body.id === near);
  const group = createGroup(planet.position, scale);
  const axis = planet.axis.clone().normalize().multiplyScalar(pole);
  // the magnetic pole lies a little off the pole the planet turns about
  axis.applyAxisAngle(v3(1, 0, 0), 0.16);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), axis);
  const curtains = createSheet(byTier(140, 220, 320), 5, { count: 2 });
  curtains.setAttribute('aLook', instanced([0, random() * 9, 1, 1, 1, random() * 9, 0.86, 0.8], 4));
  const uniforms = { uSing: { value: 0 } };
  const size = planet.radius / scale;
  const long = TAU * size * 0.33 * 1.3; // once round
  addPart(
    curtains,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      uniforms,
      vs: `
        attribute vec4 aLook;
        varying vec3 vK;varying float vD;
        void main(){
          // a: the angle round the pole, th: the angle from it, which sways, r: from the middle of the planet
          float a=position.x*6.28318,v=position.y,
            th=(.33+.035*sin(a*3.+uT*.05+aLook.y)+.018*sin(a*7.-uT*.13)+.008*sin(a*19.+uT*.3))*aLook.z,
            r=${size.toFixed(1)}*(1.012+.115*v*aLook.w);
          vec3 p=vec3(sin(th)*cos(a),cos(th),sin(th)*sin(a))*r;
          vK=vec3(position.x*${long.toFixed(1)},v,aLook.y);
          vD=distance(p,uEye);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      // where the ring closes, its end melts into its beginning
      fs: `
        varying vec3 vK;varying float vD;
        ${LIGHT}
        void main(){
          vec4 c=curtain(vK,vD);
          float u=vK.x/${long.toFixed(1)};
          if(u<.08)c=mix(curtain(vK+vec3(${long.toFixed(1)},0.,0.),vD),c,smoothstep(0.,.08,u));
          gl_FragColor=vec4(c.rgb*1.1,smoothstep(4.,50.,vD));
        }`,
    },
    6,
    group,
  );
  const above = v3(0, size * (cos(0.33) + 0.06), 0);
  return {
    group,
    position: group.localToWorld(above.clone()),
    sight: size * 80,
    update(dt, eye, player) {
      const close = player ? 1 - smoothstep(size * 0.5, size * 1.6, player.position.distanceTo(above)) : 0;
      flareUp(uniforms, close, player, dt);
    },
    dispose: () => disposeGroup(group),
  };
}
