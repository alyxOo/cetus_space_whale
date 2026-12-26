// Swims by itself. It uses the same stick, the same song and the same calls as you do, and each species does what it does in the sea.
// Here it decides who has the stick. For everything it can do there is a file in autopilot/: errand.js holds what it is up to and plans.js picks what
// comes next, journey.js, worlds.js, landmarks.js and meetings.js carry it out. Fear, tricks and games with the ground and the sea come in between.
import { clamp, cos, max, sin, TAU, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { createErrand } from './autopilot/errand.js';
import { createEscape } from './autopilot/escape.js';
import { createGames } from './autopilot/games.js';
import { createJourney } from './autopilot/journey.js';
import { createLandmarkVisit } from './autopilot/landmarks.js';
import { createMeals } from './autopilot/meals.js';
import { createMeetings } from './autopilot/meetings.js';
import { createPlans } from './autopilot/plans.js';
import { TEMPER } from './autopilot/temper.js';
import { createTricks } from './autopilot/tricks.js';
import { createWorldVisit } from './autopilot/worlds.js';

const PATIENCE = 260; // seconds. No goal is worth more, except for a long way there
const LOW = 26; // units above the ground, for a humpback. Lower than that it pulls up, whatever it is doing
const NOBODY = { isReady: false, chorus: 1, isWanted: (species) => false, stateOf: (species) => null };
const STREAM = 0.4; // a current this strong, compared with its own speed, would carry it off from a world if it did not hurry

/** company: what those who swim with it do for it, see company.js. Without it nobody does anything */
export function createPilot({ world, swarms, gates, phenomena, life, flight, ways, company = NOBODY }) {
  const taps = []; // call, spin, rollLeft, rollRight: read and emptied by helm.js
  const plans = createPlans({ world, phenomena, life, flight, company });
  const meals = createMeals({ swarms, phenomena, flight, ways });
  const errand = createErrand({ world, gates, flight, plans, meals });
  const tricks = createTricks({ flight, taps });
  const games = createGames({ world, flight, ways, taps });
  const escape = createEscape({ flight, plans });
  const journey = createJourney({ world, phenomena, flight, ways, errand, meals });
  const meetings = createMeetings({ flight, ways, plans, errand, tricks, taps, company });
  /** what it does when it is there, for each kind of goal. Like the journey they have a step(dt, temper) that gives the stick */
  const visits = {
    world: createWorldVisit({ world, flight, ways, plans, errand, meals, games, company }),
    sight: createLandmarkVisit({ phenomena, flight, ways, errand }),
    animal: meetings,
  };
  const clocks = [errand, meals, tricks, escape, meetings];
  const to = v3();
  let swing = 0; // how far it is in its swinging from side to side, in radians
  let comesUp = false; // it is on its way out from below the ice, where it has nothing to do
  let flies = false; // a star has thrown it out into space

  /** whoever has something to do does not stand around */
  function isBusy() {
    const { kind, thing } = errand.goal;
    return kind === 'animal' || (kind === 'world' && thing.sleeps && !thing.awake) || !!meals.swarm;
  }
  /** some never swim quite straight */
  function weave(stick, habit, dt) {
    if (!habit) return stick;
    swing += dt * habit.rhythm * TAU;
    return {
      ...stick,
      x: clamp(stick.x + cos(swing) * habit.wide, -1, 1),
      y: clamp(stick.y + sin(swing * 0.7) * habit.wide * 0.5, -1, 1),
    };
  }
  /** a strong current: at a world it has something to do and swims against it, landmarks may carry it wherever they like */
  function holdOn(stick) {
    const { animal, velocity, speed } = flight;
    const flow = to.copy(velocity).addScaledVector(animal.forward, -speed);
    if (errand.goal.kind !== 'world' || flow.length() < STREAM * speed) return stick;
    return stick.pace ? { ...stick, pace: stick.pace + max(0, -flow.dot(animal.forward)) } : { ...stick, fast: true };
  }
  /** whatever it has in mind, first it has to get out from below the ice */
  function comeUp(dt) {
    if (flight.sea?.ice && !games.current) {
      games.surface(flight.sea);
      comesUp = true;
    }
    const stick = comesUp && games.current ? games.step(dt) : null;
    comesUp = !!stick;
    return stick;
  }
  /** A loop of fire has thrown it out into space. It lets itself be carried, and whatever it had in mind at that star is done */
  function fly() {
    const { kind, thing } = errand.goal;
    if (!flies) {
      pilot.rest();
      if (kind === 'animal' || thing === flight.near) errand.goOn(1);
    }
    flies = true;
    return { x: 0, y: 0, fast: true };
  }
  /** round the rocks, and never too low */
  function takeCare(stick) {
    const safe = ways.past(stick);
    if (games.current) return safe; // it knows what it is doing down there
    return flight.near && flight.altitude < LOW * flight.brisk && safe.y < 0.2 ? { ...safe, y: 0.35 } : safe;
  }

  const pilot = {
    taps,
    get goal() {
      return errand.goal;
    },
    /** it plays with the ground, the sea or the ice of a world */
    get isPlaying() {
      return !!games.current;
    },
    /** what it is doing, so that the film shows it: go, eat, look, meet, rest */
    get scene() {
      if (tricks.current) return tricks.current === 'loop' ? 'go' : 'rest';
      if (errand.goal?.kind === 'animal') return 'meet';
      if (games.current) return 'go';
      if (meals.swarm && !errand.isWaking && !escape.hunter) return 'eat';
      return errand.isThere ? 'look' : 'go';
    },
    start() {
      errand.goal = null;
      games.stop();
      escape.calmDown();
      tricks.restart(chance.span(9, 16));
    },
    stop() {
      games.stop();
      tricks.turnUpright();
    },
    /** you steer for a moment. It remembers what it was about to do */
    rest() {
      tricks.stop();
      games.stop();
      escape.calmDown();
    },
    /** You let go again. thing: what you were heading for. Without it the old plan goes on, unless it lies behind you by now */
    resume(thing) {
      tricks.nextIn = max(tricks.nextIn, 9);
      const { goal } = errand;
      if (thing && thing !== goal?.thing) return pilot.goTo(thing);
      if (!goal) return;
      const { forward, position } = flight.animal;
      const isAhead = to.subVectors(goal.thing.position, position).normalize().dot(forward) > 0.2;
      const isHere = goal.kind !== 'animal' && position.distanceTo(goal.thing.position) < goal.thing.radius * 2;
      if (!isAhead && !isHere) errand.goOn(1);
      else if (goal.kind !== 'animal') errand.goTo(goal.thing, goal.isWish);
    },
    /** somebody picked a place in the logbook, or pointed at an animal */
    goTo(thing) {
      tricks.stop();
      games.stop();
      if (thing.species) meetings.join(thing);
      else errand.goTo(thing, true);
    },
    /** plays one of its games with the world below it right away, for tests and pictures. Returns whether that is possible here */
    play(name) {
      const { near, animal } = flight;
      errand.admire(near);
      return games.begin(near, { ...TEMPER[animal.species], games: { [name]: 1 } });
    },
    /** a world woke up: a wide look at it, a trick for joy, then on */
    admire(body) {
      errand.admire(body);
      tricks.nextIn = chance.span(1.5, 3);
    },

    /** @returns {import('./flight.js').Stick} */
    step(dt) {
      const temper = TEMPER[flight.animal.species];
      for (const clock of clocks) clock.tick(dt);
      if (!errand.goal || errand.goal.thing.gone || errand.goal.age > PATIENCE) errand.goOn();
      if (escape.isAlarmed()) {
        tricks.stop();
        games.stop();
      }
      if (escape.hunter) return ways.past(escape.step(dt));
      if (flight.thrown?.isOn) return fly();
      flies = false;
      meetings.greet(temper, !!games.current);
      if (tricks.current) return tricks.step(dt);
      const wayOut = comeUp(dt);
      if (wayOut) return wayOut;

      errand.check();
      if (games.current && !(errand.isThere && errand.goal.kind === 'world')) games.stop(); // it is on its way to somewhere else
      const activity = errand.isThere ? visits[errand.goal.kind] : journey;
      const stick = activity.step(dt, temper);
      if (tricks.nextIn <= 0 && !games.current && !stick.sing && !(meals.swarm && flight.altitude < 60)) tricks.begin(temper, isBusy());
      return takeCare(weave(holdOn(stick), temper.weave, dt));
    },
  };
  return pilot;
}
