// Swims by itself. It uses the same stick, the same song and the same calls as you do, and each species does what it does in the sea:
// humpbacks roll and lunge, sperm whales nap standing upright, narwhals swim on their backs along the ground, dolphins never go straight for long.
// It thinks ahead: plans.js picks the places, here it fills its song in time for the next world, gets to know the animals it meets,
// lets currents carry it, and swims round rocks and hills.
import { FEEDING } from '../config.js';
import { clamp, cos, max, min, sin, TAU, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { createPlans, songFor } from './plans.js';
import { isFriend, state } from './state.js';

/**
 * low        height above the ground when it stays near a world, in planet radii
 * tricks     seconds between two of them
 * loop, belly, spin, nap, spyhop   how likely each trick is
 * weave      how much it swings from side to side, rhythm: swings a second
 * calls      seconds between calls. They are quiet most of the time
 * herds      gathers food by singing first
 * hurry      share of the way it swims fast close to things. In the open it always does
 */
const TEMPER = {
  humpback: {
    low: 0.09,
    tricks: [14, 24],
    loop: 1,
    belly: 1.4,
    spin: 1,
    nap: 0.3,
    spyhop: 0.3,
    weave: 0,
    rhythm: 0.1,
    calls: 80,
    herds: 0.6,
    hurry: 0.8,
  },
  bluewhale: {
    low: 0.13,
    tricks: [34, 60],
    loop: 0.1,
    belly: 0.4,
    spin: 0.2,
    nap: 0.1,
    spyhop: 0,
    weave: 0,
    rhythm: 0.05,
    calls: 150,
    herds: 0.2,
    hurry: 0.9,
  },
  spermwhale: {
    low: 0.035,
    tricks: [26, 44],
    loop: 0.1,
    belly: 0.5,
    spin: 0.4,
    nap: 3,
    spyhop: 0.4,
    weave: 0,
    rhythm: 0.05,
    calls: 80,
    herds: 0,
    hurry: 0.6,
  },
  orca: {
    low: 0.07,
    tricks: [12, 22],
    loop: 0.5,
    belly: 0.8,
    spin: 1,
    nap: 0.2,
    spyhop: 1.6,
    weave: 0.08,
    rhythm: 0.16,
    calls: 60,
    herds: 0,
    hurry: 0.85,
  },
  dolphin: {
    low: 0.06,
    tricks: [6, 12],
    loop: 1.4,
    belly: 0.5,
    spin: 2.4,
    nap: 0,
    spyhop: 0.3,
    weave: 0.32,
    rhythm: 0.34,
    calls: 45,
    herds: 0,
    hurry: 0.9,
  },
  narwhal: {
    low: 0.022,
    tricks: [16, 26],
    loop: 0.2,
    belly: 5,
    spin: 0.6,
    nap: 0.2,
    spyhop: 0.6,
    weave: 0.05,
    rhythm: 0.12,
    calls: 65,
    herds: 0,
    hurry: 0.7,
  },
  whaleshark: {
    low: 0.08,
    tricks: [40, 70],
    loop: 0,
    belly: 0,
    spin: 0,
    nap: 0.6,
    spyhop: 0,
    weave: 0.1,
    rhythm: 0.08,
    calls: 90,
    herds: 0,
    hurry: 0.55,
  },
  hammerhead: {
    low: 0.045,
    tricks: [18, 34],
    loop: 0.2,
    belly: 0,
    spin: 0.5,
    nap: 0,
    spyhop: 0,
    weave: 0.26,
    rhythm: 0.42,
    calls: 90,
    herds: 0,
    hurry: 0.8,
  },
  manta: {
    low: 0.055,
    tricks: [9, 17],
    loop: 3,
    belly: 0.5,
    spin: 0.7,
    nap: 0,
    spyhop: 0,
    weave: 0.12,
    rhythm: 0.14,
    calls: 90,
    herds: 0,
    hurry: 0.65,
  },
};

const RESTS = ['nap', 'spyhop'];
const PATIENCE = 260; // seconds. No goal is worth more

const a = v3();
const b = v3();

export function createPilot({ world, krill, gates, phenomena, life, flight, ways }) {
  const plans = createPlans({ world, phenomena, life, flight });
  let goal = null; // { kind: 'world' | 'sight' | 'animal', thing, stay (seconds) } and what it remembers about the visit
  let stage = 'go'; // on the way, or stay: there
  let clock = 0; // seconds in this stage
  let road = []; // gates on the way
  let meal = null; // the swarm it is after
  let sung = false; // in the middle of waking a world
  let herding = 0; // seconds it wants to keep singing to gather food
  let trick = null; // { name, seconds, turned }
  let backOver = 0; // seconds until it turns upright again
  let swing = 0;
  let fear = null; // { hunter, seconds }: it swims away from somebody
  const wait = { trick: 12, call: 20, stranger: 3, hunter: 3, herd: 0 }; // seconds until it may do it again

  /* ---------- where to ---------- */
  function go(place) {
    const isWorld = 'wake' in place;
    goal = { kind: isWorld ? 'world' : 'sight', thing: place, stay: chance.span(16, 30), look: 0, age: 0, closest: Infinity, stuck: 0 };
    stage = 'go';
    clock = 0;
    meal = null;
    sung = false;
    plans.note(place);
    road = flight.near && isWorld ? gates.road(flight.near, place).slice() : [];
  }
  const goOn = (onward) => go(plans.next(onward));
  function meet({ group, body }) {
    goal = { kind: 'animal', thing: body, group, stay: chance.span(12, 22), age: 0, calls: 0 };
    stage = 'stay';
    clock = 0;
    wait.call = 1.5;
  }
  function arrive() {
    stage = 'stay';
    clock = 0;
  }

  /* ---------- food ---------- */
  /** The swarm that is quickest to reach. It keeps to the one it is after. ahead: only what lies in this cone before it, as a cosine */
  function findMeal(within, ahead = -1) {
    const { animal, brisk } = flight;
    let best = null;
    let least = Infinity;
    for (const swarm of krill.swarms) {
      if (swarm.left < FEEDING.perSwarm * 0.25) continue;
      const far = a.subVectors(swarm.center, animal.position).length();
      const straight = a.dot(animal.forward) / (far || 1);
      if (far > within || straight < ahead) continue;
      const cost = (far + (1 - straight) * 150 * brisk) * (1.5 - (0.5 * swarm.left) / FEEDING.perSwarm) * (swarm === meal ? 0.6 : 1);
      if (cost < least) [best, least] = [swarm, cost];
    }
    return (meal = best);
  }
  function eat(swarm, temper, dt) {
    const far = swarm.center.distanceTo(flight.animal.position);
    if (temper.herds > 0 && wait.herd <= 0 && far < 150 && chance() < temper.herds * dt * 3) {
      herding = 2.4;
      wait.herd = 40;
    }
    return { ...ways.into(swarm), sing: herding > 0 };
  }

  /* ---------- on the way ---------- */
  const rhythm = (hurry) => sin(clock * 0.23 + 1) > 1 - 2 * hurry;
  function travel(dt, temper) {
    const { kind, thing } = goal;
    const p = flight.animal.position;
    const far = p.distanceTo(thing.position);
    if (kind === 'world' ? far < thing.radius * 1.9 && world.altitude(p, thing) < thing.radius * 0.6 : far < thing.radius * 1.2 + 60) {
      arrive();
      return visit[kind](dt, temper);
    }
    // it gets no closer: something is in the way, or the thing swims off
    goal.stuck = far < goal.closest * 0.98 ? 0 : goal.stuck + dt;
    if (!goal.stuck) goal.closest = far;
    if (goal.stuck > 25) goOn(1);

    // a bite that lies beside the way
    if (state.song < max(60, songFor(thing))) {
      const snack = findMeal(1300, 0.86);
      if (snack) return eat(snack, temper, dt);
    }
    while (road.length && a.subVectors(road[0].position, p).dot(road[0].direction) < 0) road.shift();
    let place = thing.position;
    if (road.length) place = road[0].position;
    else if (kind === 'world') {
      // it comes down where the sun shines, not on the night side
      if (!goal.spot || far > thing.radius * 3)
        goal.spot = a
          .subVectors(p, thing.position)
          .normalize()
          .addScaledVector(b.subVectors(world.sun?.position ?? p, thing.position).normalize(), 0.7)
          .normalize()
          .clone();
      place = a.copy(thing.position).addScaledVector(goal.spot, thing.radius * 1.2);
    }
    return { ...ways.head(place, thing), fast: flight.room > 1200 || rhythm(temper.hurry) };
  }

  /* ---------- there. Each gives the stick for one kind of place ---------- */
  const visit = {
    world(dt, temper) {
      const { thing } = goal;
      const { animal } = flight;
      const altitude = world.altitude(animal.position, thing);
      // something has carried it off: back to where the world can hear it
      if (altitude > thing.radius * 0.95) {
        stage = 'go';
        goal.closest = Infinity;
        return travel(dt, temper);
      }
      const low = (thing.kind === 'star' ? 0.15 : temper.low) * thing.radius + 24;
      const asleep = thing.sleeps && !thing.awake;
      // for a sleeping world it fills its song, near the others it eats for the next one
      const need = asleep ? min(100, songFor(thing) + 2) : min(100, songFor(plans.ahead ?? thing) + 2);
      const isFull = state.song >= need;
      if (asleep && (isFull || (sung && state.song > 1))) {
        sung = true;
        // if the song will not last, it sings its way toward the next bite
        const next = isFull ? (meal = null) : findMeal(900, 0.2);
        return { ...ways.along(thing, max(low, thing.radius * 0.1), next?.center), sing: true };
      }
      sung = false;
      const isHungry = asleep || !isFull || animal.spec.feeding === 'filter' || clock % 14 < 6;
      const swarm = isHungry && clock > goal.look ? findMeal(1100 + altitude) : null;
      if (asleep ? clock > (swarm ? 200 : 50) : clock > goal.stay + (swarm && !isFull ? 25 : 0)) goOn();
      if (swarm) return eat(swarm, temper, dt);
      // a wide turn over a world that has just woken up, to look at it. Otherwise low over the ground
      return ways.along(thing, clock < goal.look ? thing.radius * 0.24 : low);
    },

    sight(dt) {
      const { thing } = goal;
      const { animal } = flight;
      const far = b.subVectors(animal.position, thing.position).length();
      if (clock > goal.stay + 8) goOn();
      // right through the middle
      goal.passed ||= far < thing.radius * 0.35;
      if (!goal.passed) return ways.head(thing.position, thing);
      // then wherever it carries you, and if it does not, in a wide turn round it
      goal.song ??= thing.kind === 'auroraField' ? 5 : 0;
      goal.song -= dt;
      const flow = phenomena?.current?.(animal.position, a.set(0, 0, 0)).length() ?? 0;
      if (flow > 40) a.divideScalar(flow);
      else
        a.crossVectors(b, animal.up)
          .normalize()
          .addScaledVector(b.normalize(), clamp(1 - far / thing.radius, -0.6, 0.6))
          .normalize();
      return { ...flight.toward(a), sing: goal.song > 0 };
    },

    animal() {
      const { thing, group } = goal;
      const { animal } = flight;
      const { stick, left } = ways.beside(thing);
      const isNew = thing.species !== state.species && !isFriend(thing.species);
      const isClose = left < 5 * (thing.length + animal.length);
      if (isClose && wait.call <= 0) {
        pilot.taps.push('call');
        goal.calls++;
        wait.call = isNew ? chance.span(5, 8) : chance.span(20, 40);
      }
      // it has won a friend: a roll for joy, and a while side by side
      if (goal.wasNew && !isNew) {
        wait.trick = min(wait.trick, 2);
        goal.stay = clock + chance.span(9, 15);
      }
      goal.wasNew = isNew;
      if (clock > (isNew ? 75 : goal.stay) || goal.calls > 7 || left > 2600) {
        if (group) plans.leave(group);
        goOn(0.3);
      }
      return stick;
    },
  };

  /** away from a hunter, as fast as it can */
  function flee(dt) {
    fear.seconds -= dt;
    const { animal } = flight;
    a.subVectors(animal.position, fear.hunter.position).normalize().addScaledVector(animal.forward, 0.6).normalize();
    if (fear.seconds < 0) fear = null;
    return { ...flight.toward(a), fast: true };
  }

  /* ---------- tricks ---------- */
  function startTrick(temper) {
    // whoever has something to do does not stand around
    const isBusy = goal.kind === 'animal' || (goal.kind === 'world' && goal.thing.sleeps && !goal.thing.awake) || !!meal;
    const names = ['loop', 'belly', 'spin', 'nap', 'spyhop'].filter((name) => temper[name] > 0 && !(isBusy && RESTS.includes(name)));
    let pick = chance() * names.reduce((sum, name) => sum + temper[name], 0);
    const name = names.find((n) => (pick -= temper[n]) <= 0) ?? names[0];
    wait.trick = chance.span(...temper.tricks);
    if (!name || flight.cloud > 0.1) return;
    if (name === 'spin') return pilot.taps.push('spin');
    if (name === 'belly') {
      if (!flight.onBack) {
        pilot.taps.push('rollRight');
        backOver = chance.span(6, 14);
      }
      return;
    }
    if (name === 'loop' && flight.altitude < 90 * flight.brisk) return;
    trick = { name, seconds: 0, turned: 0 };
  }
  function doTrick(dt) {
    trick.seconds += dt;
    if (trick.name === 'loop') {
      trick.turned += Math.abs(flight.lift) * dt;
      if (trick.turned > TAU * 0.96 || trick.seconds > 14) trick = null;
      return { x: 0, y: 1, fast: true };
    }
    // stand upright: sperm whales sleep like this, orcas have a look around
    const seconds = trick.name === 'nap' ? 15 : 5;
    if (trick.seconds > seconds) trick = null;
    return { ...flight.toward(a.copy(flight.up).addScaledVector(flight.animal.forward, 0.06).normalize()), rest: true };
  }

  const pilot = {
    on: false,
    taps: [], // call, spin, rollLeft, rollRight: read and emptied by main
    get goal() {
      return goal;
    },
    /** what it is doing, so that the film shows it: go, eat, look, meet, rest */
    get scene() {
      if (trick) return trick.name === 'loop' ? 'go' : 'rest';
      if (goal?.kind === 'animal') return 'meet';
      if (meal && !sung && !fear) return 'eat';
      return stage === 'stay' ? 'look' : 'go';
    },
    start() {
      pilot.on = true;
      goal = trick = fear = null;
      wait.trick = chance.span(9, 16);
      backOver = 0;
    },
    stop() {
      pilot.on = false;
      if (backOver > 0 && flight.onBack) pilot.taps.push('rollLeft');
      backOver = 0;
    },
    /** you steer for a moment. It remembers what it was about to do */
    rest() {
      pilot.on = false;
      trick = fear = null;
    },
    /** You let go again. thing: what you were heading for. Without it the old plan goes on, unless it lies behind you by now */
    resume(thing) {
      pilot.on = true;
      wait.trick = max(wait.trick, 9);
      if (thing && thing !== goal?.thing) return pilot.goTo(thing);
      if (!goal) return;
      const { forward, position } = flight.animal;
      const isAhead = a.subVectors(goal.thing.position, position).normalize().dot(forward) > 0.2;
      const isHere = goal.kind !== 'animal' && position.distanceTo(goal.thing.position) < goal.thing.radius * 2;
      if (!isAhead && !isHere) return goOn(1);
      if (goal.kind !== 'animal') go(goal.thing);
    },
    /** somebody picked a place in the logbook, or pointed at an animal */
    goTo(thing) {
      trick = null;
      if (thing.species) meet({ body: thing });
      else go(thing);
    },
    /** a world woke up: up for a wide look at it, a trick for joy, then on */
    admire(body) {
      goal = { kind: 'world', thing: body, stay: chance.span(12, 18), look: 7, age: 0 };
      arrive();
      sung = false;
      wait.trick = chance.span(1.5, 3);
    },

    step(dt) {
      const temper = TEMPER[flight.animal.species];
      clock += dt;
      herding -= dt;
      if (goal) goal.age += dt;
      for (const name of Object.keys(wait)) wait[name] -= dt;
      if (backOver > 0 && (backOver -= dt) <= 0 && flight.onBack) pilot.taps.push('rollLeft');
      if (!goal || goal.thing.gone || goal.age > PATIENCE) goOn();
      if (wait.hunter <= 0) {
        wait.hunter = 1;
        const hunter = plans.hunter();
        if (hunter) {
          fear = { hunter, seconds: 9 };
          trick = null;
          wait.hunter = 40; // nobody runs for ever
        }
      }
      if (fear) return ways.past(flee(dt));
      if (wait.stranger <= 0 && goal.kind !== 'animal' && !sung) {
        wait.stranger = 2;
        const stranger = plans.stranger();
        if (stranger) meet(stranger);
      }
      if (wait.call <= 0 && goal.kind !== 'animal') {
        wait.call = temper.calls * chance.span(0.7, 1.7);
        pilot.taps.push('call');
      }
      if (trick) return { ...doTrick(dt), sing: false };

      let stick = stage === 'go' ? travel(dt, temper) : visit[goal.kind](dt, temper);
      if (wait.trick <= 0 && !stick.sing && !(meal && flight.altitude < 60)) startTrick(temper);
      if (temper.weave) {
        swing += dt * temper.rhythm * TAU;
        stick = {
          ...stick,
          x: clamp(stick.x + cos(swing) * temper.weave, -1, 1),
          y: clamp(stick.y + sin(swing * 0.7) * temper.weave * 0.5, -1, 1),
        };
      }
      stick = ways.past(stick);
      if (flight.near && flight.altitude < 26 * flight.brisk && stick.y < 0.2) stick = { ...stick, y: 0.35 };
      return stick;
    },
  };
  return pilot;
}
