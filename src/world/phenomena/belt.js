// The asteroid belt between two planets. Only the rocks near the eye are drawn as stones, the rest is a band of faint points.
import { abs, cos, hypot, lerp, max, sin, TAU, v3 } from '../../core/math.js';
import { instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createStones, TURN } from '../stone.js';
import { createGrains } from './parts/grains.js';
import { addPart, createGroup, disposeGroup, wrapInto } from './parts/space.js';
import { createStars } from './parts/stars.js';
import { STONE } from './parts/stones.js';

const HIGH = 2200; // above and below the plane of the planets
/**
 * The stones crowd in the middle, and there you are slowest. So the way through is short, and none of them flashes by unseen. Shares of the way from there to an
 * edge: up to the first one every stone is there, beyond the second one none
 */
const CROWD = { all: 0.1, none: 0.4 };
const LUMP = 1.7; // no lump of a stone stands farther out than so many times its size

/**
 * Many pebbles, some rocks, and boulders in a wider box, each cut as finely as they need it. The stones are as large as they are for you, so size and box are
 * counted in units of the world
 */
const sortsOfStones = () => [
  { count: byTier(90, 160, 240), detail: byTier(2, 3, 3), size: [3, 15], box: 1900 },
  { count: byTier(90, 160, 240), detail: byTier(2, 3, 3), size: [3, 15], box: 1900 },
  { count: byTier(24, 44, 70), detail: byTier(5, 8, 9), size: [14, 75], box: 2700 },
  { count: byTier(26, 46, 76), detail: byTier(7, 10, 11), size: [40, 270], box: 8400 },
];

/** Stones of one sort. They fill a box that moves with the eye, wrapped, so they stay where they are. player: they make way for whoever swims through */
function addStones({ count, detail, size, box }, { shape, random, scale, inside, player, parent }) {
  const seeds = [];
  const turns = [];
  for (let i = 0; i < count; i++) {
    const radius = lerp(size[0], size[1], random() ** 3);
    seeds.push(random(), random(), random(), radius);
    turns.push(random.span(-1, 1), random.span(-1, 1), random.span(-1, 1), random.span(0.03, 0.3) / (1 + radius / 60));
  }
  const geometry = createStones(count, detail, shape, true);
  geometry.setAttribute('aSeed', instanced(seeds, 4));
  geometry.setAttribute('aTurn', instanced(turns, 4));
  const shift = v3();
  const swimmer = v3(); // you, seen from the eye
  const stones = addPart(
    geometry,
    {
      defines: { ICE: 0 },
      uniforms: { uShift: { value: shift }, uSwimmer: { value: swimmer } },
      before(eye) {
        wrapInto(box, shift.copy(eye).multiplyScalar(-scale));
        swimmer.subVectors(player, eye).multiplyScalar(scale);
      },
      vs: `
        attribute vec4 aSeed,aTurn;
        uniform vec3 uShift,uSwimmer;
        centroid varying vec3 vP,vN,vW;
        varying vec3 vC;varying mat3 vR;
        ${TURN}${inside}
        void main(){
          const float B=${box.toFixed(1)};
          // o: its place in the box, seen from the eye. k: 0 where the belt has no stone for this place, and they shrink toward the edges of the box
          vec3 o=mod(aSeed.xyz*B+uShift,B)-B*.5;
          float d=length(o),size=aSeed.w,
            k=step(fract(aSeed.x*91.7),inside(uEye+o/UNIT))*(1.-smoothstep(.36*B,.49*B,d));
          // they make way for whoever swims through
          vec3 w=o-uSwimmer;
          float l=max(length(w),.01),need=size*${LUMP.toFixed(2)}+15.;
          o+=w/l*max(0.,need-l)*smoothstep(0.,1.,k);
          // each one tumbles about an axis of its own
          vR=turn(normalize(aTurn.xyz+.01),uT*aTurn.w+aTurn.x*9.);
          vP=position*(1.+size*.05);vN=vR*normal;vC=aTurn.xyz;
          o+=vR*position*size*k;
          vW=cameraPosition+o;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*o,1.);
        }`,
      fs: STONE,
    },
    0,
    parent,
  );
  stones.userData.onlyNear = true;
}

/** all the others, far away */
function addFaintOnes({ distance, wide }, random, parent) {
  const count = byTier(2600, 5200, 9000);
  const places = [];
  const looks = [];
  for (let i = 0; i < count; i++) {
    const t = random() * TAU;
    const r = distance + (random() + random() + random() - 1.5) * 0.62 * wide;
    places.push(cos(t) * r, (random() + random() - 1) * HIGH * 0.8, sin(t) * r);
    const light = random.span(0.3, 1.1);
    looks.push(light, light * 0.74, light * 0.62, random.span(7, 26));
  }
  createStars(places, looks, { parent, near: 1500, largest: 0.006 });
}

/** distance: from the Sun to its middle. wide: from there to its edges */
export function belt({ distance, wide, scale }, { random, world }) {
  const group = createGroup(world.sun.position, scale);
  const inside = `
    // 0 to 1, how close the stones are at p: a ring around the Sun that thins out toward its edges, above and below
    float inside(vec3 p){
      float r=length(p.xz)-${distance.toFixed(1)};
      return (1.-smoothstep(${CROWD.all.toFixed(2)},${CROWD.none.toFixed(2)},abs(r)/${wide.toFixed(1)}))
        *(1.-smoothstep(.35,1.,abs(p.y)/${HIGH.toFixed(1)}));
    }`;

  const player = v3(0, 1e9, 0);
  for (const [i, sort] of sortsOfStones().entries()) addStones(sort, { shape: i * 3 + 2, random, scale, inside, player, parent: group });
  createGrains(byTier(160, 300, 480), random, {
    parent: group,
    box: 760,
    size: 0.5,
    inside,
    colour: 'vec3 grain(float h){return mix(vec3(1.,.72,.5),vec3(.6,.7,1.),h)*.7;}',
  });
  addFaintOnes({ distance, wide }, random, group);
  const position = group.localToWorld(v3(distance, 0, 0));
  return {
    group,
    position,
    update(dt, eye, you) {
      const r = hypot(eye.x, eye.z);
      if (r > 1) group.localToWorld(position.set(eye.x, 0, eye.z).multiplyScalar(distance / r));
      player.copy(you?.position ?? eye);
    },
    grainsWithin: wide + HIGH,
    room: (p) => 360 + max(0, abs(hypot(p.x, p.z) - distance) - wide * CROWD.all, abs(p.y) - HIGH * 0.7),
    dispose: () => disposeGroup(group),
  };
}
