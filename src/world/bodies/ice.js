// The shell of ice over a hidden sea, and the holes in it. Whoever rams it hard enough breaks through, three weaker blows at the same place do it as well, and
// after a while the water wells up and freezes over from the rim. How a hole looks stands in ice/.
import { Vector4 } from 'three';
import { abs, linear, lerp, max, min, smoothstep, v3 } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { createFloes } from './ice/floes.js';
import { axesOf, HOLES, insideOf, OUTLINE, REACH } from './ice/outline.js';
import { createShaft } from './ice/shaft.js';

/** seconds after which a hole begins to well up and to freeze, until it is closed, and until nobody can tell any more where it was */
const LASTS = { open: 78, wells: 10, freezes: 34, scar: 32 };
const CLOSED = LASTS.open + LASTS.wells + LASTS.freezes;
const HEALED = CLOSED + LASTS.scar;
const THAWS = 6; // for each second that somebody is in a hole it is so many seconds younger
/** least: a weaker blow leaves no harm, each: any other one does at least so much, forgets: seconds after which the ice is whole again, blows: places it remembers */
const BLOWS = { least: 0.25, each: 0.34, forgets: 25, places: 4 };
const SAME = 0.5; // so many radii from its middle a blow opens the same hole again. Farther out there would still be ice, so it breaks one of its own
const RIM = 0.07; // the water stands at least so many thicknesses of the shell below the rim, and
const WELLS_TO = 0.012; // so far below it at the end
const LOOKS = 0.7; // seconds until it looks again how high the rim is. The heights around the eye may have come only now, and they are finer

/** Shader code for bodies/ground.js. head: uniforms and functions. code: runs before the recipe. look: after it, and may change alb, rough, gloss, glow and fine */
export const ICE = {
  head: OUTLINE,
  code: `
  float open=uUnder<.5?openAt(P):-1e5;
  if(open>-.9*uSize&&open+(VOL(P*uR*.11/uSize).g-.5)*1.3*uSize>0.)discard;`,
  look: `
  if(uHoles>.5&&uUnder<.5){
    for(int i=0;i<HOLES;i++){
      vec4 was=uHoleOf[i];
      if(was.z<=0.||distance(P,uHoleAt[i].xyz)*uR>was.x*1.6)continue;
      // ice that has just grown is dark and smooth as glass, with clouds of air in it. The older it is, the more it looks like all the rest
      vec2 q=besideHole(i,P);
      float young=smoothstep(-.4,1.6,insideOf(q,was.x,was.y)/uSize+(VOL(P*uR*.03/uSize).r-.5)*6.)*was.z,
        milky=smoothstep(.44,.70,VOL(P*uR*.021/uSize).r)*.7;
      young*=mix(.22,1.,exp(-max(length(q)-uHoleAt[i].w,0.)/(5.*uSize)));
      alb=mix(alb,mix(uInk[2]*.10+vec3(.012,.030,.048),vec3(.62,.74,.84),milky*.6),young*.93);
      fine*=1.-.85*young;rough=mix(rough,.16,young);gloss=mix(gloss,1.5,young);glow*=1.-.8*young;
    }
    // the rim is crushed and white
    float edge=exp(min(open,0.)/(1.5*uSize)),bits=VOL(P*uR*.06/uSize).g*.6+VOL(P*uR*.19/uSize).g*.4,crushed=(1.-smoothstep(.30,.62,bits-edge*.55))*edge;
    alb=mix(alb,vec3(.80,.87,.94),crushed*.85);rough=mix(rough,.55,crushed);
    fine+=slope(P*uR*.05/uSize)*(2.2*edge);
  }`,
};

/**
 * One hole. at: the direction of its middle in the space of the world, side, over: the ways along the ground from there. wide: its radius in units right now,
 * 0 is closed. full: the one that it had when it broke. turn: how its outline lies, 0 to 1. level: how high the water stands in it, in units above the
 * radius, rim: how high its lowest edge is. age: seconds since it broke
 * @typedef {{ at: import('three').Vector3, side: import('three').Vector3, over: import('three').Vector3, wide: number, full: number, turn: number,
 *   level: number, rim: number, age: number }} Hole
 */

