// Those who swim with you eat as well. Whoever has something that it likes before its mouth opens it, in the manner of its kind, beside you and while it helps
// you. And now and then those who have nothing else to do swim right through a swarm close by and come back to your side. Nothing of it is missing for you, see
// world/swarms/singles/guests.js.
import { FEEDING } from '../../config.js';
import { max, min, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { SPECIES } from '../../data/species.js';

/** @typedef {import('../../life/groups/group.js').Group} Group */
/** @typedef {import('../../life/groups/member.js').Member} Member */
/** @typedef {import('../../world/swarms.js').Swarm} Swarm */

/**
 * What a mouth is like
 * @typedef {object} Manner
 * @property {number} open  how wide it opens, 0..1
 * @property {number} holds  seconds for which it stays open
 * @property {boolean} early  it opens before anything is in reach. The others open it for each single animal
 * @property {boolean} goesOn  after every handful it stays open so much longer, so a mouth that strains the water shuts only when there is nothing left before it
 * @property {number} every  seconds from one handful to the next while it is open
 * @property {number} most  animals in a handful
 * @property {[number, number]} rests  seconds until it opens again. Whoever engulfs a whole mouthful has to press out the water first
 */
/** @type {Record<string, Manner>} */
const MANNERS = {
  lunge: { open: 1, holds: 1.6, early: true, goesOn: false, every: 0.15, most: 8, rests: [4.5, 7] },
  filter: { open: 0.9, holds: 1.2, early: true, goesOn: true, every: 0.2, most: 3, rests: [0.6, 1.8] },
  snap: { open: 0.85, holds: 0.3, early: false, goesOn: false, every: 1, most: 1, rests: [0.6, 1.4] },
  suction: { open: 0.55, holds: 0.36, early: false, goesOn: false, every: 1, most: 2, rests: [0.9, 2] },
};
const REACH = { share: 0.6, least: 4, rush: 0.2 }; // of the reach that you would have with such a mouth, units at least, and seconds of its way on top of that
const LOOKS = 0.1; // seconds from one look for food before a mouth to the next
const JUMP = 20; // units. Whoever is so far away from one picture to the next has not swum there
const SOON = 0.45; // seconds until they are at a swarm. From here on they mind it
/** everything that each of them eats */
const MENUS = Object.fromEntries(Object.entries(SPECIES).map(([id, { eats, also = [] }]) => [id, [...Object.keys(eats), ...also]]));

/** Their way through a swarm */
const PASS = {
  every: [45, 80], // seconds of swimming beside you between two of them
  again: 4, // seconds until they look again if there was no swarm for them
  within: 300, // units from you, for a humpback
  aside: 0.4, // radii from its middle, on the side where they swim anyway
  beyond: 1.3, // lengths before it and behind it, where it begins and ends
  pace: { share: 0.45, long: 1.5, most: 34 }, // of their hurried speed, but so many lengths a second at least, and units a second at most
  lasts: 14, // seconds at most, with the way there
};

/** @param {import('./tools.js').Tools} tools */
export function createEating({ life, swarms, flight, findSwarm, isAtTable }) {
  /** guest: how the swarms see it, left: seconds for which its mouth is still open, next: until it takes something or looks for it, was: where its mouth was before
   * @type {Map<Member, { guest: import('../../world/swarms/singles/guests.js').Guest, left: number, next: number, was: any }>} */
  const eaters = new Map();
  /** nextIn: seconds until they go for food. pass: their way through a swarm, at: where they are on it, from -far to far
   * @type {Map<Group, { nextIn: number, pass: { swarm: Swarm, born: number, place: any, along: any, aside: any, at: number, far: number, left: number } | null }>} */
  const visits = new Map();
  const ahead = v3();
  const off = v3();

  /* ---------- mouths ---------- */
  function eaterOf(member) {
    const { mouth, forward, spec } = member.body;
    if (!eaters.has(member))
      eaters.set(member, { guest: { mouth, forward, size: spec.view, speed: 0 }, left: 0, next: chance(), was: mouth.clone() });
    const eater = eaters.get(member);
    Object.assign(eater.guest, { mouth, forward }); // a drawn body may just have taken the place of another one
    return eater;
  }
  /** something that it likes is in reach, or will be in a moment */
  function isBefore({ mouth, speed }, menu, reach) {
    return swarms.list.some(({ left, food, center, radius }) => {
      if (!left || !menu.includes(food.kind)) return false;
      const far = ahead.subVectors(center, mouth).length() - radius - reach;
      return far < 0 || (far < speed * SOON && ahead.dot(flight.velocity) > 0);
    });
  }
  /** one step for one of them: the mouth opens as soon as something swims in, and shuts after a while */
  function eat(member, dt) {
    const { species, spec } = member.body;
    const { open, holds, early, goesOn, every, most, rests } = MANNERS[spec.feeding];
    const eater = eaterOf(member);
    const { guest, was } = eater;
    const way = was.distanceTo(guest.mouth);
    if (dt > 0) guest.speed = way < JUMP ? way / dt : 0;
    was.copy(guest.mouth);
    const isOpen = eater.left > 0;
    if (isOpen && (eater.left -= dt) <= 0) {
      life.gape(member, 0);
      eater.next = chance.span(...rests);
      return;
    }
    if ((eater.next -= dt) > 0) return;
    eater.next = isOpen ? every : LOOKS;
    const reach = max(REACH.least, REACH.share * FEEDING.reach * spec.view) + REACH.rush * guest.speed;
    if (!isBefore(guest, MENUS[species], reach)) return;
    const stays = isOpen && !goesOn ? eater.left : holds;
    const count = swarms.treat(MENUS[species], guest, { reach, most, stays, yours: flight.animal.mouth });
    if (!count && !early) return;
    eater.left = stays;
    life.gape(member, open);
  }

  /* ---------- right through a swarm ---------- */
  const isVisited = (swarm) => [...visits.values()].some(({ pass }) => pass?.swarm === swarm);
  const follow = ({ swarm, place, along, aside, at }) => place.copy(swarm.center).add(aside).addScaledVector(along, at);
  function setOut(group, visit) {
    const isFit = (swarm) => swarm.grown === 1 && MENUS[group.species].includes(swarm.food.kind) && !isAtTable(swarm) && !isVisited(swarm);
    const swarm = findSwarm(PASS.within, isFit);
    visit.nextIn = PASS.again;
    if (!swarm) return;
    // the same way as you, and on the side where they are
    const { position, right } = flight.animal;
    ahead.subVectors(swarm.center, position).normalize();
    off.subVectors(group.centre, position);
    off.addScaledVector(ahead, -off.dot(ahead));
    if (off.lengthSq() < 1) off.copy(right);
    off.setLength(PASS.aside * swarm.radius);
    const far = swarm.radius + PASS.beyond * group.L;
    const way = { place: v3(), along: ahead.clone(), aside: off.clone(), at: -far, far, left: PASS.lasts };
    visit.pass = { swarm, born: swarm.born, ...way };
    life.sendOut(group, { shape: 'pass', place: follow(visit.pass), wide: swarm.radius });
  }
  function swimThrough(group, visit, dt) {
    const { pass } = visit;
    const { swarm, place } = pass;
    const isThere = pass.at > -pass.far || group.centre.distanceTo(place) < group.L;
    const pace = max(PASS.pace.long * group.L, min(PASS.pace.share * group.dash, PASS.pace.most));
    if (isThere) pass.at += pace * dt;
    pass.left -= dt;
    if (group.task && pass.left > 0 && pass.at < pass.far && swarm.left && swarm.born === pass.born) return void follow(pass);
    Object.assign(visit, { pass: null, nextIn: chance.span(...PASS.every) });
    life.callBack(group);
  }

  return {
    /** once a frame. groups: who swims with you, isBusy(group): they help you, or are about to */
    step(dt, groups, isBusy) {
      const isHere = (group) => group.mood === 'follow' && groups.includes(group);
      for (const member of eaters.keys())
        if (!isHere(member.group)) {
          life.gape(member, 0);
          eaters.delete(member);
        }
      for (const group of visits.keys()) if (!isHere(group)) visits.delete(group);
      for (const group of groups) {
        if (!isHere(group)) continue;
        for (const member of group.members) eat(member, dt);
        if (!visits.has(group)) visits.set(group, { nextIn: chance.span(...PASS.every) * 0.5, pass: null });
        const visit = visits.get(group);
        if (visit.pass) swimThrough(group, visit, dt);
        else if ((visit.nextIn -= dt) < 0 && !group.task && !group.leads && !isBusy(group)) setOut(group, visit);
      }
    },
    /** something else is more important now. They come back at once */
    recall(group) {
      const visit = visits.get(group);
      if (!visit?.pass) return;
      Object.assign(visit, { pass: null, nextIn: chance.span(...PASS.every) });
      life.callBack(group);
    },
    /** you are somewhere else or somebody else. All mouths are shut, and nobody is on the way any more */
    forget() {
      for (const member of eaters.keys()) life.gape(member, 0);
      for (const [group, { pass }] of visits) if (pass) life.callBack(group, true);
      eaters.clear();
      visits.clear();
    },
  };
}
