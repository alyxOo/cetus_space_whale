// Curtains of light: a whole field of them to swim through, and the ovals around the poles of planets. When you sing, they flare up.
import * as THREE from 'three';
import { cos, damp, max, smoothstep, TAU, v3 } from '../../core/math.js';
import { attribute, GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { addPart, createGrains, createGroup, disposeGroup } from './kit.js';

/** a strip with u along and v up, ready for instancing */
function createStrip(steps, rows) {
  const corners = [];
  const index = [];
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= rows; j++) {
      corners.push(i / steps, j / rows, 0);
      if (i < steps && j < rows) {
        const o = i * (rows + 1) + j;
        index.push(o, o + 1, o + rows + 1, o + 1, o + rows + 2, o + rows + 1);
      }
    }
  const strip = new THREE.InstancedBufferGeometry();
  strip.setAttribute('position', attribute(corners, 3));
  strip.setIndex(index);
  return strip;
}

// the light of a curtain at k = (along in units, height 0..1, phase), seen from l units away: rays above a bright lower edge.
// Right beside you they are finer still, and far away, where they would be thinner than a pixel, they melt into one
const LIGHT = `uniform float uSing;vec4 curtain(vec3 k,float l){float sway=VOL(vec3(k.x*.0013,uT*.012,k.z)).r*1.6,near=1.-smoothstep(60.,500.,l),far=smoothstep(3000.,14000.,l),ray=VOL(vec3(k.x*.0105+sway,k.y*.05,uT*.022+k.z)).g;
  if(near>0.)ray+=near*(VOL(vec3(k.x*.047+sway*3.,k.y*.06,uT*.04+k.z)).g-.5)*.7;if(far>0.)ray=mix(ray,.5+.6*(VOL(vec3(k.x*.0024+sway*.3,k.y*.05,uT*.011+k.z)).r-.5),far);float wide=VOL(vec3(k.x*.0011-uT*.006,k.z,uT*.009)).r,low=.05+.10*VOL(vec3(k.x*.004,k.z*2.,uT*.02)).g;
  float h=(k.y-low)/(1.-low),v=smoothstep(0.,.05,h)*pow(max(1.-h,1e-4),1.7+1.6*(1.-ray)),r=smoothstep(.34,.72,ray)*.85+.15;
  float run=pow(.5+.5*cos(k.x*.006-uT*3.2),6.)*uSing;vec3 c=mix(vec3(.05,1.,.42),vec3(.04,.55,.95),smoothstep(.10,.38,h));c=mix(c,vec3(.52,.10,1.),smoothstep(.32,.62,h));c=mix(c,vec3(1.,.06,.45),smoothstep(.58,.95,h));
  return vec4(c*(v*r*smoothstep(.28,.62,wide)*(1.+uSing*.8+run*2.)+exp(-pow((h-.02)/.03,2.))*vec3(.3,1.,.6)*.5*smoothstep(.35,.6,wide)),1.);}`;

export function auroraField({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  group.rotation.y = random() * TAU;
  const count = byTier(5, 7, 9);
  const strip = createStrip(byTier(110, 170, 240), 6);
  const looks = [];
  for (let i = 0; i < count; i++)
    looks.push((i - (count - 1) / 2) * 420 + random.span(-70, 70), random() * 9, random.span(2400, 3600), random.span(620, 1150));
  strip.setAttribute('aLook', instanced(looks, 4));
  strip.instanceCount = count;
  const uniforms = { uSing: { value: 0 } };
  addPart(
    strip,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      uniforms,
      vs: `attribute vec4 aLook;varying vec3 vK;varying float vEnd,vD;void main(){float u=position.x,v=position.y,s=(u-.5)*aLook.z;
        float x=sin(s*.0019+aLook.y+uT*.10)*210.+sin(s*.0052-uT*.21+aLook.y*2.)*62.+sin(s*.015+uT*.4)*14.+sin(s*.041-uT*.6)*4.;vec3 p=vec3(s,(v-.5)*aLook.w+sin(s*.0011+aLook.y)*130.,aLook.x+x+(v-.5)*(v-.5)*60.);
        vK=vec3(s,v,aLook.y);vEnd=smoothstep(0.,.18,u)*smoothstep(1.,.82,u);vD=distance(p,uEye);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fs: `varying vec3 vK;varying float vEnd,vD;${LIGHT}void main(){vec4 c=curtain(vK,vD);gl_FragColor=vec4(c.rgb,vEnd*smoothstep(4.,60.,vD)*.95);}`,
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
      const near = player ? 1 - smoothstep(1500, 3600, player.position.length()) : 0;
      uniforms.uSing.value = damp(uniforms.uSing.value, near * (player?.voice ?? 0), 2.2, dt);
    },
    room: (p) => 570 + max(0, p.length() - 1700),
    dispose: () => disposeGroup(group),
  };
}

/** the oval around the pole of a planet. pole: 1 north, -1 south */
export function auroraOval({ near, scale, pole = 1 }, { random, world }) {
  const body = world.bodies.find((b) => b.id === near);
  const group = createGroup(body.position, scale);
  const axis = (body.axis ?? body.ring?.axis ?? v3(0, 1, 0)).clone().normalize().multiplyScalar(pole);
  // the magnetic pole lies a little off the pole the planet turns about
  axis.applyAxisAngle(v3(1, 0, 0), 0.16);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), axis);
  const strip = createStrip(byTier(140, 220, 320), 5);
  strip.setAttribute('aLook', instanced([0, random() * 9, 1, 1, 1, random() * 9, 0.86, 0.8], 4));
  strip.instanceCount = 2;
  const uniforms = { uSing: { value: 0 } };
  const size = body.radius / scale;
  addPart(
    strip,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      uniforms,
      vs: `attribute vec4 aLook;varying vec3 vK;varying float vD;void main(){float a=position.x*6.28318,v=position.y,th=(.33+.035*sin(a*3.+uT*.05+aLook.y)+.018*sin(a*7.-uT*.13)+.008*sin(a*19.+uT*.3))*aLook.z,r=${size.toFixed(1)}*(1.012+.115*v*aLook.w);
        vec3 p=vec3(sin(th)*cos(a),cos(th),sin(th)*sin(a))*r;vK=vec3(a*${(size * 0.33).toFixed(1)}*1.3,v,aLook.y);vD=distance(p,uEye);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fs: `varying vec3 vK;varying float vD;${LIGHT}void main(){vec4 c=curtain(vK,vD);gl_FragColor=vec4(c.rgb*1.1,smoothstep(4.,50.,vD));}`,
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
      uniforms.uSing.value = damp(uniforms.uSing.value, close * (player?.voice ?? 0), 2.2, dt);
    },
    dispose: () => disposeGroup(group),
  };
}
