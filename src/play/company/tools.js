// What all who help you have in common: which food is worth it, how something shines and sounds where it is, the sign to what they have found, and the ribbons of light
// behind whoever is at work.
import { FEEDING, FLIGHT } from '../../config.js';
import { later, now } from '../../core/clock.js';
import { clamp, damp, linear, max, min, v3 } from '../../core/math.js';
import { SOCIAL } from '../../life/social.js';
import { camera } from '../../render/stage.js';

/** @typedef {ReturnType<typeof createTools>} Tools */
/** @typedef {import('../../world/swarms.js').Swarm} Swarm */

const LEAST = 0.45; // small animals do not see everything smaller by as much as they are: so far they see at least, compared with a humpback
const ALREADY = 3; // radii: a swarm this close need not lie ahead of you
const RIBBON = { wide: 0.09, most: 0.7, seen: 0.14, fades: 1.8 }; // body lengths, units at most, more for the eyes of a humpback, and seconds until it is out
const GLOWS = { most: 0.9, rate: 3 }; // how much light of its own whoever works has. You have 1
const COVERS = 0.17; // of the way to it: a ring close to your eyes is no larger, or it would lie around everything you see
const GULPS = 2; // seconds that others need until they are at a swarm and something has come of it
const MEAL = 26; // seconds for which somebody remembers where you have eaten
/** Who leaves a place behind: units a second, the cosine between your nose and the place, and units that you are away from it after so many seconds */
const OFF = { speed: 110, ahead: 0.3, soon: 1.2, far: 240 };

