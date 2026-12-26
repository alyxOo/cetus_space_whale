// Sperm whales click, and what is hidden shines as the sound comes back: the fullest swarm around, the geyser that erupts next, the floor of the sea or the deep
// clouds below you.
import { max, round, v3 } from '../../core/math.js';
import { now } from '../../core/clock.js';
import { texts } from '../../data/texts.js';
import { state } from '../state.js';

const EACH = 5; // seconds for which the display points to one of the things that were found
const PULSES = 1.5; // seconds from one shine of them to the next
const CLICKS = { count: 3, every: 1.1 };
const RICH = 0.6; // so much of a swarm has to be there, or it is not worth the way
const FULL = 96; // percent of a song. With more than that nobody looks for food
const DEEP = 45; // units of water below a humpback, with less nobody has to be told
const SOON = 60; // seconds: a geyser that erupts later is not worth a word

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createClicking({ world, flight, swarms, life, effects, farFor, flash, show, isEaten, soon, travels, tints }, { within }) {
  const way = v3();
  const surface = v3();
  const isGas = ({ stuff }) => stuff === 'gas';
  /** the swarm with the most in it, a little rather one that is close */
  function richest() {
    if (state.song > FULL) return null;
    const { position } = flight.animal;
    let best = null;
    let most = 0;
    for (const swarm of swarms.list) {
      const far = swarm.center.distanceTo(position);
      if (swarm.left < swarm.full * RICH || far > farFor(within)) continue;
      const worth = (swarm.left / swarm.full) * (1.4 - far / farFor(within));
      if (worth > most) [best, most] = [swarm, worth];
    }
    return (
      best && {
        news: { food: best.food.kind },
        name: () => texts.helped.food(texts.food[best.food.kind]),
        position: best.center,
        radius: best.radius,
        swarm: best,
        born: best.born,
      }
    );
  }
  /** the geyser or volcano that erupts next */
  function vent() {
    const waits = ({ next, always }) => (always ? Infinity : next - now());
    const [first] = [...(world.vents?.list ?? [])].filter((one) => waits(one) > 0 && waits(one) < SOON).sort((a, b) => waits(a) - waits(b));
    if (!first) return null;
    const { kind, place, wide, next } = first;
    /** once it blows, `next` is the time of the one after that, and that is no news */
    const seconds = () => (first.next === next ? max(0, round(next - now())) : 0);
    return { news: { vent: kind }, name: () => texts.helped.vent(kind, seconds()), position: place, radius: wide * 3 };
  }
  /** Straight below you, if there is water or cloud enough. follow(): it stays below you as you swim on, and where a coast begins it stays behind */
  function deep() {
    const position = v3();
    const follow = () => {
      const { animal, near, altitude, sea } = flight;
      if (!near?.deep || !(near.wake >= 1) || near.ice || altitude > near.radius * 0.5) return false;
      way.subVectors(animal.position, near.position).normalize();
      surface.copy(near.position).addScaledVector(way, near.radius);
      const floor = isGas(near) ? -0.6 * near.deep : near.floor(surface);
      const below = sea ? animal.position.distanceTo(near.position) - near.radius - floor : -floor;
      if (below < farFor(DEEP)) return false;
      position.copy(surface).addScaledVector(way, floor);
      return true;
    };
    if (!follow()) return null;
    const isCloud = isGas(flight.near);
    return { news: { isGas: isCloud }, name: () => texts.helped.deep(isCloud), position, radius: farFor(16), follow };
  }
  const find = () => [richest(), vent(), deep()].filter(Boolean);

  return {
    use() {
      const found = find();
      return found.length ? found : null;
    },
    begin(helper) {
      const { group } = helper;
      const found = find();
      Object.assign(helper, { found, pulseIn: 1.4, isUsed: true, news: found[0]?.news ?? null });
      for (let i = 0; i < CLICKS.count; i++)
        soon(i * CLICKS.every, () => {
          if (group.mood !== 'follow') return;
          const { body } = life.say(group, 'click', { power: 0.5, strength: 0.8 });
          const goal = helper.found[i % helper.found.length]?.position;
          way.copy(goal ?? body.position).sub(body.mouth);
          if (way.lengthSq() < 1) way.copy(body.forward);
          effects.sonar(body.mouth, way, farFor(within));
        });
      helper.found.forEach((one, i) => {
        const { name, position, radius, swarm } = one;
        soon(0.5 + travels(flight.animal.position, position) * 2, () => flash(position, radius * 1.3, tints.spermwhale, { power: 1.6 }));
        soon(0.6 + i * EACH, () => isEaten(one) || show(name, position, radius, EACH, swarm));
      });
    },
    step(dt, helper) {
      for (const one of helper.found) one.follow?.();
      if ((helper.pulseIn -= dt) > 0) return true;
      helper.pulseIn = PULSES;
      for (const one of helper.found)
        if (!isEaten(one)) flash(one.position, one.radius * 1.2, tints.spermwhale, { power: 0.8, seconds: 1.3 });
      return true;
    },
    end() {},
  };
}
