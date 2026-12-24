// Two mouths of one tunnel. Each shows the real surroundings of the other one, bent like in a crystal ball. Swim into one and you come out of the other.
import * as THREE from 'three';
import { max, smoothstep, v3 } from '../../core/math.js';
import { add, createMaterial, VEIL } from '../../render/material.js';
import { byTier, renderer, scene } from '../../render/stage.js';
import { createGlow, createGroup, createStream, disposeGroup } from './kit.js';

const RADIUS = 330;
// the six directions a cube map looks in, as OpenGL wants them
const LOOKS = [
  [v3(1, 0, 0), v3(0, -1, 0)],
  [v3(-1, 0, 0), v3(0, -1, 0)],
  [v3(0, 1, 0), v3(0, 0, 1)],
  [v3(0, -1, 0), v3(0, 0, -1)],
  [v3(0, 0, 1), v3(0, -1, 0)],
  [v3(0, 0, -1), v3(0, -1, 0)],
];

function createMouth(position, random) {
  const group = createGroup(position);
  const size = byTier(192, 320, 512);
  // what one sees from here, shown in the other mouth
  const view = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const eye = new THREE.PerspectiveCamera(90, 1, RADIUS * 1.6, 300000);
  eye.position.copy(position);
  eye.updateMatrixWorld();
  const uniforms = { uView: { value: null }, uAt: { value: position } };
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, 64, 40),
      createMaterial({
        ...VEIL,
        depthWrite: true,
        uniforms,
        vs: 'varying vec3 vW,vN;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        // straight through the middle nothing is bent, toward the rim the whole sky of the other side is squeezed in
        fs: `uniform samplerCube uView;uniform vec3 uAt;varying vec3 vW,vN;void main(){vec3 d=normalize(vW-cameraPosition),c=uAt-cameraPosition;float b=length(c-d*dot(c,d))/${RADIUS.toFixed(1)};vec3 axis=cross(d,c);float l=length(axis);axis=l>1e-3?axis/l:vec3(0.,1.,0.);
          float a=2.2*b*b*b/(1.06-min(b,1.))*.42,ca=cos(a),sa=sin(a);vec3 e=d*ca+cross(axis,d)*sa+axis*dot(axis,d)*(1.-ca);vec3 s=textureCube(uView,e).rgb;float rim=smoothstep(.72,1.,b),n=VOL(normalize(vN)*1.4+uT*.02).g;
          s=min(s,vec3(9.))+mix(vec3(.10,.65,1.),vec3(1.,.10,.55),n)*pow(max(rim,1e-4),3.)*1.1;gl_FragColor=whole(vec4(s,1.-smoothstep(.985,1.,b)));}`,
      }),
    ),
    4,
    group,
  );
  // the bright ring around the mouth
  createGlow({
    at: position,
    radius: RADIUS * 3,
    parent: group,
    fall: '(exp(-pow((r*3.-1.03)/.05,2.))*1.5+exp(-max(r*3.-1.,0.)*3.2)*.34*step(.333,r))*mix(vec3(.15,.70,1.),vec3(1.,.14,.60),.5+.5*sin(a*2.+uT*.35))*(.6+.8*VOL(vec3(cos(a)*.8,sin(a)*.8,r*2.-uT*.06)).g)',
  });
  // light that spirals in
  createStream(byTier(160, 320, 520), random, {
    parent: group,
    uniforms: { uAt: { value: position } },
    speed: 0.11,
    small: 2.6,
    big: 60,
    share: 0.04,
    path: `uniform vec3 uAt;vec3 path(float t,float a,float s){float r=mix(${(RADIUS * 3.4).toFixed(1)},${(RADIUS * 0.96).toFixed(1)},pow(t,.7)),h=a+t*t*7.;vec3 q=vec3(cos(h),(s-.6)*.9*(1.-t*.5),sin(h));return uAt+normalize(q)*r;}`,
    colour: 'vec4 tone(float t,float s){return vec4(mix(vec3(.2,.7,1.),vec3(1.,.2,.65),fract(s*7.3)),smoothstep(0.,.25,t));}',
  });
  let next = 0;
  let known = 0;
  return {
    group,
    position,
    uniforms,
    view,
    get ready() {
      return known >= 6;
    },
    /** takes the picture of one more side */
    look(hidden) {
      const [way, up] = LOOKS[next];
      eye.up.copy(up);
      eye.lookAt(way.clone().add(position));
      eye.updateMatrixWorld();
      const before = renderer.getRenderTarget();
      // the mouths show these very pictures, so they must stay out of them
      const seen = hidden.map((mouth) => mouth.group.visible);
      hidden.forEach((mouth) => (mouth.group.visible = false));
      view.texture.generateMipmaps = next === 5;
      renderer.setRenderTarget(view, next);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(before);
      hidden.forEach((mouth, i) => (mouth.group.visible = seen[i]));
      next = (next + 1) % 6;
      known++;
    },
    dispose() {
      view.dispose();
      disposeGroup(group);
    },
  };
}

export function wormhole({ position, exit }, { random }) {
  const mouths = [createMouth(position, random), createMouth(exit, random)];
  mouths[0].uniforms.uView.value = mouths[1].view.texture;
  mouths[1].uniforms.uView.value = mouths[0].view.texture;
  const place = position.clone();
  const q = v3();
  let frame = 0;
  let closed = 0;
  const nearest = (p) => (p.distanceToSquared(position) < p.distanceToSquared(exit) ? mouths[0] : mouths[1]);
  return {
    group: null, // each mouth hides by itself
    position: place,
    sight: Infinity,
    /** events: 'portal' when you went through */
    update(dt, eye) {
      frame++;
      closed -= dt;
      for (const [i, mouth] of mouths.entries()) {
        const d = eye.distanceTo(mouth.position);
        mouth.group.visible = d < 45000;
        // fresh pictures only while somebody is near enough to look through, one side at a time
        const other = mouths[1 - i];
        if (d < 16000 && (!other.ready || (d < 5000 && frame % 5 === 0))) other.look(mouths);
      }
      place.copy(nearest(eye).position);
    },
    /** if p is inside a mouth: where you come out, and which way you look. forward is the direction you swim in */
    portal(p, forward) {
      if (closed > 0) return null;
      const from = nearest(p);
      if (p.distanceTo(from.position) > RADIUS * 0.72) return null;
      const to = from === mouths[0] ? mouths[1] : mouths[0];
      closed = 3;
      const direction = (forward ?? q.subVectors(from.position, p)).clone().normalize();
      return { position: to.position.clone().addScaledVector(direction, RADIUS * 1.35), direction };
    },
    /** the edges pull you in */
    current(p, out) {
      const mouth = nearest(p);
      q.subVectors(mouth.position, p);
      const d = q.length();
      if (d > RADIUS * 4 || closed > 0) return out;
      return out.addScaledVector(q.divideScalar(max(d, 1)), 75 * (1 - smoothstep(RADIUS, RADIUS * 4, d)));
    },
    room: (p) => 330 + max(0, p.distanceTo(nearest(p).position) - RADIUS * 3),
    dispose: () => mouths.forEach((mouth) => mouth.dispose()),
  };
}