/**
 * radius: that of the world. level, roof: how high the water below it stands and the underside of the ice, in units above the radius. heightAt(d): how high the
 * ice is in a direction. inward(v): turns a direction in space into the space of the world, see spin.js. isAwake(): a world that sleeps is frozen hard
 * @param {{ radius: number, level: number, roof: number, heightAt: (d: import('three').Vector3) => number, isAwake: () => boolean,
 *   inward: (v: import('three').Vector3) => import('three').Vector3 }} body
 */
export function createIce({ radius, level, roof, heightAt, isAwake, inward }) {
  const dice = createRandom(7);
  /** @type {Hole[]} */
  const holes = Array.from({ length: HOLES }, () => ({
    ...{ at: v3(0, 1, 0), side: v3(1, 0, 0), over: v3(0, 0, 1) },
    ...{ wide: 0, full: 0, turn: 0, level, rim: 0, age: Infinity },
  }));
  const blows = Array.from({ length: BLOWS.places }, () => ({ at: v3(), harm: 0, age: Infinity }));
  const uniforms = {
    uHoleAt: { value: holes.map(() => new Vector4()) },
    uHoleOf: { value: holes.map(() => new Vector4()) },
    uOutline: { value: REACH },
    uHoles: { value: 0 }, // 0: there is none
  };
  let looksIn = LOOKS;
  let parts = []; // what is drawn of them
  let floes = null;
  const d = v3();
  const p = v3();

  /** a direction in space, or a way from the middle of the world, in the space of the world */
  const toOwn = (out) => inward(d.copy(out)).normalize();
  /** units from the middle of a hole along the ground */
  const farFrom = (at) => at.distanceTo(d) * radius;
  /** how high its edge is, where it is lowest */
  function lowestRim({ at, side, over, turn }, wide) {
    let low = heightAt(p.copy(at));
    REACH.forEach((reach, i) => {
      const angle = (i / REACH.length - turn) * Math.PI * 2;
      const far = (reach * wide) / radius;
      p.copy(at)
        .addScaledVector(side, Math.cos(angle) * far)
        .addScaledVector(over, Math.sin(angle) * far);
      low = min(low, heightAt(p.normalize()));
    });
    return low;
  }
  /** the hole that is already there, or one that is closed, or the oldest */
  function holeFor() {
    const here = holes.find((hole) => hole.wide > 0 && farFrom(hole.at) < hole.full * SAME);
    if (here) return here;
    const hole = holes.reduce((old, other) => (other.age > old.age ? other : old));
    hole.full = 0;
    hole.at.copy(d);
    axesOf(hole.at, hole.side, hole.over);
    hole.turn = dice();
    return hole;
  }
  /** its radius, how high its water stands and what is drawn of it, by its age */
  function grow(hole, i) {
    const { full, age, rim } = hole;
    const thick = max(1, rim - roof);
    const frozen = (age - LASTS.open - LASTS.wells) / LASTS.freezes;
    hole.wide = age < CLOSED ? full * (1 - max(0, frozen)) : 0;
    const usual = min(level, rim - RIM * thick);
    hole.level = lerp(usual, rim - WELLS_TO * thick, smoothstep(LASTS.open, LASTS.open + LASTS.wells * 1.4, age));
    const { x, y, z } = hole.at;
    uniforms.uHoleAt.value[i].set(x, y, z, hole.wide);
    uniforms.uHoleOf.value[i].set(full, hole.turn, age < HEALED ? 1 - smoothstep(CLOSED, HEALED, age) : 0, hole.level);
  }

  const ice = {
    uniforms,
    holes,
    /** how far p is inside a hole, in units to its edge. Below 0 there is ice. out: the way from the middle of the world to p */
    openAt(out) {
      let most = -Infinity;
      toOwn(out);
      for (const { at, side, over, wide, turn } of holes)
        if (wide > 0 && farFrom(at) < wide * 3) most = max(most, insideOf(d.dot(side) * radius, d.dot(over) * radius, wide, turn));
      return most;
    },
    /**
     * How high the water stands there, in units above the radius. In a hole in a valley it is lower than anywhere else, or it would stand above the ice, and in one
     * that is about to freeze over it is higher
     */
    levelAt(out) {
      let off = 0; // from where it usually is
      toOwn(out);
      for (const hole of holes) {
        if (hole.wide <= 0) continue;
        const here = (hole.level - level) * (1 - smoothstep(hole.full * 1.2, hole.full * 4, farFrom(hole.at)));
        if (abs(here) > abs(off)) off = here;
      }
      return level + off;
    },
    /**
     * Somebody breaks through. out: the way from the middle of the world to the place, wide: radius of the hole in units, lift: how fast the ice is thrown up,
     * in units a second, below 0 it is pushed down
     */
    open(out, wide, lift = -10) {
      toOwn(out);
      const hole = holeFor();
      hole.full = max(hole.full, wide);
      hole.age = 0;
      hole.rim = lowestRim(hole, hole.full);
      grow(hole, holes.indexOf(hole));
      uniforms.uHoles.value = 1;
      floes?.scatter(holes.indexOf(hole), lift);
      return hole;
    },
    /**
     * Somebody runs against it, from above or from below. force: 1 breaks it at once, weaker blows at the same place add up. wide: radius of the hole that it
     * would make, lift: see open(). Tells what the ice does
     * @returns {'holds' | 'cracks' | 'breaks'}
     */
    ram(out, force, wide, lift) {
      if (force < BLOWS.least || !isAwake()) return 'holds';
      toOwn(out);
      let blow = blows.find(({ at, age }) => age < BLOWS.forgets && farFrom(at) < wide * 1.2);
      if (!blow) {
        blow = blows.reduce((old, other) => (other.age > old.age ? other : old));
        blow.at.copy(d);
        blow.harm = 0;
      }
      blow.harm += max(BLOWS.each, force);
      blow.age = 0;
      if (blow.harm < 1) return 'cracks';
      blow.age = Infinity;
      ice.open(out, wide, lift);
      return 'breaks';
    },
    /**
     * An animal is there for dt seconds: it pushes the floes aside, and no hole freezes over around it. out: as above, height: in units above the radius, size:
     * half its length
     */
    stir(out, height, size, dt) {
      toOwn(out);
      holes.forEach((hole, i) => {
        if (hole.wide <= 0 || farFrom(hole.at) > hole.full + size) return;
        const isInside = height < hole.rim + size && height > roof - size;
        if (isInside && hole.age > LASTS.open) hole.age = max(LASTS.open, hole.age - THAWS * dt);
        floes?.push(i, { x: d.dot(hole.side) * radius, y: d.dot(hole.over) * radius, z: height - hole.level, wide: size }, dt);
      });
    },
    /**
     * what one sees of the holes. look: { uniforms, defines, parent } of the ground, ink: the colours of the world, air: that of its air, or black
     * @param {any} look @param {{ ink: string[], air: import('three').Vector3 }} colours
     */
    draw(look, { ink, air }) {
      const [other, usual, dark] = ink.map(linear);
      const [, , , lamp] = look.uniforms.uFloor.value; // the same light that shines on the floor of the sea
      // crust: the ice as it lies in the light, clear: inside of it, dark: in the deep, lamp: what glows below it
      const tones = { crust: usual, clear: v3().lerpVectors(usual, other, 0.5), dark, lamp, air };
      const shared = { ...look, tones, roof };
      floes = createFloes(shared, holes);
      parts = [createShaft(shared), floes];
    },
    /** @param {number} dt */
    update(dt) {
      for (const blow of blows) blow.age += dt;
      if (!uniforms.uHoles.value) return;
      let left = 0;
      looksIn -= dt;
      holes.forEach((hole, i) => {
        if (hole.age > HEALED) return;
        hole.age += dt;
        if (looksIn < 0 && hole.wide > 0) hole.rim = lowestRim(hole, hole.full);
        grow(hole, i);
        if (hole.age <= HEALED) left++;
      });
      uniforms.uHoles.value = left;
      if (looksIn < 0) looksIn = LOOKS;
      for (const part of parts) part.update(dt, holes);
    },
    dispose() {
      for (const part of parts) part.dispose();
    },
  };
  return ice;
}
