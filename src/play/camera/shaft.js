// The way of the camera through a hole in the ice. Straight behind the animal there is often a wall, but the way that it has come itself is always free: so there
// the camera follows its trail, and before and after it looks from wherever it likes, only on the same side of the ice.
import { clamp, ease, max, min, smoothstep, v3 } from '../../core/math.js';

const PLACES = 90; // so many of them are remembered
const STEP = 1.1; // units between two of them, for a humpback
/** seconds until the camera is on the trail, and until it has left it. It begins so many seconds before the animal is in the hole */
const TURNS = { comes: 0.42, goes: 0.9, before: 0.4 };
const RIM = 14; // units from the edge of a hole, for a humpback. There the camera keeps as far off the ice as everywhere else

/** where somebody has been, the last places only */
function createTrail() {
  const places = Array.from({ length: PLACES }, () => v3());
  const along = v3();
  let count = 0;
  let newest = 0;
  return {
    note(p, step) {
      if (count && places[newest].distanceTo(p) < step) return;
      newest = (newest + 1) % PLACES;
      places[newest].copy(p);
      count = min(count + 1, PLACES);
    },
    forget: () => (count = 0),
    /** writes to out the place that lies so many units back on the way to p. Where it began, it goes on straight, and whoever has only just come has come from above */
    back(out, p, far, up) {
      let from = p;
      along.copy(up);
      for (let k = 0; k < count; k++) {
        const place = places[(newest - k + PLACES) % PLACES];
        const step = from.distanceTo(place);
        if (step >= far) return out.lerpVectors(from, place, far / step);
        if (step > 0.01) along.subVectors(place, from).divideScalar(step);
        far -= step;
        from = place;
      }
      return out.copy(from).addScaledVector(along, far);
    },
  };
}

/** size(): 1 is a humpback. least: { land, floor, roof }, so far the camera stays off the ground, the floor and the ceiling, in units for a humpback */
export function createShaftWay({ world, flight, size, least }) {
  const trail = createTrail();
  const up = v3();
  const p = v3();
  const out = v3();
  let led = 0; // 0: it looks from where it likes, 1: it follows the trail
  let isBelow = false; // the animal is below the ice
  let reach = 20; // units from the animal to the camera

  const heightOf = (place, { position, radius }) => out.subVectors(place, position).length() - radius;
  /** units from a place to the edge of the nearest hole, above 0 inside */
  const openAt = (place, { ice, position }) => ice.openAt(out.subVectors(place, position));
  /** 1 above the shell, -1 below it, 0 in a hole that leads through it. girth: so far it has to be away from both ends of that */
  function sideOf(place, body, girth) {
    const height = heightOf(place, body);
    if (height > body.exactGround(place) + girth) return 1;
    return height < body.ceiling(place) - girth ? -1 : 0;
  }
  /** moves a place so far off the ice, the ground or the floor that nothing of them is cut. Right beside a hole it may come closer */
  function keepOff(place, body, below) {
    up.subVectors(place, body.position).normalize();
    const height = heightOf(place, body);
    const near = smoothstep(0, RIM * size(), -openAt(place, body));
    let goal;
    if (below) {
      const top = body.ceiling(place) - least.roof * size() * near;
      const low = body.exactFloor(place) + least.floor * size();
      goal = low > top ? (low + top) / 2 : clamp(height, low, top);
    } else goal = max(height, body.exactGround(place) + least.land * size() * near);
    return place.addScaledVector(up, goal - height);
  }

  return {
    /** once in every frame, before anybody looks */
    follow(dt) {
      const { near, animal, velocity } = flight;
      if (!near?.ice || near.wake < 1) {
        led = 0;
        return trail.forget();
      }
      const { position, girth } = animal;
      trail.note(position, max(0.4, STEP * size()));
      const side = sideOf(position, near, girth);
      if (side && (led === 0 || led === 1)) isBelow = side < 0; // in between the picture would jump
      const own = side || (isBelow ? -1 : 1); // whoever lies on the ice or below it is still on its side
      up.subVectors(position, near.position).normalize();
      p.copy(position).addScaledVector(up, velocity.dot(up) * TURNS.before);
      const isInside = openAt(position, near) > 0 && (!side || sideOf(p, near, girth) !== side);
      // it stays on the trail until it has come out on that side itself
      const isOnWay = isInside || (led > 0 && (own < 0 !== isBelow || sideOf(trail.back(p, position, reach, up), near, 0) !== own));
      led = clamp(led + (isOnWay ? dt / TURNS.comes : -dt / TURNS.goes));
    },
    /** it is somewhere else all of a sudden */
    jump() {
      const { near, animal } = flight;
      trail.forget();
      if (!near?.ice) return;
      const side = sideOf(animal.position, near, 0);
      isBelow = side < 0;
      led = side ? 0 : 1;
    },
    /** moves a place where the camera would like to be to one from which it can see the animal */
    lead(place, body) {
      const { position } = flight.animal;
      reach = place.distanceTo(position);
      keepOff(place, body, isBelow);
      if (led <= 0) return place;
      up.subVectors(position, body.position).normalize();
      const side = sideOf(trail.back(p, position, reach, up), body, 0);
      if (side) keepOff(p, body, side < 0);
      return place.lerp(p, ease(led));
    },
  };
}
