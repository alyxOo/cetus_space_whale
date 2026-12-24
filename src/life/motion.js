// How the animals move: one shader function that bends the whole body, its twin in JavaScript for the points that others need
// (mouth, fin tips, blowholes), and the springs that drive both.
import { abs, atan2, clamp, cos, damp, ease, exp, hypot, lerp, max, min, PI, pow, sin, smoothstep, sqrt, v3 } from '../core/math.js';
import { now } from '../core/clock.js';

/** the style of each species. All lengths are parts of the body length, rates are radians a second
 * beat: slowest and fastest stroke. sweep: how far the tail goes. hold: how much of a wave the body holds. neck: how much the head joins in
 * bend: how far it curls into a turn. row: how much the side fins work. glide: 0 beats all the time, 1 rests long between strokes */
export const GAITS = {
  humpback: { beat: [1.7, 6.2], sweep: 0.078, hold: 3.3, neck: 0.045, bend: 1, row: 1, glide: 0.55, head: 0.1 },
  bluewhale: { beat: [1.1, 4.0], sweep: 0.066, hold: 2.9, neck: 0.03, bend: 0.62, row: 0.45, glide: 0.65, head: 0.05 },
  spermwhale: { beat: [1.3, 4.6], sweep: 0.078, hold: 2.7, neck: 0.03, bend: 0.72, row: 0.35, glide: 0.5, head: 0.04 },
  orca: { beat: [2.3, 8.4], sweep: 0.088, hold: 3.0, neck: 0.05, bend: 1.05, row: 0.6, glide: 0.45, head: 0.1 },
  dolphin: { beat: [3.4, 13], sweep: 0.098, hold: 3.1, neck: 0.065, bend: 1.3, row: 0.55, glide: 0.35, head: 0.16 },
  narwhal: { beat: [2.4, 8.6], sweep: 0.088, hold: 3.0, neck: 0.055, bend: 1.2, row: 0.6, glide: 0.4, head: 0.2 },
  whaleshark: { beat: [1.0, 3.8], sweep: 0.105, hold: 4.4, neck: 0.1, bend: 0.85, row: 0.2, glide: 0.12, head: 0.04 },
  hammerhead: { beat: [2.6, 9.0], sweep: 0.11, hold: 5.0, neck: 0.12, bend: 1.7, row: 0.22, glide: 0.08, head: 0.05 },
  manta: { beat: [1.5, 5.0], sweep: 0.3, hold: 1.5, neck: 0.04, bend: 0.5, row: 0, glide: 0.45, head: 0.05 },
};

const JOINT = 0.2; // the share of a side fin next to the body in which its joint lies

