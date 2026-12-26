// One geyser, volcano, fountain of light or whirl of dust: what it is like, when it blows, what hangs over it and how strongly it throws you up.
import { clamp, cos, linear, max, min, sin, smoothstep, sqrt, v3 } from '../../core/math.js';
import { LEVELS } from '../../render/plumes.js';

/**
 * rest: seconds between two eruptions, lasts: of one. high: how high it reaches, as a share of the radius, and in units at least and at most. wide: radius of the
 * mouth, as a share of that height. push: units a second at which it throws up, at its foot. idle: the share of its power that is left while it rests, so that you
 * know where it is. cloud: what hangs over it, see render/plumes.js. ink: what flies up, and its glow. Without it they come from the world
 */
const KINDS = {
  geyser: {
    rest: [24, 70],
    lasts: [8, 13],
    high: 0.055,
    units: [70, 230],
    wide: 0.055,
    push: 150,
    idle: 0.035,
    cloud: 'steam',
    ink: ['#e4f2ff', null],
  },
  volcano: {
    rest: [26, 75],
    lasts: [11, 17],
    high: 0.065,
    units: [90, 260],
    wide: 0.13,
    push: 135,
    idle: 0.04,
    cloud: 'ash',
    ink: ['#6b5f63', '#ff7a1c'],
  },
  sparks: {
    rest: [18, 55],
    lasts: [7, 11],
    high: 0.05,
    units: [60, 200],
    wide: 0.06,
    push: 130,
    idle: 0.05,
    cloud: 'jets',
    ink: ['#000000', null],
  },
  whirl: {
    rest: [8, 30],
    lasts: [26, 48],
    high: 0.05,
    units: [60, 190],
    wide: 0.09,
    push: 85,
    idle: 0,
    cloud: 'dust',
    ink: [null, '#000000'],
  },
};
const THIN = 0.2; // air as thick as this holds back what flies up. Without it steam and ash spread like a fan
const CLIMBS = { first: 2.2, last: 7 }; // seconds in which steam gets to the top, and in which the last of it has gone
const STRAY = 9; // units a second at which a whirl wanders over the ground
const WAVERS = 0.18; // how much it turns on its way, in radians
const NOTHING = 0.1; // so weak a stream carries nobody

/** @typedef {ReturnType<typeof createVent>} Vent */

const a = v3();
const b = v3();

/**
 * direction: where it stands, in the space of the world
 * @param {import('../bodies/record.js').Body} body
 * @param {import('../../data/vents.js').VentSpec} spec
 * @param {{ direction: import('three').Vector3, random: ReturnType<typeof import('../../core/random.js').createRandom>, time: number }} at
 */
export function createVent(body, spec, { direction, random, time }) {
  const kind = KINDS[spec.kind];
  const { ink: inks, air } = body.spec;
  const [matter, glow] = spec.ink ?? kind.ink;
  const lamp = spec.lamp ? linear(inks[spec.lamp]) : linear(inks[5] ?? inks[4] ?? inks[0]).lerp(body.air, 0.4);
  const high = spec.high ? spec.high * body.radius : clamp(body.radius * kind.high, ...kind.units) * random.span(0.75, 1.25);
  const isAiry = !!air && (air.thick ?? 1) > THIN;
  return {
    kind: spec.kind,
    body,
    direction,
    high,
    wide: high * kind.wide,
    push: kind.push,
    idle: kind.idle,
    matter: linear(matter ?? inks[1] ?? '#ffffff'),
    glow: glow ? linear(glow) : lamp,
    isAiry,
    cloud: spec.cloud ?? (isAiry || spec.kind === 'whirl' ? kind.cloud : 'fan'),
    always: !!spec.always,
    own: random(), // no two of them look the same
    place: v3(), // in space, on the ground
    up: v3(0, 1, 0),
    way: random.span(0, 6), // in which direction a whirl wanders
    began: spec.always ? -1e3 : -Infinity, // the time at which it erupted last, and
    lasts: spec.always ? Infinity : 0, // for how long
    next: time + random.span(2, kind.rest[1]), // when it erupts by itself
    hasRumbled: false,
    power: 0, // 0..1, right now
    column: new Float32Array(LEVELS), // how much steam has come up to each height, 0..1
  };
}
/** it erupts by itself some time after t. Nobody saw the eruption that it should have had before */
export function wait(vent, t, random) {
  Object.assign(vent, { next: t + random.span(2, KINDS[vent.kind].rest[1]), hasRumbled: false });
}
/** it begins to blow at the time t */
export function erupt(vent, t, random) {
  const { lasts, rest } = KINDS[vent.kind];
  Object.assign(vent, { began: t, lasts: random.span(...lasts), hasRumbled: false });
  vent.next = t + vent.lasts + random.span(...rest);
}
/** what blows at the bottom climbs from level to level, and what hangs up there thins out slowly */
export function climb({ column, power }, dt) {
  for (let i = LEVELS - 1; i >= 0; i--) {
    const below = i ? column[i - 1] : power;
    column[i] += (below - column[i]) * min(1, (dt * LEVELS) / (below > column[i] ? CLIMBS.first : CLIMBS.last));
  }
}
/** a whirl never stays where it is */
export function wander(vent, dt, random) {
  vent.way += random.span(-1, 1) * sqrt(dt) * WAVERS; // by the root, or many small steps would come to less than a few large ones
  a.set(-vent.direction.z, 0, vent.direction.x).normalize();
  b.crossVectors(vent.direction, a);
  const far = (STRAY * dt) / vent.body.radius;
  vent.direction
    .addScaledVector(a, cos(vent.way) * far)
    .addScaledVector(b, sin(vent.way) * far)
    .normalize();
}
/** 0..1, how much of its stream reaches the place p */
export function reaches({ power, place, up, high, wide }, p) {
  if (power < NOTHING) return 0;
  a.subVectors(p, place);
  const height = a.dot(up);
  if (height < -wide || height > high * 1.15) return 0;
  const room = wide * 1.3 + 6 + max(0, height) * 0.14;
  const aside = a.addScaledVector(up, -height).length();
  return power * (1 - smoothstep(0.55, 1.1, aside / room)) * sqrt(max(0, 1 - height / (high * 1.15)));
}
