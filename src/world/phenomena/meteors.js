// Now and then a shower of shooting stars crosses your way. All of them come from one point in the sky.
import * as THREE from 'three';
import { abs, log, max, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { GLOW, instanced, quad } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { addPart, createGroup, disposeGroup } from './parts/space.js';

const PAUSE = [70, 170]; // seconds between two showers
const LASTS = 28;
const FAR = v3(0, 1e8, 0); // where the landmark waits while nothing falls
const LOW = 3; // radii from the middle of a world. So close to it they fall toward its ground
const FLAT = 0.2; // they come from at least so far above the horizon, 1 is straight from above

/** @param {{ scale: number }} entry @param {{ world?: { bodies: { position: THREE.Vector3, radius: number }[] } }} [around] */
export function meteors({ scale }, { world } = {}) {
  const count = byTier(26, 40, 60);
  const start = instanced(new Float32Array(count * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage);
  const go = instanced(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const geometry = quad();
  geometry.setAttribute('aStart', start);
  geometry.setAttribute('aGo', go);
  geometry.instanceCount = count;
  const group = createGroup(v3(), scale);
  addPart(
    geometry,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: `
        attribute vec4 aStart,aGo;
        varying vec2 vQ;varying vec4 vC;
        void main(){
          float t=uT-aStart.w,k=clamp(t/max(aGo.w,.01),0.,1.),on=step(0.,t)*step(k,.999);
          vec3 v=normalize(aGo.xyz+1e-4),p=aStart.xyz+aGo.xyz*t,e=p-uEye;
          float d=length(e),streak=length(aGo.xyz)*.34*smoothstep(0.,.25,k);
          vec3 s=normalize(cross(v,e)+1e-4);
          vQ=position.xy;
          float w=max(.8,d*.0016)*(.4+.6*(1.-k));
          p+=s*position.x*w-v*(position.y*.5+.5)*streak*on;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          float h=fract(aStart.x*.37);
          vC=vec4(h<.4?vec3(.45,.85,1.):h<.75?vec3(1.,.62,.30):vec3(.45,1.,.62),
            on*smoothstep(0.,.10,k)*(1.-smoothstep(.55,1.,k)));
        }`,
      fs: `
        varying vec2 vQ;varying vec4 vC;
        void main(){
          float t=vQ.y*.5+.5,x=abs(vQ.x);
          gl_FragColor=vec4(vC.rgb*exp(-x*x*5.)*pow(max(1.-t,1e-4),2.2)*1.5+vec3(1.)*exp(-t*22.)*exp(-x*x*9.)*2.2,
            vC.a);
        }`,
    },
    6,
    group,
  );
  const position = FAR.clone();
  const from = v3(0, 1, 0);
  const side = v3();
  const above = v3();
  const spot = v3();
  const up = v3();
  const place = v3();
  const before = v3();
  const travel = v3(); // how fast you move
  let clock = chance.span(30, 90);
  let left = 0;
  let next = 0;
  let slot = 0;
  /** Where they come from: from above and ahead, so that they can be seen. Above is away from a world that is close, or they would rise out of its ground */
  function choosePoint(eye, player) {
    group.localToWorld(place.copy(eye));
    const ground = world?.bodies.find((body) => place.distanceTo(body.position) < body.radius * LOW);
    if (ground) up.subVectors(place, ground.position).normalize();
    else up.set(0, 1, 0);
    chance.ball(from).normalize();
    const high = from.dot(up);
    from.addScaledVector(up, abs(high) - high + 0.5);
    if (player?.forward) from.addScaledVector(player.forward, 0.6);
    from.normalize();
    from.addScaledVector(up, max(0, FLAT - from.dot(up))).normalize();
    side.crossVectors(from, v3(0.3, 0.1, 1)).normalize();
    above.crossVectors(side, from);
  }
  return {
    group,
    position,
    /** events: 'meteors' when a shower begins */
    update(dt, eye, player, tell) {
      travel.subVectors(eye, before).divideScalar(max(dt, 1e-3)).clampLength(0, 4000);
      before.copy(eye);
      if (left <= 0) {
        position.copy(FAR);
        clock -= dt;
        if (clock > 0) return;
        clock = chance.span(...PAUSE);
        left = LASTS;
        next = 0; // since the end of the last shower it has run on, and all that it missed would fall at once
        choosePoint(eye, player);
        tell?.('meteors');
      }
      left -= dt;
      group.localToWorld(position.copy(eye));
      next -= dt;
      while (next < 0 && left > 2) {
        next += -log(1 - chance() * 0.98) * 0.15;
        const speed = chance.span(900, 1900);
        const seconds = chance.span(1.1, 2.4);
        // half way down it passes the place where you will be by then
        spot
          .copy(eye)
          .addScaledVector(travel, seconds * 0.55)
          .addScaledVector(side, chance.span(-1500, 1500))
          .addScaledVector(above, chance.span(-1500, 1500))
          .addScaledVector(from, speed * seconds * 0.55);
        if (player?.forward) spot.addScaledVector(player.forward, 1300);
        slot = (slot + 1) % count;
        start.setXYZW(slot, spot.x, spot.y, spot.z, shared.uT.value);
        go.setXYZW(slot, -from.x * speed, -from.y * speed, -from.z * speed, seconds);
        start.needsUpdate = go.needsUpdate = true;
      }
    },
    /** for tests */
    begin() {
      clock = 0;
    },
    dispose: () => disposeGroup(group),
  };
}
