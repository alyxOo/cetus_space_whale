// What the landmarks share: a space of their own, sparks that never get smaller than a pixel, clouds of stars, streams of sparks, beams, and grains near the eye.
//
// Every landmark counts from its own middle, along its own axes, in units of the map, and so do its shaders. Its group turns it, puts it into its place
// and makes it as large as it should be. Only the grains that drift right past the eye have a size in units of the world: you do not grow with the sky.
import * as THREE from 'three';
import { floor, TAU, v3 } from '../../core/math.js';
import { add, attribute, createMaterial, GLOW, instanced, quad } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';

/** half the height of the picture in pixels, measured right before a thing is drawn */
export const pixels = { uPixels: { value: 540 } };
const measure = (renderer) => {
  const target = renderer.getRenderTarget();
  pixels.uPixels.value = (target ? target.height : renderer.domElement.height) / 2;
};
export const measured = (object) => ((object.onBeforeRender = measure), object);

/**
 * card(m, r, q): puts corner q of a square of radius r at m, a place as the camera sees it, and returns its brightness.
 * Tiny ones stay a pixel wide and get darker instead. sprite(p, r, q): the same with a place and a radius in the space of the landmark.
 * streak(m, g, r, q): the same as card, but drawn out by g to both sides
 */
export const SPRITE = `uniform float uPixels;
float card(vec3 m,float r,vec2 q){float d=max(.1,-m.z),k=max(r,1.3*d/(projectionMatrix[1][1]*uPixels));m.xy+=q*k;gl_Position=projectionMatrix*vec4(m,1.);return min(1.,r*r/(k*k))*step(.5,-m.z);}
float sprite(vec3 p,float r,vec2 q){return card((modelViewMatrix*vec4(p,1.)).xyz,r*length(modelViewMatrix[0].xyz),q);}
float streak(vec3 m,vec3 g,float r,vec2 q){float k=max(r,1.3*max(.1,-m.z)/(projectionMatrix[1][1]*uPixels));m+=normalize(cross(m,g)+1e-5)*q.x*k+g*q.y;gl_Position=projectionMatrix*vec4(m,1.);return min(1.,r/k)*step(.5,-m.z);}
`;
/** the light of a round soft spark, q from -1 to 1 */
export const SPARK = 'float spark(vec2 q){float r=dot(q,q);return (exp(-r*4.5)+1.4*exp(-r*34.))*(1.-smoothstep(.7,1.,r));}\n';

/** position: where it stands in the world. scale: how many units of the world one of its own is */
export function createGroup(position = v3(), scale = 1) {
  const group = new THREE.Group();
  group.position.copy(position);
  group.scale.setScalar(scale);
  return add(group);
}
export function disposeGroup(group) {
  group.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  group.removeFromParent();
}

const inverse = new THREE.Matrix4();
/**
 * Adds a part of a landmark. Its shaders know uEye, where the eye is in the space of the part, and the vertex shader knows UNIT, how large one unit of it is.
 * The processor works out uEye right before the part is drawn, because it counts with 64 bits. The graphics card does not: far from the middle of the sky
 * its steps are so coarse that everything close to you would tremble. So shaders never touch places in the world, except for the light on solid things.
 * before(eye): called at that moment too, for whoever has more to work out. Shape: THREE.Mesh or THREE.Points
 */
export function addPart(geometry, { vs, fs, uniforms, before, ...look }, order, parent, Shape = THREE.Mesh) {
  const eye = v3();
  const material = createMaterial({
    ...look,
    uniforms: { ...pixels, ...uniforms, uEye: { value: eye } },
    vs: `#define UNIT length(modelViewMatrix[0].xyz)\nuniform vec3 uEye;${vs}`,
    fs: `uniform vec3 uEye;${fs}`,
  });
  const part = new Shape(geometry, material);
  part.onBeforeRender = (renderer, scene, camera) => {
    measure(renderer);
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(part.matrixWorld).invert());
    before?.(eye);
  };
  return add(part, order, parent);
}