/** Moves a point p, its normal n and its tangent t of the mesh. Works in the animal's own space, in game units */
export const BEND = `attribute vec4 aI,aT;attribute vec2 aJ;
uniform vec4 uForm,uWave,uTurn,uFin[2],uJaw,uMelon,uHub;uniform vec3 uPouch;uniform vec2 uHead;uniform float uBlink,uKind,uCurl,uVoice,uUnit;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
// a manta: the wave runs out through the wings, the tips follow late
void flap(inout vec3 p,inout vec3 n,inout vec3 t){float part=aI.x,span=uHub.x,side=p.x<0.?-1.:1.,r=clamp(abs(p.x)/span,0.,1.);
  if(part>1.5&&part<2.5){float u=aI.z;p.x+=span*.12*u*u*(sin(uWave.x*.5-u*3.)+uTurn.x*1.5);p.y+=span*.10*u*sin(uWave.x-2.2-u*2.);}
  if(part>11.5){float u=aI.z,a=(1.-uCurl)*(.15+.75*u)*side*.5;vec3 o=vec3(side*.18*span,0.,uForm.x*.80);p-=o;p.y*=mix(.40,1.,uCurl);p.x*=mix(2.1,1.,uCurl);p.xz=rot(p.xz,a);n.xz=rot(n.xz,a);p.yz=rot(p.yz,uCurl*.45*u-.12);p+=o;}
  float e=pow(r,1.55),lag=uWave.x-r*uWave.z-(uForm.x-p.z)*.22/span*5.,A=uWave.y*(1.+.25*side*uTurn.x);
  float up=A*e*(sin(lag)+.16)+uTurn.w*r*side*span*.18,slope=A*(1.55*pow(max(r,1e-3),.55)*(sin(lag)+.16)-uWave.z*e*cos(lag))/span+uTurn.w*.18;
  float a=atan(slope)*side;p.x*=1.-.10*e*(1.-cos(a));p.y+=up;n.xy=rot(n.xy,a);t.xy=rot(t.xy,a);
  float k=(uForm.x-p.z)/uForm.y-uForm.z;p.y+=uTurn.y*k*k*(1.-r);p.x+=uTurn.x*k*k*(1.-r);}
void swim(inout vec3 p,inout vec3 n,inout vec3 t){float part=aI.x,side=aI.y,u=aI.z;
  if(part>8.5&&part<9.5)p.y-=(uv.x+9.)*uUnit*(1.-smoothstep(.02,.22,uJaw.x)); // teeth hide in the closed mouth
  if(uMelon.w>0.){vec3 d=p-uMelon.xyz;p+=n*uVoice*uMelon.w*.022*sin(uT*47.+d.z*9./uMelon.w)*exp(-dot(d,d)/(uMelon.w*uMelon.w));}
  if(aJ.x>0.){float a=uJaw.x*aJ.x;p.yz=rot(p.yz-uJaw.yz,a)+uJaw.yz;n.yz=rot(n.yz,a);t.yz=rot(t.yz,a);}
  if(aJ.y>0.){float k=(uPouch.x+uJaw.x*.30)*aJ.y,q=uVoice*aJ.y*(.05+.035*sin(uT*5.3));p.y-=(k+q)*uPouch.y;p.x*=1.+(k*.75+q*.6);n=normalize(n+vec3(0.,-.3*k,0.));}
  if(uJaw.w>0.&&aJ.x<=0.&&(part<.5||part>5.5)){float a=-uJaw.w*uJaw.x*smoothstep(uJaw.z,uForm.x,p.z);p.yz=rot(p.yz-uJaw.yz,a)+uJaw.yz;n.yz=rot(n.yz,a);t.yz=rot(t.yz,a);}
  if(part>3.5&&part<4.5&&uBlink>.01)p.y-=aI.w*uBlink*aI.z*uForm.w*.8;
  if(uKind>1.5){flap(p,n,t);return;}
  // a side fin turns in its joint, while its root stays on the skin of the body. j: how much a place joins in, dj: how fast that grows
  if(part>.5&&part<1.5){vec4 f=side>0.?uFin[0]:uFin[1];vec3 o=vec3(side*uHub.x,uHub.yz);p-=o;float x=clamp(u/${JOINT},0.,1.),j=x*x*(3.-2.*x),dj=6.*x*(1.-x)/${JOINT},h=.55+.45*u;
    float w=f.z*j*(.30+.70*u),a=side*(f.x*j*h+f.w*u*u),b=-side*f.y*j*h,e=a+side*atan(u*f.x*(dj*h+.45*j)+2.*f.w*u*u);
    n.x+=side*n.y*p.z*cos(w)*f.z*(dj*(.30+.70*u)+.70*j)/uHub.w;n=normalize(n);
    p.yz=rot(p.yz,w);n.yz=rot(n.yz,w);t.yz=rot(t.yz,w);p.xz=rot(p.xz,b);n.xz=rot(n.xz,b);t.xz=rot(t.xz,b);p.xy=rot(p.xy,a);n.xy=rot(n.xy,e);t.xy=rot(t.xy,e);p+=o;}
  float L=uForm.y,A=uWave.y,ph=uWave.x;
  if(part>1.5&&part<2.5){float q=A*.24*u*u*cos(ph-uWave.z-.6);if(uKind<.5){p.y-=q;n.x+=2.*q*n.y*p.x/(p.x*p.x+1e-6);}else{p.x-=q;n.y+=2.*q*n.x*p.y/(p.y*p.y+1e-6);}n=normalize(n);} // the tips arrive late
  if(part>2.5&&part<3.5)p.x-=uTurn.x*.05*u*u+uTurn.w*u*u*L*.02;
  {float g=clamp((p.z-(uForm.x-L*.30))/(L*.30),0.,1.);g=g*g*(3.-2.*g);vec2 a=uHead*g;vec2 o=vec2(0.,uForm.x-L*.24);
    p.xz=rot(p.xz-o,-a.x)+o;n.xz=rot(n.xz,-a.x);t.xz=rot(t.xz,-a.x);p.yz=rot(p.yz-o,-a.y)+o;n.yz=rot(n.yz,-a.y);t.yz=rot(t.yz,-a.y);}
  float s=(uForm.x-p.z)/L,k=s-uForm.z,w=ph-s*uWave.z,e=uWave.w+(1.-uWave.w)*s*s,r=-uTurn.z*k;p.xy=rot(p.xy,r);n.xy=rot(n.xy,r);t.xy=rot(t.xy,r);
  float wave=A*e*sin(w),dwave=A*(2.*(1.-uWave.w)*s*sin(w)-uWave.z*e*cos(w));
  vec2 c=vec2(uTurn.x,uTurn.y)*k*k,d=2.*vec2(uTurn.x,uTurn.y)*k;if(uKind<.5){c.y+=wave;d.y+=dwave;}else{c.x+=wave;d.x+=dwave;}
  float a=atan(d.y,L),b=atan(d.x,L),ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
  vec3 R=vec3(cb,0.,sb),H=vec3(0.,ca,sa),F=vec3(-sb,-sa,ca*cb);
  p=vec3(c,p.z)+R*p.x+H*p.y;n=normalize(R*n.x+H*n.y+F*n.z);t=normalize(R*t.x+H*t.y+F*t.z);}
`;

