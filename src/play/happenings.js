// What happens to the animal on its way, as you see and hear it: bumps, gates, clouds, rolls and breath. Seas, the touch of a ground and the fire of stars stand in
// happenings/.
import { later } from '../core/clock.js';
import { cos, linear, min, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { texts } from '../data/texts.js';
import { createGrounds } from './happenings/grounds.js';
import { createStarfire } from './happenings/stars.js';
import { createWaters } from './happenings/waters.js';
import { isCloseBy } from './pointing/depths.js';

const PINK = v3(1.2, 0.05, 0.26);
const GOLD = v3(1, 0.42, 0.06);
const TIPS = [0, 1, 2, 3];
const BREATH = { first: 16, between: [26, 48], wait: 1.5, after: 0.9 }; // seconds. wait: until it tries again, after: up from a cloud

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createHappenings({ trip, player, effects, trails, audio, hud }) {
  let breathIn = BREATH.first;
  const blowSoon = () => (breathIn = BREATH.after);
  const around = { trip, player, effects, audio };
  const parts = [createWaters({ ...around, blowSoon }), createGrounds(around), createStarfire({ ...around, hud })];
  /** no whale breathes out in the middle of a song, inside a cloud, with an open mouth or on its back */
  const holdsBreath = () => trip().rules.voice || trip().flight.under || player().gape > 0.2 || cos(player().turned) < 0.5;

  function puff(count, push) {
    const { position, forward, spec } = player();
    const { clouds } = trip().world;
    const depth = (c) => c.position.distanceTo(position) / c.radius;
    const cloud = clouds.reduce((best, c) => (depth(c) < depth(best) ? c : best));
    const colour = linear(cloud.look.ink[0]);
    const s = spec.view;
    effects.sparks(count, () => [
      chance
        .ball()
        .multiplyScalar(7 * s)
        .addScaledVector(forward, -4 * s)
        .add(position),
      chance
        .ball()
        .multiplyScalar(16 * s)
        .addScaledVector(forward, trip().flight.speed * push),
      chance.span(1.2, 2.8),
      colour,
      chance.span(4, 11) * s,
      true,
    ]);
  }
  return {
    /** told by play/flight.js */
    on: {
      bump(rock, direction) {
        audio.bump();
        trip().view.shake(0.3);
        const from = rock.position.clone().addScaledVector(direction, -rock.radius);
        const s = player().spec.view;
        effects.sparks(22, () => [
          from,
          chance
            .ball()
            .multiplyScalar(30 * s)
            .addScaledVector(direction, 40 * s),
          chance.span(0.5, 1.3),
          chance() < 0.5 ? GOLD : PINK,
          chance.span(0.2, 0.5) * s,
        ]);
      },
      gate(gate, chain) {
        audio.gate(min(6, chain));
        effects.ring(gate.position, gate.direction, gate.radius * 0.7, gate.radius * 2.4, 0.9, GOLD, {
          width: 0.05,
          speed: trip().flight.speed * 0.6,
          power: 1,
        });
        hud.flash('gate');
        trip().view.shake(0.16);
      },
      dive() {
        audio.inCloud(true);
        audio.splash(0.45, false);
        puff(16, 0.25);
      },
      /** out of the cloud. isLeap: it was in there for a while and leaps out */
      surface(isLeap) {
        audio.inCloud(false);
        if (!isLeap) return;
        audio.splash(1, true);
        puff(40, 0.6);
        trip().view.shake(0.35);
        blowSoon();
      },
      warp() {
        audio.gate(6);
        trip().view.jump();
        trip().view.shake(0.8);
        for (const i of TIPS) trails.fill(i, player().position);
        // whatever was found, marked or meant because it was close by lies far behind now
        const { company, pointing, rules } = trip();
        company.forget();
        rules.jump();
        if (pointing.goal && isCloseBy(pointing.goal)) pointing.stop();
      },
      edge: () => hud.say(texts.news.edge, 4),
      ...Object.assign({}, ...parts.map((part) => part.on)),
    },
    /** @param {number} dt */
    update(dt) {
      for (const part of parts) part.update(dt);
    },
    /** it has left the place where it was. Nothing that began there goes on */
    forget() {
      for (const part of parts) part.forget();
    },
    /** halves: half turns. way: 1 to the right, -1 to the left */
    roll(halves, way) {
      player().turnOver(halves, way);
      audio.roll();
      hud.learned('roll');
    },
    /** Mammals come up for air. Out here they blow whenever they have been calm for a while, and right after leaving a cloud */
    breathe(dt, isSinging) {
      const animal = player();
      if (!animal.spec.blowholes || (breathIn -= dt) > 0) return;
      if (isSinging || holdsBreath()) return void (breathIn = BREATH.wait);
      breathIn = chance.span(...BREATH.between);
      const blow = (strength) => {
        const body = player();
        body.blow = 1; // its blowholes open for a moment
        later(0.5, () => (body.blow = 0));
        effects.blow(player(), strength);
        audio.blow(player().species, { strength });
      };
      blow(1);
      for (let i = 1; i <= 2; i++) later(i * 2.6, () => holdsBreath() || blow(0.7));
    },
  };
}
