// What the display shows in every frame: the song, the sign to the next place, who listens to you and who swims with you.
import { abs, max, v3 } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { feeling, MANNERS } from '../../life/social.js';
import { camera } from '../../render/stage.js';
import { signOf } from '../pointing/depths.js';
import { isFriend, state, trust } from '../state.js';
import { isWorld, songFor } from '../story.js';
import { nameOf } from './names.js';

const TALKS = 420; // units: from this close an animal is shown as somebody to talk to
const BELOW = 0.45; // radii above the ground: from here on nobody needs a sign to that world
const COUNT = 20; // frames until it counts again who swims with you

/** course, voice: see course.js and voice.js. company: see play/company.js */
export function createDisplay({ world, flight, feeding, life, hud, view, pointing, course, voice, company }) {
  const top = v3();
  const projected = v3();
  let list = []; // who swims with you
  let countIn = 0;

  /** where a place stands in the picture: x and y from -1 to 1, or behind you, then they only tell the direction */
  function onScreen(position) {
    projected.copy(position).applyMatrix4(camera.matrixWorldInverse);
    const behind = projected.z > -0.5;
    const { x, y } = projected;
    if (behind) return { x, y, behind };
    projected.applyMatrix4(camera.projectionMatrix);
    return { x: projected.x, y: projected.y, behind };
  }
  /** somebody close by whose kind does not trust you yet. Friends and your own young may well be closer */
  function talkPartner() {
    const { animal } = flight;
    const isStrange = (species) => species !== animal.species && !isFriend(species);
    const answers = (species) => MANNERS[feeling(species, animal.species)].answers; // hunters keep silent
    const other = life.nearest(animal.position, TALKS, (species) => isStrange(species) && answers(species));
    if (!other) return null;
    const { x, y, behind } = onScreen(top.copy(other.position).addScaledVector(camera.up, other.depth * 1.6));
    if (behind || abs(x) > 0.95 || abs(y) > 0.9) return null;
    return { name: nameOf(other.species), trust: trust(other.species), x, y };
  }
  /** what somebody who swims with you has found, as long as it is news */
  function showFound({ name, position, radius }) {
    const distance = max(0, position.distanceTo(flight.animal.position) - radius);
    return { name: name(), distance, isFound: true, ...onScreen(position) };
  }
  /**
   * The sign in the picture: what your finger has picked or your mouse has marked, right at the place where you have pointed, what others have just found for you, or
   * else where to go next, above it. The film only shows the first two
   */
  function signpost(next) {
    const picked = pointing.goal ?? course.marked;
    const p = flight.animal.position;
    if (picked) return { name: picked.name, distance: signOf(picked, top).distanceTo(p), picked: true, ...onScreen(top) };
    if (company.sign) return showFound(company.sign);
    if (state.alone || !next) return null;
    const { position, radius, name } = next;
    const distance = isWorld(next) ? world.altitude(p, next) : max(0, position.distanceTo(p) - radius);
    if (distance < radius * BELOW) return null;
    return { name, distance, picked: false, ...onScreen(top.copy(position).addScaledVector(camera.up, radius * 1.08)) };
  }
  /** What they do for you, and whether they are at it: 'on', 'ready' or 'rests'. Nothing where they could never do it */
  const helpOf = (species) =>
    company.canHelp(species) ? { words: texts.helps.words(species), state: company.stateOf(species) ?? 'rests' } : undefined;
  function companions() {
    if (countIn-- > 0) return list;
    countIn = COUNT;
    list = life
      .with()
      .filter((animal) => animal !== life.calf)
      .map(({ species }) => ({ name: nameOf(species), species, help: helpOf(species) }));
    if (life.calf) list.unshift({ name: texts.hud.calf(life.childhood.age), species: life.calf.species });
    return list;
  }

  return {
    update(dt) {
      const { hearing, sounds } = voice;
      const target = course.find();
      const asleep = hearing ?? target?.thing ?? target; // of a mark only the world itself knows how much it needs
      hud.update(dt, {
        song: state.song,
        songNeeded: asleep ? songFor(asleep) / company.chorus : 0,
        sleeper: asleep?.name,
        mouth: feeding.mouth,
        singing: sounds,
        hearing: hearing && { name: hearing.name, wake: hearing.wake },
        companions: companions(),
        target: signpost(target),
        talk: state.alone ? null : talkPartner(),
        isYours: view.isYours,
        position: flight.animal.position,
        forward: flight.animal.forward,
      });
    },
  };
}
