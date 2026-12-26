// The bodies that are drawn. Far away an animal is only a ghost. When its group comes close it gets its real body, and loses it again where nobody sees it.
import { max, min } from '../../core/math.js';
import { inMoments } from '../../core/slices.js';
import { SPECIES } from '../../data/species.js';
import { byTier } from '../../render/stage.js';
import { createAnimal, growShape } from '../animal.js';
import { bodyAt, youthAt } from '../calf/growing.js';
import { prepareSkins } from '../skins.js';
import { copyPose, createGhost, usualLength } from '../steering.js';

const VISIBLE = 320; // an animal is drawn up to this many of its own lengths away
const DRESS = 1750; // units: closer than this a group gets its drawn bodies
const UNDRESS = 5500;
const ONE_EVERY = 0.1; // seconds from one new body to the next, so that nothing stutters

/** so far away an animal of this group can be seen, in units */
export const sightOf = (group) => group.L * VISIBLE;
/** the first ones of a group are drawn best */
const detailOf = (group, i) => (byTier(false, group.members.length <= 6 && i < 3, i < 6) ? byTier('low', 'mid', 'high') : 'low');
const skinOf = (detail) => (detail === 'low' ? undefined : 1024); // pixels
/** what another body needs to know to be the same animal */
const sameAs = ({ species, seed, bull, length }) => ({ seed, bull, scale: length / usualLength(species, bull) });
/** those that are only carried along still beat their tails */
function paddle(animal, dt) {
  animal.swim(dt, { fast: 0.2 });
  animal.place();
}

export function createWardrobe(groups, parent) {
  let dressIn = 0;

  /** gives one animal of a group its drawn body. Returns false once all of them have one */
  function dress(group) {
    for (const [i, m] of group.members.entries()) {
      if (m.body.ghost) {
        const old = m.body;
        const detail = detailOf(group, i);
        m.body = copyPose(old, createAnimal(group.species, { ...sameAs(old), detail, skin: skinOf(detail), parent }));
        if (m.calf) m.calf.dress(m.body, m.calf.animal);
        m.body.place();
        return true;
      }
      if (m.calf?.animal.ghost) {
        const old = m.calf.animal;
        const body = createAnimal(group.species, { seed: old.seed, detail: 'low', parent, ...bodyAt(group.species, m.calf.age) });
        m.calf.dress(m.body, copyPose(old, body));
        m.calf.animal.place();
        return true;
      }
    }
    group.dressed = true;
    return false;
  }
  /** back to ghosts, while nobody can see it */
  function undress(group) {
    const { species } = group;
    for (const m of group.members) {
      if (!m.body.ghost) {
        const old = m.body;
        m.body = copyPose(old, createGhost(species, sameAs(old)));
        old.gone = true;
        old.dispose();
      }
      if (!m.calf) continue;
      const old = m.calf.animal;
      m.calf.dress(m.body, old.ghost ? old : copyPose(old, createGhost(species, { seed: old.seed, ...bodyAt(species, m.calf.age) })));
      if (!old.ghost) old.dispose();
    }
    group.dressed = false;
  }
  function show(group, dt) {
    const seen = group.far < sightOf(group);
    for (const { body, calf } of group.members) {
      const young = calf && !calf.animal.ghost ? calf.animal : null;
      if (!body.ghost) body.mesh.visible = seen;
      if (young) young.mesh.visible = group.far < young.length * VISIBLE;
      if (!seen || group.near || body.ghost) continue;
      paddle(body, dt);
      if (young) paddle(young, dt);
    }
  }

  /** Shapes are shared by all animals of a kind, but the first of its kind has to build them. Better now than when you meet it */
  function* shapesOf(species) {
    const known = new Set();
    const both = !!SPECIES[species].males?.share; // males and females look different
    for (const group of groups) {
      if (group.species !== species) continue;
      for (const [i, m] of group.members.entries()) {
        const detail = detailOf(group, i);
        const { seed, bull } = m.body;
        const shape = detail + (both && bull);
        if (!known.has(shape)) {
          known.add(shape);
          const like = { seed, bull, detail };
          yield* inMoments(growShape(species, like));
          createAnimal(species, { ...like, skin: 64, parent }).dispose();
          yield;
        }
        const stage = m.calf && 'calf' + youthAt(m.calf.age);
        if (stage && !known.has(stage)) {
          known.add(stage);
          const like = /** @type {const} */ ({ seed: 1, detail: 'low', ...bodyAt(species, m.calf.age) });
          yield* inMoments(growShape(species, like));
          createAnimal(species, { ...like, skin: 64, parent }).dispose();
          yield;
        }
      }
    }
  }

  return {
    /** builds the shapes and brushes of all animals you may meet, a small step each time */
    async *prepare() {
      for (const species of new Set(groups.map((group) => group.species))) {
        await prepareSkins(species);
        for (const step of shapesOf(species)) yield step;
      }
    },
    /** once a frame, before care() */
    tick(dt) {
      dressIn -= dt;
    },
    /** a group has moved: does it need drawn bodies? */
    care(group, dt) {
      const sight = sightOf(group);
      if (!group.dressed && dressIn < 0 && group.far < max(DRESS, min(4500, sight)) && dress(group)) dressIn = ONE_EVERY;
      else if (group.dressed && group.far > max(UNDRESS, sight * 1.4)) undress(group);
      if (group.dressed !== undefined) show(group, dt);
    },
  };
}