/**
 * A cloud of stars as points. places: x y z each, looks: r g b and radius each. near: they fade when you come closer than this.
 * largest: a star is a point of light, so however close it is, it never looks wider than this share of half the picture.
 * seen: GLSL `float seen(vec3 p)`, 0..1, how much of the star at p there is to see
 */
export function createStars(places, looks, { parent, order = 5, near = 60, largest = 0.07, seen = 'float seen(vec3 p){return 1.;}' }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  geometry.setAttribute('aLook', attribute(looks, 4));
  return addPart(
    geometry,
    {
      ...GLOW,
      uniforms: { uNear: { value: near } },
      vs: `attribute vec4 aLook;uniform float uPixels,uNear;varying vec3 vC;${seen}void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=max(.1,-m.z),s=aLook.w*UNIT*projectionMatrix[1][1]*uPixels/d;
      gl_Position=projectionMatrix*m;gl_PointSize=clamp(s*2.,2.,${largest.toFixed(3)}*uPixels)*step(.5,-m.z);vC=aLook.rgb*min(1.,s*s)*smoothstep(uNear*.15,uNear,d/UNIT)*seen(position);}`,
      fs: `varying vec3 vC;${SPARK}void main(){gl_FragColor=vec4(vC*spark(gl_PointCoord*2.-1.),1.);}`,
    },
    order,
    parent,
    THREE.Points,
  );
}

/**
 * A stream of sparks and soft puffs along a path.
 * path: GLSL `vec3 path(float t, float angle, float share)`, a place in the landmark, share 0 in the middle, 1 at the rim.
 * colour: GLSL `vec4 tone(float t, float share)`, colour and strength. big: how large the puffs are, small: how large the sparks
 */
export function createStream(
  count,
  random,
  { path, colour, uniforms = {}, speed = 0.05, small = 3, big = 150, share = 0.12, order = 6, parent },
) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([random(), random() * TAU, Math.sqrt(random()), random()], i * 4);
  const geometry = quad();
  geometry.setAttribute('aSeed', instanced(seeds, 4));
  geometry.instanceCount = count;
  return addPart(
    geometry,
    {
      ...GLOW,
      uniforms,
      // sparks are points of light, so close by they look no larger than from some way off. vPuff: 0 for a spark, else a number that gives each puff its own shape
      vs: `attribute vec4 aSeed;varying vec2 vQ;varying vec4 vC;varying float vPuff;${SPRITE}${path}${colour}
      void main(){float t=fract(aSeed.x+uT*${speed.toFixed(5)}),puff=step(aSeed.w,${share.toFixed(3)});vec3 p=path(t,aSeed.y,aSeed.z);vQ=position.xy;vPuff=puff*(.1+fract(aSeed.w*211.));float d=distance(p,uEye);
        float r=puff>.5?${big.toFixed(1)}*(.5+.9*fract(aSeed.w*97.))*(.35+.9*t):min(${small.toFixed(2)}*(.35+1.3*pow(fract(aSeed.w*61.),3.)),d*.016);vC=tone(t,aSeed.z);
        vC.a*=sprite(p,r,vQ)*(puff>.5?.085*smoothstep(r*.3,r*1.6,d):smoothstep(3.,24.,d*UNIT));}`,
      fs: `varying vec2 vQ;varying vec4 vC;varying float vPuff;${SPARK}void main(){float r=dot(vQ,vQ);if(r>1.)discard;gl_FragColor=vec4(vC.rgb*(vPuff>0.?exp(-r*3.)*(1.-r)*(.35+1.3*VOL(vec3(vQ*.2,vPuff*9.+uT*.01)).g):spark(vQ)),vC.a);}`,
    },
    order,
    parent,
  );
}

/**
 * The soft light of a whole stream: a tube with long streaks that run along it. It melts away toward its rims, and from inside you see it all around you.
 * path: GLSL `vec3 middle(float t)` and `float wide(float t)`, the middle line and how far the stream reaches around it, t from 0 to 1.
 * colour: GLSL `vec4 tone(float t)`, colour and strength. whole: how long the stream is, long: units until its streaks repeat (a ring needs a whole number of them),
 * flow: how fast they run, in units a second.
 * number: how many streams there are. path and tone find out which one it is by `stream`
 */
