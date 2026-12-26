// The shell of ice over a hidden sea, for whoever swims below it: its underside holds everybody down, the walls of a hole lead them through it, and whoever
// runs against it hard enough breaks it from below, as from above.
import { abs, clamp, cos, damp, exp, max, min, v3 } from '../../core/math.js';
import { bendNose } from './facing.js';
import { createUnderside } from './underside.js';

const CLOSE = 0.3; // units for a humpback between its skin and the ice, and it touches
const FREE = 0.5; // seconds without a touch until the next one is worth a word
const FEELS = { on: 16, rub: 3 }; // how quickly a touch is felt, per second. contact.js lets it fade again
const SLIDES = { sinks: 0.06, near: 2.2, on: 6 }; // so steeply down the nose turns, units for each unit ahead, and how quickly: close to the ice, and once it touches
const SOON = 9; // units for a humpback. From so close on the nose turns
const HOLDS = 0.12; // how strongly the ice holds back whoever presses against it, as a rate per second
const STUNS = { free: 7, costs: 0.012, most: 0.5 }; // units a second straight up that cost nothing, what every one more costs of the speed, and at most
const GIVES = 12; // what is deep in the ice comes out softly: so much of it in a second, but always as fast as it has come in

/** on: see createFlight(). It hears touch(touch), as from any other ground */
export function createCeiling({ world, on }) {
  const highest = createUnderside();
  const out = v3(); // away from the middle of the world
  const down = v3();
  const place = v3();
  const way = v3();
  let free = FREE; // seconds since the last touch
  /** units: from its skin to the ice above it, below 0 it is in there. aside: how deep it is in the wall of a hole. at: the part of the body that is closest */
  const left = { above: Infinity, aside: 0, at: v3() };

  function measure({ animal, near }) {
    const { feet, count } = highest.of(animal, out);
    left.above = Infinity;
    left.aside = 0;
    for (let i = 0; i < count; i++) {
      const room = world.headroom(place.copy(animal.position).add(feet[i].at), near);
      if (room === Infinity) continue;
      const wall = -near.ice.openAt(way.subVectors(place, near.position)); // units from the hole beside it
      if (room < 0 && wall < -room) left.aside = max(left.aside, wall);
      else if (room < left.above) {
        left.above = room;
        left.at.copy(feet[i].at);
      }
    }
  }
  /** the way to the middle of the hole that it is in, along the ground */
  function towardHole({ animal, near }) {
    let nearest = Infinity;
    way.set(0, 0, 0);
    for (const { at, wide } of near.ice.holes) {
      if (wide <= 0) continue;
      near.own.outward(place.copy(at)).normalize();
      const far = place.distanceTo(out);
      if (far >= nearest) continue;
      nearest = far;
      way.copy(place).addScaledVector(out, -place.dot(out));
    }
    return way.lengthSq() > 1e-12 ? way.normalize() : way.copy(animal.forward).negate();
  }
  /** so much of a way out of the ice goes in this step */
  const share = (deep, { speed, animal }, dt) => min(deep, max(deep * dt * GIVES, speed * dt * 1.5 + 0.2 * animal.spec.view));

  /** Writes down what is felt of it, and gives word that it was touched, as contact.js does for the ground */
  function feel(flight, dt) {
    const { animal, touch, near, brisk, velocity } = flight;
    const rolls = clamp(0.5 - 0.5 * cos(animal.turned) + abs(animal.turnedSpeed ?? 0) / 2.2);
    const presses = clamp(animal.forward.dot(out) * 2.5);
    touch.strength = damp(touch.strength, 0.35 + 0.65 * presses, FEELS.on, dt);
    touch.rub = damp(touch.rub, rolls, FEELS.rub, dt);
    touch.up.copy(down);
    touch.stuff = 'ice';
    touch.body = near;
    touch.place.copy(animal.position).add(left.at).addScaledVector(out, left.above);
    flight.speed *= exp(-dt * HOLDS * touch.strength);
    const isNew = free > FREE;
    free = 0;
    if (!isNew) return;
    touch.hit = max(0, velocity.dot(out));
    flight.speed *= 1 - min(STUNS.most, (max(0, touch.hit - STUNS.free * brisk) * STUNS.costs) / brisk);
    on.touch(touch);
  }

  return {
    /** @param {number} dt @param {import('../flight.js').Flight} flight */
    step(dt, flight) {
      const { animal, near } = flight;
      free += dt;
      if (!near?.ice || near.wake < 1) return;
      out.subVectors(animal.position, near.position);
      const height = out.length() - near.radius;
      if (height > near.highest + animal.length || height < near.roof * 2 - animal.length) return;
      out.normalize();
      down.copy(out).negate();
      measure(flight);
      if (left.aside > 0) animal.position.addScaledVector(towardHole(flight), share(left.aside, flight, dt));
      const { view } = animal.spec;
      if (left.above > SOON * view) return;
      const isOn = left.above < CLOSE * view;
      if (left.above < 0) {
        // where the sea is shallow the floor has the last word
        const room = max(0, world.exactRoom(animal.position, near) - animal.girth);
        animal.position.addScaledVector(down, min(room, share(-left.above, flight, dt)));
      }
      if (animal.forward.dot(out) > -SLIDES.sinks)
        bendNose(animal, out, { climb: -SLIDES.sinks, up: animal.up, share: dt * (isOn ? SLIDES.on : SLIDES.near) });
      if (isOn) feel(flight, dt);
    },
  };
}
