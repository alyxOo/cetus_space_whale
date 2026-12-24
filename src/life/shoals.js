// Schools of small fish. Every fish finds its own way in the vertex shader: it circles in a ball, streams along in a band, or stands
// in the current, turns when the others turn, flashes, and makes room for anything large that swims through.
import * as THREE from 'three';
import { clamp, cos, damp, lerp, max, PI, pow, sin, smoothstep, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { add, attribute, createMaterial, instanced } from '../render/material.js';
import { byTier } from '../render/stage.js';

/* ---------------------------------------------------------------- the body of a fish */
/**
 * A slim fish of length 1 that looks along +z. aE: how far from nose (0) to tail (1), and which part: 0 body, 1 fin, 2 eye.
 * high, wide: half height and width along the body, fins: [part of the body, how far out, how long, back sweep, above or below]
 */
export function fishGeometry({
  high,
  wide,
  rings = 9,
  sides = 8,
  tail = 0.16,
  fork = 0.55,
  fins = [],
  eye = 0.022,
  eyeAt = 0.1,
  flatHead = 0,
}) {
  const positions = [];
  const parts = [];
  const index = [];
  const vertex = (x, y, z, u, part) => {
    positions.push(x, y, z);
    parts.push(u, part);
    return parts.length / 2 - 1;
  };
  const body = 0.86; // the rest is tail fin
  for (let i = 0; i <= rings; i++) {
    const u = pow(i / rings, 1.15);
    const h = high(u);
    const w = wide(u);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU;
      const y = sin(a) * h;
      vertex(cos(a) * w, y > 0 ? y * (1 - flatHead * (1 - smoothstep(0.05, 0.3, u))) : y, 0.5 - u * body, u * body, 0);
      if (i < rings && j < sides) {
        const k = i * (sides + 1) + j;
        index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
      }
    }
  }
  const sheet = (a, b, c, d, part = 1) => {
    const k = [a, b, c, d].map(([x, y, z]) => vertex(x, y, z, 0.5 - z, part));
    index.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  };
  // two lobes of a forked tail
  const root = 0.5 - body + 0.02;
  const stem = high(1) * 0.8;
  for (const s of [1, -1]) sheet([0, 0, root], [0, s * stem, root], [0, s * tail, -0.5], [0, s * tail * 0.12, -0.5 + (0.5 + root) * fork]);
  for (const [at, out, long, sweep, side] of fins) {
    const z = 0.5 - at * body;
    if (side) {
      const y = side * high(at) * 0.9;
      sheet(
        [0, y, z],
        [0, y + side * out, z - sweep],
        [0, y + side * out * 0.35, z - long - sweep * 0.7],
        [0, side * high(at + long) * 0.9, z - long],
      );
    } else
      for (const s of [1, -1]) {
        const x = s * wide(at) * 0.85;
        const y = -high(at) * 0.3;
        sheet(
          [x, y, z],
          [x + s * out, y - out * 0.35, z - sweep],
          [x + s * out * 0.6, y - out * 0.4, z - long - sweep * 0.6],
          [x, y - 0.01, z - long],
        );
      }
  }
  // eyes: two small caps
  const ez = 0.5 - eyeAt * body;
  for (const s of [1, -1]) {
    const first = vertex(s * (wide(eyeAt) * 0.9 + eye * 0.7), high(eyeAt) * 0.25, ez, eyeAt, 2);
    for (let j = 0; j <= 6; j++) {
      const a = (j / 6) * TAU;
      const k = vertex(s * wide(eyeAt) * 0.86, high(eyeAt) * 0.25 + sin(a) * eye, ez + cos(a) * eye, eyeAt, 2);
      if (j < 6) index.push(first, k, k + 1);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', attribute(positions, 3));
  g.setAttribute('aE', attribute(parts, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** half height or width of a spindle: thickest at `at`, `thin` before the tail */
export const spindle =
  (size, at, thin, blunt = 0.6) =>
  (u) =>
    u < at ? size * pow(sin((u / at) * (PI / 2)), blunt) : size * lerp(thin, 1, pow(cos(((u - at) / (1 - at)) * (PI / 2)), 1.25));

/** light on scales: a dark back, a mirror on the flank. Shared with the escorts */
export const SCALES = `
vec3 scales(vec3 c,vec3 n,vec3 w,float mirror,float rough){vec3 V=normalize(cameraPosition-w),L=normalize(uSunP-w);if(dot(n,V)<0.)n=-n;vec3 R=reflect(-V,n);
  float nl=max(dot(n,L),0.),nv=clamp(dot(n,V),0.,1.);vec3 sky=glow(R,L)*3.+ambient(R,L)*1.1;
  return c*(uSunlight*(nl*.8+.08)+ambient(n,L)*2.2)+mirror*(sky*(.35+.65*c)+uSunlight*pow(max(dot(R,L),0.),14.)*.55*(.4+c))+uSunlight*shine(n,V,L,rough)*.5+vec3(.08,.35,.50)*pow(1.-nv,3.)*.35;}
`;

/* ---------------------------------------------------------------- the kinds
   size: length of one fish. radius: of the whole school. shape: 0 band, 1 ball, 2 tower, 3 hovering cloud
   beat: tail beats a second. colour: code that gets u (nose to tail), h (belly -1 to back 1), k (seed) and sets c, m (mirror) and g (own light) */
const KINDS = {
  sardine: {
    name: 'Sardines',
    size: 0.95,
    radius: 21,
    count: 1,
    speed: 15,
    shape: 1,
    beat: 2.6,
    geometry: {
      high: spindle(0.095, 0.36, 0.2),
      wide: spindle(0.05, 0.34, 0.16),
      tail: 0.13,
      fins: [
        [0.42, 0.06, 0.13, 0.05, 1],
        [0.7, 0.03, 0.12, 0.02, -1],
        [0.24, 0.07, 0.05, 0.07, 0],
      ],
    },
    colour:
      'c=mix(vec3(.55,.62,.68),vec3(.015,.07,.16),smoothstep(.05,.55,h));float d=length(vec2((fract(u*9.)-.5)/9.,h*.07-.012));c*=1.-.8*smoothstep(.018,.010,d)*step(.22,u)*step(u,.72);m=1.-smoothstep(.2,.7,h)*.75;g=vec3(.10,.55,1.)*.05;',
  },
  lantern: {
    name: 'Lanternfish',
    size: 0.8,
    radius: 38,
    count: 0.8,
    speed: 4,
    shape: 3,
    beat: 1.8,
    geometry: {
      high: spindle(0.1, 0.24, 0.18, 0.5),
      wide: spindle(0.055, 0.22, 0.14, 0.5),
      tail: 0.12,
      eye: 0.042,
      eyeAt: 0.09,
      fins: [
        [0.4, 0.07, 0.14, 0.05, 1],
        [0.6, 0.05, 0.14, 0.04, -1],
        [0.26, 0.09, 0.05, 0.08, 0],
      ],
    },
    colour:
      'c=mix(vec3(.10,.09,.12),vec3(.03,.03,.05),smoothstep(-.2,.6,h));m=.35;float q=u*15.,e=length(vec2(fract(q)-.5,(h+.62+.10*sin(u*20.))*2.6)),e2=length(vec2(fract(q*.6+.3)-.5,(h+.12)*3.2));g=vec3(.10,1.,.72)*(exp(-e*e*26.)*step(.12,u)*step(u,.92)+.5*exp(-e2*e2*30.)*step(.3,u)*step(u,.8))*(1.1+.9*sin(uT*1.7+k*40.+u*3.));',
  },
  anthias: {
    name: 'Anthias',
    size: 0.85,
    radius: 24,
    count: 0.7,
    speed: 5,
    shape: 3,
    beat: 2.1,
    geometry: {
      high: spindle(0.15, 0.32, 0.2),
      wide: spindle(0.055, 0.3, 0.14),
      tail: 0.2,
      fork: 0.35,
      fins: [
        [0.28, 0.09, 0.4, 0.09, 1],
        [0.62, 0.08, 0.16, 0.06, -1],
        [0.3, 0.1, 0.06, 0.09, 0],
      ],
    },
    colour:
      'c=mix(vec3(1.,.20,.07),vec3(1.,.04,.32),smoothstep(-.3,.7,h+.6*(k-.5)));c=mix(c,vec3(.42,.06,.85),smoothstep(.55,.95,u));c=mix(c,vec3(1.,.55,.12),smoothstep(.06,.0,abs(h-.1-.5*(u-.1)))*step(u,.3));m=.16;g=c*.10;',
  },
  barracuda: {
    name: 'Barracudas',
    size: 3.4,
    radius: 34,
    count: 0.28,
    speed: 9,
    shape: 2,
    beat: 0.9,
    geometry: {
      high: spindle(0.062, 0.45, 0.32, 0.8),
      wide: spindle(0.045, 0.42, 0.28, 0.8),
      tail: 0.1,
      fins: [
        [0.45, 0.05, 0.07, 0.03, 1],
        [0.76, 0.055, 0.08, 0.04, 1],
        [0.76, 0.05, 0.08, 0.04, -1],
        [0.3, 0.05, 0.05, 0.05, 0],
      ],
      eye: 0.014,
      eyeAt: 0.17,
    },
    colour:
      'c=mix(vec3(.52,.56,.60),vec3(.05,.08,.11),smoothstep(.0,.6,h));c*=1.-.55*smoothstep(.62,.9,sin(u*62.+h*1.6))*smoothstep(-.25,.3,h)*step(.2,u);m=.95-.6*smoothstep(.2,.7,h);g=vec3(0.);',
  },
  shrimpfish: {
    name: 'Shrimpfish',
    size: 1.15,
    radius: 15,
    count: 0.35,
    speed: 3.5,
    shape: 4, // they swim upright, nose down, all as one
    beat: 0.5,
    geometry: {
      high: spindle(0.07, 0.42, 0.3, 1.3),
      wide: spindle(0.022, 0.4, 0.3),
      tail: 0.02,
      fork: 0.9,
      fins: [[0.8, 0.05, 0.08, 0.05, -1]],
      eye: 0.018,
      eyeAt: 0.26,
    },
    colour:
      'c=mix(vec3(.78,.66,.36),vec3(.55,.46,.24),smoothstep(-.2,.7,h));c=mix(c,vec3(.09,.05,.03),smoothstep(.20,.10,abs(h+.02))*step(.08,u));m=.45;g=vec3(1.,.45,.12)*.05;',
  },
  squid: {
    name: 'Firefly squid',
    size: 1.05,
    radius: 30,
    count: 0.55,
    speed: 7,
    shape: 0,
    beat: 0.8,
    backward: true, // mantle first, arms behind
    geometry: {
      high: spindle(0.085, 0.5, 0.42, 0.9),
      wide: spindle(0.085, 0.5, 0.42, 0.9),
      tail: 0.045,
      fork: 0.1,
      fins: [[0.1, 0.17, 0.2, 0.05, 0]],
      eye: 0.045,
      eyeAt: 0.66,
    },
    colour:
      'c=mix(vec3(.55,.10,.13),vec3(.80,.30,.24),smoothstep(-.4,.6,h)*(.6+.4*k));c=mix(c,vec3(.6,.2,.2),step(.7,u));m=.18;float q=length(fract(vec2(u*17.,h*3.+floor(u*17.)*.5))-.5);g=vec3(.05,.42,1.)*(exp(-q*q*40.)*smoothstep(.5,-.4,h)*1.2+2.6*smoothstep(.86,.99,u))*(.55+.45*sin(uT*2.3+k*30.));',
  },
};
export const SHOAL_KINDS = Object.keys(KINDS);

const PER_KIND = 3; // schools of one kind at the same time
const OBSTACLES = 6; // large bodies the fish make room for
const SEEN = 950; // beyond this a school is too small to be seen

const VERTEX = `attribute vec2 aE;attribute vec4 aR;attribute float aS;uniform vec4 uBall[${PER_KIND}],uFlow[${PER_KIND}],uLife4[${PER_KIND}],uBody[${OBSTACLES}],uAxis[${OBSTACLES}];uniform float uSize,uShape,uBeats,uBack;
varying vec3 vW,vN,vE;varying float vK,vF;
// where fish aR belongs at time t, around the middle of its school. m: how tight the ball is, 0 a stream, 1 a ball
vec3 where(float t,vec4 b,vec4 f,float m){vec3 r=aR.xyz*2.-1.;float R=b.w,lag=aR.x*.7+aR.z*.3;vec3 F=normalize(f.xyz+vec3(0.,0.,1e-4)),S=normalize(cross(vec3(0.,1.,0.),F)+1e-4),U=cross(F,S);
  float ph=t*f.w*.8;
  vec3 stream=F*r.z*R*1.9+S*(r.x*R*.55+sin(ph*.55-r.z*2.4)*R*.42)+U*(r.y*R*.34+sin(ph*.41-r.z*1.9+1.)*R*.26)+vec3(sin(ph*1.3+aR.w*40.),cos(ph*1.1+aR.w*70.),sin(ph*.9+aR.w*90.))*uSize*.55;
  float w=sqrt(aR.y),rad=R*(uShape>1.5&&uShape<2.5?.62+.30*w:.28+.66*w),turn=aR.x*6.2832+t*(f.w+5.)/max(rad,1.)*(uShape>1.5&&uShape<2.5?.55:.85),hgt=uShape>1.5&&uShape<2.5?(aR.z*2.-1.)*R*1.15:(aR.z*2.-1.)*R*.86*sqrt(max(0.,1.-pow(rad/R,2.)));
  vec3 ball=vec3(cos(turn)*rad,hgt+sin(t*.7+aR.w*30.)*R*.05+sin(turn*2.+t*.4)*R*.05,sin(turn)*rad)+vec3(0.,0.,0.);
  vec3 hover=vec3(r.x,r.y*.55,r.z)*R*(.55+.45*aR.w)+vec3(sin(t*.37+aR.w*50.),sin(t*.29+aR.x*50.)*.6,cos(t*.33+aR.y*50.))*uSize*2.2+F*sin(t*.23-lag*2.)*R*.14;
  return b.xyz+(uShape<.5?mix(stream,ball,m):uShape<2.5?mix(stream,ball,m):mix(hover,ball,m));}
// large bodies push the fish aside, and they close up again behind them
vec3 part(vec3 p,out float fear){fear=0.;for(int i=0;i<${OBSTACLES};i++){vec4 B=uBody[i],A=uAxis[i];if(B.w<=0.)continue;vec3 o=p-B.xyz;float s=clamp(dot(o,A.xyz),-A.w,A.w*1.25);vec3 q=o-A.xyz*s;float d=length(q)+1e-3,R=B.w*2.6+uSize*3.;if(d<R){float k=1.-d/R;p+=q/d*R*k*k*(.55+.45*aR.w)*1.15;fear=max(fear,k);}}return p;}
void main(){int n=int(aS+.5);vec4 b=uBall[n],f=uFlow[n],l=uLife4[n];float far=distance(b.xyz,cameraPosition),show=l.x*(1.-smoothstep(${SEEN - 200}.,${SEEN}.,far));
  if(show<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
  float t=uT+l.y,fear,no;vec3 p=part(where(t,b,f,l.z),fear),q=part(where(t+.12,b+vec4(f.xyz*f.w*.12,0.),f,l.z),no);
  vec3 d=q-p;float v=length(d);vec3 F=v>1e-4?d/v:vec3(0.,0.,1.);
  if(uShape>2.5&&uShape<3.5)F=normalize(F*.4+normalize(f.xyz+1e-4)*(.9+.2*aR.w)); // those that hover all look into the current
  if(uShape>3.5)F=normalize(vec3(sin(uT*.31+aR.w)*.10,-1.,cos(uT*.27+aR.w)*.10)+normalize(f.xyz+1e-4)*.12);
  if(uBack>.5)F=-F;
  vec3 up=abs(F.y)>.92?normalize(f.xyz+vec3(.01,0.,.02)):vec3(0.,1.,0.),X=normalize(cross(up,F)),Y=cross(F,X);
  float size=uSize*(.75+.5*aR.w)*show,beat=uT*uBeats*6.2832*(.8+.4*aR.w+fear*1.6)+aR.x*60.;vec3 o=position;
  float bend=sin(beat-aE.x*4.6)*.075*aE.x*aE.x*(1.+fear)*(uBack>.5?.2:1.);o.x+=bend;if(uBack>.5)o.xy*=1.+.16*sin(beat)*smoothstep(.0,.4,aE.x)*(1.-aE.x);
  vW=p+(X*o.x+Y*o.y+F*o.z)*size;vN=X*normal.x+Y*normal.y+F*normal.z;vE=vec3(aE.x,position.y,aE.y);vK=aR.w;vF=fear;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;

/**
 * Small life gathers around something: a planet you are close to, a cloud, a landmark. In the empty dark there is nothing.
 * Returns { position, radius, body? } or null
 */
export function gatheringPlace(world, places, eye, reach) {
  let best = null;
  let least = reach;
  const consider = (position, radius, body) => {
    const d = position.distanceTo(eye) - radius;
    if (d >= least) return;
    least = d;
    best = { position, radius, body };
  };
  for (const body of world.bodies) if (body.kind !== 'star') consider(body.position, body.radius, body);
  for (const cloud of world.clouds) consider(cloud.position, cloud.radius);
  for (const place of places) if (place.position) consider(place.position, place.radius ?? 400);
  return best;
}

export function createShoals(world, parent, { places = [] } = {}) {
  const random = createRandom(4711);
  const most = byTier(300, 700, 1300); // fish in a school of sardines
  const group = new THREE.Group();
  parent.add(group);
  const uBody = { value: Array.from({ length: OBSTACLES }, () => new THREE.Vector4(0, 0, 0, 0)) };
  const uAxis = { value: Array.from({ length: OBSTACLES }, () => new THREE.Vector4(0, 0, 1, 1)) };
  const shoals = [];
  const meshes = [];
  const small = byTier({ rings: 5, sides: 4 }, { rings: 7, sides: 6 }, {});

  for (const [kind, spec] of Object.entries(KINDS)) {
    const each = max(12, (most * spec.count) | 0);
    const uniforms = {
      uBall: { value: Array.from({ length: PER_KIND }, () => new THREE.Vector4(0, 0, 0, 1)) },
      uFlow: { value: Array.from({ length: PER_KIND }, () => new THREE.Vector4(0, 0, 1, 0)) },
      uLife4: { value: Array.from({ length: PER_KIND }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uBody,
      uAxis,
      uSize: { value: spec.size },
      uShape: { value: spec.shape },
      uBeats: { value: spec.beat },
      uBack: { value: spec.backward ? 1 : 0 },
    };
    const g = fishGeometry({ ...spec.geometry, ...small });
    const traits = new Float32Array(each * PER_KIND * 4);
    const school = new Float32Array(each * PER_KIND);
    for (let i = 0; i < school.length; i++) {
      traits.set([random(), random(), random(), random()], i * 4);
      school[i] = (i / each) | 0;
    }
    g.setAttribute('aR', instanced(traits, 4));
    g.setAttribute('aS', instanced(school, 1));
    g.instanceCount = each * PER_KIND;
    const mesh = add(
      new THREE.Mesh(
        g,
        createMaterial({
          side: THREE.DoubleSide,
          uniforms,
          vs: VERTEX,
          fs: `${SCALES}varying vec3 vW,vN,vE;varying float vK,vF;void main(){vec3 n=normalize(vN),c,g=vec3(0.);float u=vE.x,h=clamp(vE.y/${spec.geometry.high(0.4).toFixed(3)},-1.,1.),k=vK,m=.5;
            if(vE.z>1.5){SOLID(deep(vec3(.01)+uSunlight*shine(n,normalize(cameraPosition-vW),normalize(uSunP-vW),.2)*.6,vW));return;}
            ${spec.colour}
            if(vE.z>.5){m*=.3;c*=.8;}
            vec3 lit=scales(c,n,vW,m*(1.+1.4*vF),.34)+g*(1.+3.*vF+.6*uLife)*step(vE.z,.5);SOLID(deep(lit,vW));}`,
        }),
      ),
      0,
      group,
    );
    mesh.visible = false;
    meshes.push({ mesh, uniforms, first: shoals.length });
    for (let n = 0; n < PER_KIND; n++)
      shoals.push({
        kind,
        spec,
        n,
        uniforms,
        mesh,
        centre: v3(0, -1e6, 0),
        heading: v3(random.span(-1, 1), 0, random.span(-1, 1)).normalize(),
        goal: v3(),
        place: null, // where it lives at the moment
        radius: spec.radius * random.span(0.75, 1.15),
        speed: spec.speed,
        ball: spec.shape === 1 ? 0.4 : 0,
        ballGoal: 0,
        shown: 0,
        clock: random() * 100,
        change: 0,
        prey: false,
      });
  }

  const p = v3();
  const q = v3();
  /** a place for a school near something, close enough to be met but out of sight */
  function settleAt(shoal, eye) {
    const best = gatheringPlace(world, places, eye, 2600);
    if (!best) return false;
    for (let i = 0; i < 12; i++) {
      if (best.body) {
        p.copy(eye).sub(best.position).normalize();
        random.ball(q).multiplyScalar(1.3);
        p.add(q).normalize();
        p.multiplyScalar(best.radius + random.span(30, 170) + shoal.radius).add(best.position);
      } else
        random
          .ball(p)
          .multiplyScalar(best.radius * 0.95)
          .add(best.position);
      const d = p.distanceTo(eye);
      if (d < SEEN + 60 || d > 2400) continue;
      shoal.centre.copy(p);
      shoal.goal.copy(p);
      shoal.place = best;
      shoal.change = 0;
      return true;
    }
    return false;
  }
  /** the next way of a school that lives somewhere */
  function wander(shoal) {
    const { place } = shoal;
    shoal.change = random.span(9, 22);
    shoal.ballGoal = shoal.spec.shape === 1 ? (random() < 0.45 ? 1 : 0.15) : shoal.spec.shape === 2 ? 1 : random() < 0.12 ? 0.6 : 0;
    if (!place) return;
    random.ball(q).multiplyScalar(220);
    shoal.goal.copy(shoal.centre).add(q);
    if (place.body) {
      p.copy(shoal.goal).sub(place.position);
      const high = clamp(p.length() - place.radius, 26 + shoal.radius, 220);
      p.normalize()
        .multiplyScalar(place.radius + high)
        .add(place.position);
      p.addScaledVector(q.copy(p).sub(place.position).normalize(), max(0, 26 + shoal.radius * 0.8 - world.altitude(p, place.body)));
      shoal.goal.copy(p);
    } else if (shoal.goal.distanceTo(place.position) > place.radius) shoal.goal.lerp(place.position, 0.5);
  }

  let turn = 0;
  return {
    list: shoals,
    /** calls a school of prey to a place, for hunters that circle it. Returns it, or null if none is close */
    gather(position, seconds = 20) {
      let best = null;
      let least = 420;
      for (const s of shoals) {
        if (s.kind !== 'sardine' || !s.place) continue;
        const d = s.centre.distanceTo(position);
        if (d < least) [best, least] = [s, d];
      }
      if (!best) return null;
      best.goal.copy(position);
      best.change = seconds;
      best.ballGoal = 1;
      best.prey = true;
      return best;
    },
    /** the closest school, or null */
    nearest(position, range) {
      let best = null;
      for (const s of shoals) {
        const d = s.centre.distanceTo(position);
        if (d < range) [best, range] = [s, d];
      }
      return best;
    },
    /** bodies: animals the fish give way to, the largest and closest first */
    update(dt, eye, bodies = []) {
      for (let i = 0; i < OBSTACLES; i++) {
        const a = bodies[i];
        const B = uBody.value[i];
        if (!a) {
          B.w = 0;
          continue;
        }
        B.set(a.position.x, a.position.y, a.position.z, max(a.girth, a.depth, a.length * 0.1));
        uAxis.value[i].set(a.forward.x, a.forward.y, a.forward.z, a.length * 0.42);
      }
      // one look around per frame is enough: schools that are out of sight move on to where you are
      const some = shoals[turn++ % shoals.length];
      const away = some.centre.distanceTo(eye);
      if (away > 2600 || (!some.place && away > SEEN)) some.place = settleAt(some, eye) ? some.place : null;
      for (const shoal of shoals) {
        const { uniforms, n, spec } = shoal;
        const life = uniforms.uLife4.value[n];
        shoal.shown = clamp(shoal.shown + (shoal.place ? 1 : -1) * dt);
        life.x = shoal.shown;
        if (!shoal.place) continue;
        shoal.clock += dt;
        if ((shoal.change -= dt) < 0) {
          shoal.prey = false;
          wander(shoal);
        }
        q.copy(shoal.goal).sub(shoal.centre);
        const left = q.length();
        const pace = shoal.speed * (shoal.prey ? 1.6 : 1) * smoothstep(0, 40, left) * lerp(1, 0.45, shoal.ball);
        if (left > 1) {
          q.divideScalar(left);
          // the whole school turns within a second or two, the shader sends the turn through it as a wave
          shoal.heading.lerp(q, 1 - Math.exp(-dt * 0.8)).normalize();
        }
        shoal.centre.addScaledVector(shoal.heading, pace * dt);
        shoal.ball = damp(shoal.ball, shoal.ballGoal, 0.35, dt);
        uniforms.uBall.value[n].set(shoal.centre.x, shoal.centre.y, shoal.centre.z, shoal.radius * lerp(1, 0.72, shoal.ball));
        uniforms.uFlow.value[n].set(shoal.heading.x, shoal.heading.y, shoal.heading.z, max(pace, spec.speed * 0.4));
        life.z = shoal.ball;
      }
      for (const { mesh, first } of meshes) {
        let seen = false;
        for (let n = 0; n < PER_KIND; n++)
          if (shoals[first + n].shown > 0 && shoals[first + n].centre.distanceTo(eye) < SEEN + 60) seen = true;
        mesh.visible = seen;
      }
    },
    dispose() {
      parent.remove(group);
      for (const { mesh } of meshes) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
