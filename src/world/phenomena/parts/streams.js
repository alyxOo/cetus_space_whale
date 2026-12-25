// Streams that you can swim in: sparks and soft puffs that run along a path, and the light of the whole stream.
import { DoubleSide } from 'three';
import { sqrt, TAU } from '../../../core/math.js';
import { GLOW, instanced, quad } from '../../../render/material.js';
import { byTier } from '../../../render/stage.js';
import { createSheet } from './sheet.js';
import { addPart } from './space.js';
import { SPARK, SPRITE } from './sprites.js';

/**
 * Sparks and soft puffs along a path.
 * path: GLSL `vec3 path(float t, float angle, float share)`, a place in the landmark, share 0 in the middle, 1 at the rim.
 * colour: GLSL `vec4 tone(float t, float share)`, colour and strength. big: how large the puffs are, small: how large the sparks
 */
export function createStream(
  count,
  random,
  { path, colour, uniforms = {}, speed = 0.05, small = 3, big = 150, share = 0.12, order = 6, parent },
) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([random(), random() * TAU, sqrt(random()), random()], i * 4);
  const geometry = quad();
  geometry.setAttribute('aSeed', instanced(seeds, 4));
  geometry.instanceCount = count;
  return addPart(
    geometry,
    {
      ...GLOW,
      uniforms,
      // sparks are points of light, so close by they look no larger than from some way off. vPuff: 0 for a spark, else a number that gives each puff its own shape
      vs: `
        attribute vec4 aSeed;
        varying vec2 vQ;varying vec4 vC;varying float vPuff;
        ${SPRITE}${path}${colour}
        void main(){
          float t=fract(aSeed.x+uT*${speed.toFixed(5)}),puff=step(aSeed.w,${share.toFixed(3)});
          vec3 p=path(t,aSeed.y,aSeed.z);
          vQ=position.xy;vPuff=puff*(.1+fract(aSeed.w*211.));
          float d=distance(p,uEye);
          float r=puff>.5?${big.toFixed(1)}*(.5+.9*fract(aSeed.w*97.))*(.35+.9*t)
            :min(${small.toFixed(2)}*(.35+1.3*pow(fract(aSeed.w*61.),3.)),d*.016);
          vC=tone(t,aSeed.z);
          vC.a*=sprite(p,r,vQ)*(puff>.5?.085*smoothstep(r*.3,r*1.6,d):smoothstep(3.,24.,d*UNIT));
        }`,
      fs: `
        varying vec2 vQ;varying vec4 vC;varying float vPuff;
        ${SPARK}
        void main(){
          float r=dot(vQ,vQ);
          if(r>1.)discard;
          gl_FragColor=vec4(
            vC.rgb*(vPuff>0.?exp(-r*3.)*(1.-r)*(.35+1.3*VOL(vec3(vQ*.2,vPuff*9.+uT*.01)).g):spark(vQ)),vC.a);
        }`,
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
  const tube = createSheet(byTier(90, 140, 200), byTier(12, 18, 24), { high: TAU, count: number });
  return addPart(
    tube,
    {
      ...GLOW,
      side: DoubleSide,
      uniforms,
      vs: `
        flat varying float stream;
        varying vec4 vK;varying vec3 vN,vE;
        ${path}
        void main(){
          stream=float(gl_InstanceID);
          float t=position.x,a=position.y,r=wide(t);
          vec3 g=normalize(middle(t+.004)-middle(t-.004)),s=normalize(cross(g,vec3(.12,1.,.07))),
            n=s*cos(a)+cross(s,g)*sin(a),p=middle(t)+n*r;
          vK=vec4(cos(a),sin(a),t,r);vN=n;vE=p-uEye;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fs: `
        flat varying float stream;
        varying vec4 vK;varying vec3 vN,vE;
        ${colour}
        void main(){
          float t=vK.z,l=length(vE),k=abs(dot(normalize(vN),vE/l)),
            f=t*${(whole / long).toFixed(4)}-uT*${(flow / long).toFixed(5)}+stream*.37;
          float n=VOL(vec3(vK.xy*.16+.03*sin(f*12.566),f)).r*.62+VOL(vec3(vK.xy*.29+.5,f*2.+.4)).g*.38;
          vec4 c=tone(t);
          gl_FragColor=vec4(c.rgb*(.10+1.5*pow(smoothstep(.36,.78,n),1.6)),c.a*k*k*k*smoothstep(.05,.8,l/vK.w));
        }`,
    },
    order,
    parent,
  );
}
