// Swarms of glowing food: krill, plankton, fish or squid, whatever the animal that you are eats in the sea, see `eats` in data/species.js.
// They live near worlds, in the sea that you swim in and in clouds, never far out in the empty dark. A swarm that is eaten or left behind turns up again somewhere
// ahead.
// Nothing jumps: what gets displaced drifts back to its swarm.
// The rules count food in portions. From afar a portion is a point of light, close by it is a few animals. This file knows the swarms and what happens to
// them in every frame, the parts stand in swarms/:
//   portions.js   what a portion is
//   places.js     where a swarm turns up
//   motion.js     how it moves
//   hunt.js       what a hunter does to it: the ball of a singer, the way into the mouth
//   targets.js    which swarm and which prey is worth the way
//   lights.js     the food from afar
//   singles.js    the animals close by
//   room.js       who gives way when there are too many of them
//   menu.js       which kinds there are
//   habits.js     how each kind lives
//   helped.js     what animals that swim with you do to a swarm
import { FEEDING } from '../config.js';
import { ceil, floor, min, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { byTier } from '../render/stage.js';
import { createSides } from './sides.js';
import { createHelped, untouched } from './swarms/helped.js';
import { createHunt } from './swarms/hunt.js';
import { createLights } from './swarms/lights.js';
import { createMenu } from './swarms/menu.js';
import { moveOn } from './swarms/motion.js';
import { findPlace } from './swarms/places.js';
import { createPortions, DRAWN, EATEN, FREE, HERDED } from './swarms/portions.js';
import { createRoom } from './swarms/room.js';
import { createTargets } from './swarms/targets.js';

/** @typedef {import('./swarms/hunt.js').Hunter} Hunter */

const RADIUS = [13, 26]; // of a swarm in units, for a hunter as large as a humpback
const GROWS = 0.5; // how much of a new swarm appears each second
const TOUCHED = FEEDING.herd + 80; // units from the mouth to the edge of a swarm. If it is closer, a song or a mouth may reach it
// shares of the range from which single animals can be seen
const CLOSE = 0.8; // here they take the place of the lights
const AWAY = 1.1; // and here they go again
const LAZY = 6; // a swarm that nobody can see moves on only in every so many frames
// units from the eye
const LOST = 1600; // such a swarm turns up somewhere else
const PASSED = 260; // and from here on also one that lies behind you, if it is only a poor rest
const POOR = 0.35; // of a full swarm
const BASE = 200; // the point from which all places are counted moves on with the eye when it is farther away than this

// Whoever you are, your food fits you. A small hunter meets swarms that are a little larger for it, because it is quick and has to find its way through
const swarmSize = (size) => size ** 0.6;

/** @typedef {ReturnType<typeof createSwarm>} Swarm */
const createSwarm = (id, full) => ({
  id,
  /** what it is made of @type {import('./swarms/menu.js').Food | null} */
  food: null,
  full, // so many portions belong to it
  first: id * full, // they begin with this one
  end: (id + 1) * full, // and end before this one
  left: 0, // so many of them are not eaten yet. 0: it waits for a new place
  center: v3(), // it turns with its world
  born: 0, // how often it has turned up somewhere. Whoever has it in mind knows by this whether it is still the same one
  radius: 20,
  spin: 1, // which way round it turns, 1 or -1
  turn: 0, // where a school is on its round, as an angle
  grown: 0, // 0..1, a new one appears slowly
  clad: 0, // portions that are seen as animals
  busy: 0, // portions in a ball or on their way into a mouth
  helped: untouched(), // what others have done to it, see swarms/helped.js
});

/** It turns up somewhere, and nobody has touched it there. size: of the hunter */
function turnUp(swarm, food, size) {
  swarm.born++;
  swarm.food = food;
  swarm.radius = chance.span(...RADIUS) * swarmSize(size);
  swarm.helped = untouched();
}

/** world: see world.js. parent: what the lights and the animals are added to. Before the first update() somebody has to be hungry, see setPrey() */
export function createSwarms(world, parent) {
  const swarmCount = byTier(ceil(FEEDING.swarms * 0.7), FEEDING.swarms, FEEDING.swarms);
  const perSwarm = byTier(ceil(FEEDING.perSwarm * 0.75), FEEDING.perSwarm, FEEDING.perSwarm);
  const portions = createPortions(swarmCount * perSwarm);
  const { base, mood, dressed, home, at } = portions;
  const swarms = Array.from({ length: swarmCount }, (_, id) => createSwarm(id, perSwarm));
  const lights = createLights(portions, parent);
  const swarmOf = (i) => swarms[floor(i / perSwarm)];
  const hunt = createHunt(portions, dress, (i) => swarmOf(i).food.habit);
  let hunterSize = 1;
  const menu = createMenu(portions, parent);
  const become = (swarm) => turnUp(swarm, menu.pick(), hunterSize);
  const helped = createHelped(portions, { swarms, perSwarm, goOut, become });
  const sides = createSides(world);

  /* ---------- coming and going ---------- */
  let place = null; // the world or the cloud where they live now
  /** a new place somewhere ahead, if there is one */
  function settle(swarm, eye, forward) {
    const found = findPlace(swarm.center, world, eye, forward, sides.isDown);
    if (!found) return;
    place = found;
    become(swarm);
    // no two swarms in the same place
    const isTaken = swarms.some((o) => o !== swarm && o.left && o.center.distanceTo(swarm.center) < o.radius + swarm.radius);
    if (isTaken) return;
    swarm.spin = chance() < 0.5 ? -1 : 1;
    swarm.left = perSwarm;
    for (let i = swarm.first; i < swarm.end; i++) portions.renew(i);
  }
  /** nothing is left of it, or it was left behind. No light and no animal stays there, and it has no new place yet */
  function goOut(swarm) {
    swarm.left = 0;
    if (!swarm.grown) return;
    swarm.grown = 0;
    dressed.fill(0, swarm.first, swarm.end);
    for (let i = swarm.first; i < swarm.end; i++) lights.putOut(i);
  }
  const way = v3();
  let turn = 0;
  /** a look after one swarm per frame is enough */
  function lookAfterNext(eye, forward) {
    turn = (turn + 1) % swarmCount;
    const swarm = swarms[turn];
    const far = swarm.center.distanceTo(eye);
    const isBehind = way.subVectors(swarm.center, eye).dot(forward) < 0;
    const isLost = far > LOST || (far > PASSED && isBehind && swarm.left < perSwarm * POOR) || sides.isHidden(swarm.center);
    if (swarm.left && (swarm.busy || !isLost)) return;
    goOut(swarm);
    settle(swarm, eye, forward);
  }

  /* ---------- light or animals ---------- */
  const room = createRoom(portions);
  /** what the hunter goes for is seen as animals at once, if there is room for them */
  function dress(i) {
    const { singles } = swarmOf(i).food;
    if (!singles.dress(i)) room.wish(singles, i);
  }

  /* ---------- a frame in the life of a swarm ---------- */
  /** Their world turns, its ground and its water, and they go along, or a hill would grow through them. The single animals are counted from the base */
  function turnAlong(dt) {
    const { own } = place ?? {};
    if (!own) return;
    own.carry(base, dt);
    for (const { center } of swarms) own.carry(center, dt);
  }
  let frame = 0;
  let clock = 0; // seconds
  function live(swarm, dt, eye, hunter) {
    const { habit, singles } = swarm.food;
    const off = swarm.center.distanceTo(eye) - swarm.radius;
    const isTouched = !!hunter && swarm.center.distanceTo(hunter.mouth) - swarm.radius < TOUCHED;
    const isAway = !isTouched && off > habit.range * AWAY;
    const every = off < habit.range || isTouched ? 1 : LAZY;
    swarm.grown = min(1, swarm.grown + dt * GROWS);
    moveOn(portions, swarm, habit, helped.wearOff(swarm, dt), { every, frame, clock });
    for (let i = swarm.first; i < swarm.end; i++) {
      if (mood[i] === EATEN) {
        lights.putOut(i);
        continue;
      }
      if (mood[i] !== FREE) {
        swarm.busy++;
        // the ball falls apart when its home is too far behind, but what is on its way into the mouth gets there
        if (!hunter || (mood[i] === HERDED && !isTouched)) portions.release(i);
      } else if (!dressed[i]) {
        at.x[i] = home.x[i];
        at.y[i] = home.y[i];
        at.z[i] = home.z[i];
        if (off < habit.range * CLOSE && swarm.grown > 0.1) room.wish(singles, i);
      } else if (isAway && portions.distanceTo(i, eye) > habit.range) dressed[i] = 0; // a song may have called it away from there, right before the eye
      if (dressed[i]) swarm.clad++;
      if (isTouched || mood[i] === DRAWN) hunt.meet(swarm, i, dt);
    }
  }

  const { nearest, easiest } = createTargets(portions, swarms);
  return {
    list: swarms,
    nearest,
    easiest,
    /** the single animals of a kind that the hunter eats */
    singlesOf: menu.singlesOf,
    /** what others do to a swarm for you: draw, stun, whirl and bring, see swarms/helped.js */
    helped,
    /** treat(kinds, guest, bite): somebody beside you eats of these kinds, without taking anything from you, see swarms/singles/guests.js */
    treat: menu.treat,
    /** how much food is right before the mouth, in portions */
    get inReach() {
      return hunt.inReach;
    },
    /** how much a singer has gathered */
    get herded() {
      return hunt.herded;
    },
    /** how much is on its way into the mouth */
    get drawn() {
      return hunt.drawn;
    },
    /** how many pixels a unit has at distance 1 */
    set pixels(value) {
      lights.uniforms.uPixel.value = value;
    },
    /** Another hunter. eats: { kind: how often he meets it }, see data/species.js. size: 1 is a humpback */
    setPrey(eats, size) {
      menu.take(eats, size);
      for (const swarm of swarms) {
        swarm.radius *= swarmSize(size / hunterSize);
        swarm.food = menu.pick();
      }
      hunterSize = size;
      lights.uniforms.uGrown.value = swarmSize(size);
      dressed.fill(0);
      for (let i = 0; i < portions.count; i++) if (mood[i] === HERDED || mood[i] === DRAWN) portions.release(i);
    },
    /**
     * @param {number} dt
     * @param {import('three').Vector3} eye
     * @param {Hunter | null} hunter  null if nobody hunts
     */
    update(dt, eye, hunter) {
      frame++;
      clock += dt;
      turnAlong(dt);
      if (eye.distanceToSquared(base) > BASE ** 2) {
        way.subVectors(base, eye);
        portions.shift(way);
        menu.shift(way);
        base.copy(eye);
      }
      hunt.begin(hunter, dt);
      for (const swarm of swarms) {
        swarm.clad = swarm.busy = 0;
        if (swarm.left) live(swarm, dt, eye, hunter);
        else goOut(swarm);
      }
      hunt.take();
      room.share(eye, hunter);
      menu.update(dt, eye, hunter);
      for (const swarm of swarms) {
        if (!swarm.left) continue;
        hunt.carry(swarm, dt);
        lights.shine(swarm, dt);
      }
      lights.send();
      sides.watch(dt, eye);
      if (hunter) lookAfterNext(eye, hunter.forward);
    },
    dispose() {
      lights.dispose();
      menu.dispose();
    },
  };
}
