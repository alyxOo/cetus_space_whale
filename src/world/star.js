// Real stars that you can swim to: a ground of hot gas that rings after a song, a corona around it, loops of fire, and stars that breathe or flare.
// The parts stand in star/: ground.js and corona.js are what one sees of it, loops.js and strands.js the loops, shine.js its light on whoever is close.
import * as THREE from 'three';
import { cos, damp, exp, floor, linear, max, min, sin, smoothstep, TAU, UP, v3 } from '../core/math.js';
import { add, createMaterial, GLOW } from '../render/material.js';
import { shared } from '../render/stage.js';
import { createDome } from './bodies/dome.js';
import { createRecord } from './bodies/record.js';
import { createSpin } from './bodies/spin.js';
import { createWaking } from './bodies/waking.js';
import { CORONA } from './star/corona.js';
import { GROUND } from './star/ground.js';
import { createLoops, SPOT } from './star/loops.js';
import { createShine } from './star/shine.js';
import { drawLoops } from './star/strands.js';

const STAND = { tilt: 7, lean: 0 }; // degrees, for all stars but our own, whose axis is known
const BREATH = 0.012; // how much a pulsing star swells
const SWELLS = 0.7; // how quickly its flares rise in calm motion, as a rate per second. Otherwise they are there at once
const FLARE = { strong: 0.8, fades: 0.5 }; // of a loop that is torn: how bright, compared with those of a flare star, and how quickly it fades, per second
const DIM = 0.6; // so much of its light is missing right over a dark spot
const RINGS = { more: 0.5, fades: 0.14 }; // how much a song makes its ground ring, and how quickly that fades, per second
/** the rings that run over it: units, units a second and units at least, times the height of whoever sings above the ground, and times the radius of the star */
const SONG = { reach: [1900, 2.6, 0.2], speed: [430, 0.8, 0.03], wide: [60, 0.085, 0.008] };
const QUAKE = { reach: 0.95, speed: 0.17, wide: 0.02, strength: 0.95 }; // the same when a loop snaps, in radii
/** how many deep notes it hums back. many: when so many answers are asked for, it is a new song. apart: seconds from one to the next, far: units from the singer */
const ANSWERS = { first: 3, others: 1, many: 10, apart: 1.7, far: 60 };

/** how bright a flare star is right now: quiet for a while, then up at once and slowly down again. every: seconds between two flares */
function flareAt(time, every) {
  const since = time % every;
  const small = (time * 1.7 + 3) % (every * 0.6);
  return max(since < 0.35 ? since / 0.35 : exp(-(since - 0.35) * 0.55), 0.3 * exp(-small * 1.4));
}

/**
 * spec: its description in data/voyages.js with { ink: [dark, middle, bright, white hot], grain: size of the cells, calm: 0 churning giant, 1 like our Sun,
 * pulse: seconds of one breath, flares: seconds between two flares, loops }. parent: the group it is added to. awake: nobody has to wake it any more. marks, waves:
 * what the ground shows of those who swim over it, the same for all worlds of a voyage
 */
