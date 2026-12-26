// Who steers: your hands, your finger, or the autopilot, which steps aside while you steer and goes on afterwards. A mouse never steers: it marks
// places, and the autopilot swims there.
import { chance } from '../core/random.js';
import { abs, hypot, v3 } from '../core/math.js';
import { prefs } from '../core/store.js';
import { texts } from '../data/texts.js';
import { signOf } from './pointing/depths.js';
import { isHollow } from './pointing/finder.js';
import { state } from './state.js';

const HANDS_OFF = 4; // seconds without steering until the autopilot goes on
const FIRST_TURN = 3.5; // seconds in which it still turns toward its first goal by itself
const AHEAD = 0.2; // the cosine of the angle to a mark. Whoever has turned farther away from it does not want to go there any more
/** these are close, and you still reach them yourself before the autopilot goes on: food, gates and places on the ground below */
const isNear = (goal) => !!goal && (goal.close || ['food', 'gate'].includes(goal.kind));
/** The autopilot finds its own way to animals, landmarks and worlds. It is led by the hand to everything else, and to a place on a world or in a cloud of gas */
function isLed({ kind, thing, pin }) {
  if (kind === 'world') return !!pin && thing.kind !== 'star';
  return kind === 'sight' ? !!pin && isHollow(thing) : kind !== 'animal';
}
const scratch = v3();
/** you have steered for a moment on the way to a mark, and have not turned away from it */
const isWanted = (goal, { position, forward }) =>
  !!goal && isLed(goal) && signOf(goal, scratch).sub(position).normalize().dot(forward) > AHEAD;

/** the calls and rolls that the autopilot wants. roll: see createHelm() */
function obey({ pilot, rules }, roll) {
  for (const tap of pilot.taps.splice(0)) {
    if (tap === 'call') rules.call();
    else if (tap === 'spin') roll(2, chance() < 0.5 ? 1 : -1);
    else roll(1, tap === 'rollRight' ? 1 : -1);
  }
}

