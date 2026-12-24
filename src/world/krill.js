// Swarms of glowing food. They live near worlds and in clouds, never far out in the empty dark. A swarm that is eaten or left behind
// turns up again somewhere ahead. Nothing jumps: what gets displaced drifts back to its swarm.
import * as THREE from 'three';
import { FEEDING } from '../config.js';
import { now } from '../core/clock.js';
import { ceil, clamp, cos, exp, max, min, sin, TAU, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { byTier } from '../render/stage.js';
import { add, createMaterial, GLOW, instanced, quad } from '../render/material.js';
import { PREY } from './prey.js';

const FREE = 0;
const DRAWN = 1; // on its way into the mouth
const HERDED = 2; // held in a ball before the nose of a singer
const EATEN = 3;
const SEEN = 170; // up to here you see animals, beyond only their light

const HUE = 'vec3 tint(float h){return h<.40?vec3(.06,.70,1.):h<.74?vec3(1.,.09,.32):vec3(1.,.46,.09);}';
const DRIFT = 'vec3(sin(uT*1.1+aK.y),cos(uT*.9+aK.y*2.),sin(uT*.8+aK.y*3.))*.6';

export function createKrill(world, parent) {
  const swarmCount = byTier(ceil(FEEDING.swarms * 0.7), FEEDING.swarms, FEEDING.swarms);
  const perSwarm = byTier(ceil(FEEDING.perSwarm * 0.75), FEEDING.perSwarm, FEEDING.perSwarm);
  const total = swarmCount * perSwarm;
  const nearest = byTier(110, 200, 260);

  const at = instanced(total * 4, 4); // position and size
  const traits = new Float32Array(total * 2); // hue, phase
  const home = new Float32Array(total * 3); // place in the swarm, unit ball
  const shift = new Float32Array(total * 3); // how far it has been pulled away from there
  const facing = new Float32Array(total * 3);
  const mood = new Uint8Array(total).fill(EATEN);
  const age = new Float32Array(total);
  at.setUsage(THREE.DynamicDrawUsage);
  const q = v3();
  for (let i = 0; i < total; i++) {
    chance.ball(q);
    home.set([q.x, q.y * 0.6, q.z], i * 3);
    traits.set([chance(), chance() * TAU], i * 2);
    facing[i * 3 + 2] = 1;
  }
  const swarms = Array.from({ length: swarmCount }, (_, id) => ({ id, center: v3(), radius: 20, spin: 0.1, turn: 0, left: 0, grown: 0 }));

  // from afar: points of light
  const cards = quad();
  cards.setAttribute('aP', at);
  cards.setAttribute('aK', instanced(traits, 2));
  cards.instanceCount = total;
  const uPixel = { value: 900 }; // pixels per unit at distance 1
  const light = add(
    new THREE.Mesh(
      cards,
      createMaterial({
        ...GLOW,
        uniforms: { uPixel },
        vs: `${HUE}attribute vec4 aP;attribute vec2 aK;uniform float uPixel;varying vec2 vQ;varying vec4 vC;void main(){
          vec4 m=viewMatrix*vec4(aP.xyz+${DRIFT},1.);float d=max(.1,-m.z),r=max(1.15,d*2.1/uPixel);vQ=position.xy;m.xy+=vQ*r*step(.01,aP.w)*min(1.,aP.w);gl_Position=projectionMatrix*m;
          vC=vec4(tint(aK.x)*(.8+.3*sin(uT*3.+aK.y*5.)),mix(.13,1.05,smoothstep(25.,180.,d))*smoothstep(3.,14.,d)*clamp(uPixel/(d*1.6),0.,1.)*exp(-d*.00075)*aP.w);}`,
        fs: 'varying vec2 vQ;varying vec4 vC;void main(){float r=dot(vQ,vQ);gl_FragColor=vec4(vC.rgb*(exp(-r*5.)+1.6*exp(-r*40.))*(1.-smoothstep(.75,1.,r)),vC.a);}',
      }),
    ),
    6,
    parent,
  );

  // close by: the animals themselves
  const closeAt = instanced(nearest * 4, 4);
  const closeTraits = instanced(nearest * 2, 2);
  const closeFacing = instanced(nearest * 3, 3);
  const closeOnes = [closeAt, closeTraits, closeFacing];
  closeOnes.forEach((a) => a.setUsage(THREE.DynamicDrawUsage));
  const shapes = {};
  const shapeOf = (kind) => {
    if (shapes[kind]) return shapes[kind];
    const source = PREY[kind]();
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(source.index);
    for (const name of ['position', 'normal', 'aE']) g.setAttribute(name, source.attributes[name]);
    g.setAttribute('aP', closeAt);
    g.setAttribute('aK', closeTraits);
    g.setAttribute('aD', closeFacing);
    g.instanceCount = 0;
    return (shapes[kind] = g);
  };
  const uPrey = { value: 0 };
  const bodies = add(
    new THREE.Mesh(
      shapeOf('krill'),
      createMaterial({
        side: THREE.DoubleSide,
        uniforms: { uPrey },
        vs: `attribute float aE;attribute vec4 aP;attribute vec2 aK;attribute vec3 aD;uniform float uPrey;centroid varying vec3 vW,vN;varying vec3 vK;void main(){
          vec3 p=position,n=normal;float k=uT*(5.+3.*aK.x)+aK.y;
          if(uPrey<.5){p.y+=sin(k-p.z*3.)*.045;if(aE>.58&&aE<.70)p.z+=sin(k*2.+position.z*9.)*.10*smoothstep(.60,.69,aE);}
          else if(uPrey<1.5)p.x+=sin(k*2.2+p.z*4.5)*.085*smoothstep(.45,-.7,p.z);
          else{float puff=.5+.5*sin(k*.9);p.xy*=1.+.14*puff*step(p.z,.2);if(aE>.58)p.xy*=1.+.6*puff*smoothstep(.3,.9,p.z);}
          float b=.4*sin(uT*.6+aK.y*3.),c=cos(b),s=sin(b);p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;
          vec3 z=normalize(aD+vec3(1e-5,0.,0.)),x=normalize(cross(abs(z.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.),z));mat3 B=mat3(x,cross(z,x),z);
          vW=aP.xyz+${DRIFT}+B*p*1.05*aP.w;vN=B*n;vK=vec3(aE,aK.x,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
        fs: `${HUE}uniform float uPrey;centroid varying vec3 vW,vN;varying vec3 vK;void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW);if(dot(n,V)<0.)n=-n;
          float nv=clamp(dot(n,V),0.,1.),rim=pow(1.-nv,2.2),nl=clamp(dot(n,L),0.,1.);vec3 t=tint(vK.y),c;
          if(vK.x>.9)c=vec3(.004)+vec3(.9)*pow(clamp(dot(reflect(-V,n),normalize(vec3(.2,.9,.3))),0.,1.),40.);
          else if(vK.x>.5)c=t*.55+SUNLIGHT*.03;
          else if(uPrey<.5){float gut=exp(-pow((vK.x-.13)/.075,2.)),ring=vK.x<.17?1.:mix(.42,1.,smoothstep(.0,.35,fract(vK.x*26.)));t*=ring;
            c=t*(.07+.62*rim)+mix(t,vec3(1.,.42,.22),.45)*gut*.34*nv+ambient(n,L)*.35*(.4+t)+SUNLIGHT*(nl*.06+shine(n,V,L,.28)*.5);}
          else if(uPrey<1.5){vec3 skin=mix(vec3(.62,.70,.80),vec3(.03,.07,.12),smoothstep(-.02,.09,vK.z));c=skin*(ambient(n,L)*1.2+SUNLIGHT*nl*.4)+SUNLIGHT*shine(n,V,L,.22)*.9+t*(rim*.35+.5*exp(-pow(vK.z/.018,2.)));}
          else c=mix(vec3(.5,.10,.12),t,.4)*(.16+.55*rim)+t*pow(max(0.,sin(vK.x*90.+uT*4.)),12.)*.5+SUNLIGHT*(nl*.05+shine(n,V,L,.3)*.5);
          SOLID(c);}`,
      }),
    ),
    0,
    parent,
  );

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
    swarm.radius = chance.span(13, 26);
    swarm.spin = chance.span(0.05, 0.16) * (chance() < 0.5 ? -1 : 1);
    swarm.turn = chance() * TAU;
    swarm.left = perSwarm;
    swarm.grown = 0;
    for (let i = swarm.id * perSwarm; i < (swarm.id + 1) * perSwarm; i++) {
      mood[i] = FREE;
      age[i] = 0;
      shift[i * 3] = shift[i * 3 + 1] = shift[i * 3 + 2] = 0;
    }
    return true;
  }

  const krill = {
    swarms,
    /** how much free food is right before the open mouth */
    inReach: 0,
    /** how much a singer has gathered */
    herded: 0,
    set pixels(value) {
      uPixel.value = value;
    },
    setPrey(kind) {
      uPrey.value = Object.keys(PREY).indexOf(kind);
      bodies.geometry = shapeOf(kind);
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
     * hunter: { mouth, forward, right, up (Vector3), velocity (Vector3), length, open 0..1, herding, point (Vector3, where the ball gathers),
     *   grab (how many it may still go for), sure (what it went for cannot get away), onEat(hue) }, or null
     */
    update(dt, eye, hunter) {
      const p = at.array;
      const time = now();
      const reach = hunter ? hunter.length * FEEDING.reach + 5 : 0;
      const swallow = hunter ? hunter.length * 0.15 + 0.5 : 0;
      const pulling = hunter && hunter.open > 0.25;
      const seen = SEEN * SEEN;
      const follow = hunter ? exp(-dt * 0.3) : 0;
      const back = exp(-dt * 0.45);
      let shown = 0;
      krill.inReach = krill.herded = 0;
      for (const s of swarms) {
        const first = s.id * perSwarm;
        if (!s.left) {
          if (s.grown > 0) for (let i = first; i < first + perSwarm; i++) p[i * 4 + 3] = 0;
          s.grown = 0;
          continue;
        }
        s.grown = min(1, s.grown + dt * 0.5);
        s.turn += s.spin * dt;
        const c = cos(s.turn) * s.radius;
        const n = sin(s.turn) * s.radius;
        const far = hunter ? s.center.distanceTo(hunter.mouth) - s.radius : Infinity;
        const touched = far < FEEDING.herd + 80;
        const visible = s.center.distanceTo(eye) < SEEN + 90 + s.radius;
        for (let i = first; i < first + perSwarm; i++) {
          const a = i * 3;
          const b = i * 4;
          if (mood[i] === EATEN) {
            p[b + 3] = 0;
            continue;
          }
          const hx = s.center.x + home[a] * c - home[a + 2] * n;
          const hy = s.center.y + home[a + 1] * s.radius;
          const hz = s.center.z + home[a] * n + home[a + 2] * c;
          let x = p[b];
          let y = p[b + 1];
          let z = p[b + 2];
          let size = s.grown;
          const ox = x;
          const oy = y;
          const oz = z;
          if (mood[i] === FREE) {
            shift[a] *= back;
            shift[a + 1] *= back;
            shift[a + 2] *= back;
            x = hx + shift[a];
            y = hy + shift[a + 1];
            z = hz + shift[a + 2];
          }
          if (touched && hunter) {
            const m = hunter.mouth;
            const dx = x - m.x;
            const dy = y - m.y;
            const dz = z - m.z;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            const ahead = dx * hunter.forward.x + dy * hunter.forward.y + dz * hunter.forward.z;
            if (d < reach && ahead > -swallow) krill.inReach++;
            if (mood[i] === FREE) {
              if (pulling && hunter.grab > 0 && d < reach && ahead > -swallow) {
                hunter.grab--;
                mood[i] = DRAWN;
                age[i] = 0;
              } else if (hunter.herding && d < FEEDING.herd) {
                mood[i] = HERDED;
                age[i] = 0;
              }
            } else {
              age[i] += dt;
              const v = hunter.velocity;
              if (mood[i] === HERDED) {
                if (pulling && d < reach * 1.5) mood[i] = DRAWN;
                else if (!hunter.herding && age[i] > 2.5) mood[i] = FREE;
                else {
                  // a turning ball right before the nose
                  const swing = traits[i * 2 + 1] + time * 2.2;
                  const wide = hunter.length * (0.16 + 0.2 * traits[i * 2]);
                  const sx = cos(swing) * wide;
                  const sy = sin(swing) * wide;
                  const tx = hunter.point.x + hunter.right.x * sx + hunter.up.x * sy + hunter.forward.x * home[a + 2] * wide;
                  const ty = hunter.point.y + hunter.right.y * sx + hunter.up.y * sy + hunter.forward.y * home[a + 2] * wide;
                  const tz = hunter.point.z + hunter.right.z * sx + hunter.up.z * sy + hunter.forward.z * home[a + 2] * wide;
                  const k = hunter.herding ? 1 - exp(-dt * min(3.2, 0.7 + age[i] * 1.4)) : 0;
                  const carry = min(1, age[i] * 0.8) * (hunter.herding ? 1 : follow * max(0, 1 - age[i] / 2.5));
                  x += v.x * dt * carry + (tx - x) * k;
                  y += v.y * dt * carry + (ty - y) * k;
                  z += v.z * dt * carry + (tz - z) * k;
                  krill.herded++;
                }
              } else if (mood[i] === DRAWN) {
                if (!pulling && !hunter.sure && d > swallow * 2.5) mood[i] = FREE;
                else {
                  const k = 1 - exp(-dt * (3 + age[i] * 10));
                  x += v.x * dt * 0.96 + (m.x - x) * k;
                  y += v.y * dt * 0.96 + (m.y - y) * k;
                  z += v.z * dt * 0.96 + (m.z - z) * k;
                  size *= clamp((d / swallow) * 0.5, 0.25, 1);
                  if (d < swallow || age[i] > 1.4) {
                    mood[i] = EATEN;
                    s.left--;
                    hunter.onEat(traits[i * 2]);
                    size = 0;
                  }
                }
              }
              if (mood[i] === FREE) {
                shift[a] = x - hx;
                shift[a + 1] = y - hy;
                shift[a + 2] = z - hz;
              }
            }
          } else if (mood[i] !== FREE) {
            mood[i] = FREE;
            shift[a] = x - hx;
            shift[a + 1] = y - hy;
            shift[a + 2] = z - hz;
          }
          p[b] = x;
          p[b + 1] = y;
          p[b + 2] = z;
          p[b + 3] = size;
          if (visible && size > 0 && shown < nearest) {
            const ex = x - eye.x;
            const ey = y - eye.y;
            const ez = z - eye.z;
            if (ex * ex + ey * ey + ez * ez < seen) {
              const mx = x - ox;
              const my = y - oy;
              const mz = z - oz;
              const speed = Math.sqrt(mx * mx + my * my + mz * mz);
              if (speed > 1e-4) {
                const k = min(1, dt * 7) / speed;
                facing[a] += mx * k - facing[a] * min(1, dt * 7);
                facing[a + 1] += my * k - facing[a + 1] * min(1, dt * 7);
                facing[a + 2] += mz * k - facing[a + 2] * min(1, dt * 7);
              }
              closeAt.setXYZW(shown, x, y, z, size);
              closeTraits.setXY(shown, traits[i * 2], traits[i * 2 + 1]);
              closeFacing.setXYZ(shown++, facing[a], facing[a + 1], facing[a + 2]);
            }
          }
        }
      }
      at.needsUpdate = true;
      closeOnes.forEach((a) => (a.needsUpdate = true));
      bodies.geometry.instanceCount = shown;
      bodies.visible = shown > 0;
      // look after one swarm per frame
      if (hunter) {
        const s = swarms[(turnOf = (turnOf + 1) % swarmCount)];
        const d = s.center.distanceTo(eye);
        const away = way.subVectors(s.center, eye).dot(hunter.forward) < 0;
        if (!s.left || d > 1600 || (d > 260 && away && s.left < perSwarm * 0.35)) {
          if (!place(s, eye, hunter.forward)) s.left = 0;
        }
      }
    },
    dispose() {
      for (const mesh of [light, bodies]) {
        mesh.removeFromParent();
        mesh.material.dispose();
      }
      cards.dispose();
      Object.values(shapes).forEach((g) => g.dispose());
    },
  };
  let turnOf = 0;
  return krill;
}
