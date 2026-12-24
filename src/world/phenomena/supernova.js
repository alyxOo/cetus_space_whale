// What a star left behind when it blew up: shells of torn gas shaped like the petals of a flower, with a hot little star in the middle.
import * as THREE from 'three';
import { max, v3 } from '../../core/math.js';
import { add, createMaterial, GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createBeam, createGlow, createGrains, createGroup, disposeGroup } from './kit.js';

const SIZE = 1750;

export function supernova({ position }, { random }) {
  const group = createGroup(position);
  const facing = v3(-0.55, 0.25, 0.35).add(random.ball(v3()).multiplyScalar(0.4)).normalize();
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), facing);
  group.updateMatrixWorld();
  const layers = byTier(3, 4, 5);
  const petals = random.pick([5, 6, 7]);
  const shell = new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, byTier(72, 110, 150), byTier(48, 72, 96)));
  // size, turn, number in the row
  shell.setAttribute(
    'aLayer',
    instanced(Array.from({ length: layers }, (_, i) => [1 - (i / layers) * 0.62, i * 0.45, i / max(layers - 1, 1)]).flat(), 3),
  );
  shell.instanceCount = layers;
  add(
    new THREE.Mesh(
      shell,
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        vs: `attribute vec3 aLayer;varying vec3 vP,vW,vN;varying float vL;void main(){vec3 d=position;float a=atan(d.z,d.x)+aLayer.y,s=length(d.xz);
          float petal=mix(1.,.52+.62*pow(.5+.5*cos(a*${petals}.),.75),smoothstep(.15,.9,s)*(1.-.35*aLayer.z)),n=VOL(d*.55+aLayer.z*.7).r;vec3 p=d*vec3(1.,.62,1.)*petal*(.72+.56*n)*aLayer.x*${SIZE.toFixed(1)};p.y+=s*s*p.y*.2;
          vP=d;vL=aLayer.z;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=mat3(modelMatrix)*d;gl_Position=projectionMatrix*viewMatrix*w;}`,
        uniforms: { uAt: { value: position } },
        fs: `uniform vec3 uAt;varying vec3 vP,vW,vN;varying float vL;void main(){vec3 d=normalize(vP),e=vW-cameraPosition;float inside=1.-smoothstep(${(SIZE * 0.45).toFixed(1)},${(SIZE * 1.5).toFixed(1)},distance(cameraPosition,uAt));float l=length(e),o=vL*.83;vec3 w=d+.16*(vec3(VOL(d*.9+o).r,VOL(d*.9+o+.3).r,VOL(d*.9+o+.6).r)-.5);
          // filaments: thin lines where two kinds of noise cross their middle
          float a=1.-abs(VOL(w*1.15+o).r-.5)*mix(8.,5.,inside),b=1.-abs(VOL(w*3.1+o*2.).g-.5)*6.,c=VOL(w*9.+o).g,f=pow(clamp(a,0.,1.),5.)*(.5+c)+pow(clamp(b,0.,1.),6.)*.55*(1.-.75*inside)*smoothstep(.40,.62,VOL(w*1.1+o).r);
          float veil=smoothstep(.38,.75,VOL(w*1.3+o+.2).r*.7+c*.3),rim=pow(1.-abs(dot(normalize(vN),e/l)),1.4);
          vec3 outer=mix(vec3(1.,.05,.28),vec3(1.,.36,.08),smoothstep(.3,.7,c)),inner=mix(vec3(.03,.75,.85),vec3(.30,.35,1.),smoothstep(.3,.7,c)),k=mix(outer,inner,smoothstep(.15,.85,vL+.35*(VOL(d*.7+.1).r-.5)));
          gl_FragColor=vec4(k*(f*(.55+1.1*rim)*(1.-.35*inside)+veil*(.10+.14*inside)*(.4+rim)),smoothstep(20.,260.,l)*mix(.95,.55,inside));}`,
      }),
    ),
    5,
    group,
  );
  createGrains(byTier(200, 380, 620), random, {
    parent: group,
    uniforms: { uAt: { value: position } },
    box: 620,
    size: 0.9,
    inside: `uniform vec3 uAt;float inside(vec3 p){float r=distance(p,uAt)/${SIZE.toFixed(1)};return (1.-smoothstep(.55,1.05,r))*smoothstep(.30,.62,VOL(p*.0016).r);}`,
    colour: 'vec3 grain(float h){return h<.45?vec3(1.,.12,.32):h<.7?vec3(1.,.5,.15):vec3(.1,.7,1.);}',
  });
  // the star that was left: small, hot, with two thin jets
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(26, 32, 20),
      createMaterial({
        vs: 'varying vec3 vN,vW;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fs: 'varying vec3 vN,vW;void main(){vec3 n=normalize(vN);SOLID(mix(vec3(.5,.8,1.),vec3(1.),VOL(n*1.3+uT*.05).g)*4.5);}',
      }),
    ),
    0,
    group,
  );
  createGlow({
    at: position,
    radius: 900,
    parent: group,
    fall: 'vec3(.40,.72,1.)*(exp(-r*16.)*1.6+exp(-r*4.5)*.20*(.6+.8*VOL(vec3(q*.7,uT*.03)).g))',
  });
  for (const way of [1, -1])
    createBeam({
      from: position,
      axis: facing.clone().multiplyScalar(way),
      length: 900,
      wide: [6, 60],
      parent: group,
      shade:
        'vec4 shade(float x,float t){float n=VOL(vec3(x*.4,t*2.-uT*.2,.1)).g;return vec4(vec3(.5,.8,1.)*exp(-x*x*5.)*(.4+n),.6*pow(max(1.-t,1e-4),1.6));}',
    });
  return {
    group,
    sight: 60000,
    update() {},
    room: (p) => 360 + max(0, p.distanceTo(position) - SIZE),
    dispose: () => disposeGroup(group),
  };
}