/** the uniforms that BEND reads. made: what buildAnimal() returned */
export function createPose(made, species) {
  const gait = GAITS[species];
  const length = made.tube;
  const kind = species === 'manta' ? 2 : made.form.fish ? 1 : 0;
  return {
    uKind: { value: kind },
    uUnit: { value: made.scale },
    uForm: { value: [made.nose, length, 0.36, made.eyes[0].size] },
    uWave: { value: [0, gait.sweep * length, gait.hold, gait.neck] },
    uTurn: { value: [0, 0, 0, 0] }, // curl to the side, curl up or down, twist, sideways push on the back fin (manta: dihedral)
    uHead: { value: [0, 0] },
    uFin: { value: [0, 0, 0, 0, 0, 0, 0, 0] }, // left and right: raised, swept back, turned about its length, bent toward the tip
    uHub: { value: kind === 2 ? [made.girth, 0, 0, 1] : [made.hub.x, made.hub.y, made.hub.z, made.fins[0].x - made.hub.x] }, // the joint, and how far the fin reaches
    uJaw: { value: [0, made.hinge.y, made.hinge.z, made.snoutLift] },
    uPouch: { value: [0, made.pouch, 0] },
    uMelon: { value: made.melon ? [...made.melon.at.toArray(), made.melon.size] : [0, 0, 0, 0] },
    uBlink: { value: 0 },
    uCurl: { value: 0 },
    uVoice: { value: 0 },
  };
}

const turn = (x, y, a) => [cos(a) * x - sin(a) * y, sin(a) * x + cos(a) * y];

