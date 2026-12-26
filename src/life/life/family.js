// Your own young over time. A calf grows while you swim. When it is grown it goes its own way or stays with you, whatever its kind does in nature, and
// some minutes later the next one is born. No body ever changes before your eyes. What a calf is like at which age stands in calf/growing.js.
import { CHILDHOOD } from '../../config.js';
import { min } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { inMoments } from '../../core/slices.js';
import { SPECIES } from '../../data/species.js';
import { byTier } from '../../render/stage.js';
import { createAnimal, growShape } from '../animal.js';
import { createCalf } from '../calf.js';
import { bodyAt, shareAt, YOUTH, youthAt } from '../calf/growing.js';
import { TOO_FAST } from '../groups.js';
import { BELOW, SOCIAL } from '../social.js';
import { copyPose, createGhost, isBull, usualLength } from '../steering.js';
import { createKin } from './kin.js';
import { isHidden } from './sight.js';

const NEXT = [180, 300]; // seconds of swimming from one that is grown to the birth of the next
const LOOKS = 0.2; // seconds from one look for a hidden place to the next
/** where one is born, whichever you cannot see: below the tail, the belly or the chin of its mother, before her chin, or at one of her sides */
const BIRTHPLACES = [-0.2, 0.05, 0.28, 0.42].map((along) => ({ angle: BELOW, along, gap: 0 })).concat({ angle: 0, along: 0, gap: 0 });
const MOST = 4; // so many of those who stay are with you when you come back. The older ones have a family of their own
const APART = 101; // from the seed of one to the seed of the next

/**
 * scene: the one that all groups share. parent: where bodies are drawn. voices: see voices.js.
 * emit('calf', { what }) tells the rest of the game what happens: born, eats, leaves, stays, daughter or son
 */
