// A young animal and its mother. This file ties together what a calf is made of: a place round her body that moves along with her (berth), the things it
// is up to (mind, games), how its body follows (swimmer), and what it learns from her (rolls, voice). Where the calves of each species like to be stands
// in social.js. No drawing, so all of it runs in node too.
import { Vector3 } from 'three';
import { abs, clamp, damp, sin } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { createBerth } from './calf/berth.js';
import { createGames } from './calf/games.js';
import { createMind } from './calf/mind.js';
import { createPair } from './calf/pair.js';
import { createRolls } from './calf/rolls.js';
import { createSwimmer } from './calf/swimmer.js';
import { createVoice } from './calf/voice.js';

/** how closely it follows its place, the higher the stiffer */
const STIFFNESS = { play: 2.6, hurry: 3.6, usual: 6.5 };
const goal = new Vector3();

/** @typedef {ReturnType<typeof createCalf>} Calf */
/**
 * mother, body: two animals (life/animal.js) or ghosts (life/steering.js) of the same species. body is the calf
 * @param {any} mother
 * @param {any} body
 * @param {object} [options]
 * @param {number} [options.seed]
 * @param {(body: any) => void} [options.onBreath]
 * @param {(body: any) => void} [options.onWhisper] it answers its mother
 */
export function createCalf(mother, body, { seed = 1, onBreath, onWhisper } = {}) {
  const random = createRandom(seed);
  const pair = createPair(mother, body);
  const { habits, L } = pair;
  const berth = createBerth(pair, random);
  const games = createGames(pair, berth, random);
  const mind = createMind(pair, berth, games, random);
  const voice = createVoice(pair, random, { onBreath, onWhisper });
  const swimmer = createSwimmer(pair);
  const rolls = createRolls(pair, random);
  let clock = 0;

  const calf = {
    animal: body,
    /** beside, drink, play, hurry, hide, quiet or cradle, see calf/mind.js */
    get mode() {
      return mind.mode;
    },
    gap: 0, // free water between the two, in units
    /** how fast others ask it to give way, in units a second. Whoever comes close adds to it, update() uses it up */
    dodgeGoal: new Vector3(),
    pushGoal: new Vector3(),
    update,
    /** the cheap way along, while nobody is near: it keeps its place */
    carry() {
      pair.align();
      pair.body.heading.copy(pair.mother.heading);
      swimmer.keepPlace();
      pair.body.speed = pair.mother.speed;
      pair.body.axes();
    },
    /** its mother has called */
    hear() {
      if (mind.mode === 'play') mind.hurryBack();
      voice.answer(clock);
    },
    /** puts it at its place at once, after a jump of the mother */
    reset() {
      pair.align();
      pair.body.heading.copy(pair.mother.heading);
      mind.settle();
      berth.jump();
      games.nerve = 0;
      rolls.forget();
      pair.body.axes();
      pair.trace();
      swimmer.jump(berth.locate(goal));
    },
    /** drawn animals take over from ghosts, or the other way round. Both must already have the pose of the old ones */
    dress(newMother, newBody) {
      pair.take(newMother, newBody);
      calf.animal = newBody;
    },
    /** another female takes over: from now on it swims with her */
    adopt(other) {
      pair.take(other, pair.body);
      pair.align();
      berth.findFrom(swimmer.look());
      rolls.watch();
      calf.gap = L; // it still has to swim over
      mind.hurryBack();
    },
    dispose: () => pair.body.dispose(),
  };

  /**
   * danger: something to hide from is near. prey: a world position worth chasing or null.
   * haven: a safe place among the others, for the wheel of the sperm whales
   * cruise: units a second that count as calm swimming for the mother. range: 1 it may play as far away as it dares, less in a crowd
   */
  function update(dt, { danger = false, haven = null, prey = null, cruise = 95, resting = false, range = 1 } = {}) {
    clock += dt;
    games.dares = habits.bold * range * L;
    mind.think(clock, dt, { danger, resting, prey, cruise, gap: calf.gap });
    const { mode } = mind;
    const left = berth.glide(dt, danger || mode === 'hurry' ? 1.8 : 1, 1 + sin(clock * 0.7 + seed));
    pair.turnAlong(dt);

    berth.locate(goal);
    if (mode !== 'drink') goal.z += 0.012 * L * sin(clock * 0.43 + seed * 1.7);
    const playing = mode === 'play' || games.nerve > 0.01;
    if (playing) goal.add(games.roam);
    if (danger && haven) pair.seen(haven, goal);
    goal.add(swimmer.giveWay(calf.dodgeGoal.add(calf.pushGoal), dt));
    calf.dodgeGoal.set(0, 0, 0);
    calf.pushGoal.set(0, 0, 0);
    calf.gap = swimmer.follow(goal, dt, { stiffness: STIFFNESS[mode] ?? STIFFNESS.usual, playing, nod: abs(left) < 0.4 ? mind.nod : 0 });
    rolls.copy(clock);
    move(dt, playing, left);
    voice.breathe(clock, mode);
  }
  /** fins, tail and mouth */
  function move(dt, playing, left) {
    const { body: own } = pair;
    const { yaw, lift } = swimmer.motion;
    own.lean = damp(own.lean, clamp(-yaw * 0.45, -0.8, 0.8), 3.5, dt);
    // in her slipstream it needs few strokes of its own
    const hurry = mind.mode === 'hurry' ? 0.8 : 0;
    own.swim(dt, { yaw, lift, fast: playing ? 0.45 + hurry * 0.4 : 0.15, effort: playing ? 0.35 + hurry : -0.25 });
    own.gape = damp(own.gape, mind.mode === 'drink' && abs(left) < 0.3 ? 0.22 : 0, 4, dt);
    own.voice = voice.sound(dt);
    own.place();
  }

  calf.reset();
  return calf;
}
