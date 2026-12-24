// Swims by itself. It uses the same stick, the same song and the same calls as you do, and each species does what it does in the sea:
// humpbacks roll and lunge, sperm whales nap standing upright, narwhals swim on their backs along the ground, dolphins never go straight for long.
import { clamp, cos, max, min, sin, TAU, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { state } from './state.js';

/**
 * low        height above the ground when it stays near a world, in planet radii
 * tricks     seconds between two of them
 * loop, belly, spin, nap, spyhop   how likely each trick is
 * weave      how much it swings from side to side, rhythm: swings a second
 * calls      seconds between calls
 * herds      gathers food by singing first
 * hurry      share of the way it swims fast
 */
const TEMPER = {
  humpback: {
    low: 0.2,
    tricks: [14, 24],
    loop: 1,
    belly: 1.4,
    spin: 1,
    nap: 0.3,
    spyhop: 0.3,
    weave: 0,
    rhythm: 0.1,
    calls: 24,
    herds: 0.6,
    hurry: 0.8,
  },
  bluewhale: {
    low: 0.3,
    tricks: [34, 60],
    loop: 0.1,
    belly: 0.4,
    spin: 0.2,
    nap: 0.1,
    spyhop: 0,
    weave: 0,
    rhythm: 0.05,
    calls: 36,
    herds: 0.2,
    hurry: 0.9,
  },
  spermwhale: {
    low: 0.07,
    tricks: [26, 44],
    loop: 0.1,
    belly: 0.5,
    spin: 0.4,
    nap: 3,
    spyhop: 0.4,
    weave: 0,
    rhythm: 0.05,
    calls: 18,
    herds: 0,
    hurry: 0.6,
  },
  orca: {
    low: 0.16,
    tricks: [12, 22],
    loop: 0.5,
    belly: 0.8,
    spin: 1,
    nap: 0.2,
    spyhop: 1.6,
    weave: 0.08,
    rhythm: 0.16,
    calls: 13,
    herds: 0,
    hurry: 0.85,
  },
  dolphin: {
    low: 0.14,
    tricks: [6, 12],
    loop: 1.4,
    belly: 0.5,
    spin: 2.4,
    nap: 0,
    spyhop: 0.3,
    weave: 0.32,
    rhythm: 0.34,
    calls: 9,
    herds: 0,
    hurry: 0.9,
  },
  narwhal: {
    low: 0.045,
    tricks: [16, 26],
    loop: 0.2,
    belly: 5,
    spin: 0.6,
    nap: 0.2,
    spyhop: 0.6,
    weave: 0.05,
    rhythm: 0.12,
    calls: 15,
    herds: 0,
    hurry: 0.7,
  },
  whaleshark: {
    low: 0.18,
    tricks: [40, 70],
    loop: 0,
    belly: 0,
    spin: 0,
    nap: 0.6,
    spyhop: 0,
    weave: 0.1,
    rhythm: 0.08,
    calls: 40,
    herds: 0.3,
    hurry: 0.55,
  },
  hammerhead: {
    low: 0.1,
    tricks: [18, 34],
    loop: 0.2,
    belly: 0,
    spin: 0.5,
    nap: 0,
    spyhop: 0,
    weave: 0.26,
    rhythm: 0.42,
    calls: 40,
    herds: 0,
    hurry: 0.8,
  },
  manta: {
    low: 0.12,
    tricks: [9, 17],
    loop: 3,
    belly: 0.5,
    spin: 0.7,
    nap: 0,
    spyhop: 0,
    weave: 0.12,
    rhythm: 0.14,
    calls: 40,
    herds: 0.4,
    hurry: 0.65,
  },
};

const a = v3();
const b = v3();
const c = v3();

export function createPilot({ world, krill, gates, phenomena, life, flight }) {
  let stage = ''; // go, stay, trick
  let clock = 0; // seconds in this stage
  let trick = null; // { name, seconds, turned }
  let toTrick = 12;
  let toCall = 6;
  let toSocial = 40;
  let backOver = 0; // seconds until it turns upright again
  let road = [];
  let song = 0; // seconds it wants to keep singing to herd food
  let goal = null; // { kind: 'world' | 'sight' | 'animal', thing, stay (seconds) }
  let lately = [];
  let swing = 0;

  const isDone = (body) => (body.sleeps ? body.awake : state.visited.has(body.id));
  const placeOf = (g) => (g.kind === 'animal' ? g.thing.position : g.thing.position);

  function choose() {
    const p = flight.animal.position;
    const story = world.voyage.main.map((id) => world.bodies.find((x) => x.id === id)).filter((x) => x && !isDone(x));
    const near = (list, within) =>
      list
        .filter((x) => !lately.includes(x.id) && x.position.distanceTo(p) < within)
        .sort((x, y) => x.position.distanceTo(p) - y.position.distanceTo(p))[0];
    const asides = [
      near(
        world.bodies.filter((x) => !isDone(x) && !x.main),
        15000,
      ),
      near(phenomena?.list ?? [], 17000),
    ];
    // now and then something beside the way
    const aside = asides[chance() < 0.55 ? 0 : 1] ?? asides[0] ?? asides[1];
    if (aside && (chance() < 0.42 || !story.length)) return toward(aside);
    if (story.length) return toward(story.sort((x, y) => x.position.distanceTo(p) - y.position.distanceTo(p))[0]);
    return toward(near(world.bodies, Infinity) ?? chance.pick(world.bodies));
  }
  const toward = (thing) => ({ kind: 'wake' in thing ? 'world' : 'sight', thing, stay: chance.span(16, 30) });

  function go(next) {
    goal = next;
    stage = 'go';
    clock = 0;
    lately = [goal.thing.id, ...lately].slice(0, 9);
    const { near } = flight;
    road = near && goal.kind === 'world' ? gates.road(near, goal.thing).slice() : [];
  }

  /** straight there, but round the worlds in between */
  function head(target) {
    const p = flight.animal.position;
    a.subVectors(target, p);
    const far = a.length();
    a.divideScalar(far || 1);
    for (const body of world.bodies) {
      if (body === goal?.thing && far < body.radius * 3) continue;
      b.subVectors(body.position, p);
      const along = b.dot(a);
      if (along < 0 || along > far + body.radius) continue;
      c.copy(p).addScaledVector(a, along).sub(body.position);
      const miss = c.length();
      const wide = body.radius * (body.kind === 'star' ? 1.5 : 1.3);
      if (miss > wide || b.length() > body.radius * 9) continue;
      if (miss < 1) c.set(0, 1, 0);
      c.normalize().multiplyScalar(wide * 1.12);
      a.copy(body.position).add(c).sub(p).normalize();
      break;
    }
    return flight.toward(a);
  }

  /** along the ground at a certain height */
  function along(body, height, turnTo) {
    const { animal, altitude } = flight;
    b.subVectors(animal.position, body.position).normalize();
    a.copy(turnTo ? c.copy(turnTo).sub(animal.position).normalize() : animal.forward);
    a.addScaledVector(b, -a.dot(b));
    if (a.lengthSq() < 0.01) a.crossVectors(b, animal.right);
    a.normalize().addScaledVector(b, clamp((height - altitude) / (body.radius * 0.2), -0.75, 0.75));
    return flight.toward(a.normalize());
  }

  function startTrick(temper) {
    const names = ['loop', 'belly', 'spin', 'nap', 'spyhop'].filter((n) => temper[n] > 0);
    let pick = chance() * names.reduce((sum, n) => sum + temper[n], 0);
    const name = names.find((n) => (pick -= temper[n]) <= 0) ?? names[0];
    toTrick = chance.span(...temper.tricks);
    if (!name || flight.cloud > 0.1) return;
    if (name === 'spin') return pilot.taps.push('spin');
    if (name === 'belly') {
      if (!flight.onBack) {
        pilot.taps.push('rollRight');
        backOver = chance.span(6, 14);
      }
      return;
    }
    if (name === 'loop' && flight.altitude < 90) return;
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
    get singing() {
      return stage === 'stay' && goal?.kind === 'world' && goal.thing.sleeps && !goal.thing.awake;
    },
    get resting() {
      return !!trick && trick.name !== 'loop';
    },
    start() {
      pilot.on = true;
      stage = '';
      goal = trick = null;
      toTrick = chance.span(9, 16);
      backOver = 0;
    },
    stop() {
      pilot.on = false;
      if (backOver > 0 && flight.onBack) pilot.taps.push('rollLeft');
      backOver = 0;
    },
    /** somebody picked a place in the logbook */
    goTo(thing) {
      trick = null;
      go(toward(thing));
    },
    /** something happened: a world woke up */
    admire(body) {
      goal = { kind: 'world', thing: body, stay: chance.span(9, 15) };
      stage = 'stay';
      clock = 0;
    },

    step(dt) {
      const temper = TEMPER[flight.animal.species];
      const { animal, altitude, near } = flight;
      const p = animal.position;
      clock += dt;
      toTrick -= dt;
      toCall -= dt;
      toSocial -= dt;
      song -= dt;
      if (backOver > 0 && (backOver -= dt) <= 0 && flight.onBack) pilot.taps.push('rollLeft');
      if (!goal || (goal.kind === 'animal' && goal.thing.gone)) go(choose());
      let { thing } = goal;
      const singable = goal.kind === 'world' && thing.sleeps && !thing.awake;

      // talk to whoever is around
      const friend = life.nearest(p, 900);
      if (toCall <= 0) {
        toCall = temper.calls * chance.span(0.7, 1.4) * (friend ? 0.45 : 1);
        if (friend || chance() < 0.3) pilot.taps.push('call');
      }
      if (toSocial <= 0 && friend && !singable && stage === 'go' && goal.kind !== 'animal') {
        toSocial = chance.span(60, 110);
        thing = friend;
        goal = { kind: 'animal', thing, stay: chance.span(12, 22) };
        stage = 'stay';
        clock = 0;
      }

      if (trick) return { ...doTrick(dt), sing: false };
      let stick;
      let sing = false;
      let fast = false;

      if (stage === 'go') {
        const there =
          goal.kind === 'world' ? world.altitude(p, thing) < thing.radius * 0.7 : p.distanceTo(thing.position) < thing.radius * 1.4 + 120;
        while (road.length && a.subVectors(road[0].position, p).dot(road[0].direction) < 0) road.shift();
        stick = head(road.length ? road[0].position : placeOf(goal));
        fast = sin(clock * 0.23 + 1) > 1 - 2 * temper.hurry;
        if (there) {
          stage = 'stay';
          clock = 0;
        }
      }

      if (stage === 'stay') {
        if (goal.kind === 'world') {
          const low = (thing.kind === 'star' ? 0.35 : temper.low) * thing.radius + 24;
          const need = singable ? min(100, (1 - thing.wake) * 100 * clamp(thing.radius / 1200, 0.35, 1) + 2) : 0;
          let swarm = null;
          if (singable && (state.song >= need || (pilot.sang && state.song > 1))) {
            pilot.sang = sing = true;
            stick = along(thing, max(low, thing.radius * 0.3));
          } else {
            pilot.sang = false;
            swarm = singable || animal.spec.feeding === 'filter' || clock % 9 < 5 ? krill.nearest(p, 1100) : null;
            if (swarm) {
              const far = swarm.center.distanceTo(p);
              // the center of the swarm, but never through the ground
              stick =
                far < altitude * 2.4 || altitude > 60
                  ? flight.toward(a.subVectors(swarm.center, p).normalize())
                  : along(thing, max(low, 40), swarm.center);
              fast = far > 260;
              if (temper.herds > 0 && song < -9 && far < 150 && chance() < temper.herds * dt * 3) song = 2.4;
              sing = song > 0;
            } else stick = along(thing, low);
          }
          if (!singable && clock > goal.stay) go(choose());
          else if (singable && clock > (swarm || sing ? 200 : 45)) go(choose());
        } else if (goal.kind === 'sight') {
          // right through the middle, then a wide turn round it
          const inner = p.distanceTo(thing.position) < thing.radius * 0.35;
          if (inner) goal.passed = true;
          if (goal.passed) {
            b.subVectors(p, thing.position);
            a.crossVectors(b, animal.up)
              .normalize()
              .addScaledVector(b.normalize(), clamp(1 - b.length() / thing.radius, -0.6, 0.6));
            stick = flight.toward(a.normalize());
          } else stick = head(thing.position);
          if (clock > goal.stay + 8) go(choose());
        } else {
          // side by side with an animal for a while
          a.copy(thing.position)
            .addScaledVector(thing.right, thing.length * 0.9)
            .addScaledVector(thing.forward, thing.length * 0.8);
          stick = flight.toward(a.sub(p).normalize());
          fast = p.distanceTo(thing.position) > 160;
          if (clock > goal.stay || p.distanceTo(thing.position) > 1500) go(choose());
        }
      }

      if (toTrick <= 0 && !sing) startTrick(temper);
      if (temper.weave) {
        swing += dt * temper.rhythm * TAU;
        stick = { x: clamp(stick.x + cos(swing) * temper.weave, -1, 1), y: clamp(stick.y + sin(swing * 0.7) * temper.weave * 0.5, -1, 1) };
      }
      if (near && altitude < 26 && stick.y < 0.2) stick = { x: stick.x, y: 0.35 };
      return { ...stick, sing, fast };
    },
  };
  return pilot;
}
