// A young animal and its mother. This file ties together what a calf is made of: a place round her body that moves along with her (berth), the things it
// is up to (mind, games), how its body follows (swimmer), and what it learns from her (rolls, voice). Where the calves of each species like to be stands
// in social.js, and how all of that changes while it grows up in calf/growing.js. No drawing, so all of it runs in node too.
import { Vector3 } from 'three';
import { abs, clamp, damp, lerp, max, sin } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { createBerth } from './calf/berth.js';
import { createGames } from './calf/games.js';
import { ageOf } from './calf/growing.js';
import { createMind } from './calf/mind.js';
import { createPair } from './calf/pair.js';
import { createRolls } from './calf/rolls.js';
import { createSwimmer } from './calf/swimmer.js';
import { createVoice } from './calf/voice.js';

/** how closely it follows its place, the higher the stiffer */
const STIFFNESS = { play: 2.6, hurry: 3.6, usual: 6.5 };
const SWAY = 0.012; // how gently it sways ahead and back beside her, in her lengths
const goal = new Vector3();

/** @typedef {ReturnType<typeof createCalf>} Calf */
/**
 * mother, body: two animals (life/animal.js) or ghosts (life/steering.js) of the same species. body is the calf
 * @param {any} mother
 * @param {any} body
 * @param {object} [options]
 * @param {number} [options.seed]
 * @param {number} [options.age]  0 just born .. 1 grown. Without it the seed decides, for the wild ones do not get any older
 * @param {(body: any) => void} [options.onBreath]
 * @param {(body: any, age: number) => void} [options.onWhisper] it answers its mother
 * @param {(body: any, isFirst: boolean) => void} [options.onBite] it tries to eat, for the first time in its life or once more
 */
export function createCalf(mother, body, { seed = 1, age = ageOf(seed), onBreath, onWhisper, onBite } = {}) {
  const random = createRandom(seed);
  const pair = createPair(mother, body, age);
  const { habits, temper, L } = pair;
  const berth = createBerth(pair, random);
  const games = createGames(pair, berth, random);
  const mind = createMind(pair, berth, games, random, (isFirst) => onBite?.(pair.body, isFirst));
  const voice = createVoice(pair, random, { onBreath, onWhisper });
  const swimmer = createSwimmer(pair);
  const rolls = createRolls(pair, random);
  let clock = 0;

  const calf = {
    animal: body,
    /** beside, drink, eat, play, hurry, hide, quiet or cradle, see calf/mind.js */
    get mode() {
      return mind.mode;
    },
    get age() {
      return pair.age;
    },
    /** it is so old now, 0..1. True if it has grown so much that others have to measure it again */
    grow: pair.grow,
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
      mind.settle();
      appear();
    },
    /** it is born: it comes out at this place round her, see calf/berth.js, and swims to its usual one from there */
    emerge(place) {
      berth.goTo(place, 0);
      appear(true);
      mind.settle();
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
      swimmer.look();
      rolls.watch();
      calf.gap = L; // it still has to swim over
      mind.hurryBack();
    },
    dispose: () => pair.body.dispose(),
  };

  /** where it wants to be is where it is. closely: skin to skin */
  function appear(closely = false) {
    pair.align();
    pair.body.heading.copy(pair.mother.heading);
    berth.jump();
    games.nerve = 0;
    rolls.forget();
    pair.body.axes();
    pair.trace();
    swimmer.jump(berth.locate(goal, closely));
  }
  /**
   * danger: something to hide from is near. prey: a world position worth chasing or null.
   * haven: a safe place among the others, for the wheel of the sperm whales
   * cruise: units a second that count as calm swimming for the mother. range: 1 it may play as far away as it dares, less in a crowd
   * high: units from the middle of the mother to the ground below her
   */
  function update(dt, { danger = false, haven = null, prey = null, cruise = 95, resting = false, range = 1, high = Infinity } = {}) {
    clock += dt;
    games.dares = habits.bold * temper.dares * range * L;
    mind.think(clock, dt, { danger, resting, prey, cruise, behind: swimmer.behind });
    const { mode } = mind;
    berth.keepOver(high);
    const left = berth.glide(dt, danger || mode === 'hurry' ? 1.8 : 1, 1 + sin(clock * 0.7 + seed));
    pair.turnAlong(dt);

    berth.locate(goal);
    if (mode !== 'drink') goal.z += SWAY * temper.near * L * sin(clock * 0.43 + seed * 1.7);
    const playing = mode === 'play' || games.nerve > 0.01;
    if (playing) goal.add(games.roam);
    if (danger && haven) pair.seen(haven, goal);
    goal.y = max(goal.y, 1.4 * pair.body.depth - high); // above the ground, whatever it is up to
    goal.add(swimmer.giveWay(calf.dodgeGoal.add(calf.pushGoal), dt));
    calf.dodgeGoal.set(0, 0, 0);
    calf.pushGoal.set(0, 0, 0);
    calf.gap = swimmer.follow(goal, dt, { stiffness: STIFFNESS[mode] ?? STIFFNESS.usual, playing, nod: abs(left) < 0.4 ? mind.nod : 0 });
    rolls.copy(clock);
    move(dt, playing);
    voice.breathe(clock, mode);
  }
  /** fins, tail and mouth */
  function move(dt, playing) {
    const { body: own } = pair;
    const { yaw, lift } = swimmer.motion;
    own.lean = damp(own.lean, clamp(-yaw * 0.45, -0.8, 0.8), 3.5, dt);
    // in her slipstream it needs few strokes of its own. Later it swims for itself
    const hurry = mind.mode === 'hurry' ? 0.8 : 0;
    const effort = playing ? 0.35 + hurry : lerp(-0.25, 0.1, pair.age);
    own.swim(dt, { yaw, lift, fast: playing ? 0.45 + hurry * 0.4 : 0.15, effort });
    own.gape = damp(own.gape, mind.gape, 6, dt);
    own.voice = voice.sound(dt);
    own.place();
  }

  calf.reset();
  return calf;
}
