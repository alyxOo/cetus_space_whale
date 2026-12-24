// Schools of small fish: what they look like, where they live, and how they get into the picture. How they swim stands in school.js.
import * as THREE from 'three';
import { PLACE, show, STRIDE } from '../core/crowd.js';
import { clamp, cos, lerp, max, min, PI, pow, sin, smoothstep, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { add, attribute, createMaterial } from '../render/material.js';
import { byTier } from '../render/stage.js';
import { advance, createSchool, drift, HABITS, STEP } from './school.js';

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
  for (const s of eye ? [1, -1] : []) {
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
   Their sizes and habits stand in school.js. colour: code that gets u (nose to tail), h (belly -1 to back 1), k (seed) and sets c, m (mirror) and
   g (own light) */
const KINDS = {
  sardine: {
    name: 'Sardines',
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
const AWAY = 1300; // a school farther away than this comes back somewhere closer to you
const PIXEL = 0.0016; // from afar a fish is drawn at least this large per unit of distance, or the school would dissolve into noise

const VERTEX = `${PLACE}attribute vec2 aE;uniform float uLong,uShow,uBack,uBeats;varying vec3 vW,vN,vE;varying float vK,vF;
void main(){vec3 X,Y,F;float turn;vec3 r=place(aT.w,X,Y,F,turn);vK=fract(aP.w)/.99;vF=floor(aP.w)/15.;if(uBack>.5){F=-F;X=-X;}
  float size=max(uLong*(.75+.5*vK),length(r)*${PIXEL})*uShow,u=aE.x,beat=aH.w+uLate*uBeats*(.3+.8*aM.w);vec3 o=position;
  if(uBack>.5)o.xy*=1.+.16*sin(beat)*smoothstep(.0,.4,u)*(1.-u);
  o.x+=(sin(beat-u*4.6)*.075*(uBack>.5?.2:aM.w*(1.+.6*vF))+clamp(turn*.05,-.22,.22)*(uBack>.5?-.5:1.))*u*u;
  r+=(X*o.x+Y*o.y+F*o.z)*size;vW=cameraPosition+r;vN=X*normal.x+Y*normal.y+F*normal.z;vE=vec3(u,position.y,aE.y);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);}`;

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

/** a list of fish for the graphics card, drawn with one shape */
function createList(shape, material, most, parent) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(shape.index);
  for (const [name, data] of Object.entries(shape.attributes)) g.setAttribute(name, data);
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(most * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
  ['aP', 'aM', 'aH', 'aT'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  g.instanceCount = 0;
  const mesh = add(new THREE.Mesh(g, material), 0, parent);
  return {
    mesh,
    data: buffer.array,
    /** hands the first `count` over to the graphics card */
    send(count) {
      g.instanceCount = count;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * STRIDE);
      buffer.needsUpdate = count > 0;
    },
  };
}

export function createShoals(world, parent, { places = [] } = {}) {
  const random = createRandom(4711);
  const most = byTier(800, 2000, 3600); // fish in a school of sardines
  const group = new THREE.Group();
  parent.add(group);
  const shoals = [];
  const fine = byTier({ rings: 7, sides: 6 }, { rings: 9, sides: 8 }, { rings: 12, sides: 10 });
  const from = v3();

  for (const [kind, look] of Object.entries(KINDS)) {
    const habit = { ...HABITS[kind], ...look };
    const shapes = [fishGeometry({ ...look.geometry, ...fine }), fishGeometry({ ...look.geometry, rings: 4, sides: 4, fins: [], eye: 0 })];
    for (let n = 0; n < PER_KIND; n++) {
      const school = createSchool(kind, { count: max(12, (most * habit.count) | 0), random, habit });
      const upright = habit.shape === 'upright';
      const uniforms = {
        uFrom: { value: v3() },
        uAxes: { value: new THREE.Matrix3() },
        uUp: { value: upright ? v3(0, 0, 1) : v3(0, 1, 0) },
        uLate: { value: 0 },
        uLean: { value: upright ? 0 : 0.24 },
        uLong: { value: habit.size },
        uShow: { value: 0 },
        uBack: { value: habit.pulses ? 1 : 0 },
        uBeats: { value: habit.beat * TAU },
      };
      const material = createMaterial({
        side: THREE.DoubleSide,
        uniforms,
        vs: VERTEX,
        fs: `${SCALES}varying vec3 vW,vN,vE;varying float vK,vF;void main(){vec3 n=normalize(vN),c,g=vec3(0.);float u=vE.x,h=clamp(vE.y/${look.geometry.high(0.4).toFixed(3)},-1.,1.),k=vK,m=.5;
            if(vE.z>1.5){SOLID(deep(vec3(.01)+uSunlight*shine(n,normalize(cameraPosition-vW),normalize(uSunP-vW),.2)*.6,vW));return;}
            ${look.colour}
            if(vE.z>.5){m*=.3;c*=.8;}
            vec3 lit=scales(c,n,vW,m*(1.+1.4*vF),.34)+g*(1.+3.*vF+.6*uLife)*step(vE.z,.5);SOLID(deep(lit,vW));}`,
      });
      const { n: count } = school.crowd;
      const room = min(count, byTier(120, 260, 500));
      const lists = [createList(shapes[0], material, room, group), createList(shapes[1], material, count, group)];
      for (const { mesh } of lists) {
        mesh.visible = false;
        // places are counted from the camera, or far out in space the numbers would be too rough for so small a body
        mesh.onBeforeRender = (renderer, scene, camera) =>
          uniforms.uFrom.value.copy(school.base).sub(from.setFromMatrixPosition(camera.matrixWorld));
      }
      Object.assign(school, { n, uniforms, lists, reach: habit.size * 70, seen: clamp(habit.size * 1250, 360, 900), visible: false });
      school.centre.set(0, -1e6, 0);
      shoals.push(school);
    }
  }

  const p = v3();
  const q = v3();
  /** a place for a school near something, close enough to be met but out of sight */
  function settleAt(shoal, eye) {
    const best = gatheringPlace(world, places, eye, 2600);
    if (!best) return false;
    for (let i = 0; i < 12; i++) {
      random.ball(q);
      if (best.body) {
        // some way along the ground, at the height it likes
        p.copy(eye).sub(best.position).normalize();
        q.addScaledVector(p, -q.dot(p)).normalize();
        p.copy(eye)
          .addScaledVector(q, random.span(shoal.seen + 40, AWAY - 100))
          .sub(best.position)
          .normalize();
        p.multiplyScalar(best.radius + random.span(30, 170) + shoal.radius).add(best.position);
      } else
        p.copy(q)
          .multiplyScalar(best.radius * 0.95)
          .add(best.position);
      const d = p.distanceTo(eye);
      if (d < shoal.seen + 30 || d > (best.body ? AWAY : 2400)) continue;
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
    const { shape, speed } = shoal.spec;
    const streams = shape === 'stream';
    shoal.change = random.span(12, 26);
    shoal.ballGoal = shoal.kind === 'sardine' ? (random() < 0.45 ? 1 : 0) : shape === 'cloud' && random() < 0.15 ? 0.7 : 0;
    if (!place) return;
    // a stream swims on, more or less the way it came. The others stay where they are for a while
    random.ball(q);
    if (streams) q.addScaledVector(shoal.heading, 0.7);
    shoal.goal.copy(shoal.centre).addScaledVector(q.normalize(), streams ? speed * 34 : random.span(5, 40));
    if (place.body) {
      p.copy(shoal.goal).sub(place.position);
      const high = clamp(p.length() - place.radius, 26 + shoal.radius, 220);
      p.normalize()
        .multiplyScalar(place.radius + high)
        .add(place.position);
      p.addScaledVector(q.copy(p).sub(place.position).normalize(), max(0, 26 + shoal.radius - world.altitude(p, place.body)));
      shoal.goal.copy(p);
    } else if (shoal.goal.distanceTo(place.position) > place.radius) shoal.goal.lerp(place.position, 0.5);
  }

  const NOBODY = [];
  /** the fish of one school, if they can be seen */
  function draw(shoal, dt, eye, bodies, far) {
    const { uniforms, lists, crowd, spec } = shoal;
    const seen = shoal.shown > 0 && far < shoal.seen;
    if (seen !== shoal.visible) {
      shoal.visible = seen;
      for (const { mesh } of lists) mesh.visible = seen;
    }
    if (!seen) return drift(shoal, dt);
    const edge = far - shoal.radius * 1.6;
    // from afar nobody sees whether a fish finds its way thirty or ten times a second
    const step = edge < 60 ? STEP : edge < 170 ? STEP * 1.5 : STEP * 3;
    if (advance(shoal, dt, { step, bodies: edge < 260 ? bodies : NOBODY })) {
      const near = show(crowd, p.copy(eye).sub(shoal.base), shoal.reach, lists[0].data, lists[1].data);
      lists[0].send(near);
      lists[1].send(crowd.n - near);
      // the closest ones are drawn best, as many as there is room for
      shoal.reach = clamp(shoal.reach * (near === lists[0].data.length / STRIDE ? 0.88 : 1.04), 1, spec.size * 70);
    }
    uniforms.uLate.value = shoal.late - shoal.step;
    uniforms.uShow.value = shoal.shown * (1 - smoothstep(shoal.seen * 0.8, shoal.seen, far));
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
      // one look around per frame is enough: schools that are out of sight move on to where you are
      const some = shoals[turn++ % shoals.length];
      const away = some.centre.distanceTo(eye);
      if (away > (some.place?.body ? AWAY : 2600) || (!some.place && away > some.seen))
        some.place = settleAt(some, eye) ? some.place : null;
      for (const shoal of shoals) {
        shoal.shown = clamp(shoal.shown + (shoal.place ? 1 : -1) * dt);
        if (
          shoal.place &&
          ((shoal.change -= dt) < 0 || (shoal.ballGoal < 0.5 && shoal.spec.shape === 'stream' && shoal.goal.distanceTo(shoal.centre) < 12))
        ) {
          shoal.prey = false;
          wander(shoal);
        }
        draw(shoal, dt, eye, bodies, shoal.centre.distanceTo(eye));
      }
    },
    dispose() {
      parent.remove(group);
      for (const { lists } of shoals)
        for (const { mesh } of lists) {
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
    },
  };
}
