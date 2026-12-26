// How a body bends: one shader function moves every point of the mesh, and its twin in JavaScript finds the places that others need, mouth, blowholes, eyes and
// the tips of the fins. Both read the same pose. Whoever changes one of the two has to change the other.
// The jaws, the throat and the tongue have a twin of their own in test/bodies.mjs, pointsOf(), with which the tests look into open mouths.
import { abs, atan2, clamp, cos, max, pow, sin, smoothstep, v3 } from '../../core/math.js';

const JOINT = 0.2; // the share of a side fin next to the body in which its joint lies

/** Moves a point p, its normal n and its tangent t of the mesh. Works in the animal's own space, in game units */
export const BEND = `
  attribute vec4 aI,aT,aJ;
  uniform vec4 uForm,uWave,uTurn,uFin[2],uJaw,uMelon,uHub;
  uniform vec3 uPouch,uTongueWay;
  uniform vec2 uHead;
  uniform float uBlink,uKind,uCurl,uVoice,uUnit,uBackFin;
  vec2 rot(vec2 p,float a){
    float c=cos(a),s=sin(a);
    return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
  }
  // a manta: the wave runs out through the wings, the tips follow late
  void flap(inout vec3 p,inout vec3 n,inout vec3 t){
    float part=aI.x,span=uHub.x,side=p.x<0.?-1.:1.,r=clamp(abs(p.x)/span,0.,1.);
    if(part>1.5&&part<2.5){
      float u=aI.z;
      p.x+=span*.12*u*u*(sin(uWave.x*.5-u*3.)+uTurn.x*1.5);
      p.y+=span*.10*u*sin(uWave.x-2.2-u*2.);
    }
    if(part>11.5){
      float u=aI.z,a=(1.-uCurl)*(.15+.75*u)*side*.5,b=uCurl*.45*u-.12;
      vec3 o=vec3(side*.18*span,0.,uForm.x*.80),rolled=vec3(mix(2.1,1.,uCurl),mix(.40,1.,uCurl),1.);
      p=(p-o)*rolled;
      n=normalize(n/rolled);
      p.xz=rot(p.xz,a);n.xz=rot(n.xz,a);
      p.yz=rot(p.yz,b);n.yz=rot(n.yz,b);
      p+=o;
    }
    float e=pow(r,1.55),lag=uWave.x-r*uWave.z-(uForm.x-p.z)*.22/span*5.,A=uWave.y*(1.+.25*side*uTurn.x);
    float up=A*e*(sin(lag)+.16)+uTurn.w*r*side*span*.18,
      slope=A*(1.55*pow(max(r,1e-3),.55)*(sin(lag)+.16)-uWave.z*e*cos(lag))/span+uTurn.w*side*.18; // how steep the wing rises toward its tip
    float a=atan(slope)*side;
    p.x*=1.-.10*e*(1.-cos(a));
    p.y+=up;
    n.xy=rot(n.xy,a);t.xy=rot(t.xy,a);
    float k=(uForm.x-p.z)/uForm.y-uForm.z;
    p.y+=uTurn.y*k*k*(1.-r);
    p.x+=uTurn.x*k*k*(1.-r);
  }
  void swim(inout vec3 p,inout vec3 n,inout vec3 t){
    float part=aI.x,side=aI.y,u=aI.z;
    if(part>7.5&&part<9.5)p.xy-=(uv.xy+9.)*uUnit*(1.-smoothstep(.01,part<8.5?.22:.10,uJaw.x)); // baleen and teeth hide in the closed mouth
    // a tongue draws back like a piston to suck, sinks back into a throat that fills, and lifts its tip in the open mouth
    if(part>12.5){
      float free=1.-u,open=smoothstep(.04,.40,uJaw.x);
      p.z-=(uTongueWay.x*open+uTongueWay.y*uPouch.x)*free;
      p.y+=uTongueWay.z*open*free*free*(.75+.25*sin(uT*2.3+u*3.))-uTongueWay.y*uPouch.x*(.42+.6*free);
    }
    if(uMelon.w>0.){
      vec3 d=p-uMelon.xyz;
      p+=n*uVoice*uMelon.w*.022*sin(uT*47.+d.z*9./uMelon.w)*exp(-dot(d,d)/(uMelon.w*uMelon.w));
    }
    if(aJ.x>0.||aJ.y>0.){
      // the jaw turns in its joint, and the throat hangs down when it is full. Between the jaw and the belly the skin hangs in a curve while the mouth is open
      vec3 b=cross(n,t);
      vec2 grows=aJ.zw/uUnit;
      float a=uJaw.x*aJ.x,hangs=uPouch.x+uJaw.x*(.30+.48*aJ.x*(1.-aJ.x)),k=hangs*aJ.y,q=uVoice*aJ.y*(.05+.035*sin(uT*5.3));
      p.yz=rot(p.yz-uJaw.yz,a);
      n.yz=rot(n.yz,a);t.yz=rot(t.yz,a);b.yz=rot(b.yz,a);
      if(part<.5){
        // how steep the skin becomes where the next place farther back goes along more or less than this one
        float more=hangs*grows.y+uJaw.x*.48*(1.-2.*aJ.x)*grows.x*aJ.y;
        t.yz+=uJaw.x*grows.x*vec2(-p.z,p.y)-vec2(more*uPouch.y,0.);
        t.x+=p.x*.75*more;
        n=normalize(cross(t,b));
        t=normalize(t);
      }
      p.yz+=uJaw.yz;
      p.y-=(k+q)*uPouch.y;
      p.x*=1.+(k*.75+q*.6);
      n.xy=length(n.xy)*normalize(n.xy/vec2(1.,1.+k)-vec2(0.,1e-6)); // the sides of a throat that hangs down are steep
    }
    if(uJaw.w>0.&&aJ.x<=0.&&(part<.5||part>5.5)){
      float a=-uJaw.w*uJaw.x*smoothstep(uJaw.z,uForm.x,p.z);
      p.yz=rot(p.yz-uJaw.yz,a)+uJaw.yz;
      n.yz=rot(n.yz,a);t.yz=rot(t.yz,a);
    }
    if(part>3.5&&part<4.5&&uBlink>.01)p.y-=aI.w*uBlink*aI.z*uForm.w*.8;
    if(uKind>1.5){flap(p,n,t);return;}
    // a side fin turns in its joint, while its root stays on the skin of the body. j: how much a place joins in, dj: how fast that grows
    if(part>.5&&part<1.5){
      vec4 f=side>0.?uFin[0]:uFin[1];
      vec3 o=vec3(side*uHub.x,uHub.yz);
      p-=o;
      float x=clamp(u/${JOINT},0.,1.),j=x*x*(3.-2.*x),dj=6.*x*(1.-x)/${JOINT},h=.55+.45*u;
      float w=f.z*j*(.30+.70*u),a=side*(f.x*j*h+f.w*u*u),b=-side*f.y*j*h,e=a+side*atan(u*f.x*(dj*h+.45*j)+2.*f.w*u*u);
      n.x+=side*n.y*p.z*cos(w)*f.z*(dj*(.30+.70*u)+.70*j)/uHub.w;
      n=normalize(n);
      p.yz=rot(p.yz,w);n.yz=rot(n.yz,w);t.yz=rot(t.yz,w);
      p.xz=rot(p.xz,b);n.xz=rot(n.xz,b);t.xz=rot(t.xz,b);
      p.xy=rot(p.xy,a);n.xy=rot(n.xy,e);t.xy=rot(t.xy,e);
      p+=o;
    }
    float L=uForm.y,A=uWave.y,ph=uWave.x;
    if(part>1.5&&part<2.5){
      float q=A*.24*u*u*cos(ph-uWave.z-.6);
      if(uKind<.5){p.y-=q;n.x+=2.*q*n.y*p.x/(p.x*p.x+1e-6);}
      else{p.x-=q;n.y+=2.*q*n.x*p.y/(p.y*p.y+1e-6);}
      n=normalize(n);
    } // the tips arrive late
    if(part>2.5&&part<3.5)p.x+=(uTurn.w*.15-uTurn.x/L*.4)*uBackFin*u*u; // the water holds the tip of the back fin back while the body rolls
    {
      float g=clamp((p.z-(uForm.x-L*.30))/(L*.30),0.,1.);
      g=g*g*(3.-2.*g);
      vec2 a=uHead*g;
      vec2 o=vec2(0.,uForm.x-L*.24);
      p.xz=rot(p.xz-o,-a.x)+o;
      n.xz=rot(n.xz,-a.x);t.xz=rot(t.xz,-a.x);
      p.yz=rot(p.yz-o,-a.y)+o;
      n.yz=rot(n.yz,-a.y);t.yz=rot(t.yz,-a.y);
    }
    float s=(uForm.x-p.z)/L,k=s-uForm.z,w=ph-s*uWave.z,e=uWave.w+(1.-uWave.w)*s*s,r=-uTurn.z*k;
    p.xy=rot(p.xy,r);n.xy=rot(n.xy,r);t.xy=rot(t.xy,r);
    float wave=A*e*sin(w),dwave=A*(2.*(1.-uWave.w)*s*sin(w)-uWave.z*e*cos(w));
    vec2 c=vec2(uTurn.x,uTurn.y)*k*k,d=2.*vec2(uTurn.x,uTurn.y)*k;
    if(uKind<.5){c.y+=wave;d.y+=dwave;}
    else{c.x+=wave;d.x+=dwave;}
    float a=atan(d.y,L),b=atan(d.x,L),ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
    vec3 R=vec3(cb,0.,sb),H=vec3(0.,ca,sa),F=vec3(-sb,-sa,ca*cb);
    p=vec3(c,p.z)+R*p.x+H*p.y;
    n=normalize(R*n.x+H*n.y+F*n.z);
    t=normalize(R*t.x+H*t.y+F*t.z);
  }
`;