/** BEND for one point on the processor side. part: 'body', 'fin' or 'tail', side: 1 left, -1 right, u: root to tip */
export function bendPoint(pose, point, part, side, u, out = v3()) {
  let { x, y, z } = point;
  const [phase, sweep, hold, neck] = pose.uWave.value;
  const [curlX, curlY, twist, push] = pose.uTurn.value;
  const [nose, length, centre] = pose.uForm.value;
  const kind = pose.uKind.value;
  if (kind > 1.5) {
    const span = pose.uHub.value[0];
    const r = clamp(abs(x) / span);
    const way = x < 0 ? -1 : 1;
    if (part === 'tail') {
      x += span * 0.12 * u * u * (sin(phase * 0.5 - u * 3) + curlX * 1.5);
      y += span * 0.1 * u * sin(phase - 2.2 - u * 2);
    }
    const e = pow(r, 1.55);
    const lag = phase - r * hold - (((nose - z) * 0.22) / span) * 5;
    y += sweep * (1 + 0.25 * way * curlX) * e * (sin(lag) + 0.16) + push * r * way * span * 0.18;
    const k = (nose - z) / length - centre;
    return out.set(x + curlX * k * k * (1 - r), y + curlY * k * k * (1 - r), z);
  }
  if (part === 'fin') {
    const f = pose.uFin.value;
    const o = side > 0 ? 0 : 4;
    const [hx, hy, hz] = pose.uHub.value;
    const joins = smoothstep(0, JOINT, u);
    const reach = joins * (0.55 + 0.45 * u);
    x -= side * hx;
    y -= hy;
    z -= hz;
    [y, z] = turn(y, z, f[o + 2] * joins * (0.3 + 0.7 * u));
    [x, z] = turn(x, z, -side * f[o + 1] * reach);
    [x, y] = turn(x, y, side * (f[o] * reach + f[o + 3] * u * u));
    x += side * hx;
    y += hy;
    z += hz;
  }
  if (part === 'tail') {
    const flex = sweep * 0.24 * u * u * cos(phase - hold - 0.6);
    if (kind < 0.5) y -= flex;
    else x -= flex;
  }
  const soft = smoothstep(nose - length * 0.3, nose, z);
  const pivot = nose - length * 0.24;
  [x, z] = turn(x, z - pivot, -pose.uHead.value[0] * soft);
  [y, z] = turn(y, z, -pose.uHead.value[1] * soft);
  z += pivot;
  const s = (nose - z) / length;
  const k = s - centre;
  [x, y] = turn(x, y, -twist * k);
  const w = phase - s * hold;
  const e = neck + (1 - neck) * s * s;
  const wave = sweep * e * sin(w);
  const slope = sweep * (2 * (1 - neck) * s * sin(w) - hold * e * cos(w));
  let cx = curlX * k * k;
  let cy = curlY * k * k;
  let dx = 2 * curlX * k;
  let dy = 2 * curlY * k;
  if (kind < 0.5) {
    cy += wave;
    dy += slope;
  } else {
    cx += wave;
    dx += slope;
  }
  const a = atan2(dy, length);
  const b = atan2(dx, length);
  return out.set(cx + x * cos(b), cy + y * cos(a), z + x * sin(b) + y * sin(a));
}