export function createTube({ path, colour, uniforms = {}, whole, long, flow, number = 1, order = 5, parent }) {
  const steps = byTier(90, 140, 200);
  const sides = byTier(12, 18, 24);
  const corners = [];
  const index = [];
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= sides; j++) {
      corners.push(i / steps, (j / sides) * TAU, 0);
      if (i === steps || j === sides) continue;
      const o = i * (sides + 1) + j;
      index.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1);
    }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', attribute(corners, 3));
  geometry.setIndex(index);
  geometry.instanceCount = number;
  return addPart(
    geometry,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      uniforms,
      vs: `flat varying float stream;varying vec4 vK;varying vec3 vN,vE;${path}void main(){stream=float(gl_InstanceID);float t=position.x,a=position.y,r=wide(t);vec3 g=normalize(middle(t+.004)-middle(t-.004)),s=normalize(cross(g,vec3(.12,1.,.07))),n=s*cos(a)+cross(s,g)*sin(a),p=middle(t)+n*r;
        vK=vec4(cos(a),sin(a),t,r);vN=n;vE=p-uEye;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fs: `flat varying float stream;varying vec4 vK;varying vec3 vN,vE;${colour}void main(){float t=vK.z,l=length(vE),k=abs(dot(normalize(vN),vE/l)),f=t*${(whole / long).toFixed(4)}-uT*${(flow / long).toFixed(5)}+stream*.37;
        float n=VOL(vec3(vK.xy*.16+.03*sin(f*12.566),f)).r*.62+VOL(vec3(vK.xy*.29+.5,f*2.+.4)).g*.38;vec4 c=tone(t);gl_FragColor=vec4(c.rgb*(.10+1.5*pow(smoothstep(.36,.78,n),1.6)),c.a*k*k*k*smoothstep(.05,.8,l/vK.w));}`,
    },
    order,
    parent,
  );
}

/**
 * Grains around the eye, for when you are inside something. They fill two boxes that move with the eye, wrapped, so they stand still in space:
 * every other grain lies in a box four times as wide and is larger. So there is something right beside you and something on the way to the far stars.
 * The boxes lie more ahead of the eye than behind it, so that few grains are enough. Nobody has to draw them from far away, that is what userData.onlyNear says.
 * box: how wide the small one is, size: how large a grain, drawn: how far it is drawn out along its way (0 for a round spark), all in units of the world.
 * inside: GLSL `float inside(vec3 p)`, 0..1, how dense the thing is at p. drift: how the grains move, in units of the landmark a second. It may change at any time
 */
export function createGrains(
  count,
  random,
  { box, inside, colour = 'vec3 grain(float h){return vec3(1.);}', uniforms = {}, size = 0.5, drawn = 0, drift = v3(), order = 6, parent },
) {
  const geometry = quad();
  geometry.setAttribute(
    'aSeed',
    instanced(
      Array.from({ length: count * 4 }, () => random()),
      4,
    ),
  );
  geometry.instanceCount = count;
  const small = box / parent.getWorldScale(v3()).x;
  const large = small * 4;
  const moved = v3();
  const shift = v3(); // from the eye to the corner of the boxes, kept small
  let time = shared.uT.value;
  const grains = addPart(
    geometry,
    {
      ...GLOW,
      uniforms: { ...uniforms, uShift: { value: shift }, uDrift: { value: drift } },
      before(eye) {
        moved.addScaledVector(drift, shared.uT.value - time);
        time = shared.uT.value;
        shift.subVectors(moved, eye);
        for (const axis of ['x', 'y', 'z']) shift[axis] -= floor(shift[axis] / large) * large;
      },
      vs: `attribute vec4 aSeed;uniform vec3 uShift,uDrift;varying vec2 vQ;varying vec4 vC;${SPRITE}${inside}${colour}
      void main(){float wide=float(gl_InstanceID%2)*3.+1.,B=${small.toFixed(3)}*wide;vec3 c=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z)*-.32*B/UNIT,e=mod(aSeed.xyz*B+uShift-c+B*.5,B)-B*.5+c,m=mat3(modelViewMatrix)*e;float k=inside(uEye+e),u=length(e)*UNIT,r=min(${size.toFixed(2)}*wide*(.4+1.6*pow(aSeed.w,4.)),u*${drawn ? '.005' : '.016'})*step(.003,k);vQ=position.xy;
        vC=vec4(grain(fract(aSeed.w*57.)),k*(1.-smoothstep(.34*B,.5*B,distance(e,c)))*smoothstep(3.,20.,u));vC.a*=${drawn ? `streak(m,normalize(mat3(modelViewMatrix)*uDrift)*wide*${(drawn / 2).toFixed(1)},r,vQ)` : 'card(m,r,vQ)'};}`,
      fs: `varying vec2 vQ;varying vec4 vC;${SPARK}void main(){gl_FragColor=vec4(vC.rgb*spark(vQ),vC.a);}`,
    },
    order,
    parent,
  );
  grains.userData.onlyNear = true;
  return grains;
}

/** A beam from the middle of the landmark along `axis`, always seen from its broad side. wide: [at its start, at its end]. shade: GLSL `vec4 shade(float x, float t)`, x from -1 to 1 across, t along */
export function createBeam({ axis, length, wide, shade, uniforms = {}, order = 6, parent }) {
  const steps = 40;
  const corners = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    corners.push(-1, i / steps, 0, 1, i / steps, 0);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(corners, 3));
  geometry.setIndex(index);
  return addPart(
    geometry,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      uniforms: { ...uniforms, uAxis: { value: axis }, uLong: { value: length }, uWide: { value: new THREE.Vector2(...wide) } },
      vs: `uniform vec3 uAxis;uniform float uLong;uniform vec2 uWide;varying vec3 vK;void main(){float t=position.y*position.y;vec3 p=uAxis*uLong*t,e=p-uEye,s=cross(uAxis,e);float l=length(s);
      vK=vec3(position.x,t,l/max(length(e),1.));p+=s/max(l,1e-3)*position.x*mix(uWide.x,uWide.y,t);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      // seen along its axis a flat beam would show its edge, so it fades there and the maker adds a flash instead
      fs: `varying vec3 vK;${shade}void main(){vec4 c=shade(vK.x,vK.y);c.a*=smoothstep(.02,.22,vK.z);gl_FragColor=c;}`,
    },
    order,
    parent,
  );
}

