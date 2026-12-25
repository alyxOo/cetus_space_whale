// Geysers, volcanoes, fountains of light and whirls of dust. They rest, rumble and erupt. A song near them wakes them early, and whoever swims into the
// stream is thrown up. What one of them is like stands in vents/vent.js, where they stand is found in vents/places.js. How they look: vents/plume.js,
// vents/mouth.js and render/plumes.js.
import { now } from '../core/clock.js';
import { acos, clamp, PI } from '../core/math.js';
import { chance, createRandom } from '../core/random.js';
import { INVENTED_VENTS, REAL_VENTS } from '../data/vents.js';
import { globe } from './bodies/spin.js';
import { createMouths } from './vents/mouth.js';
import { findPlaces, settle } from './vents/places.js';
import { createPlumes, powerAt } from './vents/plume.js';
import { climb, createVent, erupt, reaches, wait, wander } from './vents/vent.js';

const WITHIN = 3.2; // radii above the ground. Farther away nothing is seen of them
const RUMBLES = 1.7; // seconds between the first sign and the eruption
const TIRED = 7; // seconds after an eruption in which not even a song wakes it
const HEARS = 0.22; // so strong has a song to be where it stands
const WAVE = 7; // seconds that the wave which wakes a world takes to its other side. They erupt as it passes
const RIDE = { strong: 0.3, again: 4 }; // it carries somebody from so much of its push on, and that is told again after so many seconds

/** @typedef {ReturnType<typeof createVents>} Vents */

/** what a world has, and on which ground they look for a place */
function specsFor({ spec }, isReal) {
  if (isReal) return { specs: REAL_VENTS[spec.id] ?? [], ground: 'real' };
  const { kind, count, lamp } = INVENTED_VENTS[spec.surface] ?? { kind: null, count: 0 };
  return {
    specs: /** @type {import('../data/vents.js').VentSpec[]} */ (Array.from({ length: count }, () => ({ kind, lamp }))),
    ground: spec.surface,
  };
}
/** lets the game go on in between */
const breathe = () => new Promise((go) => setTimeout(go, 0));

/** @param {{ voyage: any, bodies: any[], waves: ReturnType<typeof import('./bodies/waves.js').createWaves>, parent: import('three').Group }} world */
export function createVents({ voyage, bodies, waves, parent }) {
  const isReal = voyage.id === 'solar';
  const plumes = createPlumes(parent);
  const mouths = createMouths();
  const handlers = [];
  const known = new Map(); // the vents of the worlds that you have been close to
  let near = null; // the world that you are close to, and
  let list = []; // its vents
  let toldAt = -Infinity;
  const tell = (event, vent) => handlers.forEach((handle) => handle(event, vent));

  /** finds out where they stand. The world needs its ground for that */
  async function open(body) {
    const vents = [];
    known.set(body, vents);
    const { specs, ground } = specsFor(body, isReal);
    const random = createRandom((body.spec.seed ?? 1) * 101 + 7);
    const count = specs.filter(({ at }) => !at).length;
    const places = count ? await findPlaces(body, { ground, count, random, breathe }) : [];
    for (const spec of specs) {
      const direction = spec.at ? settle(body, globe(spec.at[0], spec.at[1]), spec.kind === 'volcano') : places.shift();
      if (direction) vents.push(createVent(body, spec, { direction, random, time: now() }));
    }
  }
  /** the world that is close enough, and its vents. As long as it sleeps they are frozen like the rest of it */
  function lookAround(eye) {
    let low = WITHIN;
    let body = null;
    for (const other of bodies) {
      const height = eye.distanceTo(other.position) / other.radius - 1;
      if (height < low) [low, body] = [height, other];
    }
    // far away time goes on without them. All whose hour has passed would erupt in the same moment when you come back
    if (body !== near) for (const vent of known.get(body) ?? []) if (vent.next < now()) wait(vent, now(), chance);
    near = body;
    if (near?.own?.isReady() && !known.has(near)) open(near);
    list = near?.wake >= 1 ? (known.get(near) ?? []) : [];
  }
  /** it is about to erupt, unless it has just done so */
  function wake(vent) {
    const t = now();
    if (vent.always || t < vent.began + vent.lasts + TIRED || vent.next < t + RUMBLES) return false;
    vent.next = t + RUMBLES;
    return true;
  }
  /** it keeps its place on a world that turns, and its hours */
  function follow(vent, dt) {
    const { body, place, up, direction } = vent;
    if (vent.kind === 'whirl') wander(vent, dt, chance);
    body.own.outward(up.copy(direction));
    place.copy(body.position).addScaledVector(up, body.radius);
    place.addScaledVector(up, body.exactGround(place));
    if (!vent.always) {
      if (waves.at(place) > HEARS) wake(vent);
      if (!vent.hasRumbled && now() > vent.next - RUMBLES) {
        vent.hasRumbled = true;
        tell('rumble', vent);
      }
      if (now() >= vent.next) {
        erupt(vent, now(), chance);
        tell('erupt', vent);
      }
    }
    vent.power = powerAt(vent, now());
    climb(vent, dt);
  }

  return {
    /** builds what draws them, before you come to the first one */
    prepare: () => mouths.prepare(bodies.filter(({ own }) => own).map((body) => ({ body, specs: specsFor(body, isReal).specs }))),
    /** those of the world that you are close to */
    get list() {
      return list;
    },
    /** handle(event, vent) hears of: rumble, erupt, ride */
    on: (handle) => handlers.push(handle),
    /** makes one erupt soon, as a song does. Returns whether it will */
    wake,
    /** adds the push that a swimmer gets at p to out, in units a second */
    current(p, out) {
      for (const vent of list) {
        const share = reaches(vent, p);
        if (share > 0) out.addScaledVector(vent.up, share * vent.push);
      }
      return out;
    },
    /** the clouds over them that are worth drawing, the closest ones first, see render/plumes.js */
    clouds(eye) {
      const isThere = ({ cloud, column }) => cloud && column.some((share) => share > 0.01);
      return list.filter(isThere).sort((x, y) => x.place.distanceTo(eye) - y.place.distanceTo(eye));
    },
    /** @param {number} dt @param {import('three').Vector3} eye @param {import('./growth.js').Swimmer} [swimmer] */
    update(dt, eye, swimmer) {
      lookAround(eye);
      for (const vent of list) follow(vent, dt);
      const ridden = swimmer && now() > toldAt + RIDE.again && list.find((vent) => reaches(vent, swimmer.position) > RIDE.strong);
      if (ridden) {
        toldAt = now();
        tell('ride', ridden);
      }
      plumes.update(dt, list, eye);
      mouths.update(near, list);
    },
    /** a world has just been woken from `from`, a direction in space: they erupt one after the other as the wave passes */
    celebrate(body, from) {
      for (const vent of known.get(body) ?? []) {
        const far = acos(clamp(body.own.outward(vent.up.copy(vent.direction)).dot(from), -1, 1)) / PI; // 0 right below, 1 on the other side
        vent.next = now() + RUMBLES + WAVE * far;
      }
    },
    dispose() {
      plumes.dispose();
      mouths.dispose();
    },
  };
}