/** trip(): the voyage that is loaded. player(): the animal that you are. roll(halves, way) turns it over */
export function createHelm({ trip, player, input, hud, roll }) {
  let turnIn = 0;
  let letGoIn = 0;

  /** the autopilot, on or off. quiet: nobody has to be told */
  function setAuto(on, quiet = false) {
    if (state.auto === on && !state.helm && !quiet) return;
    const { pilot, pointing, view, rules } = trip();
    if (on) pilot.start();
    else pilot.stop();
    obey(trip(), roll); // if it lies on its back, it turns upright for you
    state.auto = on;
    state.helm = false;
    turnIn = 0;
    pointing.stop();
    if (!quiet) {
      view.glide(2);
      if (on) hud.learned('autopilot');
      if (!on || !rules.marked) hud.say(on ? texts.news.autoOn : texts.news.autoOff, 3);
    }
    if (on && rules.marked) setOut(rules.marked);
  }

  /** you steer while the autopilot is on: it lets go, and goes on a few seconds after your hands are off */
  function take() {
    if (!state.alone) return;
    const { pilot, pointing, view } = trip();
    pilot.rest();
    obey(trip(), roll); // now, and not when it gets the helm back. By then you may have rolled over yourself
    state.helm = true;
    letGoIn = HANDS_OFF;
    pointing.stop();
    view.glide(1.1);
  }
  function giveBack() {
    const { pilot, pointing, view, rules } = trip();
    state.helm = false;
    // where you were heading is where it goes on
    if (!pointing.goal && isWanted(rules.marked, player())) swimTo(rules.marked);
    else {
      pilot.resume(pointing.ahead());
      pointing.stop();
    }
    view.glide(2.4);
  }
  function watch(dt) {
    if (!state.helm) return;
    if (input.steering || isNear(trip().pointing.goal)) letGoIn = HANDS_OFF;
    else if ((letGoIn -= dt) <= 0) giveBack();
  }

  /** the autopilot swims to something that was marked. goal: see pointing.js */
  function swimTo(goal) {
    const { pointing, pilot } = trip();
    if (isLed(goal)) {
      pilot.rest();
      obey(trip(), roll);
      pointing.take(goal);
    } else {
      pointing.stop();
      pilot.goTo(goal.thing);
    }
  }
  function setOut(goal) {
    if (state.helm) trip().view.glide(2.4);
    state.helm = false;
    swimTo(goal);
    hud.say(texts.news.onTheWay(goal), 4);
  }
  /** What was marked with the mouse or in the logbook gets a sign, and the autopilot sets out. Null takes the mark away */
  function goTo(goal) {
    trip().rules.mark(goal);
    if (!goal) return;
    if (state.auto) setOut(goal);
    else hud.say(texts.news.marked(goal), 5);
  }
  /** a click on the picture, x and y from 0 to 1 */
  function mark(place) {
    const { pointing } = trip();
    const goal = pointing.mark(place.x, place.y);
    pointing.stop();
    // whoever steers alone has no use for a mark in the open sky
    const isSky = goal.kind === 'spot' && !state.auto;
    if (!isSky) input.ring(place);
    goTo(isSky ? null : goal);
  }

  /** what your hands want */
  function byHand(dt) {
    const { pointing, flight, rules, world } = trip();
    const finger = input.takeFinger();
    if (input.lead !== 'touch') pointing.stop();
    else if (finger) {
      if (pointing.at(finger.x, finger.y) && !prefs.calm) navigator.vibrate?.(12); // it caught something, you can feel it
      hud.learned('steer');
    }
    if (pointing.busy) {
      turnIn = 0;
      return pointing.step(dt);
    }
    const stick = { ...input.steer };
    if (hypot(stick.x, stick.y) > 0.4) hud.learned('steer');
    if (stick.x || stick.y) turnIn = 0;
    if (turnIn > 0) {
      turnIn -= dt;
      const goal = rules.target?.position ?? world.start.lookAt;
      Object.assign(stick, flight.toward(scratch.subVectors(goal, player().position).normalize()));
    }
    return stick;
  }
  /** on the way to a mark that the autopilot would not find by itself */
  function byMark(dt) {
    const { pointing, pilot, ways, rules } = trip();
    const { goal } = pointing;
    const stick = ways.past(pointing.step(dt));
    if (pointing.busy) return stick;
    rules.mark(null);
    // whoever was sent to a place on a world stays there for a while
    pilot.resume(goal?.kind === 'world' ? goal.thing : pointing.ahead());
    return stick;
  }
  function byPilot(dt) {
    const { pilot, rules } = trip();
    const stick = pilot.step(dt);
    obey(trip(), roll);
    // it has something else in mind by now
    if (rules.marked && pilot.goal && pilot.goal.thing !== rules.marked.thing) rules.mark(null);
    return stick;
  }
  function steer(dt) {
    if (!state.alone) return byHand(dt);
    return trip().pointing.busy ? byMark(dt) : byPilot(dt);
  }
  return {
    setAuto,
    take,
    goTo,
    mark,
    /** the key for the autopilot: off, on, or on again at once if you were steering for a moment */
    toggle: () => (state.helm ? giveBack() : setAuto(!state.auto)),
    /** a voyage begins: it turns toward its first goal until you steer */
    begin(auto) {
      setAuto(auto, true);
      if (auto) return;
      turnIn = FIRST_TURN;
      const { marked } = trip().rules; // perhaps in the logbook, on the title
      if (marked) hud.say(texts.news.marked(marked), 5);
    },
    /** the stick for this frame, with `sing`. Singing, hurrying and rolling work at any time, also on top of the autopilot */
    step(dt) {
      watch(dt);
      const click = input.takeClick();
      if (click) mark(click);
      const sing = input.sing;
      const stick = steer(dt);
      if (input.fast) {
        Object.assign(stick, { fast: true, pace: 0, rest: false });
        hud.learned('fast');
      }
      const animal = player();
      if (input.roll && abs(animal.turnedGoal - animal.turned) < 1) roll(1, input.roll);
      return { ...stick, sing: sing || !!stick.sing };
    },
  };
}