const STEP = 1 / 60;
/** Drives the pose. Everything hangs on soft springs, so tips always arrive a little late. grown: how large it is compared with an adult */
export function createMotion(pose, species, grown, seed) {
  const gait = GAITS[species];
  const size = pose.uForm.value[1] / 12.6; // turns and curls are drawn for the humpback and scaled
  const brisk = min(1.7, 1 / sqrt(grown)); // the young beat faster
  const fins = [0, 1].map(() => ({ raise: -0.2, sweep: 0.2, twist: 0, vRaise: 0, vSweep: 0, vTwist: 0 }));
  const fish = pose.uKind.value > 0.5;
  const manta = pose.uKind.value > 1.5;
  let rowing = (seed % 97) * 0.7;
  let lazy = 0; // 0 beating, 1 gliding
  let head = 0;
  let nod = 0;
  pose.uWave.value[0] = (seed % 89) * 0.9;

  const advance = (animal, dt, { yaw, lift, fast, effort }) => {
    // rolling over about its own axis
    const left = animal.turnedGoal - animal.turned;
    animal.turnedSpeed = damp(animal.turnedSpeed, clamp(left * 2.3, -2.2, 2.2), 4.2, dt);
    animal.turned += animal.turnedSpeed * dt;
    // what is a turn for the eye is an arch for a body that lies on its side
    const lying = animal.lean + animal.turned;
    const side = yaw * cos(lying) + lift * sin(lying);
    const arch = lift * cos(lying) - yaw * sin(lying);
    const steer = clamp(-yaw / 1.1, -1, 1);
    const noseUp = clamp(arch / 1.1, -1, 1);
    const toss = clamp(left / 1.1, -1, 1);
    const onBack = 0.5 - 0.5 * cos(animal.turned);
    const voice = pose.uVoice.value;
    const push = clamp(effort);
    const brake = clamp(-effort * 1.4 - 0.12);

    /* spine */
    const bend = 5 * size * gait.bend;
    const t = pose.uTurn.value;
    t[0] = damp(t[0], side * bend, 4, dt);
    t[1] = damp(t[1], arch * bend * (fish && !manta ? 0.45 : 1), 4, dt);
    t[2] = damp(t[2], animal.turnedSpeed * 0.42 + steer * 0.2, 6, dt);
    t[3] = damp(t[3], manta ? clamp(-steer * 0.8 - toss * 1.4, -1.6, 1.6) : clamp(animal.turnedSpeed * 0.5 + side * 0.7, -1.4, 1.4), 5, dt);

    /* tail: strokes in bouts, with rests between them when there is no hurry */
    const rest = ease(0.5 + 0.9 * sin(now() * (0.36 / max(0.5, size ** 0.35)) + seed)) * gait.glide * (1 - fast) * (1 - push);
    lazy = damp(lazy, rest, 1.4, dt);
    const w = pose.uWave.value;
    const [slow, quick] = gait.beat;
    w[0] += dt * brisk * lerp(slow, quick, pow(clamp(fast * 0.8 + push * 0.35), 0.8)) * (1 - 0.72 * lazy) * (1 - 0.35 * brake);
    const wanted =
      gait.sweep *
      pose.uForm.value[1] *
      lerp(0.92, 1.45, clamp(fast * 0.7 + push * 0.6)) *
      (1 - 0.8 * lazy) *
      (1 - 0.5 * brake) *
      (1 - 0.3 * voice);
    w[1] = damp(w[1], wanted, 2, dt);

    /* head: looks where it goes, and at what it is interested in */
    head = damp(head, clamp(yaw * 0.12, -0.12, 0.12) + animal.gaze.yaw * gait.head, 3, dt);
    nod = damp(nod, clamp(arch * 0.05, -0.08, 0.08) + animal.gaze.pitch * gait.head, 3, dt);
    pose.uHead.value[0] = head;
    pose.uHead.value[1] = nod;

    /* side fins: row, push off, lean into turns, trim the nose, brake, throw the body over */
    const row = gait.row;
    const stiff = fish ? 1 : 0;
    const calm = ease(0.5 + 0.8 * sin(now() * 0.43 + seed * 9));
    const swing = lerp((0.1 + 0.4 * calm * (1 - fast)) * (1 - brake), 0.85, push) * (1 - 0.4 * voice) * row;
    rowing += dt * (1.65 + 2.7 * push - 0.5 * voice) * (0.75 + 0.25 / max(0.3, size));
    fins.forEach((j, i) => {
      const hand = i ? -1 : 1;
      const h = rowing + i * onBack * 2.4; // on its back it waves them in turn
      const raise = clamp(
        (stiff ? 0.02 : -0.12) -
          0.26 * fast * (1 - 0.7 * stiff) +
          0.12 * voice -
          0.2 * onBack +
          swing * sin(h) +
          hand * (0.52 * steer + 0.95 * toss) +
          0.28 * noseUp,
        -1.15,
        1.1,
      );
      const swept =
        (stiff ? 0 : 0.12) +
        (stiff ? 0.12 : 0.7) * fast * (1 - push) -
        0.2 * voice -
        (stiff ? 0.15 : 0.45) * brake +
        0.24 * swing * sin(h + 0.5);
      const twist = -swing * cos(h) - 0.62 * noseUp - 0.75 * brake - hand * 0.55 * toss;
      j.vRaise += ((raise - j.raise) * 62 - j.vRaise * 12.4) * dt;
      j.raise += j.vRaise * dt;
      j.vSweep += ((swept - j.sweep) * 40 - j.vSweep * 11) * dt;
      j.sweep += j.vSweep * dt;
      j.vTwist += ((twist - j.twist) * 70 - j.vTwist * 14) * dt;
      j.twist += j.vTwist * dt;
      const f = pose.uFin.value;
      f[i * 4] = j.raise;
      f[i * 4 + 1] = j.sweep;
      f[i * 4 + 2] = j.twist;
      f[i * 4 + 3] = clamp(-j.vRaise * 0.12, -0.5, 0.5) * (1 - 0.6 * stiff);
    });
  };
  return (animal, dt, how) => {
    // small even steps, so a slow machine sees the same movement
    let time = min(dt, 0.25);
    while (time > 1e-5) {
      const part = min(time, STEP);
      advance(animal, part, how);
      time -= part;
    }
  };
}

