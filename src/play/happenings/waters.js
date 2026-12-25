// Into the sea of a world and out of it, as you see and hear it: the splash, bubbles that stream off the skin, the fountain of a leap and the water that runs
// off a body after it, and the trail of whoever glides along the surface. And in the clouds of a giant, thunder. What a splash is made of stands in splash.js.
import { later, now } from '../../core/clock.js';
import { abs, clamp, cos, floor, max, sin, TAU, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { createSplash, strengthOf } from './splash.js';

const RUNS_OFF = { seconds: 2.2, drops: 130 }; // after a leap, drops a second at first
const TRAIL = { seconds: 3, bubbles: 110, usual: 4 }; // after a dive, bubbles a second at first, and later on while it is fast
const SIGHS = [9, 17]; // seconds between two breaths of bubbles down there
/** whoever is so close to the surface, in girths, cuts through it. foam: its radius for a humpback, every: seconds, drops: a second, high: units they fly */
const SKIM = { within: 1.15, foam: 3.2, every: 0.22, drops: 46, high: 1.7, slowest: 0.15 };

const THUNDER = { slow: 420, far: 420 }; // units a second at which it comes, and units from which it is only a murmur

/** so many of something that comes at a rate a second */
const share = (rate, dt) => floor(rate * dt + chance());

/** trip(): the voyage that is loaded. player(): the animal that you are. blowSoon(): it has come up for air */
export function createWaters({ trip, player, effects, audio, blowSoon }) {
  const splash = createSplash({ trip, player, effects });
  const { up, down, spot, side, white, dropSize } = splash;
  const left = { bubbles: 0, foam: 0, sigh: SIGHS[0] }; // seconds
  let dryAt = 0; // game time. It goes on while you leave in the middle of a leap
  let strength = 0; // of the last dive or leap
  let storm = null; // the lightning of the clouds that it was in last, and
  let struck = 0; // how many flashes of it have been heard
  const push = v3();
  const torn = (slow) => push.copy(trip().flight.velocity).multiplyScalar(slow);

  /** a place somewhere on its body */
  function onBody() {
    const { position, forward, right, up: above, length, girth } = player();
    const angle = chance() * TAU;
    return v3()
      .copy(position)
      .addScaledVector(forward, chance.span(-0.42, 0.36) * length)
      .addScaledVector(right, cos(angle) * girth * 0.7)
      .addScaledVector(above, sin(angle) * girth * 0.7);
  }
  /** after a leap the water runs off it and falls back */
  function runOff(dt) {
    const { view: size } = player().spec;
    const { velocity } = trip().flight;
    const much = RUNS_OFF.drops * strength * max(0, (dryAt - now()) / RUNS_OFF.seconds) ** 2;
    effects.grains(share(much, dt), { kind: 'drop', fall: down }, () => [
      onBody(),
      v3()
        .copy(velocity)
        .multiplyScalar(chance.span(0.55, 0.85))
        .add(chance.ball().multiplyScalar(2.4 * size ** 0.5)),
      chance.span(0.7, 1.7),
      white,
      dropSize(size, 0.14),
    ]);
  }
  /** below the surface: the bubbles that came along, some that a fast body tears out of the water, and now and then a breath */
  function bubble(dt) {
    const { spec, blowholes, girth } = player();
    const size = spec.view ** 0.8;
    left.bubbles -= dt;
    left.sigh -= dt;
    const fresh = TRAIL.bubbles * strength * max(0, left.bubbles / TRAIL.seconds) ** 2;
    const count = share(fresh + TRAIL.usual * trip().flight.fast, dt);
    if (count) effects.bubbles(onBody(), count, { up, push: torn(0.35), size: size * 0.38, around: girth * 0.3, top: spot });
    if (left.sigh > 0 || !blowholes?.length) return;
    left.sigh = chance.span(...SIGHS);
    effects.bubbles(blowholes[0], 9, { up, push: torn(0.6), size: size * 0.7, around: girth * 0.25, top: spot });
  }
  /** whoever glides along the surface cuts through it: drops to both sides of the head, and a trail of foam */
  function skim(body, dt) {
    const { spec, girth, forward, length } = player();
    const { flight, world } = trip();
    const size = spec.view;
    const fast = clamp(flight.speed / (60 * flight.brisk));
    if ((left.foam -= dt) < 0) {
      left.foam = SKIM.every;
      const look = { wide: SKIM.foam * size * (0.5 + 0.5 * fast), strength: 0.3 + 0.4 * fast, along: torn(SKIM.every) };
      world.marks.add(body, spot, { kind: 'foam', ...look });
    }
    const lift = splash.speedFor(SKIM.high * size) * fast;
    effects.grains(share(SKIM.drops * fast, dt), { kind: 'drop', fall: down }, () => {
      const way = chance() < 0.5 ? 1 : -1;
      const place = v3()
        .copy(spot)
        .addScaledVector(forward, length * chance.span(-0.1, 0.4))
        .addScaledVector(side, way * girth * 0.75);
      const speed = v3()
        .copy(up)
        .multiplyScalar(lift * chance.span(0.4, 1))
        .addScaledVector(side, way * lift * chance.span(0.3, 0.9))
        .addScaledVector(forward, flight.speed * chance.span(0.3, 0.7));
      return [place, speed, splash.airtime(lift) + 0.2, white, dropSize(size, 0.13)];
    });
  }
  /** thunder comes later than the light, and it is softer and darker the farther away it was */
  function listen({ lightning }) {
    if (lightning !== storm) [storm, struck] = [lightning, lightning?.count ?? 0];
    if (!lightning || lightning.count === struck) return;
    struck = lightning.count;
    later(lightning.far / THUNDER.slow, () => audio.thunder(1 - lightning.far / THUNDER.far));
  }
  /** how far the middle of the body is from the surface, in girths, below or above it */
  function farFrom(body) {
    const { position, girth } = player();
    return abs(trip().world.sunk(position, body)) / girth;
  }

  return {
    /** told by play/flight.js. A speed of 0 means that it did not swim there, it was put somewhere else */
    on: {
      /** @param {import('../../world/bodies/record.js').Body} body @param {number} speed units a second, straight down */
      plunge(body, speed) {
        const isGas = body.stuff === 'gas';
        if (isGas) audio.inCloud(true);
        else audio.inSea(true);
        Object.assign(left, { bubbles: 0, sigh: chance.span(...SIGHS) });
        dryAt = 0;
        struck = body.lightning?.count ?? 0; // every giant has a count of its own, and what struck before is not heard now
        if (!speed) return;
        const hard = strengthOf(speed, trip().flight.brisk);
        splash.look(body);
        if (isGas) {
          audio.splash(0.3 + 0.3 * hard, false);
          return splash.stirClouds(body, hard * 0.4);
        }
        left.bubbles = TRAIL.seconds;
        strength = 0.25 + 0.75 * hard;
        audio.plunge(hard, player().spec.view);
        splash.throwUp('crown', hard);
        splash.stirSurface(body, hard);
        splash.tearDown(hard);
        trip().view.shake(0.05 + 0.4 * hard);
      },
      /** @param {import('../../world/bodies/record.js').Body} body @param {number} speed units a second, straight up */
      breach(body, speed) {
        const isGas = body.stuff === 'gas';
        if (isGas) audio.inCloud(false);
        else audio.inSea(false);
        if (!speed) return;
        const hard = strengthOf(speed, trip().flight.brisk);
        splash.look(body);
        blowSoon();
        trip().view.shake(0.08 + 0.5 * hard);
        if (isGas) {
          audio.splash(0.3 + 0.7 * hard, true);
          return splash.stirClouds(body, hard);
        }
        dryAt = now() + RUNS_OFF.seconds;
        strength = 0.15 + 0.85 * hard;
        audio.breach(hard, player().spec.view);
        splash.throwUp('fountain', hard);
        splash.stirSurface(body, hard);
      },
    },
    /** no water runs off it any more */
    forget: () => void Object.assign(left, { off: 0, bubbles: 0 }),
    /** @param {number} dt */
    update(dt) {
      const { flight } = trip();
      const { near, sea, sunk } = flight;
      const body = sea ?? near;
      if (!sea && dryAt > now()) runOff(dt); // also over the land beside it
      if (!body?.medium) return;
      const isOpen = body.isOpen(player().position); // under a shell of ice only in a hole, but whoever is below it is in the sea as well
      if (!sea && !isOpen) return;
      if (body.stuff === 'gas') return sea ? listen(sea) : undefined;
      splash.look(body);
      if (sea) {
        audio.sea(sunk / sea.deep);
        bubble(dt);
      }
      if (isOpen && farFrom(body) < SKIM.within && flight.speed > SKIM.slowest * 60 * flight.brisk) skim(body, dt);
    },
  };
}
