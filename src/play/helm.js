// Who steers: your hands, your finger, or the autopilot, which steps aside while you steer and goes on afterwards.
import { chance } from '../core/random.js';
import { v3 } from '../core/math.js';
import { prefs } from '../core/store.js';
import { texts } from '../data/texts.js';
import { state } from './state.js';

const HANDS_OFF = 4; // seconds without steering until the autopilot goes on
const FIRST_TURN = 3.5; // seconds in which it still turns toward its first goal by itself
const scratch = v3();

/** trip(): the voyage that is loaded. player(): the animal that you are. roll(halves, way) turns it over */
export function createHelm({ trip, player, input, hud, roll }) {
  let turnIn = 0;
  let letGoIn = 0;
  let lock = null; // keeps the screen on while it swims by itself

  function keepScreenOn(on) {
    const release = () => {
      lock?.release();
      lock = null;
    };
    if (!on) return release();
    navigator.wakeLock?.request('screen').then(
      (next) => {
        release();
        lock = next;
      },
      () => {},
    );
  }
  /** the autopilot, on or off. quiet: nobody has to be told */
  function setAuto(on, quiet = false) {
    if (state.auto === on && !state.helm && !quiet) return;
    const { pilot, pointing, view } = trip();
    state.auto = on;
    state.helm = false;
    if (on) pilot.start();
    else pilot.stop();
    pointing.stop();
    if (!quiet) {
      view.glide(2);
      hud.say(on ? texts.news.autoOn : texts.news.autoOff, 3);
      if (on) hud.learned('autopilot');
    }
    keepScreenOn(on);
  }

  /** you steer while the autopilot is on: it lets go, and goes on a few seconds after your hands are off */
  function take() {
    if (!state.alone) return;
    const { pilot, pointing, view } = trip();
    state.helm = true;
    letGoIn = HANDS_OFF;
    pilot.rest();
    pointing.stop();
    view.glide(1.1);
  }
  function giveBack() {
    const { pilot, pointing, view } = trip();
    state.helm = false;
    // where you were heading is where it goes on
    pilot.resume(pointing.ahead());
    pointing.stop();
    view.glide(2.4);
  }
  function watch(dt) {
    if (!state.helm) return;
    const { goal } = trip().pointing;
    // food and gates are close, those you still reach yourself
    if (input.steering || goal?.kind === 'food' || goal?.kind === 'gate') letGoIn = HANDS_OFF;
    else if ((letGoIn -= dt) <= 0) giveBack();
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
    if (stick.x || stick.y) turnIn = 0;
    if (turnIn > 0) {
      turnIn -= dt;
      const goal = rules.target?.position ?? world.start.lookAt;
      Object.assign(stick, flight.toward(scratch.subVectors(goal, player().position).normalize()));
    }
    if (Math.hypot(stick.x, stick.y) > 0.4) hud.learned('steer');
    return stick;
  }
  function byPilot(dt) {
    const { pilot, rules } = trip();
    const stick = pilot.step(dt);
    for (const tap of pilot.taps.splice(0)) {
      if (tap === 'call') rules.call();
      else if (tap === 'spin') roll(2, chance() < 0.5 ? 1 : -1);
      else roll(1, tap === 'rollRight' ? 1 : -1);
    }
    return stick;
  }
  return {
    setAuto,
    take,
    /** the key for the autopilot: off, on, or on again at once if you were steering for a moment */
    toggle: () => (state.helm ? giveBack() : setAuto(!state.auto)),
    /** a voyage begins: it turns toward its first goal until you steer */
    begin(auto) {
      turnIn = FIRST_TURN;
      setAuto(auto, true);
    },
    /** the stick for this frame, with `sing`. Singing, hurrying and rolling work at any time, also on top of the autopilot */
    step(dt) {
      watch(dt);
      const sing = input.sing;
      const stick = state.alone ? byPilot(dt) : byHand(dt);
      if (input.fast) {
        Object.assign(stick, { fast: true, pace: 0 });
        hud.learned('fast');
      }
      const animal = player();
      if (input.roll && Math.abs(animal.turnedGoal - animal.turned) < 1) roll(1, input.roll);
      return { ...stick, sing: sing || !!stick.sing };
    },
  };
}