export function createFamily({ scene, groups, parent, voices, chance, emit }) {
  /** The one you have, or the last one if it is grown, see Calves in play/state.js @type {{ age: number, number: number, waits?: number } | null} */
  let childhood = null;
  let calf = null;
  let bigger = null; // the body for its next stage, ready to take over
  let unborn = null; // the next calf, ready to come out
  let lookIn = 0;

  const seedOf = (number) => scene.player.seed * 13 + 5 + (number - 1) * APART;
  const yearsOf = ({ seed }) => childhood.number + childhood.age - 1 - (seed - seedOf(1)) / APART;
  const isSon = (number) => createRandom(seedOf(number) * 31 + 5)() < 0.5;
  /** How long one of those who are grown is by now, in units. A son of an orca grows on until he is as long as a bull */
  function lengthOf({ species, seed }) {
    const { length } = SPECIES[species];
    return shareAt(species, yearsOf({ seed }), usualLength(species, isBull(species, seed)) / length) * length;
  }
  const kin = createKin({ scene, groups, voices, lengthOf });

  /** does it stay with you when it is grown? */
  function stays(number) {
    const { leaves } = SOCIAL[scene.player.species].calf;
    return leaves === 'none' || (leaves === 'sons' && !isSon(number));
  }
  function bodyOf(age, number) {
    const { species } = scene.player;
    const detail = byTier('low', 'mid', 'high');
    return createAnimal(species, { seed: seedOf(number), detail, parent, ...bodyAt(species, age) });
  }
  /** you cannot see it at the moment, so something may happen to it */
  const isUnseen = (body) => isHidden(body, scene.outlines.you, scene.carrier.shift);
  /** not to be seen until its moment has come */
  function hide(body) {
    body.mesh.visible = false;
    return body;
  }
  const raise = (body, age, number) =>
    createCalf(scene.player, body, {
      ...voices.young,
      seed: seedOf(number),
      age,
      onBite(from, isFirst) {
        voices.young.onBite(from);
        if (isFirst) emit('calf', { what: 'eats' });
      },
    });
  /** One that has stayed with you, somewhere behind you. k: the first, the second, ... */
  function ghostOf(number, k) {
    const { species, position, heading, forward, right, length } = scene.player;
    const seed = seedOf(number);
    const ghost = createGhost(species, { seed, scale: lengthOf({ species, seed }) / usualLength(species, isBull(species, seed)) });
    ghost.position.copy(position).addScaledVector(forward, -length);
    ghost.position.addScaledVector(right, (k % 2 ? 1 : -1) * (1 + (k >> 1)) * length);
    ghost.heading.copy(heading);
    return ghost;
  }

  /** It has outgrown its body. The next one takes over as soon as you cannot see it */
  function changeBody() {
    const { age, number } = childhood;
    if (bigger?.youth !== youthAt(age)) {
      bigger?.dispose();
      bigger = hide(bodyOf(age, number));
    }
    const old = calf.animal;
    if (!isUnseen(old)) return;
    calf.dress(scene.player, copyPose(old, bigger));
    bigger.look = old.look;
    bigger.mesh.visible = true;
    bigger.place();
    bigger = null;
    old.dispose();
  }
  function comeOfAge() {
    const { animal } = calf;
    const { number } = childhood;
    const { leaves } = SOCIAL[animal.species].calf;
    calf = null;
    bigger?.dispose();
    bigger = null;
    childhood.waits = chance.span(...NEXT);
    if (stays(number)) kin.welcome([animal]);
    else kin.farewell(animal);
    emit('calf', { what: leaves === 'all' ? 'leaves' : leaves === 'none' ? 'stays' : isSon(number) ? 'son' : 'daughter' });
  }
  /** it comes out where you do not see it, and swims to its place from there */
  function beBorn() {
    const number = childhood.number + 1;
    unborn ??= raise(hide(bodyOf(0, number)), 0, number);
    for (const place of BIRTHPLACES) {
      unborn.emerge(place);
      unborn.animal.place();
      if (!isUnseen(unborn.animal)) continue;
      calf = unborn;
      unborn = null;
      calf.animal.mesh.visible = true;
      childhood = { age: 0, number };
      emit('calf', { what: 'born' });
      return;
    }
  }
  function dismiss() {
    kin.dismiss();
    calf?.dispose();
    bigger?.dispose();
    unborn?.dispose();
    childhood = calf = bigger = unborn = null;
  }

  return {
    get calf() {
      return calf;
    },
    /** { age, number } of your calf, or null for a kind that does not look after its young */
    get childhood() {
      return childhood;
    },
    /** You are this animal now. kept: the childhood of its calf as it was when you left it, or nothing for the first one */
    take(kept) {
      dismiss();
      if (!SOCIAL[scene.player.species].calf) return;
      childhood = { age: 0, number: 1, ...kept };
      const { age, number } = childhood;
      if (age < 1) calf = raise(bodyOf(age, number), age, number);
      else childhood.waits ??= chance.span(...NEXT);
      const grown = Array.from({ length: age < 1 ? number - 1 : number }, (_, i) => i + 1);
      const numbers = grown.filter(stays).slice(-MOST);
      if (numbers.length) kin.welcome(numbers.map(ghostOf));
    },
    /** You have been swimming for dt seconds: your calf is so much older, or the next one closer */
    raise(dt) {
      if (!calf && childhood) childhood.waits -= dt;
      if (!calf) return;
      childhood.age = min(1, childhood.age + dt / CHILDHOOD);
      if (calf.grow(childhood.age)) scene.outlines.young = null; // the groups look again how large it is
    },
    /** call it when you and your calf have moved, and before the groups do */
    update(dt) {
      const isCalm = scene.carrier.speed < TOO_FAST; // who races through the open would miss a farewell, and no calf is born there
      if (calf) {
        if (childhood.age === 1 && isCalm) comeOfAge();
        else if (youthAt(childhood.age) !== calf.animal.youth) changeBody();
      } else if (childhood && isCalm && childhood.waits < 0 && (lookIn -= dt) < 0) {
        lookIn = LOOKS;
        beBorn();
      }
      kin.update(dt);
    },
    /** builds the shapes that your young will need, a small step each time, so that nothing stutters when it is time for them */
    *prepare() {
      if (!childhood) return;
      const { species, seed } = scene.player;
      for (const youth of YOUTH) {
        const like = /** @type {const} */ ({ seed, detail: byTier('low', 'mid', 'high'), age: 'calf', youth });
        yield* inMoments(growShape(species, like));
        createAnimal(species, { ...like, skin: 64, parent }).dispose();
        yield;
      }
    },
    dispose: dismiss,
  };
}