const RANGE = 0.62; // how far an eye can turn
/** Eyes: they follow something, the nearer one leads, and now and then they blink */
export function createEyes(random) {
  const eyes = [0, 1].map(() => ({ ahead: 0, up: 0 }));
  let blinkIn = random.span(1, 6);
  let blink = 0;
  let wander = 0;
  let restAhead = 0.1;
  let restUp = 0;
  /** target: where to look, in the animal's own space, or null. Returns blink 0..1 and writes to gaze (vec4: left ahead, left up, right ahead, right up) */
  return (dt, target, gaze, interest) => {
    wander -= dt;
    if (wander < 0) {
      // with nothing to see the eyes drift
      wander = random.span(1.2, 4.5);
      restAhead = random.span(-0.12, 0.4);
      restUp = random.span(-0.2, 0.2);
    }
    let yaw = 0;
    let pitch = 0;
    eyes.forEach((eye, i) => {
      const hand = i ? -1 : 1;
      let ahead = restAhead;
      let up = restUp;
      if (target) {
        const out = target.x * hand;
        const flat = hypot(out, target.z) || 1;
        const angle = atan2(target.z, out); // 0 straight out to the side, + ahead
        const height = atan2(target.y, flat);
        const seen = exp(-(max(0, abs(angle) - 1.25) ** 2) * 5); // the eye on the far side cannot see it
        ahead = lerp(restAhead, clamp(angle, -RANGE, RANGE), seen);
        up = lerp(restUp, clamp(height, -RANGE * 0.8, RANGE * 0.8), seen);
      }
      eye.ahead = damp(eye.ahead, ahead, 9, dt);
      eye.up = damp(eye.up, up, 9, dt);
      gaze[i * 2] = eye.ahead;
      gaze[i * 2 + 1] = eye.up;
    });
    if (target) {
      const flat = hypot(target.x, target.z) || 1;
      yaw = clamp(atan2(target.x, max(target.z, flat * 0.2)), -1, 1);
      pitch = clamp(atan2(target.y, flat), -0.8, 0.8);
    }
    interest.yaw = yaw;
    interest.pitch = pitch;
    blinkIn -= dt;
    if (blinkIn < -0.26) blinkIn = random.span(2.5, 9);
    blink = blinkIn < 0 ? sin(clamp(-blinkIn / 0.26) * PI) : 0;
    return blink;
  };
}
