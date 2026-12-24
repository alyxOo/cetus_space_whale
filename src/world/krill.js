// Swarms of glowing food. They live near worlds and in clouds, never far out in the empty dark. A swarm that is eaten or left behind turns up again
// somewhere ahead. Nothing jumps: what gets displaced drifts back to its swarm.
// The rules count food in portions. From afar a portion is a point of light, close by it is a few animals, see singles.js.
import * as THREE from 'three';
import { FEEDING } from '../config.js';
import { ceil, clamp, cos, damp, exp, lerp, max, min, sin, sqrt, TAU, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { add, createMaterial, GLOW, instanced, quad } from '../render/material.js';
import { byTier } from '../render/stage.js';
import { createSingles } from './singles.js';

const FREE = 0;
const DRAWN = 1; // on its way into the mouth
const HERDED = 2; // held in a ball before the nose of a singer
const EATEN = 3;
const MOODS = { FREE, DRAWN, HERDED };

const HUE = 'vec3 tint(float h){return h<.40?vec3(.06,.70,1.):h<.74?vec3(1.,.09,.32):vec3(1.,.46,.09);}';
// Whoever you are, your food fits you. A small hunter meets swarms that are a little larger for it, because it is quick and has to find its way through
const swarmSize = (size) => size ** 0.6;

export function createKrill(world, parent) {
  const swarmCount = byTier(ceil(FEEDING.swarms * 0.7), FEEDING.swarms, FEEDING.swarms);
  const perSwarm = byTier(ceil(FEEDING.perSwarm * 0.75), FEEDING.perSwarm, FEEDING.perSwarm);
  const total = swarmCount * perSwarm;
  let hunterSize = 1;

  const column = () => new Float32Array(total);
  /** the portions. Places are counted from `base`, a point near the eye, because far out in space the numbers are too rough for small animals */
  const food = {
    mood: new Uint8Array(total).fill(EATEN),
    dressed: new Uint8Array(total), // it is drawn as animals
    ...{ x: column(), y: column(), z: column() }, // where it belongs at this moment
    ...{ vx: column(), vy: column(), vz: column() }, // how fast that place moves
    ...{ px: column(), py: column(), pz: column() }, // where it really is
    age: column(), // seconds in its mood
    span: column(), // seconds until it reaches the lips
  };
  const { mood, dressed, x, y, z, vx, vy, vz, px, py, pz, age, span } = food;
  const base = v3();
  const hue = column();
  const phase = column();
  // its own round through the swarm: distance from the middle, height, angle, how fast, in shares of the swarm
  const home = { wide: column(), high: column(), angle: column(), fast: column() };
  const shift = { x: column(), y: column(), z: column() }; // how far it has been pulled away from there
  const spot = v3();
  for (let i = 0; i < total; i++) {
    chance.ball(spot);
    home.wide[i] = sqrt(spot.x * spot.x + spot.z * spot.z);
    home.high[i] = spot.y * 0.6;
    home.angle[i] = chance() * TAU;
    home.fast[i] = chance.span(0.6, 1.4);
    hue[i] = chance();
    phase[i] = chance() * TAU;
  }
  // clad: how many of its portions are drawn as animals
  const swarms = Array.from({ length: swarmCount }, (_, id) => ({
    id,
    center: v3(),
    radius: 20,
    spin: 1,
    turn: 0,
    left: 0,
    grown: 0,
    clad: 0,
  }));

  // points of light
  const at = instanced(total * 4, 4).setUsage(THREE.DynamicDrawUsage); // place and strength
  const traits = new Float32Array(total * 2);
  for (let i = 0; i < total; i++) traits.set([hue[i], phase[i]], i * 2);
  const cards = quad();
  cards.setAttribute('aP', at);
  cards.setAttribute('aK', instanced(traits, 2));
  cards.instanceCount = total;
  const uPixel = { value: 900 }; // pixels per unit at distance 1
  const uFrom = { value: v3() }; // the base seen from the camera
  const uGrown = { value: 1 }; // how large a light is
  const light = add(
    new THREE.Mesh(
      cards,
      createMaterial({
        ...GLOW,
        uniforms: { uPixel, uFrom, uGrown },
        // close by only a soft shine in the water is left of it, because there the animals themselves can be seen
        vs: `${HUE}attribute vec4 aP;attribute vec2 aK;uniform float uPixel,uGrown;uniform vec3 uFrom;varying vec3 vQ;varying vec4 vC;void main(){
          vec4 m=vec4(mat3(viewMatrix)*(uFrom+aP.xyz),1.);float d=max(.1,-m.z),far=smoothstep(30.,190.,d/uGrown),r=max(mix(2.6,1.3,far)*uGrown,d*2.1/uPixel);
          vQ=vec3(position.xy,far);m.xy+=vQ.xy*r*step(.01,aP.w)*min(1.,aP.w);gl_Position=projectionMatrix*m;
          vC=vec4(tint(aK.x)*(.8+.3*sin(uT*3.+aK.y*5.)),mix(.018,1.05,far)*smoothstep(3.,14.,d/uGrown)*clamp(uPixel/(d*1.6),0.,1.)*exp(-d*.00075)*aP.w);}`,
        fs: 'varying vec3 vQ;varying vec4 vC;void main(){float r=dot(vQ.xy,vQ.xy);gl_FragColor=vec4(vC.rgb*(exp(-r*5.)+1.6*vQ.z*exp(-r*40.))*(1.-smoothstep(.75,1.,r)),vC.a);}',
      }),
    ),
    6,
    parent,
  );
  const lens = v3();
  light.onBeforeRender = (renderer, scene, camera) => uFrom.value.copy(base).sub(lens.setFromMatrixPosition(camera.matrixWorld));
  const singles = createSingles(parent, HUE);
  singles.set('krill', 1);

  /** finds a new place for a swarm somewhere ahead, or lets it rest when there is only empty space around */
  const out = v3();
  const way = v3();
  function place(swarm, eye, forward) {
    const body = world.nearest(eye);
    const height = body ? world.altitude(eye, body) : Infinity;
    const cloud = world.clouds.find((c) => c.position.distanceTo(eye) < c.radius * 1.4);
    if (body && height < body.radius * 1.5) {
      const distance = height + body.radius;
      out.subVectors(eye, body.position).divideScalar(distance);
      chance.ball(way).addScaledVector(forward, 0.75);
      way.addScaledVector(out, -way.dot(out)).normalize();
      const angle = chance.span(260, 1000) / distance;
      out.multiplyScalar(cos(angle)).addScaledVector(way, sin(angle));
      swarm.center.copy(body.position).addScaledVector(out, body.radius);
      // over the ground, or well above the heat of a star
      const lowest = body.kind === 'star' ? body.radius * 0.12 : (body.ground?.(swarm.center) ?? 0) + 34;
      swarm.center.addScaledVector(out, lowest + chance.span(0, max(30, min(250, body.radius * 0.22))));
    } else if (cloud) {
      do {
        chance
          .ball(out)
          .multiplyScalar(cloud.radius * 0.8)
          .add(cloud.position);
      } while (out.distanceToSquared(eye) < 4e4);
      swarm.center.copy(out).lerp(eye, chance.span(0, 0.6));
      if (swarm.center.distanceToSquared(eye) < 4e4) swarm.center.copy(out);
    } else return false;
    swarm.radius = chance.span(13, 26) * swarmSize(hunterSize);
    // no two swarms in the same place
    if (swarms.some((o) => o !== swarm && o.left && o.center.distanceTo(swarm.center) < o.radius + swarm.radius)) return false;
    swarm.spin = chance() < 0.5 ? -1 : 1;
    swarm.left = perSwarm;
    swarm.grown = 0;
    for (let i = swarm.id * perSwarm; i < (swarm.id + 1) * perSwarm; i++) {
      mood[i] = FREE;
      age[i] = 0;
      shift.x[i] = shift.y[i] = shift.z[i] = 0;
    }
    return true;
  }
  /** where a portion belongs: on its own slow round through the swarm, closer to the middle and farther out in turns. A school is on the move together */
  function wander(s, i, dt, clock) {
    const p = phase[i];
    const { tour, speed } = singles;
    const rho = s.radius * (1 - tour) * home.wide[i] * (1 + 0.14 * sin(clock * 0.31 + p));
    const turn = (s.spin * speed * home.fast[i] * (tour ? 0.25 : 0.8)) / (rho + 0.12 * s.radius);
    const angle = (home.angle[i] += turn * dt);
    const c = cos(angle);
    const n = sin(angle);
    const wide = tour * s.radius;
    x[i] = s.center.x - base.x + rho * c + wide * cos(s.turn) + shift.x[i];
    y[i] = s.center.y - base.y + s.radius * (home.high[i] + 0.09 * sin(clock * 0.37 + p * 2)) + shift.y[i];
    z[i] = s.center.z - base.z + rho * n + wide * sin(s.turn) + shift.z[i];
    const along = tour ? speed * 0.85 * s.spin : 0;
    vx[i] = -n * rho * turn - sin(s.turn) * along;
    vy[i] = s.radius * 0.0333 * cos(clock * 0.37 + p * 2);
    vz[i] = c * rho * turn + cos(s.turn) * along;
  }
  /** a portion that is free again starts from where it is, and drifts home */
  function release(i) {
    mood[i] = FREE;
    shift.x[i] += px[i] - x[i];
    shift.y[i] += py[i] - y[i];
    shift.z[i] += pz[i] - z[i];
    x[i] = px[i];
    y[i] = py[i];
    z[i] = pz[i];
  }

  let crowded = Infinity; // how far away the closest swarm is that finds no room for its animals
  /** from now on a portion is seen as animals, if there is room for them */
  function dress(i, off) {
    if (singles.dress(i, px[i], py[i], pz[i], mood[i] !== FREE)) dressed[i] = 1;
    else crowded = min(crowded, off);
  }
  /** the closest swarms are the ones to look at. The farthest one becomes a cloud of lights again if a much closer one needs the room */
  function makeRoom(eye) {
    let far = crowded * 1.3 + 20;
    let swarm = null;
    for (const s of swarms) {
      const off = s.center.distanceTo(eye) - s.radius;
      if (s.clad && off > far) {
        far = off;
        swarm = s;
      }
    }
    if (swarm) singles.undress(swarm.id * perSwarm, (swarm.id + 1) * perSwarm, dressed);
  }

  const caught = []; // the portions before the open mouth
  const distance = column();
  const trouble = column(); // how hard it is to get hold of them
  let turnOf = 0;
  let frame = 0;
  let clock = 0;
  const krill = {
    swarms,
    /** how much free food is right before the open mouth */
    inReach: 0,
    /** how much a singer has gathered */
    herded: 0,
    /** how much is on its way into the mouth */
    drawn: 0,
    set pixels(value) {
      uPixel.value = value;
    },
    /** what the hunter eats, and how large he is: 1 is a humpback */
    setPrey(kind, size = 1) {
      for (const s of swarms) s.radius *= swarmSize(size / hunterSize);
      hunterSize = size;
      uGrown.value = swarmSize(size);
      dressed.fill(0);
      singles.set(kind, size);
      for (let i = 0; i < total; i++) if (mood[i] === DRAWN || mood[i] === HERDED) mood[i] = FREE;
    },
    /** the closest swarm that is worth the way */
    nearest(p, within = Infinity) {
      let best = null;
      let least = within;
      for (const s of swarms) {
        if (s.left < perSwarm * 0.3) continue;
        const d = s.center.distanceTo(p) * (1.4 - (0.4 * s.left) / perSwarm);
        if (d < least) {
          least = d;
          best = s;
        }
      }
      return best;
    },
    /**
     * The free portion of a swarm that a swimmer at p gets first: close, and right ahead. circle: radius of its tightest turn, what lies inside cannot be
     * reached. Writes the place to `place`, or the middle of the swarm if there is nothing
     */
    easiest(swarm, p, forward, circle, place) {
      let best = -1;
      let least = Infinity;
      way.subVectors(p, base);
      for (let i = swarm.id * perSwarm; i < (swarm.id + 1) * perSwarm; i++) {
        if (mood[i] !== FREE) continue;
        const dx = px[i] - way.x;
        const dy = py[i] - way.y;
        const dz = pz[i] - way.z;
        const d = sqrt(dx * dx + dy * dy + dz * dz);
        const ahead = dx * forward.x + dy * forward.y + dz * forward.z;
        if (d * d < 1.8 * circle * sqrt(max(0, d * d - ahead * ahead))) continue;
        const cost = d + 1.2 * (d - ahead);
        if (cost < least) [best, least] = [i, cost];
      }
      return best < 0 ? place.copy(swarm.center) : place.set(px[best], py[best], pz[best]).add(base);
    },
    singles,
    /**
     * hunter: null, or { mouth, forward, right, up, velocity (Vector3), size (1 is a humpback), open 0..1, herding, grab (how many portions it may still go
     *   for), sure (what it went for cannot get away), left (seconds until the mouth closes), steady (1: a gulp, more: a longer stream), onEat(hue),
     *   point (where the ball gathers), gate (the middle between the lips), throat (Vector3, counted from the mouth: left, up, ahead),
     *   wide (how far the lips are apart), ahead (1: the mouth opens to the front, 0: it lies under the head) }
     */
    update(dt, eye, hunter) {
      frame++;
      clock += dt;
      if (eye.distanceToSquared(base) > 4e4) {
        way.subVectors(base, eye);
        for (let i = 0; i < total; i++) {
          for (const list of [x, px]) list[i] += way.x;
          for (const list of [y, py]) list[i] += way.y;
          for (const list of [z, pz]) list[i] += way.z;
        }
        singles.shift(way.x, way.y, way.z);
        base.copy(eye);
      }
      const size = hunter ? hunter.size : hunterSize;
      const reach = size * FEEDING.reach;
      const swallow = size * 2.4;
      const pulling = hunter && hunter.open > 0.25;
      const back = exp(-dt * 0.45);
      const { range } = singles;
      let mx = 0;
      let my = 0;
      let mz = 0;
      if (hunter) {
        mx = hunter.mouth.x - base.x;
        my = hunter.mouth.y - base.y;
        mz = hunter.mouth.z - base.z;
      }
      krill.inReach = krill.herded = krill.drawn = 0;
      caught.length = 0;
      crowded = Infinity;
      for (const s of swarms) {
        const first = s.id * perSwarm;
        s.clad = s.busy = 0;
        if (!s.left) {
          if (s.grown > 0) for (let i = first; i < first + perSwarm; i++) at.array[i * 4 + 3] = 0;
          s.grown = 0;
          continue;
        }
        s.grown = min(1, s.grown + dt * 0.5);
        if (singles.tour) s.turn += (s.spin * singles.speed * 0.85 * dt) / (singles.tour * s.radius);
        const off = s.center.distanceTo(eye) - s.radius;
        const touched = hunter && s.center.distanceTo(hunter.mouth) - s.radius < FEEDING.herd + 80;
        // far away a swarm moves on only now and then
        const late = off < range || touched ? 1 : 6;
        const moves = late === 1 || (frame + s.id) % late === 0;
        for (let i = first; i < first + perSwarm; i++) {
          if (mood[i] === EATEN) {
            at.array[i * 4 + 3] = 0;
            continue;
          }
          shift.x[i] *= back;
          shift.y[i] *= back;
          shift.z[i] *= back;
          if (moves) wander(s, i, dt * late, clock);
          if (mood[i] !== FREE) {
            s.busy++;
            // the ball falls apart when its home is too far behind, but what is on its way into the mouth gets there
            if (!hunter || (mood[i] === HERDED && !touched)) release(i);
          } else if (!dressed[i]) {
            px[i] = x[i];
            py[i] = y[i];
            pz[i] = z[i];
            if (off < range * 0.8 && s.grown > 0.1) dress(i, off);
          }
          if (dressed[i]) s.clad++;
          if (touched || mood[i] === DRAWN) {
            // free food counts where it belongs, even if it has just dodged the hunter
            const free = mood[i] === FREE;
            const dx = (free ? x[i] : px[i]) - mx;
            const dy = (free ? y[i] : py[i]) - my;
            const dz = (free ? z[i] : pz[i]) - mz;
            const d = sqrt(dx * dx + dy * dy + dz * dz);
            const ahead = dx * hunter.forward.x + dy * hunter.forward.y + dz * hunter.forward.z;
            const inside = d < reach && ahead > -swallow;
            if (inside) krill.inReach++;
            if (free) {
              if (pulling && hunter.grab > 0 && inside) caught.push(i);
              else if (hunter.herding && d < FEEDING.herd) {
                mood[i] = HERDED;
                age[i] = 0;
              }
            } else {
              age[i] += dt;
              if (mood[i] === HERDED) {
                if (pulling && d < reach * 1.5) caught.push(i);
                else if (!hunter.herding && age[i] > 2.5) release(i);
                else {
                  krill.herded++;
                  // called from far away it comes as a light, and at the ball everybody can see what it is
                  if (!dressed[i] && d < reach) dress(i, 0);
                }
              } else if (!pulling && !hunter.sure && span[i] - age[i] > 0.12) release(i);
              else if (age[i] > span[i]) {
                mood[i] = EATEN;
                dressed[i] = 0;
                s.left--;
                hunter.onEat(hue[i]);
              } else krill.drawn++;
            }
          }
        }
        if (off > range * 1.1 && !touched) singles.undress(first, first + perSwarm, dressed);
      }
      if (caught.length) take(hunter, reach);
      if (crowded < Infinity) makeRoom(eye);
      singles.update(dt, eye, base, hunter, food, MOODS);
      shine(hunter, dt);
      // look after one swarm per frame
      if (!hunter) return;
      const s = swarms[(turnOf = (turnOf + 1) % swarmCount)];
      const d = s.center.distanceTo(eye);
      const away = way.subVectors(s.center, eye).dot(hunter.forward) < 0;
      if (!s.left || (!s.busy && (d > 1600 || (d > 260 && away && s.left < perSwarm * 0.35))))
        if (!place(s, eye, hunter.forward)) s.left = 0;
    },
    dispose() {
      light.removeFromParent();
      light.material.dispose();
      cards.dispose();
      singles.dispose();
    },
  };

  /** the flow takes hold of what is before the open mouth: first what is close and right in front of it, last what has to come round the head */
  function take(hunter, reach) {
    const { mouth, forward, up, left = Infinity, steady = 1 } = hunter;
    let farthest = reach * 0.35;
    for (const i of caught) {
      out.set(px[i], py[i], pz[i]).add(base).sub(mouth);
      const d = (distance[i] = out.length());
      trouble[i] = d + 0.6 * (d - out.dot(forward)) + (1 - hunter.ahead) * max(0, out.dot(up));
      farthest = max(farthest, d);
    }
    caught.sort((a, b) => trouble[a] - trouble[b]);
    // when many are caught at once they come one after the other, otherwise the closest first
    const queue = hunter.sure ? 0 : min(1, caught.length / 40);
    let turn = 0;
    for (const i of caught) {
      // a hunter does not have to go for what he has called, it is his already
      const called = mood[i] === HERDED;
      if (!called && hunter.grab <= 0) continue;
      const far = lerp(clamp(distance[i] / farthest), turn++ / caught.length, called ? 1 : queue);
      const seconds = min(singles.timeFor(far, called && hunter.sure ? 3 : steady), left - 0.05);
      if (seconds < singles.timeFor(0) * 0.7) break;
      if (!called) hunter.grab--;
      if (!dressed[i]) dress(i, 0);
      mood[i] = DRAWN;
      age[i] = 0;
      span[i] = seconds;
    }
  }
  /** a portion that is not seen as animals goes the same ways as a light: to the ball, or straight into the mouth */
  function follow(i, hunter, dt) {
    const drawn = mood[i] === DRAWN;
    const { mouth, forward, up, velocity: v } = hunter;
    const goal = drawn ? hunter.gate : hunter.point;
    out.copy(mouth).sub(base).addScaledVector(forward, goal.z).addScaledVector(up, goal.y);
    const k = drawn ? dt / max(dt, span[i] - age[i]) : 1 - exp(-dt * min(3.2, 0.7 + age[i] * 1.4));
    const carry = drawn ? dt : min(1, age[i] * 0.8) * dt;
    px[i] += v.x * carry + (out.x - px[i]) * k;
    py[i] += v.y * carry + (out.y - py[i]) * k;
    pz[i] += v.z * carry + (out.z - pz[i]) * k;
  }
  /** the light of every portion, where its animals are */
  function shine(hunter, dt) {
    const p = at.array;
    for (const s of swarms) {
      if (!s.left) continue;
      for (let i = s.id * perSwarm; i < (s.id + 1) * perSwarm; i++) {
        if (mood[i] === EATEN) continue;
        if (!dressed[i] && mood[i] !== FREE && hunter) follow(i, hunter, dt);
        // what is drawn in lights up, and goes out as it goes in
        const strong = mood[i] === DRAWN ? 2.5 * clamp(2.5 - (2.5 * age[i]) / span[i]) : 1;
        const b = i * 4;
        p[b] = px[i];
        p[b + 1] = py[i];
        p[b + 2] = pz[i];
        p[b + 3] = damp(p[b + 3], strong * s.grown, 6, dt);
      }
    }
    at.needsUpdate = true;
  }
  return krill;
}
