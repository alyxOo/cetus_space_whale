// The single animals of the food. The rules in krill.js count in portions, and here each portion is a few animals with a place, a way and a will of their
// own: a dozen krill for a whale, one fish for a dolphin. They live in one of three groups.
//   wild     out in the water, loosely around the place of their portion
//   ball     gathered before the nose of a singer, each on its own circle
//   stream   on their way into a mouth, each on its own path, until they are deep in the throat
// Ball and stream live in the space of the hunter: he is fast, and they have to swim along with him whatever he does.
import * as THREE from 'three';
import { createCrowd, look, moveOver, part, PLACE, show, STRIDE, swimOn } from '../core/crowd.js';
import { clamp, cos, damp, exp, max, min, PI, pow, round, sin, sqrt, TAU, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { add, createMaterial } from '../render/material.js';
import { byTier } from '../render/stage.js';
import { PREY } from './prey.js';

/**
 * For a hunter as large as a humpback. Exponents say how a number changes with the size of the hunter.
 * size, grows    length in units
 * many, fewer    animals in a portion
 * loose          how far they stray from the middle of it, in units
 * tour           a school swims round and round together, on a circle of this share of its swarm
 * room           free way to a neighbour in the ball, in body lengths
 * the way        seconds until the closest and the farthest ones reach the lips, and from there down the throat
 * law            share of the way it goes evenly, and how sharply the rest speeds up: water into a drain, or a jerk
 * swirl          how far the stream turns on its way, in radians. wiggle: how much it fights
 * facing         1: goes in head first, -1: tail first, because it wanted to get away
 * the rest       see HABITS in life/school.js
 */
const LIVES = {
  krill: {
    ...{ size: 0.29, grows: 0.35, many: 16, fewer: 0.75, loose: 3.2, tour: 0, room: 1.5, wide: 0.17, high: 0.3 },
    ...{ speed: 0.8, dash: 3, turn: 7, beat: 1.6, drag: 3, sight: 2, together: 0, beside: 1, before: 1.4 },
    ...{ least: 0.34, most: 1.15, inside: 0.24, law: [0.3, 2.6], swirl: 1.3, wiggle: 0, facing: 1, push: [0.1, 0.2], glide: [0.5, 1.8] },
  },
  fish: {
    ...{ size: 0.35, grows: 0.1, many: 7, fewer: 1.15, loose: 2.4, tour: 0.2, room: 1.6, wide: 0.16, high: 0.18 },
    ...{ speed: 3, dash: 12, turn: 6, beat: 2.6, drag: 1.8, sight: 2.4, together: 0.5, beside: 1.2, before: 1.9 },
    ...{ least: 0.16, most: 0.32, inside: 0.1, law: [0.75, 2], swirl: 0.2, wiggle: 0.16, facing: -1, push: [0.2, 0.5], glide: [0.4, 1.6] },
  },
  squid: {
    ...{ size: 0.36, grows: 0.15, many: 4, fewer: 1, loose: 2.6, tour: 0.15, room: 1.7, wide: 0.23, high: 0.12 },
    ...{ speed: 2, dash: 9, turn: 4, beat: 0.8, drag: 1.6, pulses: true, sight: 2.6, together: 0.2, beside: 1.5, before: 2.2 },
    ...{ least: 0.2, most: 0.4, inside: 0.14, law: [0.04, 4], swirl: 0.5, wiggle: 0, facing: 1, push: [0.4, 0.9], glide: [0.4, 1.2] },
  },
};
const STEP = 1 / 30;

const VERTEX = `${PLACE}attribute float aE;uniform float uPrey,uLong,uBack,uBeats;centroid varying vec3 vW,vN;varying vec4 vK;
void main(){vec3 X,Y,F;float turn;vec3 r=place(0.,X,Y,F,turn);float seed=fract(aP.w)/.99,k=aH.w+uLate*uBeats*(.3+.8*aM.w),b=.5-position.z;if(uBack>.5){F=-F;X=-X;}
  vec3 p=position,n=normal;
  if(uPrey<.5){p.y+=sin(k-p.z*3.6)*.035;if(aE>.58&&aE<.70)p.z+=sin(k*2.+position.z*11.)*.08*smoothstep(.60,.69,aE);}
  else if(uPrey<1.5)p.x+=sin(k-b*5.)*.085*smoothstep(.1,1.,b)*aM.w;
  else{float puff=.5+.5*sin(k);p.xy*=1.+.16*puff*step(p.z,.2);if(aE>.58)p.xy*=1.+.6*puff*smoothstep(.2,.65,p.z);}
  p.x+=clamp(turn*.04,-.2,.2)*b*b*(uBack>.5?-1.:1.);
  float far=length(r);r+=(X*p.x+Y*p.y+F*p.z)*uLong*(.8+.4*seed)*aT.w;vW=cameraPosition+r;vN=X*n.x+Y*n.y+F*n.z;
  // the smaller they are in the picture, the more they are only a light
  vK=vec4(aE,seed,position.y,1.-smoothstep(.006,.034,uLong/far));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);}`;

/** colours: shader code with the function tint(), shared with the lights in krill.js */
export function createSingles(parent, colours) {
  const most = byTier(1000, 2600, 4000);
  const shapes = {};
  const shapeOf = (kind) => (shapes[kind] ??= [PREY[kind](true), PREY[kind](false)]);

  /** one group: its animals, the portion that each belongs to, and what draws them */
  function createGroup() {
    const uniforms = {
      uFrom: { value: v3() },
      uAxes: { value: new THREE.Matrix3() },
      uUp: { value: v3(0, 1, 0) },
      uLean: { value: 0.12 },
      uLate: { value: 0 },
      uPrey: { value: 0 },
      uLong: { value: 0.26 },
      uBack: { value: 0 },
      uBeats: { value: 1 },
    };
    const material = createMaterial({
      side: THREE.DoubleSide,
      uniforms,
      vs: VERTEX,
      fs: `${colours}uniform float uPrey;centroid varying vec3 vW,vN;varying vec4 vK;void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW);if(dot(n,V)<0.)n=-n;
          float nv=clamp(dot(n,V),0.,1.),rim=pow(1.-nv,2.2),nl=clamp(dot(n,L),0.,1.);vec3 t=tint(vK.y),c;
          if(vK.x>.9)c=vec3(.004)+vec3(.9)*pow(clamp(dot(reflect(-V,n),normalize(vec3(.2,.9,.3))),0.,1.),40.);
          else if(vK.x>.5)c=t*.55+SUNLIGHT*.03;
          else if(uPrey<.5){float gut=exp(-pow((vK.x-.13)/.075,2.)),ring=vK.x<.17?1.:mix(.42,1.,smoothstep(.0,.35,fract(vK.x*26.)));t*=ring;
            c=t*(.07+.62*rim)+mix(t,vec3(1.,.42,.22),.45)*gut*.34*nv+ambient(n,L)*.35*(.4+t)+SUNLIGHT*(nl*.06+shine(n,V,L,.28)*.5);}
          else if(uPrey<1.5){vec3 skin=mix(vec3(.62,.70,.80),vec3(.03,.07,.12),smoothstep(-.015,.07,vK.z));c=skin*(ambient(n,L)*1.2+SUNLIGHT*nl*.4)+SUNLIGHT*shine(n,V,L,.22)*.9+t*(rim*.35+.5*exp(-pow(vK.z/.014,2.)));}
          else c=mix(vec3(.5,.10,.12),t,.4)*(.16+.55*rim)+t*pow(max(0.,sin(vK.x*90.+uT*4.)),12.)*.5+SUNLIGHT*(nl*.05+shine(n,V,L,.3)*.5);
          SOLID(c+tint(vK.y)*vK.w*(uPrey<.5?.62:.22));}`,
    });
    const lists = [byTier(40, 90, 160), most].map((room) => {
      const g = new THREE.InstancedBufferGeometry();
      const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(room * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
      ['aP', 'aM', 'aH', 'aT'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
      g.instanceCount = 0;
      return { g, buffer, mesh: add(new THREE.Mesh(g, material), 0, parent) };
    });
    const crowd = createCrowd(most);
    crowd.n = 0;
    return { crowd, of: new Int32Array(most), uniforms, material, lists, reach: 9 };
  }
  const wild = createGroup();
  const ball = createGroup();
  const stream = createGroup();
  const groups = [wild, ball, stream];
  const rushing = new Uint8Array(most); // still far from the ball
  const lens = v3();
  for (const { lists, uniforms } of groups)
    for (const { mesh } of lists)
      mesh.onBeforeRender = (renderer, scene, camera) => {
        lens.setFromMatrixPosition(camera.matrixWorld);
        if (uniforms === wild.uniforms || !owner) return void uniforms.uFrom.value.copy(origin).sub(lens);
        const { right: r, up: u, forward: f, mouth } = owner;
        uniforms.uFrom.value.copy(mouth).sub(lens);
        uniforms.uAxes.value.set(-r.x, u.x, f.x, -r.y, u.y, f.y, -r.z, u.z, f.z);
      };
  // the paths of the stream: where each began and how fast it was, the point its way bends round, its place between the lips, and its times
  const path = Object.fromEntries(
    ['x', 'y', 'z', 'vx', 'vy', 'vz', 'bend', 'aside', 'across', 'up', 'swirl', 'age', 'span'].map((name) => [
      name,
      new Float32Array(most),
    ]),
  );

  let life = LIVES.krill;
  let habit = { ...life };
  let many = 14;
  let loose = 2;
  let late = 0; // seconds since the last step
  let looked = false;
  let owner = null; // the hunter whose space ball and stream live in
  const origin = v3(); // the base of the wild ones
  let ballSize = 1;
  const middle = v3(); // of the ball, in the space of the hunter
  // the space of the hunter, seen from the base of all places: left, up, ahead, and his mouth
  const L = v3();
  const U = v3();
  const F = v3();
  const M = v3();
  const a = v3();
  const b = v3();
  const normal = v3();
  const sideways = v3();
  const inward = (out, x, y, z) => out.set(x * L.x + y * L.y + z * L.z, x * U.x + y * U.y + z * U.z, x * F.x + y * F.y + z * F.z);
  const outward = (out, x, y, z) => out.set(x * L.x + y * U.x + z * F.x, x * L.y + y * U.y + z * F.y, x * L.z + y * U.z + z * F.z);

  /* ---------- coming, going, changing over ---------- */
  function leave(group, i) {
    const last = --group.crowd.n;
    if (i !== last) {
      moveOver(group.crowd, last, group.crowd, i);
      group.of[i] = group.of[last];
      if (group === stream) for (const name in path) path[name][i] = path[name][last];
    }
  }
  /** moves an animal over, into the space the other group lives in. Returns its new number, or -1 if there is no room */
  function change(from, i, to) {
    const { crowd } = to;
    if (crowd.n >= most) {
      leave(from, i);
      return -1;
    }
    const j = crowd.n++;
    moveOver(from.crowd, i, crowd, j);
    to.of[j] = from.of[i];
    leave(from, i);
    const into = from === wild ? inward : to === wild ? outward : null;
    if (into) {
      const origin = from === wild ? M : null;
      into(a, crowd.x[j] - (origin?.x ?? 0), crowd.y[j] - (origin?.y ?? 0), crowd.z[j] - (origin?.z ?? 0));
      if (!origin) a.add(M);
      [crowd.x[j], crowd.y[j], crowd.z[j]] = [a.x, a.y, a.z];
      into(a, crowd.hx[j], crowd.hy[j], crowd.hz[j]);
      [crowd.hx[j], crowd.hy[j], crowd.hz[j]] = [a.x, a.y, a.z];
      into(a, crowd.mx[j], crowd.my[j], crowd.mz[j]);
      [crowd.mx[j], crowd.my[j], crowd.mz[j]] = [a.x, a.y, a.z];
    }
    for (const name of ['tx', 'ty', 'tz', 'sx', 'sy', 'sz', 'fx', 'fy', 'fz', 'fear']) crowd[name][j] = 0;
    return j;
  }
  /** puts the animals of a portion into the water around its place, seen from the base. They begin small and grow. called: they go on to the ball */
  function dress(k, x, y, z, called) {
    const { crowd, of } = wild;
    if (crowd.n + many > most || (called && ball.crowd.n + many > most)) return false;
    for (let m = 0; m < many; m++) {
      const i = crowd.n++;
      of[i] = k;
      chance.ball(a);
      crowd.seed[i] = chance();
      crowd.size[i] = habit.size * (0.8 + 0.4 * crowd.seed[i]);
      [crowd.ax[i], crowd.ay[i], crowd.az[i]] = [a.x, a.y, a.z];
      crowd.x[i] = x + a.x * loose;
      crowd.y[i] = y + a.y * loose;
      crowd.z[i] = z + a.z * loose;
      chance
        .ball(a)
        .setY(a.y * 0.3)
        .normalize();
      [crowd.hx[i], crowd.hy[i], crowd.hz[i]] = [a.x, a.y, a.z];
      for (const name of ['tx', 'ty', 'tz', 'mx', 'my', 'mz', 'sx', 'sy', 'sz', 'fx', 'fy', 'fz', 'fear', 'speed', 'extra'])
        crowd[name][i] = 0;
      crowd.pace[i] = chance.span(0.8, 1.2);
      crowd.push[i] = 0.5;
      crowd.left[i] = chance();
      crowd.beat[i] = chance() * TAU;
      crowd.stroke[i] = 0.5;
    }
    return true;
  }

  /* ---------- out in the water ---------- */
  const span = ([from, to]) => chance.span(from, to);
  function roam(food, dt) {
    const { crowd, of } = wild;
    const { n, x, y, z, hx, hy, hz, wx, wy, wz, want, ax, ay, az, left, push, extra } = crowd;
    const hops = life === LIVES.krill;
    const usual = habit.speed;
    const fresh = dt * 1.5;
    for (let i = 0; i < n; i++) {
      const k = of[i];
      extra[i] = min(1, extra[i] + fresh);
      if ((left[i] -= dt) < 0) {
        // a hop to another spot near its portion, and then it drifts. Fish and squid only shift a little
        const off = push[i] <= 1;
        push[i] = off ? (hops ? 3 : 1.25) : hops ? 0.12 : 0.85;
        left[i] = span(off ? life.push : life.glide);
        if (off) {
          chance.ball(a);
          [ax[i], ay[i], az[i]] = [a.x, a.y, a.z];
        }
      }
      if (k < 0) {
        // it got away. It belongs to nobody any more and swims off
        [wx[i], wy[i], wz[i], want[i]] = [hx[i], hy[i], hz[i], usual * 2];
        continue;
      }
      const gx = food.x[k] + ax[i] * loose - x[i];
      const gy = food.y[k] + ay[i] * loose - y[i];
      const gz = food.z[k] + az[i] * loose - z[i];
      const g = sqrt(gx * gx + gy * gy + gz * gz) + 1e-4;
      if (hops && g < loose * 3) {
        wx[i] = gx / g;
        wy[i] = gy / g;
        wz[i] = gz / g;
        want[i] = usual;
        continue;
      }
      // it goes where its portion goes
      wx[i] = food.vx[k] + gx * 0.9;
      wy[i] = food.vy[k] + gy * 0.9;
      wz[i] = food.vz[k] + gz * 0.9;
      const v = sqrt(wx[i] * wx[i] + wy[i] * wy[i] + wz[i] * wz[i]) + 1e-5;
      want[i] = max(v, usual * 0.4) / max(0.5, push[i]);
      wx[i] /= v;
      wy[i] /= v;
      wz[i] /= v;
    }
  }

  /** nobody swims through the hunter, and what can flee tries to get away from his mouth */
  function mind(hunter) {
    const { crowd } = wild;
    const { n, x, y, z, fx, fy, fz, fear, seed } = crowd;
    const { size } = hunter;
    const flees = life !== LIVES.krill;
    const wide = 1.55 * size + 0.5 * habit.size;
    const far = (flees ? 13 : 12.5) * size;
    for (let i = 0; i < n; i++) {
      const rx = x[i] - M.x;
      const ry = y[i] - M.y;
      const rz = z[i] - M.z;
      const d2 = rx * rx + ry * ry + rz * rz;
      if (d2 > far * far) continue;
      const s = rx * F.x + ry * F.y + rz * F.z;
      let qx = rx - F.x * s;
      let qy = ry - F.y * s;
      let qz = rz - F.z * s;
      const d = sqrt(qx * qx + qy * qy + qz * qz) + 1e-4;
      qx /= d;
      qy /= d;
      qz /= d;
      if (s < -0.6 * size && d < wide) {
        // his body pushes the water aside, and what swims in it
        const push = (wide - d) * 0.3;
        x[i] += qx * push;
        y[i] += qy * push;
        z[i] += qz * push;
      }
      if (!flees) continue;
      const k = clamp(1 - sqrt(d2) / (far * (0.7 + 0.3 * seed[i])));
      [fx[i], fy[i], fz[i]] = [(qx * 1.8 + F.x * 0.7) * k, (qy * 1.4 + F.y * 0.7) * k, (qz * 1.8 + F.z * 0.7) * k];
      fear[i] = max(fear[i], k);
    }
  }

  /* ---------- the ball before the nose ---------- */
  /** Everybody goes to its own circle and swims round and round on it. Who has far to go rushes there first, and only slowly falls in with the hunter */
  function circle(hunter, dt) {
    const { crowd } = ball;
    const { n, x, y, z, hx, hy, hz, fx, fy, fz, wx, wy, wz, want, speed, push, ax, ay, az, left, extra } = crowd;
    ballSize = damp(ballSize, 1.1 * habit.size * life.room * pow((n * 3) / (4 * PI * 0.8), 1 / 3) + 0.4 * habit.size, 2, dt);
    // a large ball has its middle farther ahead, or the nose would be in it
    middle.copy(hunter.point).setLength(max(hunter.point.length(), ballSize + 1.2 * hunter.size));
    const usual = habit.speed * (life === LIVES.krill ? 2.6 : 1);
    for (let i = 0; i < n; i++) {
      extra[i] = min(1, extra[i] + dt * 1.5);
      left[i] += dt; // here: how long it has been called
      const rx = x[i] - middle.x;
      const ry = y[i] - middle.y;
      const rz = z[i] - middle.z;
      const rho = sqrt(rx * rx + rz * rz) + 1e-3;
      const ux = rx / rho;
      const uz = rz / rho;
      const ring = ax[i] * ballSize * (1 + 0.08 * sin(left[i] * 0.7 + az[i]));
      const level = ay[i] * ballSize * 0.85;
      const out = ring - rho;
      const up = level - ry;
      const far = sqrt(out * out + up * up);
      push[i] = 1;
      rushing[i] = far > ballSize * 0.6 + 4 * habit.size ? 1 : 0;
      if (rushing[i]) {
        [wx[i], wy[i], wz[i], want[i], speed[i]] = [hx[i], hy[i], hz[i], 0, 0];
        // how far it still has to go
        [fx[i], fy[i], fz[i]] = [ux * out, up, uz * out];
        continue;
      }
      const slope = 1.6 / ballSize;
      const aside = clamp(out * slope, -1.2, 1.2) - usual / (rho * 6);
      wx[i] = -uz + ux * aside;
      wy[i] = clamp(up * slope, -0.8, 0.8);
      wz[i] = ux + uz * aside;
      want[i] = usual * (1 + far * slope);
    }
  }

  /** those that still have a long way to the ball. At first they stay behind, soon they keep up with the hunter whatever he does */
  function rush(hunter, dt) {
    const { crowd } = ball;
    const { n, x, y, z, hx, hy, hz, mx, my, mz, fx, fy, fz, left } = crowd;
    inward(b, hunter.velocity.x, hunter.velocity.y, hunter.velocity.z);
    const turn = min(1, dt * 7);
    for (let i = 0; i < n; i++) {
      if (!rushing[i]) continue;
      const k = (1 - exp(-dt * min(3.2, 0.7 + left[i] * 1.4))) / dt;
      const behind = 1 - min(1, left[i] * 0.8);
      const vx = (mx[i] = fx[i] * k - b.x * behind);
      const vy = (my[i] = fy[i] * k - b.y * behind);
      const vz = (mz[i] = fz[i] * k - b.z * behind);
      x[i] += vx * dt;
      y[i] += vy * dt;
      z[i] += vz * dt;
      fx[i] = fy[i] = fz[i] = 0;
      const v = turn / sqrt(vx * vx + vy * vy + vz * vz + 1e-9);
      a.set(hx[i] * (1 - turn) + vx * v, hy[i] * (1 - turn) + vy * v, hz[i] * (1 - turn) + vz * v).normalize();
      [hx[i], hy[i], hz[i]] = [a.x, a.y, a.z];
    }
  }

  /* ---------- into the mouth ---------- */
  /** an animal has just been caught by the flow. seconds: until its portion reaches the lips */
  function enter(i, seconds) {
    const { crowd } = stream;
    const p = path;
    [p.x[i], p.y[i], p.z[i]] = [crowd.x[i], crowd.y[i], crowd.z[i]];
    [p.vx[i], p.vy[i], p.vz[i]] = [crowd.mx[i], crowd.my[i], crowd.mz[i]];
    p.bend[i] = chance.span(0.3, 0.62);
    p.aside[i] = chance.span(-0.5, 0.5);
    [p.across[i], p.up[i]] = [chance.span(-0.7, 0.7), chance.span(-0.75, 0.75)];
    p.swirl[i] = life.swirl * chance.span(0.5, 1.5);
    p.age[i] = 0;
    // each one a little earlier or later than its portion
    p.span[i] = max(life.least * 0.8, seconds * chance.span(0.85, 1.22));
    // a squid swims with its mantle first, but goes in with its arms first
    if (life.pulses) [crowd.hx[i], crowd.hy[i], crowd.hz[i]] = [-crowd.hx[i], -crowd.hy[i], -crowd.hz[i]];
    crowd.stroke[i] = 1.3;
    crowd.extra[i] = max(0.5, crowd.extra[i]);
  }
  /** Everybody on its way: slowly at first, on a bend that ends between the lips, faster and faster, and then down into the throat */
  function flow(hunter, dt) {
    const { crowd } = stream;
    const { x, y, z, hx, hy, hz, beat, extra } = crowd;
    const p = path;
    const { gate, throat } = hunter;
    // the way they come in, seen from inside. Straight from ahead, unless the mouth lies under the head
    normal
      .subVectors(gate, throat)
      .normalize()
      .addScaledVector(b.set(0, 0, 1), 1.4 * hunter.ahead)
      .normalize();
    sideways.set(0, 1, 0).cross(normal).normalize();
    b.crossVectors(normal, sideways); // up between the lips
    const [even, sharp] = life.law;
    const wide = hunter.wide * 0.5;
    const beats = habit.beat * TAU * 2.2 * dt;
    for (let i = crowd.n; i--;) {
      const age = (p.age[i] += dt);
      const whole = p.span[i];
      // its own place between the lips, and on the way down everybody comes closer together
      const deep = clamp((age - whole) / life.inside);
      const narrow = wide * (1 - 0.6 * deep);
      const ox = sideways.x * p.across[i] * narrow + b.x * p.up[i] * narrow;
      const oy = sideways.y * p.across[i] * narrow + b.y * p.up[i] * narrow;
      const oz = sideways.z * p.across[i] * narrow + b.z * p.up[i] * narrow;
      let nx;
      let ny;
      let nz;
      if (age < whole) {
        const t = age / whole;
        const s = even * t + (1 - even) * t ** sharp;
        const r = 1 - s;
        const dx = p.x[i] - gate.x;
        const dy = p.y[i] - gate.y;
        const dz = p.z[i] - gate.z;
        const long = sqrt(dx * dx + dy * dy + dz * dz);
        // the way bends round a point before the mouth, a little beside the middle. Who comes from beside the head has to get round the lips first
        const behind = max(0, -(dx * normal.x + dy * normal.y + dz * normal.z));
        const round = (0.8 * behind) / (long + 1e-6);
        const out = long * p.bend[i] + behind * (1.6 + round);
        const by = long * p.aside[i] * 0.35;
        const k0 = r * r;
        const k1 = 2 * r * s;
        const k2 = s * s;
        let px = dx * k0 + (normal.x * out + sideways.x * by + dx * round) * k1 + ox * k2;
        let py = dy * k0 + (normal.y * out + sideways.y * by + dy * round) * k1 + oy * k2;
        let pz = dz * k0 + (normal.z * out + sideways.z * by + dz * round) * k1 + oz * k2;
        // the whole stream turns a little, like water that runs out
        const turn = p.swirl[i] * s * r * 3 + life.wiggle * sin(age * 34 + p.aside[i] * 9) * r;
        const c = cos(turn);
        const q = sin(turn);
        const along = (px * normal.x + py * normal.y + pz * normal.z) * (1 - c);
        const vx = normal.y * pz - normal.z * py;
        const vy = normal.z * px - normal.x * pz;
        const vz = normal.x * py - normal.y * px;
        px = px * c + vx * q + normal.x * along;
        py = py * c + vy * q + normal.y * along;
        pz = pz * c + vz * q + normal.z * along;
        // at first it still has the speed that it came with
        const old = age * exp(-age / 0.09) * r;
        nx = gate.x + px + p.vx[i] * old;
        ny = gate.y + py + p.vy[i] * old;
        nz = gate.z + pz + p.vz[i] * old;
      } else {
        nx = gate.x + (throat.x - gate.x) * deep + ox;
        ny = gate.y + (throat.y - gate.y) * deep + oy;
        nz = gate.z + (throat.z - gate.z) * deep + oz;
        // only where nobody can see it any more
        extra[i] = min(extra[i], 1 - 0.7 * clamp(deep * 2 - 1));
        if (deep >= 1) {
          leave(stream, i);
          continue;
        }
      }
      const gx = (nx - x[i]) * life.facing;
      const gy = (ny - y[i]) * life.facing;
      const gz = (nz - z[i]) * life.facing;
      x[i] = nx;
      y[i] = ny;
      z[i] = nz;
      const v = 1 / sqrt(gx * gx + gy * gy + gz * gz + 1e-9);
      const k = 1 - exp(-dt * (5 + (14 * age) / whole));
      const hX = hx[i] + (gx * v - hx[i]) * k;
      const hY = hy[i] + (gy * v - hy[i]) * k;
      const hZ = hz[i] + (gz * v - hz[i]) * k;
      const h = 1 / sqrt(hX * hX + hY * hY + hZ * hZ + 1e-9);
      hx[i] = hX * h;
      hy[i] = hY * h;
      hz[i] = hZ * h;
      beat[i] = (beat[i] + beats) % TAU;
    }
  }

  /* ---------- in the picture ---------- */
  function send(group, eye) {
    const { crowd, lists } = group;
    const [close, far] = lists;
    if (!crowd.n && !far.g.instanceCount && !close.g.instanceCount) return;
    const near = show(crowd, eye, group.reach, close.buffer.array, far.buffer.array);
    // the closest ones are drawn best, as many as there is room for
    group.reach = clamp(group.reach * (near === close.buffer.array.length / STRIDE ? 0.88 : 1.05), 0.5, habit.size * 60);
    [near, crowd.n - near].forEach((count, i) => {
      const { g, buffer, mesh } = lists[i];
      g.instanceCount = count;
      mesh.visible = count > 0;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * STRIDE);
      buffer.needsUpdate = count > 0;
    });
  }

  const singles = {
    /** how many animals make up a portion at the moment */
    get many() {
      return many;
    },
    /** in units, from the middle of a portion */
    get loose() {
      return loose;
    },
    /** how far away the animals can still be seen */
    get range() {
      return habit.size * 420;
    },
    /** how large the round is that a school swims together, as a share of its swarm. 0: everybody stays where he is */
    get tour() {
      return life.tour;
    },
    /** the usual speed of the animals */
    get speed() {
      return habit.speed;
    },
    /** how they swim and how much room they need at the moment, see HABITS in life/school.js */
    get habit() {
      return habit;
    },
    wild,
    ball,
    stream,
    /** another kind of food, for a hunter of another size (1 is a humpback) */
    set(kind, size) {
      life = LIVES[kind];
      many = clamp(round(life.many * size ** life.fewer * byTier(0.6, 0.9, 1.1)), 1, 18);
      loose = life.loose * size ** 0.6 * (many > 1 ? 1 : 0.25);
      const brisk = size ** 0.7;
      habit = { ...life, size: life.size * size ** life.grows, speed: life.speed * size ** 0.5, dash: life.dash * brisk };
      for (const group of groups) {
        group.crowd.n = 0;
        const { uniforms } = group;
        uniforms.uPrey.value = Object.keys(LIVES).indexOf(kind);
        uniforms.uLong.value = habit.size;
        uniforms.uBeats.value = habit.beat * TAU;
        uniforms.uBack.value = life.pulses && group !== stream ? 1 : 0;
        shapeOf(kind).forEach((shape, i) => {
          const { g } = group.lists[i];
          g.setIndex(shape.index);
          for (const [name, data] of Object.entries(shape.attributes)) g.setAttribute(name, data);
          g.instanceCount = 0;
        });
      }
    },
    dress,
    /** seconds until a portion reaches the lips. far: 0 the closest, 1 the farthest that can be drawn in. steady: how much longer the stream lasts */
    timeFor: (far, steady = 1) => life.least + (life.most * steady - life.least) * far,
    /** counts all places from another base */
    shift(x, y, z) {
      const { crowd } = wild;
      for (let i = 0; i < crowd.n; i++) {
        crowd.x[i] += x;
        crowd.y[i] += y;
        crowd.z[i] += z;
      }
    },
    /**
     * eye, base: Vector3. food: the portions, with x, y, z (seen from the base), vx, vy, vz, mood, span. moods: the numbers of FREE, DRAWN, HERDED
     */
    update(dt, eye, base, hunter, food, moods) {
      if (hunter) {
        L.copy(hunter.right).negate();
        U.copy(hunter.up);
        F.copy(hunter.forward);
        M.subVectors(hunter.mouth, base);
      }
      // who belongs into another group now?
      for (let i = wild.crowd.n; i--;) {
        const k = wild.of[i];
        if (k < 0) {
          // those that got away are gone once they are too small to be seen
          const d =
            (wild.crowd.x[i] + base.x - eye.x) ** 2 + (wild.crowd.y[i] + base.y - eye.y) ** 2 + (wild.crowd.z[i] + base.z - eye.z) ** 2;
          if (d > singles.range ** 2 * 0.5) leave(wild, i);
        } else if (food.mood[k] !== moods.FREE) {
          if (food.mood[k] === moods.HERDED) {
            const j = change(wild, i, ball);
            if (j < 0) continue;
            // its own circle: anywhere in a ball
            chance.ball(a);
            ball.crowd.ax[j] = sqrt(a.x * a.x + a.z * a.z) * 0.94 + 0.05;
            ball.crowd.ay[j] = a.y * 0.94;
            ball.crowd.az[j] = chance() * TAU;
            ball.crowd.left[j] = 0;
          } else if (food.mood[k] === moods.DRAWN) {
            const j = change(wild, i, stream);
            if (j < 0) continue;
            // the water around the hunter stands still, so for him it comes toward him
            inward(a, hunter.velocity.x, hunter.velocity.y, hunter.velocity.z);
            stream.crowd.mx[j] -= a.x;
            stream.crowd.my[j] -= a.y;
            stream.crowd.mz[j] -= a.z;
            enter(j, food.span[k]);
          } else leave(wild, i);
        }
      }
      for (let i = ball.crowd.n; i--;) {
        const mood = food.mood[ball.of[i]];
        if (mood === moods.HERDED && hunter) continue;
        if (mood === moods.DRAWN && hunter) {
          const k = ball.of[i];
          const j = change(ball, i, stream);
          if (j >= 0) enter(j, food.span[k]);
        } else free(ball, i);
      }
      for (let i = stream.crowd.n; i--;) {
        const k = stream.of[i];
        const state = food.mood[k];
        if (hunter && state === moods.DRAWN) continue;
        // its portion counts as eaten once the first ones are in. The last ones still have to make it before the mouth closes
        const known = state === moods.FREE;
        if (hunter && !known && (hunter.open > 0.12 || hunter.sure || path.age[i] > path.span[i] - 0.1)) continue;
        free(stream, i, known);
      }
      let moved = 0;
      late += dt;
      for (; late >= STEP; late -= STEP) if (moved++ < 2) step(food, hunter);
      wild.uniforms.uLate.value = ball.uniforms.uLate.value = late - STEP;
      if (hunter) flow(hunter, dt);
      places(food);
      if (moved) send(wild, a.subVectors(eye, base));
      inward(a, eye.x - base.x - M.x, eye.y - base.y - M.y, eye.z - base.z - M.z);
      if (moved) send(ball, a);
      send(stream, a);
      owner = hunter;
      origin.copy(base);
    },
    /** nobody can see these portions any more */
    undress(from, to, dressed) {
      let any = false;
      for (let k = from; k < to; k++) any ||= dressed[k] === 1;
      if (!any) return;
      for (let i = wild.crowd.n; i--;) if (wild.of[i] >= from && wild.of[i] < to) leave(wild, i);
      dressed.fill(0, from, to);
    },
    dispose() {
      for (const { lists, material } of groups) {
        for (const { mesh, g } of lists) {
          mesh.removeFromParent();
          g.dispose();
        }
        material.dispose();
      }
      for (const pair of Object.values(shapes)) for (const g of pair) g.dispose();
    },
  };
  /** back into the open water. known: its portion is still there */
  function free(group, i, known = true) {
    const j = change(group, i, wild);
    if (j < 0) return;
    const { crowd, of } = wild;
    if (!known) of[j] = -1;
    chance.ball(a);
    [crowd.ax[j], crowd.ay[j], crowd.az[j]] = [a.x, a.y, a.z];
    crowd.speed[j] = min(habit.dash, sqrt(crowd.mx[j] ** 2 + crowd.my[j] ** 2 + crowd.mz[j] ** 2));
    crowd.push[j] = 0.5;
    crowd.left[j] = chance() * 0.5;
  }
  function step(food, hunter) {
    if ((looked = !looked)) look(wild.crowd, habit, STEP * 2);
    roam(food, STEP);
    if (hunter) mind(hunter);
    swimOn(wild.crowd, habit, STEP);
    part(wild.crowd, habit, STEP);
    if (!hunter || !ball.crowd.n) return;
    look(ball.crowd, habit, STEP);
    circle(hunter, STEP);
    swimOn(ball.crowd, habit, STEP);
    rush(hunter, STEP);
    part(ball.crowd, habit, STEP);
  }
  // a portion is where its animals are
  const total = [0, 0, 0].map(() => new Float32Array(0));
  let count = new Uint16Array(0);
  function places(food) {
    const { px, py, pz, x, y, z, mood, dressed } = food;
    if (count.length !== px.length) {
      count = new Uint16Array(px.length);
      total.forEach((_, i) => (total[i] = new Float32Array(px.length)));
    }
    const [tx, ty, tz] = total;
    for (const list of [count, tx, ty, tz]) list.fill(0);
    for (const { crowd, of } of groups) {
      const { n, x, y, z } = crowd;
      for (let i = 0; i < n; i++) {
        const k = of[i];
        if (k < 0) continue;
        count[k]++;
        tx[k] += x[i];
        ty[k] += y[i];
        tz[k] += z[i];
      }
    }
    for (let k = 0; k < count.length; k++) {
      if (!dressed[k]) continue;
      const c = 1 / count[k];
      if (count[k] === 0) {
        // there was no room for its animals
        [px[k], py[k], pz[k]] = [x[k], y[k], z[k]];
        dressed[k] = 0;
      } else if (mood[k] === 0) [px[k], py[k], pz[k]] = [tx[k] * c, ty[k] * c, tz[k] * c];
      else {
        outward(a, tx[k] * c, ty[k] * c, tz[k] * c).add(M);
        [px[k], py[k], pz[k]] = [a.x, a.y, a.z];
      }
    }
  }
  return singles;
}
