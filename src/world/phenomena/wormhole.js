// Two mouths of one tunnel. Each shows the real surroundings of the other one, bent like in a crystal ball. Swim into one and you come out of the other.
import * as THREE from 'three';
import { max, smoothstep, v3 } from '../../core/math.js';
import { byTier, renderer, scene } from '../../render/stage.js';
import { createGlow } from './parts/glow.js';
import { addPart, createGroup, disposeGroup } from './parts/space.js';
import { createStream } from './parts/streams.js';

const RADIUS = 330;
const SIGHT = 150000; // farther away a mouth is smaller than a few pixels
// the six directions a cube map looks in, as OpenGL wants them
const LOOKS = [
  [v3(1, 0, 0), v3(0, -1, 0)],
  [v3(-1, 0, 0), v3(0, -1, 0)],
  [v3(0, 1, 0), v3(0, 0, 1)],
  [v3(0, -1, 0), v3(0, 0, -1)],
  [v3(0, 0, 1), v3(0, -1, 0)],
  [v3(0, 0, -1), v3(0, -1, 0)],
];

/** at: where the mouth is in the space of the tunnel */
function createMouth(at, tunnel, random) {
  const mouth = new THREE.Group();
  mouth.position.copy(at);
  tunnel.add(mouth);
  const size = byTier(192, 320, 512);
  // what one sees from here, shown in the other mouth
  const view = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const eye = new THREE.PerspectiveCamera(90, 1, RADIUS * 1.6 * tunnel.scale.x, 1200000);
  mouth.getWorldPosition(eye.position);
  const uniforms = { uView: { value: null } };
  addPart(
    new THREE.SphereGeometry(RADIUS, 64, 40),
    {
      side: THREE.DoubleSide, // so that the other side stays before your eyes when you are inside already, until you come out there
      uniforms,
      vs: `
        varying vec3 vE,vN,vW;
        void main(){
          vN=normal;vE=position-uEye;vW=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      // straight through the middle nothing is bent, toward the rim the whole sky of the other side is squeezed in
      fs: `
        uniform samplerCube uView;
        varying vec3 vE,vN,vW;
        void main(){
          vec3 d=normalize(vE),c=-uEye;
          float b=length(c-d*dot(c,d))/${RADIUS.toFixed(1)};
          vec3 axis=cross(d,c);
          float l=length(axis);
          axis=l>1e-3?axis/l:vec3(0.,1.,0.);
          float a=2.2*b*b*b/(1.06-min(b,1.))*.42,ca=cos(a),sa=sin(a);
          vec3 e=d*ca+cross(axis,d)*sa+axis*dot(axis,d)*(1.-ca);
          vec3 s=textureCube(uView,e).rgb;
          float rim=smoothstep(.72,1.,b),n=VOL(normalize(vN)*1.4+uT*.02).g;
          s=min(s,vec3(9.))+mix(vec3(.10,.65,1.),vec3(1.,.10,.55),n)*pow(max(rim,1e-4),3.)*1.1;
          SOLID(s);
        }`,
    },
    0,
    mouth,
  );
  // the bright ring around the mouth
  createGlow({
    radius: RADIUS * 3,
    parent: mouth,
    fall: `
      (exp(-pow(abs((r*3.-1.03)/.05),2.))*1.5+exp(-max(r*3.-1.,0.)*3.2)*.34*step(.333,r))
        *mix(vec3(.15,.70,1.),vec3(1.,.14,.60),.5+.5*sin(a*2.+uT*.35))
        *(.6+.8*VOL(vec3(cos(a)*.8,sin(a)*.8,r*2.-uT*.06)).g)`,
  });
  // light that spirals in
  createStream(byTier(160, 320, 520), random, {
    parent: mouth,
    speed: 0.11,
    small: 2.6,
    big: 60,
    share: 0.04,
    path: `
      vec3 path(float t,float a,float s){
        float r=mix(${(RADIUS * 3.4).toFixed(1)},${(RADIUS * 0.96).toFixed(1)},pow(t,.7)),h=a+t*t*7.;
        vec3 q=vec3(cos(h),(s-.6)*.9*(1.-t*.5),sin(h));
        return normalize(q)*r;
      }`,
    colour: 'vec4 tone(float t,float s){return vec4(mix(vec3(.2,.7,1.),vec3(1.,.2,.65),fract(s*7.3)),smoothstep(0.,.25,t));}',
  });
  let next = 0;
  let known = 0;
  return {
    at,
    group: mouth,
    uniforms,
    view,
    get ready() {
      return known >= 6;
    },
    /** takes the picture of one more side. The mouths show these very pictures, so they must stay out of them */
    look() {
      const [way, up] = LOOKS[next];
      eye.up.copy(up);
      eye.lookAt(way.clone().add(eye.position));
      const before = renderer.getRenderTarget();
      const seen = tunnel.visible;
      tunnel.visible = false;
      view.texture.generateMipmaps = next === 5;
      renderer.setRenderTarget(view, next);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(before);
      tunnel.visible = seen;
      next = (next + 1) % 6;
      known++;
    },
  };
}

export function wormhole({ position, exit, scale }, { random }) {
  const group = createGroup(position, scale);
  const mouths = [v3(), group.worldToLocal(exit.clone())].map((at) => createMouth(at, group, random));
  mouths[0].uniforms.uView.value = mouths[1].view.texture;
  mouths[1].uniforms.uView.value = mouths[0].view.texture;
  const place = position.clone();
  const q = v3();
  let frame = 0;
  let closed = 0;
  const nearest = (p) => (p.distanceToSquared(mouths[0].at) < p.distanceToSquared(mouths[1].at) ? mouths[0] : mouths[1]);
  return {
    group,
    position: place,
    /** events: 'portal' when you went through */
    update(dt, eye) {
      frame++;
      closed -= dt;
      for (const [i, mouth] of mouths.entries()) {
        const d = eye.distanceTo(mouth.at);
        mouth.group.visible = d < SIGHT;
        // fresh pictures only while somebody is near enough to look through, one side at a time
        const other = mouths[1 - i];
        if (d < 16000 && (!other.ready || (d < 5000 && frame % 5 === 0))) other.look();
      }
      group.localToWorld(place.copy(nearest(eye).at));
    },
    /** if p is inside a mouth: where you come out, and which way you look. forward is the direction you swim in */
    portal(p, forward) {
      if (closed > 0) return null;
      const from = nearest(p);
      if (p.distanceTo(from.at) > RADIUS * 0.72) return null;
      const to = from === mouths[0] ? mouths[1] : mouths[0];
      closed = 3;
      const direction = (forward ?? q.subVectors(from.at, p)).clone().normalize();
      return { position: to.at.clone().addScaledVector(direction, RADIUS * 1.35), direction };
    },
    /** the edges pull you in */
    current(p, out) {
      q.subVectors(nearest(p).at, p);
      const d = q.length();
      if (d > RADIUS * 4 || closed > 0) return out;
      return out.addScaledVector(q.divideScalar(max(d, 1)), 75 * (1 - smoothstep(RADIUS, RADIUS * 4, d)));
    },
    room: (p) => 330 + max(0, p.distanceTo(nearest(p).at) - RADIUS * 3),
    dispose() {
      for (const { view } of mouths) view.dispose();
      disposeGroup(group);
    },
  };
}
