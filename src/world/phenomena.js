// The landmarks of a voyage: builds them from the data, moves them, and answers what they do to a swimmer.
// Each of them counts in a space of its own, from its middle and in units of the map (see phenomena/kit.js). Places and speeds are translated here.
import { CatmullRomCurve3 } from 'three';
import { cos, max, min, sin, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { COMPANIONS, PHENOMENA, VISITORS } from '../data/phenomena.js';
import { LANDMARK, SPREAD } from '../data/scale.js';
import * as makers from './phenomena/index.js';

const APART = 8500 * SPREAD; // how far landmarks keep from each other and from the worlds, if there is room
const REACH = 42000 * SPREAD; // how far out a generated landmark may lie
const TAIL = 3700 * LANDMARK; // half the length of a comet's tail, which needs room as well

/** a generated sky: some visitors with free places for them, and the ones that travel */
function inventEntries(seed, world) {
  const random = createRandom(seed * 7919 + 13);
  const taken = world.bodies.map((body) => ({ position: body.position, space: body.radius + APART }));
  const findPlace = () => {
    let best = null;
    let most = -Infinity;
    for (let attempt = 0; attempt < 60; attempt++) {
      const p = random.ball(v3()).multiply(v3(REACH, REACH * 0.24, REACH));
      const free = min(...taken.map((t) => p.distanceTo(t.position) - t.space));
      if (free > most) [best, most] = [p, free];
      if (free > 0) break;
    }
    taken.push({ position: best, space: APART });
    return best;
  };
  /** a wide loop around everything, up and down. Out of a few it takes the one that keeps farthest away from the rest, together with the tail */
  const findLoop = () => {
    const away = v3();
    let best = null;
    let most = -Infinity;
    for (let attempt = 0; attempt < 16; attempt++) {
      const loop = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * TAU;
        const r = random.span(12000, 30000) * SPREAD;
        return v3(cos(a) * r, random.span(-7000, 7000) * SPREAD, sin(a) * r);
      });
      const way = new CatmullRomCurve3(loop, true, 'centripetal').getPoints(120);
      const tail = way.map((p) => away.subVectors(p, world.sun.position).setLength(TAIL).add(p).clone());
      const free = min(...taken.flatMap(({ position, space }) => [...way, ...tail].map((p) => p.distanceTo(position) - space)));
      if (free > most) [best, most] = [loop, free];
    }
    return best.map((p) => p.toArray());
  };
  const pool = [...VISITORS];
  const entries = [];
  const count = 3 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const [visitor] = pool.splice(Math.floor(random() * pool.length), 1);
    const entry = {
      ...visitor,
      id: `${visitor.kind}-${seed}`,
      position: findPlace(),
      turn: [random.span(-0.6, 0.6), random() * 6, random.span(-0.6, 0.6)],
    };
    if (visitor.kind === 'wormhole') entry.exit = findPlace();
    entries.push(entry);
  }
  for (const companion of COMPANIONS) {
    const entry = { ...companion, id: `${companion.id}-${seed}` };
    if (companion.kind === 'comet') {
      entry.path = findLoop();
      entry.start = random();
    }
    entries.push(entry);
  }
  return entries;
}

export function createPhenomena(voyage, world) {
  const entries = PHENOMENA[voyage.id] ?? inventEntries(voyage.seed ?? 1, world);
  const handlers = [];
  const list = [];
  entries.forEach((entry, i) => {
    const maker = makers[entry.kind];
    // a landmark that belongs to a planet makes no sense without it
    if (!maker || (entry.near && !world.bodies.some((body) => body.id === entry.near))) return;
    const thing = maker(entry, { random: createRandom((voyage.seed ?? 1) * 131 + i * 977 + 5), world });
    const grains = [];
    thing.group.traverse((part) => part.userData.onlyNear && grains.push(part));
    list.push({
      id: entry.id,
      name: entry.name,
      kind: entry.kind,
      radius: entry.radius,
      scale: entry.scale,
      todo: entry.todo,
      facts: entry.facts,
      voyage: voyage.id,
      position: thing.position ?? entry.position,
      thing,
      grains,
    });
  });
  const tellers = list.map((item) => (event, details) => handlers.forEach((handle) => handle(event, { ...details, phenomenon: item })));
  const q = v3();
  const flow = v3();
  const eyeThere = v3();
  const playerThere = { position: v3(), forward: null, voice: 0 };
  /** the place p in the space of a landmark */
  const inside = ({ thing }, p, out = q) => thing.group.worldToLocal(out.copy(p));

  return {
    list,
    /** handle(event, { phenomenon, strength? }) hears of: sweep, ride, portal, meteors, record */
    on: (handle) => handlers.push(handle),
    /** eye: position of the camera, player: { position, forward, voice } */
    update(dt, eye, player) {
      list.forEach((item, i) => {
        const { thing, position, radius, scale, grains } = item;
        // far things are not even asked to draw
        const distance = eye.distanceTo(position);
        if (thing.sight) thing.group.visible = distance < thing.sight * scale;
        for (const part of grains) part.visible = distance < max(4000, radius * 3);
        if (player) {
          inside(item, player.position, playerThere.position);
          Object.assign(playerThere, { forward: player.forward, voice: player.voice ?? 0 });
        }
        thing.update(dt, inside(item, eye, eyeThere), player && playerThere, tellers[i]);
      });
    },
    /** adds the extra velocity a swimmer gets at p to out */
    current(p, out) {
      for (const item of list) {
        const { group, current } = item.thing;
        if (current) out.addScaledVector(current(inside(item, p), flow.set(0, 0, 0)).applyQuaternion(group.quaternion), item.scale);
      }
      return out;
    },
    /** free space at p as far as landmarks are concerned, so that one slows down near them. Take the smaller one of this and world.room(p) */
    room(p) {
      let least = Infinity;
      for (const item of list) if (item.thing.room) least = min(least, item.thing.room(inside(item, p)) * item.scale);
      return max(60, least);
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
    /** starts a shower of shooting stars right away */
    shower() {
      list.find((item) => item.kind === 'meteors')?.thing.begin();
    },
    dispose: () => list.forEach(({ thing }) => thing.dispose()),
  };
}