/** wakes: ribbons of light, see world/effects/trails.js. count: how many there are */
export function createTools({ world, phenomena, flight, swarms, feeding, life, effects, audio, wakes, count }) {
  const way = v3();
  const ear = v3();
  const tints = Object.fromEntries(Object.entries(SOCIAL).map(([species, { tint }]) => [species, linear(tint)]));
  /** the swarms that somebody works at. No two groups are sent to the same one @type {Set<Swarm>} */
  const taken = new Set();
  /** what they have found for you, and for how many seconds the display still shows the way there. swarm, born: food that may be eaten up before that
   * @type {{ name: () => string, position: any, radius: number, left: number, swarm: Swarm | null, born: number }[]} */
  const signs = [];
  const ribbons = Array.from({ length: count }, () => ({ body: null, at: v3(), left: 0 }));
  const meal = { place: v3(), at: -Infinity, eaten: 0 }; // where you have eaten last
  let round = 0; // whatever was planned before you left belongs to an earlier one

  /** it is eaten up, and has perhaps turned up somewhere else already */
  const isEaten = ({ swarm, born }) => !!swarm && (swarm.born !== born || !swarm.left);
  /** units for this animal */
  const farFor = (units) => units * max(LEAST, flight.brisk);

  /* ---------- light ---------- */
  function shine(dt, helpers) {
    for (const { group, isOn } of helpers)
      for (const { body } of group.members) {
        const glow = body.uniforms?.uGlow;
        if (glow && (isOn || glow.value > 0))
          glow.value = glow.value < 0.01 && !isOn ? 0 : damp(glow.value, isOn ? GLOWS.most : 0, GLOWS.rate, dt);
      }
  }
  /** the tail of an animal, or its middle as long as it has no body */
  const tailOf = ({ tips, position }, out) =>
    tips?.length > 3 ? out.addVectors(tips[2], tips[3]).multiplyScalar(0.5) : out.copy(position);
  function drawRibbons(dt) {
    let isSeen = false;
    ribbons.forEach((ribbon, i) => {
      if (ribbon.left <= 0) return;
      isSeen = true;
      if (ribbon.body && !ribbon.body.gone) tailOf(ribbon.body, ribbon.at);
      else if ((ribbon.left -= dt) <= 0) wakes.set(i, tints.humpback, 0);
    });
    if (isSeen) wakes.step(dt, ribbons.map(({ at }) => at)); // prettier-ignore
    if (wakes.mesh) wakes.mesh.visible = isSeen;
  }

  const tools = {
    taken,
    signs,
    tints,
    farFor,
    /** Whoever gulps a whole swarm at once is through with it before anybody else has got there */
    isTooLate({ center, radius }) {
      const { animal, speed } = flight;
      const { feeding: style, view } = animal.spec;
      return style === 'lunge' && center.distanceTo(animal.mouth) - radius - FEEDING.reach * view < speed * GULPS;
    },
    /** a swarm that is worth it, the closest one ahead of you first. fits(swarm): is it one of those that are meant? anywhere: it may lie behind you as well
     * @param {number} within @param {(swarm: Swarm) => boolean} fits @param {boolean} [anywhere] */
    findSwarm(within, fits, anywhere = false) {
      const { position, forward } = flight.animal;
      let best = null;
      let least = farFor(within);
      for (const swarm of swarms.list) {
        if (!swarm.left || taken.has(swarm) || tools.isLeaving(swarm.center) || !fits(swarm)) continue;
        const far = way.subVectors(swarm.center, position).length();
        const isAhead = way.dot(forward) > far * 0.35 || far < swarm.radius * ALREADY;
        const cost = isAhead ? far : far * 1.5;
        if ((isAhead || anywhere) && cost < least) [best, least] = [swarm, cost];
      }
      return best;
    },
    /** You dash away from a place, and whoever goes to work there would lose you at once. They come back to you then, see life/groups/tasks.js */
    isLeaving(place) {
      const { animal, speed } = flight;
      const far = way.subVectors(place, animal.position).length();
      return speed > OFF.speed && way.dot(animal.forward) < OFF.ahead * far && far + speed * OFF.soon > OFF.far;
    },
    /** You are eating from this swarm, or about to. What is on its way into your mouth counts as well, for you may be far beyond the swarm by then */
    isAtTable: ({ center, radius, busy }) =>
      busy > 0 || flight.animal.mouth.distanceTo(center) < radius * 1.4 + FEEDING.reach * flight.animal.spec.view * 1.3,
    /** the place where you have just eaten, or null */
    get lastMeal() {
      return now() - meal.at < MEAL && meal.place.distanceTo(flight.animal.position) < farFor(700) ? meal.place : null;
    },
    /** how far a place is from your ears, and on which side, -1 left .. 1 right */
    hearing(place) {
      const { elements: e } = camera.matrixWorld;
      const distance = ear.copy(place).sub(camera.position).length();
      return { distance, pan: clamp((ear.x * e[0] + ear.y * e[1] + ear.z * e[2]) / max(distance, 1), -1, 1) * 0.85 };
    },
    /** does something in so many seconds, unless you have left by then */
    soon: (seconds, action) => {
      const mine = round;
      later(seconds, () => mine === round && action());
    },
    /** seconds until a sound is there */
    travels: (from, to) => from.distanceTo(to) / FLIGHT.soundSpeed,
    /** rings of light that run toward each other round a place, or away from it. turned: they lie across the way to you */
    flash(place, wide, colour, { power = 0.8, seconds = 1.2, inward = false, width = 0.05 } = {}) {
      way.subVectors(camera.position, place);
      const r = min(wide, way.length() * COVERS);
      effects.ring(place, way.normalize(), inward ? r * 1.9 : r * 0.35, inward ? r * 0.8 : r * 1.7, seconds, colour, { width, power });
    },
    isEaten,
    /** The display shows the way there for some seconds. name(): it may change, as the seconds until a geyser erupts. swarm: if it is one
     * @param {() => string} name @param {any} position @param {number} radius @param {number} seconds @param {Swarm | null} [swarm] */
    show(name, position, radius, seconds, swarm = null) {
      signs.push({ name, position, radius, left: seconds, swarm, born: swarm?.born ?? 0 });
    },
    /** ribbons of light follow them as long as they are at work */
    follow(group) {
      const free = ribbons.map((ribbon, i) => ({ ribbon, i })).filter(({ ribbon }) => ribbon.left <= 0);
      const most = min(group.members.length, free.length, 6);
      group.members.slice(0, most).forEach(({ body }, k) => {
        const { ribbon, i } = free[k];
        Object.assign(ribbon, { body, left: RIBBON.fades });
        wakes.set(i, tints[group.species], min(RIBBON.most, RIBBON.wide * body.length) + RIBBON.seen * flight.animal.spec.view);
        wakes.fill(i, tailOf(body, ribbon.at));
      });
    },
    /** and go out when they are through */
    letGo(group) {
      for (const ribbon of ribbons) if (group.members.some(({ body }) => body === ribbon.body)) ribbon.body = null;
    },
    /** once a frame, after all of them have worked. helpers: who is with you, see company.js */
    step(dt, helpers) {
      if (feeding.eaten !== meal.eaten) {
        if (feeding.eaten > meal.eaten) Object.assign(meal, { at: now() }).place.copy(flight.animal.mouth);
        meal.eaten = feeding.eaten;
      }
      for (let i = signs.length; i--;) if ((signs[i].left -= dt) <= 0 || isEaten(signs[i])) signs.splice(i, 1);
      shine(dt, helpers);
      drawRibbons(dt);
    },
    /** nothing of it goes on */
    forget(helpers) {
      round++;
      taken.clear();
      signs.length = 0;
      meal.at = -Infinity;
      for (const { group } of helpers) for (const { body } of group.members) if (body.uniforms?.uGlow) body.uniforms.uGlow.value = 0;
      ribbons.forEach((ribbon, i) => {
        if (ribbon.left > 0) wakes.set(i, tints.humpback, 0);
        Object.assign(ribbon, { body: null, left: 0 });
      });
      if (wakes.mesh) wakes.mesh.visible = false;
    },
  };
  return Object.assign(tools, { world, phenomena, flight, swarms, life, effects, audio });
}
