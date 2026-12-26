// What happens when the groups answer you, join you, say goodbye, talk, breathe or feed: they are heard and seen, and the rest of the game is told.
import { min, UP, v3 } from '../../core/math.js';
import { camera } from '../../render/stage.js';
import { isUnder } from '../groups.js';
import { throwUp } from './splashes.js';

const SEEN = { breath: 520, chat: 420, sign: 600, splash: 640 }; // units, farther away nobody notices
const BUZZES = [40, 110]; // seconds from one buzz that you hear to the next
const FRIENDS = 3; // so many answers make a friend

const hasVoice = (body) => body.spec.voice !== 'none';
/** for some seconds everybody looks at whoever has sounded */
export function turnHeads(scene, animal, seconds) {
  scene.loud.animal = animal;
  scene.loud.until = scene.time + seconds;
}

/**
 * The events that the groups tell, see createScene in life/groups.js. m: the member of the group that does it.
 * voices: see voices.js. emit(event, detail): tells the rest of the game
 */
export function createReactions({ scene, groups, voices, effects, chance, emit }) {
  const { ring, sound, breath, splashed } = voices;
  const up = v3();
  /** where bubbles rise to: away from the world that is close */
  const above = ({ position }) => (scene.planet ? up.subVectors(position, scene.planet.position).normalize() : UP);
  return {
    answer({ body }, group) {
      const { player } = scene;
      ring(body, 0.9);
      // dolphins say your name back to you, orcas repeat your call
      const calls = player.species === body.species || body.species === 'dolphin';
      if (hasVoice(body)) sound(body, group, 'answer', { to: calls ? player.seed : undefined });
      turnHeads(scene, body, 3);
      emit('answer', { animal: body, group, exchange: group.exchanges });
      if (group.exchanges === FRIENDS) emit('befriend', { species: group.species, group });
    },
    join(group) {
      // no crowd grows larger than in nature: whoever came first says goodbye
      const { species } = group;
      const following = groups.filter((g) => g.mood === 'follow');
      const others = following.filter((g) => g !== group && !g.kin).sort((a, b) => a.until - b.until);
      let count = scene.player.species === species ? 1 : 0;
      for (const g of following) if (g.species === species) count += g.members.length;
      for (const g of others)
        if ((g.species === species && count > g.social.largest) || others.length > 2) {
          g.until = min(g.until, scene.time + 5);
          count -= g.members.length;
          if (others.length > 2) break;
        }
      emit('join', { group });
    },
    leave({ body }, group) {
      if (group.until === Infinity) return; // your own young that stay with you, see kin.js. They will be back in a moment
      ring(body, 0.6);
      if (hasVoice(body)) sound(body, group, 'call');
      turnHeads(scene, body, 2.5);
      // one of yours that is grown is one of the wild ones from now on, and its goodbye has been told already
      if (group.kin) group.kin = false;
      else emit('leave', { group });
    },
    chat({ body }, group, kind) {
      sound(body, group, kind, { strength: 0.5 });
      if (group.far < SEEN.chat) ring(body, 0.32);
      if (scene.loud.until < scene.time) turnHeads(scene, body, 1.5);
    },
    breathe(body) {
      if (isUnder(scene.world, body.position, scene.planet)) return; // it waits until it is up again
      if (body.position.distanceTo(camera.position) <= SEEN.breath) breath(body, 0.8);
    },
    splash(body, planet, how) {
      const far = body.position.distanceTo(camera.position);
      if (far > SEEN.splash) return;
      splashed(body, throwUp(effects, scene.world, { body, planet, ...how }), how.isIn);
    },
    sign({ body }, group, sign) {
      if (group.far > SEEN.sign) return;
      if (sign === 'bubbles') {
        if (!body.ghost && chance() < 0.35) effects.bubbles(body.blowholes[0], 2, { up: above(body) }); // only a drawn body has blowholes
      } else if (sign === 'buzz' && !(scene.time < group.buzzAt) && scene.mayTalk(group)) {
        // the last moment of a catch, now and then one that you hear
        group.buzzAt = scene.time + chance.span(...BUZZES);
        scene.spoke(group);
        sound(body, group, 'buzz', { strength: 0.6 });
      }
    },
  };
}