export function createStar(spec, { parent, awake, marks, waves }) {
  const { ink, seed = 1, grain = 0.82, calm = 0, glow = ink[1], pulse, flares } = spec;
  const record = createRecord(spec, { air: linear(glow), awake });
  const { position, radius } = record;
  const waking = createWaking(record);
  const spin = createSpin({ ...STAND, ...spec }, { position, toSun: UP });
  const { group, inward, outward } = spin;
  parent.add(group);
  const dome = createDome(radius, 0, inward, true);
  const isAwake = () => !record.sleeps || record.wake >= 1;
  const loops = createLoops(spec.loops, { radius, position, inward, outward, seed, isAwake });
  const shine = createShine(record, linear(ink[1]).lerp(linear(ink[2]), 0.35));
  const flare = { value: 0 };
  const flareFrom = { value: v3().copy(loops.list[0].rise) }; // where it is brightest, in the space of the star
  const rings = { value: 0 };
  let snapped = 0; // how much is left of the flare of the last loop that was torn
  let last = -1; // the number of the last flare that it had by itself
  let swell = 0; // units that its ground stands higher than usual right now
  const uniforms = {
    ...waking.uniforms,
    ...dome.uniforms,
    ...marks.uniforms,
    ...waves.uniforms,
    ...loops.uniforms,
    uInk: { value: ink.map(linear) },
    uR: { value: radius },
    uGrain: { value: grain },
    uCalm: { value: calm },
    uSeed: { value: v3((seed * 17) % 13, (seed * 7) % 11, 0) },
    uCtr: { value: position },
    uFlare: flare,
    uFlareAt: flareFrom,
    uRings: rings,
    uAir: { value: record.air },
  };
  const ball = add(new THREE.Mesh(dome.geometry, createMaterial({ uniforms, ...GROUND })), 0, group);
  ball.onBeforeRender = dome.trim;
  const corona = add(
    new THREE.Mesh(new THREE.SphereGeometry(radius * 2.4, 48, 32), createMaterial({ ...GLOW, uniforms, side: THREE.BackSide, ...CORONA })),
    5,
    parent,
  );
  corona.position.copy(position);
  const strands = drawLoops(loops, { ink: spec.loops.ink, radius, seed, parent: group });
  const toEye = v3();
  const foot = v3();

  /** its own flares, each over another of its loops, and those of loops that were torn */
  function burn(dt, time) {
    snapped *= exp(-dt * FLARE.fades);
    let bright = snapped;
    if (flares) {
      const own = flareAt(time, flares);
      const number = floor(time / flares);
      const loop = loops.list[number % loops.list.length];
      if (number !== last && isAwake()) loop.heard = 1;
      if (own > snapped) flareFrom.value.copy(loop.rise);
      last = number;
      bright = max(bright, own);
    }
    flare.value = shared.uStill.value ? damp(flare.value, bright, SWELLS, dt) : bright;
  }

  return Object.assign(record, {
    kind: 'star',
    axis: spin.axis,
    loops,
    highest: pulse ? radius * BREATH : 0,
    ground: () => swell,
    exactGround: () => swell,
    floor: () => swell,
    exactFloor: () => swell,
    own: { group, inward, outward, carry: spin.carry, height: () => swell, isReady: () => false, readMask: async () => () => 0 },
    /** 0 to 1, how much the ground glows under a place. In a dark spot it is cooler and calmer */
    heat: (p) => loops.heat(inward(toEye.subVectors(p, position)).normalize()),
    async paint() {},
    stream() {},
    async finish() {},
    /**
     * Somebody sings over it, and it rings: waves run over the ground from the place below, and it hums back, deep and for a long time. from: that place, p: who
     * sings, height: above the ground, count: how many answers are asked for. See echo.js for what comes back
     */
    answer(from, p, { height, strength, count }) {
      const [reach, speed, wide] = [SONG.reach, SONG.speed, SONG.wide].map(([least, high, large]) =>
        max(least, height * high, radius * large),
      );
      waves.send(from, { strength, reach: min(reach, radius * 1.5), speed, wide });
      rings.value = min(1, rings.value + RINGS.more * strength);
      loops.hear(p, strength);
      if (!isAwake()) return [];
      const notes = count >= ANSWERS.many ? ANSWERS.first : ANSWERS.others;
      foot.subVectors(from, p).clampLength(0, ANSWERS.far).add(p); // it is heard all around, however high up one is
      return Array.from({ length: notes }, (_, i) => ({
        ...{ rings: 'star', wait: 0.35 + i * ANSWERS.apart, size: 1 - (0.42 * i) / ANSWERS.first, strength: strength * 0.82 ** i },
        place: foot.clone(),
      }));
    },
    /** somebody has swum through a loop: it snaps, a flare rises over it, and the ground trembles from both of its feet */
    snap(loop) {
      loops.tear(loop);
      snapped = FLARE.strong;
      flareFrom.value.copy(loop.rise);
      rings.value = 1;
      const { reach, speed, wide, strength } = QUAKE;
      for (const i of [0, 1])
        waves.send(loops.footOf(loop, i, foot), { strength, reach: reach * radius, speed: speed * radius, wide: wide * radius });
    },
    update(dt, eye, time) {
      if (pulse) {
        const turn = (time * TAU) / pulse;
        swell = radius * BREATH * sin(turn);
        record.rises = (radius * BREATH * TAU * cos(turn)) / pulse;
      }
      group.scale.setScalar(1 + swell / radius);
      spin.turn(dt);
      const distance = toEye.copy(eye).sub(position).length();
      ball.geometry = dome.aim(inward(toEye).normalize(), distance, eye);
      waking.update(group.quaternion);
      rings.value *= exp(-dt * RINGS.fades);
      burn(dt, time);
      loops.update(dt);
      const low = 1 - smoothstep(0, 2 * SPOT, distance / radius - 1);
      const heat = low > 0 ? 1 - DIM * low * (1 - loops.heat(toEye)) : 1; // over a dark spot there is less light
      shine.update(distance, isAwake() ? heat * (1 + flare.value) : 0);
    },
    dispose() {
      shine.putOut();
      strands.dispose();
      ball.material.dispose(); // its mesh is that of all worlds
      corona.geometry.dispose();
      corona.material.dispose();
      parent.remove(group, corona);
    },
  });
}