/** how a body beats: its tail up and down, its tail from side to side, or its wings */
export const KIND = { whale: 0, fish: 1, ray: 2 };

/** @typedef {ReturnType<typeof createPose>} Pose */
/**
 * The pose of an animal at rest, as the uniforms that BEND reads
 * @param {import('../anatomy.js').Shape} shape
 * @param {import('../motion.js').Gait} gait
 */
export function createPose(shape, gait) {
  const { form, hub, hinge, melon, tips } = shape;
  const { pulls = 0, sinks = 0, lifts = 0 } = ('tongue' in form.mouth && form.mouth.tongue) || {};
  const length = shape.tube;
  const kind = 'disc' in form ? KIND.ray : form.fish ? KIND.fish : KIND.whale;
  return {
    uKind: { value: kind },
    uUnit: { value: shape.scale }, // one unit of the drawing
    uBackFin: { value: shape.backFin }, // how high the back fin is
    uForm: { value: [shape.nose, length, 0.36, shape.eyes[0].size] }, // where the nose is, how long the body, about which part of it it curls, size of an eye
    uWave: { value: [0, gait.sweep * length, gait.hold, gait.neck] }, // phase of the stroke, how far the tail goes, and two numbers of its gait
    uTurn: { value: [0, 0, 0, 0] }, // curl to the side, curl up or down, twist, sideways push on the back fin (manta: dihedral)
    uHead: { value: [0, 0] }, // turned to the side, turned up
    uFin: { value: [0, 0, 0, 0, 0, 0, 0, 0] }, // left and right: raised, swept back, turned about its length, bent toward the tip
    uHub: { value: kind === KIND.ray ? [shape.girth, 0, 0, 1] : [hub.x, hub.y, hub.z, tips[0].at.x - hub.x] }, // the joint, and how far the fin reaches
    uJaw: { value: [0, hinge.y, hinge.z, shape.snoutLift] }, // how far it is open, its joint, how much the snout rises with it
    uPouch: { value: [0, shape.pouch, 0] }, // how full the throat is, how far a full one hangs down
    uTongueWay: { value: [pulls, sinks, lifts].map((way) => way * shape.scale) }, // back while the mouth opens, back while the throat fills, and its tip up
    uMelon: { value: melon ? [...melon.at.toArray(), melon.size] : [0, 0, 0, 0] },
    uBlink: { value: 0 },
    uCurl: { value: 0 }, // how far a manta has unrolled its lobes
    uVoice: { value: 0 },
  };
}

