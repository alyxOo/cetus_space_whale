// The landmarks of a voyage: builds them from the data, moves them, and answers what they do to a swimmer.
import { max, min, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { COMPANIONS, PHENOMENA, VISITORS } from '../data/phenomena.js';
import * as makers from './phenomena/index.js';

const APART = 8500; // how far landmarks keep from each other and from the worlds, if there is room
const REACH = 42000; // how far out a generated landmark may lie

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
      // a wide loop around everything, up and down
      entry.path = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const r = random.span(12000, 30000);
        return [Math.cos(a) * r, random.span(-7000, 7000), Math.sin(a) * r];
      });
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
    list.push({
      id: entry.id,
      name: entry.name,
      kind: entry.kind,
      radius: entry.radius,
      todo: entry.todo,
      facts: entry.facts,
      voyage: voyage.id,
      position: thing.position ?? entry.position,
      thing,
    });
  });
  const tellers = list.map((item) => (event, details) => handlers.forEach((handle) => handle(event, { ...details, phenomenon: item })));

  return {
    list,
    /** handle(event, { phenomenon, strength? }) hears of: sweep, ride, portal, meteors, record */
    on: (handle) => handlers.push(handle),
    /** eye: position of the camera, player: { position, forward, voice } */
    update(dt, eye, player) {
      list.forEach(({ thing, position, radius }, i) => {
        // far things are not even asked to draw
        const distance = eye.distanceTo(position);
        if (thing.group && thing.sight < Infinity) thing.group.visible = distance < thing.sight;
        for (const grains of thing.group?.userData.onlyNear ?? []) grains.visible = distance < max(4000, radius * 3);
        thing.update(dt, eye, player, tellers[i]);
      });
    },
    /** adds the extra velocity a swimmer gets at p to out */
    current(p, out) {
      for (const { thing } of list) thing.current?.(p, out);
      return out;
    },
    /** free space at p as far as landmarks are concerned, so that one slows down near them. Take the smaller one of this and world.room(p) */
    room(p) {
      let least = Infinity;
      for (const { thing } of list) if (thing.room) least = min(least, thing.room(p));
      return max(60, least);
    },
    /** { position, direction } to move to when p has just gone through a wormhole, else null. forward: the direction of swimming */
    portal(p, forward) {
      for (const [i, { thing }] of list.entries()) {
        const way = thing.portal?.(p, forward);
        if (way) {
          tellers[i]('portal');
          return way;
        }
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
