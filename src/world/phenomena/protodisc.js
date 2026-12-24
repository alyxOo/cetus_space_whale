// A disc of dust around a newborn star. Young planets have swept dark gaps into it. Swim along a gap and you pass the planets at work.
import * as THREE from 'three';
import { cos, max, sin, smoothstep, sqrt, TAU, v3 } from '../../core/math.js';
import { add, createMaterial, GLOW, instanced, VEIL } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { createBeam, createGlow, createGrains, createGroup, disposeGroup } from './kit.js';
import { createStone, STONE, TURN } from './stones.js';

const OUTER = 2500;
const INNER = 210;

export function protodisc({ position }, { random }) {
  const group = createGroup(position);
  group.rotation.set(random.span(0.25, 0.5), random() * TAU, random.span(-0.3, 0.3));
  group.updateMatrixWorld();
  const axis = v3(0, 1, 0).applyQuaternion(group.quaternion);
  // each gap belongs to a planet: distance from the star, width, size of the planet
  const planets = [0.3, 0.52, 0.76].map((r, i) => ({
    r: (r + random.span(-0.03, 0.03)) * OUTER,
    wide: 70 + i * 26,
    size: 26 + i * 16,
    start: random() * TAU,
  }));
  const gaps = planets
    .map(
      ({ r, wide }) =>
        `k*=1.-.94*exp(-pow((r-${r.toFixed(1)})/${wide.toFixed(1)},2.));k+=.35*exp(-pow((r-${(r + wide * 2).toFixed(1)})/${(wide * 0.5).toFixed(1)},2.));`,
    )
    .join('');
  const DENSITY = `float dense(vec2 p){float r=length(p),a=atan(p.y,p.x)+uT*3./sqrt(max(r,60.)),k=smoothstep(${INNER.toFixed(1)},${(INNER * 1.7).toFixed(1)},r)*(1.-smoothstep(${(OUTER * 0.72).toFixed(1)},${OUTER.toFixed(1)},r));${gaps}
    float n=VOL(vec3(cos(a),sin(a),0.)*(.5+r*.0007)+vec3(0.,0.,r*.0022)).r;return clamp(k,0.,1.4)*(.45+1.1*n);}`;
  const warm = 'mix(mix(vec3(1.,.70,.38),vec3(1.,.26,.10),smoothstep(200.,900.,r)),vec3(.62,.05,.34),smoothstep(800.,2300.,r))';
  const layers = byTier(3, 5, 6);
  const ring = new THREE.InstancedBufferGeometry().copy(new THREE.RingGeometry(INNER, OUTER, 128, 5).rotateX(-Math.PI / 2));
  ring.setAttribute(
    'aLayer',
    instanced(
      Array.from({ length: layers }, (_, i) => (i - (layers - 1) / 2) / layers),
      1,
    ),
  );
  ring.instanceCount = layers;
  const veil = (look, order) =>
    add(
      new THREE.Mesh(
        ring,
        createMaterial({
          ...look,
          side: THREE.DoubleSide,
          defines: { DARK: look === VEIL ? 1 : 0 },
          uniforms: { uAt: { value: position }, uAxis: { value: axis } },
          vs: `attribute float aLayer;varying vec3 vP,vW;varying float vL;void main(){float r=length(position.xz);vP=position+vec3(0.,aLayer*(20.+r*.085),0.);vL=aLayer;vec4 w=modelMatrix*vec4(vP,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
          fs: `uniform vec3 uAt,uAxis;varying vec3 vP,vW;varying float vL;${DENSITY}void main(){float r=length(vP.xz),k=dense(vP.xz)*(1.-abs(vL)*1.1);vec3 e=vW-cameraPosition;float l=length(e),face=abs(dot(e/l,uAxis)),f=smoothstep(.015,.22,face)*smoothstep(25.,260.,l);
            float fine=VOL(vec3(vP.xz*.012,vL*3.)).g;k*=.72+.56*mix(.5,fine,1.-smoothstep(500.,2600.,l));
            if(DARK>0)gl_FragColor=vec4(vec3(.05,.012,.03),clamp(k*.34,0.,.5)*f);else gl_FragColor=vec4(${warm}*k*(.10+240./(r+160.))*(1.+1.2*pow(max(dot(e/l,normalize(uAt-cameraPosition)),0.),12.)),f*${(1.15 / layers).toFixed(3)});}`,
        }),
      ),
      order,
      group,
    );
  veil(VEIL, 4);
  veil(GLOW, 5);
  createGrains(byTier(220, 460, 760), random, {
    parent: group,
    uniforms: { uAt: { value: position }, uInto: { value: new THREE.Matrix3().setFromMatrix4(group.matrixWorld).transpose() } },
    box: 460,
    size: 0.8,
    inside: `uniform vec3 uAt;uniform mat3 uInto;${DENSITY}float inside(vec3 p){vec3 q=uInto*(p-uAt);float r=length(q.xz);return min(1.,dense(q.xz)*1.3)*(1.-smoothstep(.3,1.,abs(q.y)/(24.+r*.06)));}`,
    colour: 'vec3 grain(float h){return h<.6?vec3(1.,.42,.16):h<.85?vec3(1.,.75,.45):vec3(1.,.14,.40);}',
  });

  // the star, with two short jets as young stars have them
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(95, 48, 32),
      createMaterial({
        vs: 'varying vec3 vN,vW;void main(){vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fs: 'varying vec3 vN,vW;void main(){vec3 n=normalize(vN);float g=VOL(n*1.1+vec3(0.,uT*.006,0.)).r*.6+VOL(n*3.7-uT*.01).g*.4,v=clamp(dot(n,normalize(cameraPosition-vW)),0.,1.);SOLID(mix(vec3(1.,.36,.08),vec3(1.,.80,.46),smoothstep(.34,.66,g))*(.5+.5*sqrt(v))*2.7);}',
      }),
    ),
    0,
    group,
  );
  createGlow({
    at: position,
    radius: 1500,
    parent: group,
    fall: 'vec3(1.,.58,.26)*(exp(-r*18.)*1.4+exp(-r*5.)*.22)*(.2+.8*smoothstep(150.,1200.,distance(cameraPosition,uAt)))',
  });
  for (const way of [1, -1])
    createBeam({
      from: position,
      axis: axis.clone().multiplyScalar(way),
      length: 2600,
      wide: [22, 150],
      parent: group,
      shade:
        'vec4 shade(float x,float t){float n=VOL(vec3(x*.5,t*3.-uT*.12,.3)).g;return vec4(mix(vec3(.45,.75,1.),vec3(.95,.20,.60),t)*exp(-x*x*4.)*(.25+1.3*smoothstep(.36,.66,n)),.7*smoothstep(.03,.08,t)*pow(max(1.-t,1e-4),1.6));}',
    });

  // the planets, still glowing from the falling dust
  const worlds = planets.map((planet, i) => {
    const mesh = add(
      new THREE.Mesh(
        createStone(byTier(10, 16, 24), 7 + i * 3),
        createMaterial({
          defines: { ICE: 0 },
          uniforms: { uSunP: { value: position }, uSunlight: shared.uSunlight },
          vs: `${TURN}centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;void main(){vR=turn(vec3(.1,.99,.05),uT*.08);vec3 q=mix(position,normalize(position),.86);vP=q*2.6;vN=vR*mix(normal,normalize(position),.7);vC=vec3(.2,.5,.8);vec4 w=modelMatrix*vec4(vR*q,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
          fs: STONE,
        }),
      ),
      0,
      group,
    );
    mesh.scale.setScalar(planet.size);
    const at = position.clone();
    createGlow({
      at,
      radius: planet.size * 5,
      parent: group,
      fall: 'vec3(1.,.34,.12)*(exp(-max(r*5.-1.,0.)*2.6)*.8+exp(-r*4.)*.2)*smoothstep(.19,.21,r)',
    });
    return { ...planet, mesh, at };
  });
  const q = v3();
  const into = group.quaternion.clone().invert();
  return {
    group,
    sight: 60000,
    update() {
      for (const { mesh, r, start, at } of worlds) {
        const a = start - (shared.uT.value * 3) / sqrt(r);
        mesh.position.set(cos(a) * r, 0, sin(a) * r);
        at.copy(mesh.position).applyQuaternion(group.quaternion).add(position);
      }
    },
    /** the dust turns around the star and takes you along a little. The star itself keeps you away */
    current(p, out) {
      const d = q.subVectors(p, position).length();
      if (d > OUTER * 1.1) return out;
      if (d < 260) out.addScaledVector(q, (190 * (1 - d / 260)) / max(d, 1));
      q.applyQuaternion(into);
      const flat = 1 - smoothstep(60, 60 + d * 0.12, Math.abs(q.y));
      const r = max(1, Math.hypot(q.x, q.z));
      return out.add(
        q
          .set(q.z / r, 0, -q.x / r)
          .multiplyScalar(26 * flat)
          .applyQuaternion(group.quaternion),
      );
    },
    room: (p) => 330 + max(0, p.distanceTo(position) - OUTER),
    dispose: () => disposeGroup(group),
  };
}