/**
 * BEND for a single point, without the jaw and the throat. Left and right it tells by the point itself
 * @param {Pose} pose
 * @param {import('three').Vector3} point  its place on the resting body
 * @param {import('three').Vector3} out  gets the place where it is now
 * @param {string} part  'body', 'fin' for a side fin, or 'tail'
 * @param {number} u  from the root (0) to the tip (1) of a fin or of the tail
 */
export function bendPoint(pose, point, out = v3(), part = 'body', u = 0) {
  out.copy(point);
  if (pose.uKind.value === KIND.ray) return flap(pose, out, part, u);
  if (part === 'fin') turnFin(pose, out, u);
  if (part === 'tail') flexTail(pose, out, u);
  turnHead(pose, out);
  return bendSpine(pose, out);
}

function rotXY(p, a) {
  const { x, y } = p;
  p.x = cos(a) * x - sin(a) * y;
  p.y = sin(a) * x + cos(a) * y;
}
function rotXZ(p, a) {
  const { x, z } = p;
  p.x = cos(a) * x - sin(a) * z;
  p.z = sin(a) * x + cos(a) * z;
}
function rotYZ(p, a) {
  const { y, z } = p;
  p.y = cos(a) * y - sin(a) * z;
  p.z = sin(a) * y + cos(a) * z;
}

