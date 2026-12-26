// The landmarks of a voyage: builds them from the data, moves them, and answers what they do to a swimmer.
// Each of them counts in a space of its own, from its middle and in units of the map (see phenomena/parts/space.js). Places and speeds are translated here.
import { max, min, smoothstep, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { greatSunOf, PHENOMENA } from '../data/phenomena.js';
import * as makers from './phenomena/index.js';
import { inventLandmarks } from './phenomena/invented.js';

const LEAST_ROOM = 60; // units of free space right in the middle of things
const GRAINS_WITHIN = 4000; // units from a landmark. So far out at least the grains around the eye are drawn, for large ones three radii
const SHELTER = { whole: 0.2, none: 0.65 }; // radii above the ground: no current is felt below the first, and all of it above the second

/** the landmark of an entry in the data and what the others need to know about it, or null if the voyage has no place for it */
function build(entry, number, { seed, world }) {
  const maker = makers[entry.kind];
  // a landmark that belongs to a planet makes no sense without it
  if (!maker || (entry.near && !world.bodies.some((body) => body.id === entry.near))) return null;
  /** @type {import('./phenomena/index.js').Landmark} */
  const thing = maker(entry, { random: createRandom(seed * 131 + number * 977 + 5), world });
  const grains = [];
  thing.group.traverse((part) => part.userData.onlyNear && grains.push(part));
  const { id, name, kind, gas, radius, scale, todo, facts } = entry;
  return { id, name, kind, gas, radius, scale, todo, facts, position: thing.position ?? entry.position, thing, grains };
}

export function createPhenomena(voyage, world) {
  const seed = voyage.seed ?? 1;
  const entries = [...(PHENOMENA[voyage.id] ?? [...inventLandmarks(seed, world), ...voyage.clouds]), ...greatSunOf(voyage)];
  const list = entries.map((entry, i) => build(entry, i, { seed, world })).filter(Boolean);
  const galaxy = list.find(({ thing }) => thing.hides); // no sky has two of them
  const handlers = [];
  const tellers = list.map(
    (item) =>
      (event, details = {}) =>
        handlers.forEach((handle) => handle(event, { ...details, phenomenon: item })),
  );
  const q = v3();
  const flow = v3();
  const eyeThere = v3();
  const playerThere = { position: v3(), forward: null, voice: 0 };
  /** the place p in the space of a landmark */
  const inside = ({ thing }, p, out = q) => thing.group.worldToLocal(out.copy(p));
  /** 0..1, how much of a current reaches p. Low over a world there is shelter, or nobody could stay on Io, in its ring, or where the tail of Mira begins */
  function openness(p) {
    let open = 1;
    for (const { position, radius } of world.bodies)
      open = min(open, smoothstep(SHELTER.whole, SHELTER.none, p.distanceTo(position) / radius - 1));
    return open;
  }

  return {
    list,
    /** { position, radius } of the picture around the black hole, which hides the gas behind it, or null if there is none */
    blackHole: galaxy ? { position: galaxy.position, radius: galaxy.thing.hides * galaxy.scale } : null,
    /** handle(event, { phenomenon, strength? }) hears of: sweep, ride, portal, meteors, record, and of the great sun: slice, warm */
    on: (handle) => handlers.push(handle),
    /** eye: position of the camera, player: { position, forward, voice } */
    update(dt, eye, player) {
      if (player) Object.assign(playerThere, { forward: player.forward, voice: player.voice ?? 0 });
      list.forEach((item, i) => {
        const { thing, position, radius, scale, grains } = item;
        // far things are not even asked to draw
        const distance = eye.distanceTo(position);
        if (thing.sight) thing.group.visible = distance < thing.sight * scale;
        for (const part of grains) part.visible = distance < max(GRAINS_WITHIN, radius * 3, (thing.grainsWithin ?? 0) * scale);
        if (player) inside(item, player.position, playerThere.position);
        thing.update(dt, inside(item, eye, eyeThere), player && playerThere, tellers[i]);
      });
    },
    /** adds the extra velocity a swimmer gets at p to out */
    current(p, out) {
      const open = openness(p);
      if (!open) return out;
      for (const item of list) {
        const { group, current } = item.thing;
        if (current) out.addScaledVector(current(inside(item, p), flow.set(0, 0, 0)).applyQuaternion(group.quaternion), item.scale * open);
      }
      return out;
    },
    /** free space at p as far as landmarks are concerned, so that one slows down near them. Take the smaller one of this and world.room(p) */
    room(p) {
      let least = Infinity;
      for (const item of list) if (item.thing.room) least = min(least, item.thing.room(inside(item, p)) * item.scale);
      return max(LEAST_ROOM, least);
    },
    /** { position, direction } to move to when p has just gone through a wormhole, else null. forward: the direction of swimming */
    portal(p, forward) {
      for (const [i, item] of list.entries()) {
        const way = item.thing.portal?.(inside(item, p), forward);
        if (!way) continue;
        tellers[i]('portal');
        return { position: item.thing.group.localToWorld(way.position), direction: way.direction };
      }
      return null;
    },
    /** the closest landmark at p and how far its edge is */
    nearest(p) {
      let best = null;
      let distance = Infinity;
      for (const item of list) {
        const d = p.distanceTo(item.position) - item.radius;
        if (d < distance) [best, distance] = [item, d];
      }
      return best && { phenomenon: best, distance };
    },
    /** starts a shower of shooting stars right away, for tests */
    shower() {
      list.find((item) => item.kind === 'meteors')?.thing.begin();
    },
    dispose: () => list.forEach(({ thing }) => thing.dispose()),
  };
}