/**
 * A soft light around a point, the middle of the landmark if there is no `at`.
 * fall: GLSL expression for the colour, with r (0 in the middle, 1 at the rim), q (-1..1), a (angle) and far (how far away the eye is). uniforms: extra numbers for it
 */
export function createGlow({ at = v3(), radius, fall, uniforms = {}, order = 6, parent }) {
  const declared = Object.keys(uniforms)
    .map((name) => `uniform float ${name};`)
    .join('');
  return addPart(
    quadGeometry(),
    {
      ...GLOW,
      uniforms: { ...uniforms, uAt: { value: at }, uRadius: { value: radius } },
      vs: `uniform vec3 uAt;uniform float uRadius;varying vec2 vQ;varying float vA;${SPRITE}void main(){vQ=position.xy;vA=sprite(uAt,uRadius,vQ);}`,
      fs: `${declared}uniform vec3 uAt;varying vec2 vQ;varying float vA;${SPARK}void main(){vec2 q=vQ;float r=length(q);if(r>1.)discard;float a=atan(q.y,q.x),far=distance(uEye,uAt);vec3 c=${fall};gl_FragColor=vec4(c*(1.-smoothstep(.8,1.,r)),vA);}`,
    },
    order,
    parent,
  );
}
export const quadGeometry = () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
};

/** a unit vector from two random numbers, the same direction for the same seed */
export const anyDirection = (random) => random.ball(v3()).normalize();