/** a side fin turns in its joint */
function turnFin(pose, p, u) {
  const side = p.x < 0 ? -1 : 1;
  const first = side > 0 ? 0 : 4;
  const fins = pose.uFin.value;
  const [x, y, z] = pose.uHub.value;
  const joins = smoothstep(0, JOINT, u);
  const reach = joins * (0.55 + 0.45 * u);
  p.x -= side * x;
  p.y -= y;
  p.z -= z;
  rotYZ(p, fins[first + 2] * joins * (0.3 + 0.7 * u));
  rotXZ(p, -side * fins[first + 1] * reach);
  rotXY(p, side * (fins[first] * reach + fins[first + 3] * u * u));
  p.x += side * x;
  p.y += y;
  p.z += z;
}

/** the tips of the tail arrive late */
function flexTail(pose, p, u) {
  const [phase, sweep, hold] = pose.uWave.value;
  const flex = sweep * 0.24 * u * u * cos(phase - hold - 0.6);
  if (pose.uKind.value === KIND.whale) p.y -= flex;
  else p.x -= flex;
}

function turnHead(pose, p) {
  const [nose, length] = pose.uForm.value;
  const [aside, up] = pose.uHead.value;
  const soft = smoothstep(nose - length * 0.3, nose, p.z);
  const pivot = nose - length * 0.24;
  p.z -= pivot;
  rotXZ(p, -aside * soft);
  rotYZ(p, -up * soft);
  p.z += pivot;
}

/** the wave of the stroke, the curl of a turn and the twist run through the whole body */
function bendSpine(pose, p) {
  const [nose, length, centre] = pose.uForm.value;
  const [phase, sweep, hold, neck] = pose.uWave.value;
  const [curlX, curlY, twist] = pose.uTurn.value;
  const s = (nose - p.z) / length;
  const k = s - centre;
  rotXY(p, -twist * k);
  // how far the axis of the body lies aside and up here, and how steep it runs
  let x = curlX * k * k;
  let y = curlY * k * k;
  let dx = 2 * curlX * k;
  let dy = 2 * curlY * k;
  const w = phase - s * hold;
  const e = neck + (1 - neck) * s * s;
  const wave = sweep * e * sin(w);
  const slope = sweep * (2 * (1 - neck) * s * sin(w) - hold * e * cos(w));
  if (pose.uKind.value === KIND.whale) {
    y += wave;
    dy += slope;
  } else {
    x += wave;
    dx += slope;
  }
  const a = atan2(dy, length);
  const b = atan2(dx, length);
  return p.set(x + p.x * cos(b), y + p.y * cos(a), p.z + p.x * sin(b) + p.y * sin(a));
}

/** a manta: the wave runs out through the wings, the tips follow late */
function flap(pose, p, part, u) {
  const [span] = pose.uHub.value;
  const [nose, length, centre] = pose.uForm.value;
  const [phase, sweep, hold] = pose.uWave.value;
  const [curlX, curlY, , tilt] = pose.uTurn.value;
  const way = p.x < 0 ? -1 : 1;
  const r = clamp(abs(p.x) / span);
  if (part === 'tail') {
    p.x += span * 0.12 * u * u * (sin(phase * 0.5 - u * 3) + curlX * 1.5);
    p.y += span * 0.1 * u * sin(phase - 2.2 - u * 2);
  }
  const e = pow(r, 1.55);
  const lag = phase - r * hold - (((nose - p.z) * 0.22) / span) * 5;
  const beat = sweep * (1 + 0.25 * way * curlX);
  const slope = (beat * (1.55 * pow(max(r, 1e-3), 0.55) * (sin(lag) + 0.16) - hold * e * cos(lag))) / span + tilt * way * 0.18;
  p.x *= 1 - 0.1 * e * (1 - cos(atan2(slope, 1)));
  p.y += beat * e * (sin(lag) + 0.16) + tilt * r * way * span * 0.18;
  const k = (nose - p.z) / length - centre;
  p.x += curlX * k * k * (1 - r);
  p.y += curlY * k * k * (1 - r);
  return p;
}
