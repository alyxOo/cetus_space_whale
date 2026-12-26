// What flies up where an animal lies on a ground: each ground answers in its own way. How the single grain looks stands in world/effects/grains.js.
import { clamp, floor, max, min, smoothstep, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { tonesOf } from './tones.js';

/**
 * One thing that flies up. All numbers are for a humpback that slides along without hurry, spans are from the least to the most
 * @typedef {object} Jet
 * @property {import('../../../world/effects/grains.js').Grain} kind
 * @property {number} rate how many a second
 * @property {number} burst how many at once at a hard landing
 * @property {[number, number]} size units
 * @property {[number, number]} seconds
 * @property {[number, number]} out how fast it flies off to the side, in units a second
 * @property {[number, number]} up and up
 * @property {[number, number]} along the share of the speed of the animal that it takes along
 * @property {number} fall how fast it falls, compared with a stone
 * @property {'usual' | 'other' | 'glow' | 'both'} tone
 */
/** @type {(jet: Partial<Jet>) => Jet} */
const jet = (more) => ({
  kind: 'grain',
  rate: 10,
  burst: 10,
  size: [1, 2],
  seconds: [1, 2],
  out: [2, 6],
  up: [2, 6],
  along: [0.15, 0.45],
  fall: 1,
  tone: 'both',
  ...more,
});

const grit = jet({
  ...{ kind: 'grain', rate: 60, burst: 80, size: [0.01, 0.028], seconds: [0.7, 1.6] },
  ...{ out: [2, 10], up: [4, 12], along: [0.2, 0.7] },
});
const curtain = jet({
  ...{ kind: 'sheet', rate: 26, burst: 22, size: [1.2, 2.4], seconds: [0.6, 1.3] },
  ...{ out: [3, 10], up: [3, 9.5], along: [0.25, 0.7] },
});
const billows = jet({
  ...{ kind: 'cloud', rate: 13, burst: 18, size: [1.8, 3.4], seconds: [2.6, 4.8] },
  ...{ out: [4, 13], up: [3.5, 11], along: [0.1, 0.55], fall: 0.05 },
});
const splinters = jet({
  ...{ kind: 'chip', rate: 30, burst: 46, size: [0.08, 0.32], seconds: [1, 2.1] },
  ...{ out: [2, 10], up: [4, 12], along: [0.2, 0.7] },
});

/** @type {Record<import('../../../world/surfaces.js').Stuff, Jet[]>} */
const PLUMES = {
  sand: [billows, curtain, grit],
  dust: [
    { ...billows, rate: 9 },
    { ...curtain, rate: 8 },
    { ...grit, rate: 26 },
  ],
  snow: [
    { ...billows, rate: 8, fall: 0.05, seconds: [2.8, 5] },
    { ...curtain, rate: 7 },
    { ...grit, kind: 'flake', rate: 80, burst: 90, size: [0.035, 0.1], seconds: [1.6, 3.6], fall: 0.7 },
  ],
  ash: [
    { ...billows, rate: 10, size: [1.1, 2.1], seconds: [3, 5], fall: 0.03, tone: 'other' },
    { ...grit, kind: 'flake', rate: 26, size: [0.05, 0.13], seconds: [1.6, 3], fall: 0.35, tone: 'other' },
    { ...grit, kind: 'spark', rate: 22, burst: 60, size: [0.028, 0.06], seconds: [0.8, 2.2], up: [3, 10], fall: 0.3, tone: 'glow' },
  ],
  leaves: [
    { ...grit, kind: 'leaf', rate: 30, burst: 46, size: [0.16, 0.42], seconds: [2.2, 4.4], out: [1.5, 8], up: [5, 15], fall: 0.42 },
    { ...billows, rate: 2.5, size: [0.8, 1.5], tone: 'other' },
    { ...grit, rate: 14, tone: 'other' },
  ],
  earth: [
    { ...grit, rate: 60, size: [0.045, 0.15], tone: 'other' },
    { ...curtain, rate: 9, tone: 'other' },
    { ...billows, rate: 5 },
    { ...grit, kind: 'leaf', rate: 7, burst: 14, size: [0.12, 0.28], seconds: [2, 3.6], up: [4, 12], fall: 0.42 },
  ],
  salt: [splinters, { ...grit, rate: 50 }, { ...billows, rate: 4, seconds: [1.6, 3] }],
  ice: [
    { ...splinters, rate: 34 },
    { ...grit, kind: 'flake', rate: 60, size: [0.025, 0.06], seconds: [1, 2.4], fall: 0.6 },
    { ...curtain, rate: 20, size: [1, 2], up: [2.5, 8] },
    { ...billows, rate: 6, size: [0.9, 1.8], seconds: [1.6, 3] },
  ],
  crystal: [
    { ...splinters, rate: 44, size: [0.12, 0.5], up: [5, 15] },
    { ...curtain, rate: 7, size: [0.8, 1.6] },
    { ...grit, kind: 'spark', rate: 16, burst: 40, size: [0.03, 0.055], seconds: [0.6, 1.5], tone: 'glow' },
  ],
  metal: [
    {
      ...grit,
      kind: 'spark',
      rate: 90,
      burst: 120,
      size: [0.026, 0.055],
      seconds: [0.5, 1.4],
      up: [2, 9],
      along: [0.4, 0.95],
      tone: 'glow',
    },
    { ...billows, rate: 1.6, size: [0.6, 1.1], seconds: [1, 2], tone: 'other' },
  ],
  water: [
    { ...grit, kind: 'drop', rate: 70, burst: 110, size: [0.04, 0.16], up: [4, 12] },
    { ...curtain, rate: 12 },
    { ...billows, rate: 5, seconds: [1.2, 2.2] },
  ],
  gas: [{ ...billows, rate: 9, burst: 16, size: [1.8, 3.4], fall: 0 }],
  // it sprays up on both sides as water does before a ship, and falls back into the glow
  fire: [
    { ...curtain, kind: 'flame', rate: 34, burst: 40, size: [1.1, 2.6], seconds: [0.7, 1.5], out: [5, 14], up: [4, 13], fall: 0.9 },
    { ...grit, kind: 'spark', rate: 46, burst: 110, size: [0.05, 0.13], seconds: [0.9, 2.2], up: [6, 22], fall: 0.8, tone: 'glow' },
  ],
};
/** dust where there is no air flies in wide arcs and takes its time */
const AIRLESS = {
  cloud: { kind: 'plume', seconds: [4, 7], up: [3, 8], fall: 0.2 },
  grain: { seconds: [2, 4], fall: 0.26 },
  sheet: { seconds: [1.4, 2.4], fall: 0.26 },
};
/** and in a sea the water holds everything, on its floor as well as below the ice */
const SUNK = {
  cloud: { seconds: [4, 7], fall: 0.01 },
  grain: { fall: 0.12, up: [2, 6] },
  sheet: { fall: 0.12, up: [1.5, 4] },
  chip: { fall: 0.12, up: [2, 6] },
  flake: { fall: 0.05, up: [1.5, 4] },
};

const STONE = 22; // units a second squared for a humpback
const USUAL = 30; // units a second at which a humpback slides along
const LEAST = 0.12; // a lighter touch stirs up nothing
const CALM = 0.3; // so much is left of it in the middle of a dark spot on a star
const MOST = 26; // of one kind at once, however slowly the pictures come
const NIGHT = [0.12, -0.12]; // the sine of how high the sun stands: at the first the ground begins to light up what flies over it, at the second it does so fully
/** how much brighter that makes it, how much of the light of the ground there is in its colour, and how much of all that is left for smoke and soil */
const LIT = { bright: 1.9, tinted: 0.55, dark: 0.25 };

const fall = v3();
const side = v3();
const spot = v3();
const push = v3();
const colour = v3();

/** Does it touch the ice from the sea below? Up is away from what one touches, so there it leads down to the middle of the world, and what falls floats up */
export const isBelowIce = ({ body, place, up }) => up.dot(push.subVectors(place, body.position)) < 0;

/** 0 to 1, how lively the ground is that it touches: a dark spot on a star is calmer than the rest of it */
export const heatAt = ({ body, place }) => (body?.heat ? CALM + (1 - CALM) * body.heat(place) : 1);

/** effects: see world/effects.js, sun(): where the sun is */
export function createPlumes(effects, sun) {
  const owed = new Map(); // what is left of each jet when a part of a grain was due
  let hand = 1; // the side that the next one flies to. They take turns, so that there is as much on the left as on the right
  let who = null; // the animal, and
  let touch = null; // what it touches, while a burst is thrown up

  const isOnFloor = ({ body, stuff, place }) => stuff === 'sand' && !!body.deep && place.distanceTo(body.position) < body.radius - 2;
  /** the jets of the ground right there */
  function* jetsOf(there) {
    const { body, stuff } = there;
    const isSunk = isOnFloor(there) || isBelowIce(there);
    const changes = isSunk ? SUNK : body.spec.air || body.stuff === 'gas' || stuff === 'water' ? null : AIRLESS;
    for (const one of PLUMES[stuff]) yield { one, look: changes?.[one.kind] ? { ...one, ...changes[one.kind] } : one };
  }
  /**
   * so many of one jet. from: where they begin, or null for both sides of the belly. power: how fast they fly, 1 is usual
   * @param {number} count @param {Jet} look @param {import('three').Vector3 | null} from @param {number} power
   */
  function throwUp(count, look, from, power) {
    const { up, body, stuff, place } = touch;
    const { spec, girth, length, forward, speed } = who;
    const { view } = spec;
    const tones = tonesOf(body, isOnFloor(touch) ? 'floor' : stuff);
    side.crossVectors(forward, up).normalize();
    fall.copy(up).multiplyScalar(-STONE * view ** 0.8 * look.fall);
    const dark = 1 - smoothstep(NIGHT[1], NIGHT[0], spot.subVectors(sun(), place).normalize().dot(up));
    const lit = tones.shines * dark * (look.tone === 'other' ? LIT.dark : 1);
    effects.grains(count, { kind: look.kind, fall }, () => {
      const way = (hand = -hand);
      if (from)
        chance
          .ball(spot)
          .multiplyScalar(girth * 0.35)
          .add(from);
      else
        spot
          .copy(place)
          .addScaledVector(side, way * girth * chance.span(0.35, 1.05))
          .addScaledVector(forward, length * chance.span(-0.24, 0.2));
      push
        .copy(side)
        .multiplyScalar(way * chance.span(...look.out) * power * view)
        .addScaledVector(up, chance.span(...look.up) * power * view)
        .addScaledVector(forward, chance.span(...look.along) * speed);
      if (look.tone === 'both') colour.lerpVectors(tones.usual, tones.other, chance());
      else colour.copy(tones[look.tone]);
      if (look.kind !== 'spark' && look.kind !== 'flame')
        colour.lerp(tones.glow, LIT.tinted * lit).multiplyScalar(chance.span(0.85, 1.12) * (1 + LIT.bright * lit));
      return [spot, push, chance.span(...look.seconds), colour, chance.span(...look.size) * view];
    });
  }

  return {
    /**
     * Whoever lies on a ground stirs it up as long as the touch lasts. Call it in every frame. animal: anybody, not only you
     * @param {any} animal @param {import('../../flight.js').Flight['touch']} now @param {number} dt
     */
    stir(animal, now, dt) {
      const { strength, body, rub } = now;
      if (strength < LEAST || !body) return owed.clear();
      [who, touch] = [animal, now];
      const pace = clamp(animal.speed / (USUAL * animal.spec.view ** 0.7), 0.15, 3);
      const much = strength * heatAt(now) * (0.25 + 0.75 * pace ** 0.8) * (1 + 0.7 * rub);
      for (const { one, look } of jetsOf(now)) {
        const due = (owed.get(one) ?? chance()) + look.rate * much * dt;
        const count = min(MOST, floor(due));
        owed.set(one, due - floor(due));
        if (count) throwUp(count, look, null, 0.55 + 0.45 * min(2, pace) + 0.2 * rub);
      }
    },
    /** a fin that drags over the ground draws a thin plume of its own. place: where. dt: seconds */
    drag(animal, now, place, dt) {
      if (!now.body) return;
      [who, touch] = [animal, now];
      const [first] = jetsOf(now);
      if (chance() < first.look.rate * 0.4 * dt * now.strength)
        throwUp(1, { ...first.look, size: first.look.size.map((s) => s * 0.55) }, place, 0.6);
    },
    /** all at once, where somebody has landed. power: 0 a soft landing, 1 a hard one */
    land(animal, now, power) {
      if (!now.body || power <= 0) return;
      [who, touch] = [animal, now];
      for (const { look } of jetsOf(now)) throwUp(Math.round(look.burst * power), look, null, 0.7 + 0.8 * max(0.3, power));
    },
  };
}
