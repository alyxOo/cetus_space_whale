// How a body bends: one shader function moves every point of the mesh, and its twin in JavaScript finds the places that others need, mouth, blowholes, eyes and
// the tips of the fins. Both read the same pose. Whoever changes one of the two has to change the other.
import { abs, atan2, clamp, cos, pow, sin, smoothstep, v3 } from '../../core/math.js';

const JOINT = 0.2; // the share of a side fin next to the body in which its joint lies

/** Moves a point p, its normal n and its tangent t of the mesh. Works in the animal's own space, in game units */
export const BEND = `
  attribute vec4 aI,aT;
  attribute vec2 aJ;
  uniform vec4 uForm,uWave,uTurn,uFin[2],uJaw,uMelon,uHub;
  uniform vec3 uPouch;
  uniform vec2 uHead;
  uniform float uBlink,uKind,uCurl,uVoice,uUnit;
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
      float u=aI.z,a=(1.-uCurl)*(.15+.75*u)*side*.5;
      vec3 o=vec3(side*.18*span,0.,uForm.x*.80);
      p-=o;
      p.y*=mix(.40,1.,uCurl);
      p.x*=mix(2.1,1.,uCurl);
      p.xz=rot(p.xz,a);n.xz=rot(n.xz,a);
      p.yz=rot(p.yz,uCurl*.45*u-.12);
      p+=o;
    }
    float e=pow(r,1.55),lag=uWave.x-r*uWave.z-(uForm.x-p.z)*.22/span*5.,A=uWave.y*(1.+.25*side*uTurn.x);
    float up=A*e*(sin(lag)+.16)+uTurn.w*r*side*span*.18,
      slope=A*(1.55*pow(max(r,1e-3),.55)*(sin(lag)+.16)-uWave.z*e*cos(lag))/span+uTurn.w*.18;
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
    if(part>8.5&&part<9.5)p.y-=(uv.x+9.)*uUnit*(1.-smoothstep(.02,.22,uJaw.x)); // teeth hide in the closed mouth
    if(uMelon.w>0.){
      vec3 d=p-uMelon.xyz;
      p+=n*uVoice*uMelon.w*.022*sin(uT*47.+d.z*9./uMelon.w)*exp(-dot(d,d)/(uMelon.w*uMelon.w));
    }
    if(aJ.x>0.){
      float a=uJaw.x*aJ.x;
      p.yz=rot(p.yz-uJaw.yz,a)+uJaw.yz;
      n.yz=rot(n.yz,a);t.yz=rot(t.yz,a);
    }
    if(aJ.y>0.){
      float k=(uPouch.x+uJaw.x*.30)*aJ.y,q=uVoice*aJ.y*(.05+.035*sin(uT*5.3));
      p.y-=(k+q)*uPouch.y;
      p.x*=1.+(k*.75+q*.6);
      n=normalize(n+vec3(0.,-.3*k,0.));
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
    if(part>2.5&&part<3.5)p.x-=uTurn.x*.05*u*u+uTurn.w*u*u*L*.02;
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

/** how a body beats its tail: up and down, from side to side, or its wings */
const KIND = { whale: 0, fish: 1, ray: 2 };

/** @typedef {ReturnType<typeof createPose>} Pose */
/**
 * The pose of an animal at rest, as the uniforms that BEND reads
 * @param {import('../anatomy.js').Shape} shape
 * @param {import('../motion.js').Gait} gait
 */
export function createPose(shape, gait) {
  const { form, hub, hinge, melon, tips } = shape;
  const length = shape.tube;
  const kind = 'disc' in form ? KIND.ray : form.fish ? KIND.fish : KIND.whale;
  return {
    uKind: { value: kind },
    uUnit: { value: shape.scale }, // one unit of the drawing
    uForm: { value: [shape.nose, length, 0.36, shape.eyes[0].size] }, // where the nose is, how long the body, about which part of it it curls, size of an eye
    uWave: { value: [0, gait.sweep * length, gait.hold, gait.neck] }, // phase of the stroke, how far the tail goes, and two numbers of its gait
    uTurn: { value: [0, 0, 0, 0] }, // curl to the side, curl up or down, twist, sideways push on the back fin (manta: dihedral)
    uHead: { value: [0, 0] }, // turned to the side, turned up
    uFin: { value: [0, 0, 0, 0, 0, 0, 0, 0] }, // left and right: raised, swept back, turned about its length, bent toward the tip
    uHub: { value: kind === KIND.ray ? [shape.girth, 0, 0, 1] : [hub.x, hub.y, hub.z, tips[0].at.x - hub.x] }, // the joint, and how far the fin reaches
    uJaw: { value: [0, hinge.y, hinge.z, shape.snoutLift] }, // how far it is open, its joint, how much the snout rises with it
    uPouch: { value: [0, shape.pouch, 0] }, // how full the throat is, how far a full one hangs down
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
  const { value: fins } = pose.uFin;
  const { value: hub } = pose.uHub;
  const side = p.x < 0 ? -1 : 1;
  const own = side > 0 ? 0 : 4;
  const joins = smoothstep(0, JOINT, u);
  const reach = joins * (0.55 + 0.45 * u);
  p.x -= side * hub[0];
  p.y -= hub[1];
  p.z -= hub[2];
  rotYZ(p, fins[own + 2] * joins * (0.3 + 0.7 * u));
  rotXZ(p, -side * fins[own + 1] * reach);
  rotXY(p, side * (fins[own] * reach + fins[own + 3] * u * u));
  p.x += side * hub[0];
  p.y += hub[1];
  p.z += hub[2];
}

/** the tips of the tail arrive late */
function flexTail(pose, p, u) {
  const { value: wave } = pose.uWave;
  const flex = wave[1] * 0.24 * u * u * cos(wave[0] - wave[2] - 0.6);
  if (pose.uKind.value === KIND.whale) p.y -= flex;
  else p.x -= flex;
}

function turnHead(pose, p) {
  const { value: form } = pose.uForm;
  const { value: head } = pose.uHead;
  const soft = smoothstep(form[0] - form[1] * 0.3, form[0], p.z);
  const pivot = form[0] - form[1] * 0.24;
  p.z -= pivot;
  rotXZ(p, -head[0] * soft);
  rotYZ(p, -head[1] * soft);
  p.z += pivot;
}

/** the wave of the stroke, the curl of a turn and the twist run through the whole body */
function bendSpine(pose, p) {
  const { value: form } = pose.uForm;
  const { value: wave } = pose.uWave;
  const { value: turn } = pose.uTurn;
  const length = form[1];
  const neck = wave[3];
  const s = (form[0] - p.z) / length;
  const k = s - form[2];
  rotXY(p, -turn[2] * k);
  // how far the axis of the body lies aside and up here, and how steep it runs
  let x = turn[0] * k * k;
  let y = turn[1] * k * k;
  let dx = 2 * turn[0] * k;
  let dy = 2 * turn[1] * k;
  const w = wave[0] - s * wave[2];
  const e = neck + (1 - neck) * s * s;
  const beat = wave[1] * e * sin(w);
  const slope = wave[1] * (2 * (1 - neck) * s * sin(w) - wave[2] * e * cos(w));
  if (pose.uKind.value === KIND.whale) {
    y += beat;
    dy += slope;
  } else {
    x += beat;
    dx += slope;
  }
  const a = atan2(dy, length);
  const b = atan2(dx, length);
  return p.set(x + p.x * cos(b), y + p.y * cos(a), p.z + p.x * sin(b) + p.y * sin(a));
}

/** a manta: the wave runs out through the wings, the tips follow late */
function flap(pose, p, part, u) {
  const span = pose.uHub.value[0];
  const { value: form } = pose.uForm;
  const { value: wave } = pose.uWave;
  const { value: turn } = pose.uTurn;
  const way = p.x < 0 ? -1 : 1;
  const r = clamp(abs(p.x) / span);
  if (part === 'tail') {
    p.x += span * 0.12 * u * u * (sin(wave[0] * 0.5 - u * 3) + turn[0] * 1.5);
    p.y += span * 0.1 * u * sin(wave[0] - 2.2 - u * 2);
  }
  const e = pow(r, 1.55);
  const lag = wave[0] - r * wave[2] - (((form[0] - p.z) * 0.22) / span) * 5;
  p.y += wave[1] * (1 + 0.25 * way * turn[0]) * e * (sin(lag) + 0.16) + turn[3] * r * way * span * 0.18;
  const k = (form[0] - p.z) / form[1] - form[2];
  p.x += turn[0] * k * k * (1 - r);
  p.y += turn[1] * k * k * (1 - r);
  return p;
}
