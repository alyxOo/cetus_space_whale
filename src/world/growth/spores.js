// What plants let go of when somebody brushes past or a song runs over them: small lights that rise, drift with the wind and go out. By night a few of them are
// always on their way.
import { floor, max, min, smoothstep, sqrt, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { byTier, shared } from '../../render/stage.js';
import { createPool } from '../effects/pool.js';
import { NUMBERS } from './beds.js';
import { colourOf } from './tones.js';

const CLOSE = 150; // units from the eye. Farther away nobody would see them
const BRUSHED = { reach: 5, each: 0.6 }; // units around a humpback, and how many a small plant lets go of while one length of the animal passes. Large ones more
const SUNG = { plants: 9, each: 19 }; // so many plants are asked in every frame, and how many each of them lets go of in a second while the ring is there
const IDLE = 1.6; // a second, by night and without any reason
const LASTS = [2.2, 5.5]; // seconds
const SIZE = [0.05, 0.13]; // units
const HUMPBACK = 12.6; // units from nose to tail

const place = v3();
const out = v3();
const speed = v3();
/** as often as `many` says on average. Half of one is one every other time */
const times = (many) => floor(many + chance());

/** @param {import('three').Group} parent */
export function createSpores(parent) {
  const most = byTier(140, 300, 460);
  const pool = createPool(most, ['aPlace', 'aSpeed', 'aColour'], {
    vs: `attribute vec4 aPlace,aSpeed,aColour;varying vec2 vQ;varying vec4 vC;
      void main(){
        float t=uT-aPlace.w,k=clamp(t/max(aSpeed.w,.01),0.,1.),on=step(0.,t)*smoothstep(0.,.08,k)*(1.-smoothstep(.6,1.,k)),own=fract(aSpeed.w*7.13);
        vec3 way=aSpeed.xyz*t+vec3(sin(t*1.7+own*40.),sin(t*1.3+own*70.),cos(t*1.5+own*55.))*(.25+.35*t);
        vec4 m=modelViewMatrix*vec4(aPlace.xyz+way,1.);
        // it blinks like something alive, and is never smaller than a pixel can show
        float blink=.45+.55*pow(.5+.5*sin(t*(2.2+3.*own)+own*50.),2.),size=max(aColour.w*3.2,-m.z*.0016);
        vQ=position.xy;m.xy+=vQ*size*step(.001,on);gl_Position=projectionMatrix*m;
        vC=vec4(aColour.rgb*blink*min(1.,aColour.w*3.2/size),on*smoothstep(.6*uSize,4.*uSize,-m.z));
      }`,
    fs: `varying vec2 vQ;varying vec4 vC;
      void main(){float r=dot(vQ,vQ);gl_FragColor=vec4(vC.rgb*(exp(-r*9.)*.8+3.4*exp(-r*70.))*(1.-smoothstep(.75,1.,r)),vC.a);}`,
  });
  parent.add(pool.mesh);
  pool.mesh.visible = false;
  const { aSpeed, aColour } = pool.slots;
  /** the beds around the eye @type {import('./beds.js').Bed[]} */
  const near = [];
  let isNew = false;
  let idle = 0;
  let left = 0; // so many may start now. Never so many that one of them would have to go out early to make room

  /** One of them starts from the crown of a plant. i: where its numbers begin, see beds.js. way: where somebody swims who takes it along, in space */
  function letGo({ body, crops, beds: { plants }, night }, i, way = null) {
    if (left < 1) return;
    left--;
    const tall = plants[i + 3];
    const number = plants[i + 6];
    const { kind, tones, glows = 1 } = crops[floor(number)];
    body.own.outward(out.fromArray(plants, i));
    place.copy(out).multiplyScalar(body.radius).add(body.position);
    const height = kind.wet ? body.exactFloor(place) : body.exactGround(place);
    place.addScaledVector(out, height + tall * chance.span(0.45, 0.95)).add(chance.ball(speed).multiplyScalar(tall * kind.wide));
    chance.ball(speed).multiplyScalar(0.8).addScaledVector(out, chance.span(0.5, 1.9));
    if (way) speed.addScaledVector(way, 0.12);
    const slot = pool.next();
    pool.place(slot, place, shared.uT.value);
    aSpeed.setXYZW(slot, speed.x, speed.y, speed.z, chance.span(...LASTS));
    const colour = colourOf(tones[number % 1 > 0.68 ? 4 : 3], body.uniforms.uInk.value);
    const bright = (0.55 + 1.1 * night) * (0.5 + 0.5 * glows);
    aColour.setXYZW(slot, colour.x * bright, colour.y * bright, colour.z * bright, chance.span(...SIZE) * min(1.6, 0.6 + tall * 0.06));
    isNew = true;
  }

  const taken = v3(); // the way of the animal, in space
  /** Whoever swims through leaves takes some of their light along */
  function brush(scene, dt) {
    const { body, crops, beds, animal } = scene;
    const { at, velocity, size } = animal;
    const high = at.length();
    const reach = BRUSHED.reach * size;
    const passed = (velocity.length() * dt) / (HUMPBACK * size); // lengths of the animal
    body.own.outward(taken.copy(velocity));
    /** how far from the point below it something stands */
    const farFrom = (direction) => direction.distanceTo(speed.copy(at).divideScalar(high)) * high;
    for (const { first, count, crop, height, at: middle } of near) {
      const { each, tall, wide } = crops[crop].kind;
      const above = high - body.radius - height;
      if (above > tall[1] + reach || farFrom(middle) > 2.9 * sqrt(each) + reach) continue;
      for (let i = first * NUMBERS; i < (first + count) * NUMBERS; i += NUMBERS) {
        const own = beds.plants[i + 3];
        if (above > own + reach || farFrom(place.fromArray(beds.plants, i)) > own * wide + reach) continue;
        for (let n = times(passed * BRUSHED.each * max(1, own * 0.25)); n > 0; n--) letGo(scene, i, taken);
      }
    }
  }

  return {
    mesh: pool.mesh,
    /**
     * @param {number} dt
     * @param {{ body: import('../bodies/record.js').Body, crops: import('./grounds.js').Crop[], hidden: boolean[], beds: import('./beds.js').Beds,
     *   here: import('three').Vector3, sun: import('three').Vector3, animal: { at: import('three').Vector3, velocity: import('three').Vector3, size: number } | null,
     *   waves: ReturnType<typeof import('../bodies/waves.js').createWaves> }} around  here: the eye, sun: its direction. Both and the animal in the space of the world
     */
    update(dt, around) {
      const { body, beds, hidden, here, sun, animal, waves } = around;
      pool.mesh.visible = true;
      const distance = here.length();
      near.length = 0;
      for (const bed of beds.list) {
        if (!bed.count || hidden[bed.crop]) continue;
        place.copy(bed.at).multiplyScalar(body.radius + bed.height);
        if (place.distanceTo(here) < CLOSE) near.push(bed);
      }
      if (!near.length) return;
      left = min(most * 0.1, left + (dt * most) / LASTS[1]);
      const night = 1 - smoothstep(-0.12, 0.16, here.dot(sun) / distance);
      const scene = { ...around, night };
      const anybody = () => {
        const { first, count } = chance.pick(near);
        return (first + floor(chance() * count)) * NUMBERS;
      };
      idle += dt * IDLE * night;
      for (; idle > 1; idle--) letGo(scene, anybody());
      if (waves.uniforms.uSongs.value)
        for (let k = 0; k < SUNG.plants; k++) {
          const i = anybody();
          body.own.outward(place.fromArray(beds.plants, i)).multiplyScalar(body.radius).add(body.position);
          for (let n = times(waves.at(place) * SUNG.each * dt); n > 0; n--) letGo(scene, i);
        }
      if (animal) brush(scene, dt);
      if (isNew) pool.changed();
      isNew = false;
    },
    dispose() {
      pool.mesh.removeFromParent();
      pool.mesh.geometry.dispose();
      pool.mesh.material.dispose();
    },
  };
}
