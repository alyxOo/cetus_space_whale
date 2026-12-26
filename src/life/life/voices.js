// How the animals reach you: a voice from where it is, a ring of light that comes toward you, a breath, the whisper of a calf, and now and then somebody
// so far away that you only guess who it is.
import { FLIGHT } from '../../config.js';
import { later } from '../../core/clock.js';
import { clamp, linear, max, v3 } from '../../core/math.js';
import { familyOf, SPECIES_IDS } from '../../data/species.js';
import { camera } from '../../render/stage.js';
import { colourOf } from '../../world/swarms/colours.js';
import { ALONE, EATS } from '../calf/growing.js';
import { isUnder } from '../groups.js';
import { SOCIAL } from '../social.js';

const WHISPER = 16; // the whisper of a calf carries about 30 metres
const WHISPERS = [35, 100]; // seconds from one whisper to the next
const ANSWERS = [12, 30]; // the same once it is old enough to call
const CRUMBS = 3; // sparks that fly when a calf has caught something
const SPLASHES = 420; // units, farther away nobody hears one
const FAINT = { every: [70, 190], from: 900, to: 2600 }; // voices from far away: seconds between two of them, and how far away in units
const SILENT = new Set(['rest', 'hunt']);
// units from you. What the song of others does to the ground below them, compared with yours. No geyser wakes from it, see HEARS in world/vents.js
const ECHOES = { within: 700, strength: 0.2, count: 4 };

const ear = v3();
const from = v3();
const ahead = v3();
/**
 * The family whose dialect a wild orca or sperm whale speaks. It keeps the one with which it was born, whoever it swims with: the seeds within a group differ
 * by sevens, see createGroup() in life/groups/group.js
 */
const bornIn = (body) => (body.seed - 1) % 7;
/** rings are drawn for a humpback */
const sizeOf = (body) => body.length / 12.6;

/** scene: the one that all groups share, see createScene in life/groups.js */
export function createVoices({ world, scene, groups, effects, audio, chance }) {
  const tints = Object.fromEntries(SPECIES_IDS.map((id) => [id, linear(SOCIAL[id].tint)]));
  let whisperAt = 0;
  let faintIn = chance.span(...FAINT.every);

  /** how far away an animal sounds and on which side */
  function placeInEar(body) {
    const { elements: e } = camera.matrixWorld;
    ear.copy(body.position).sub(camera.position);
    const pan = clamp((ear.x * e[0] + ear.y * e[1] + ear.z * e[2]) / max(ear.length(), 1), -1, 1);
    return { distance: body.position.distanceTo(scene.player.position), pan };
  }

  /** your young speak as you do */
  const yours = () => familyOf(scene.player.seed);

  const voices = {
    /** to: seed of the animal it speaks to, if it speaks to one */
    sound(body, group, kind, { strength = 0.8, to = undefined } = {}) {
      const { distance, pan } = placeInEar(body);
      // what you hear now left the animal a moment ago
      const wait = distance / FLIGHT.soundSpeed;
      const pod = group.kin ? yours() : bornIn(body);
      const place = () => placeInEar(body); // a song goes on while you turn and swim past
      audio.voice(body.species, kind, { seed: body.seed, distance, pan, strength, calf: false, to, pod, wait, place });
      if (distance < ECHOES.within)
        audio.chimes(world.echo(body.position, { ...ECHOES, strength: ECHOES.strength * strength, ear: scene.player.position }));
    },
    ring(body, power) {
      const s = sizeOf(body);
      from.copy(body.mouth);
      ahead.subVectors(scene.player.position, from).normalize();
      effects.ring(from, ahead, s, 18 * s + 4, 1.5, tints[body.species], { width: 0.05, speed: 60, power });
    },
    breath(body, strength) {
      body.blow = 1;
      later(0.5, () => (body.blow = 0));
      effects.blow(body, strength);
      audio.blow(body.species, { ...placeInEar(body), strength, size: body.length / body.spec.length });
    },
    /** it has gone into a sea, or come out of it. strength: 0 to 1 */
    splashed(body, strength, isIn) {
      const { distance, pan } = placeInEar(body);
      audio.splash((0.12 + 0.5 * strength) * clamp(1 - distance / SPLASHES), !isIn, pan);
    },
    /** what a calf does, yours and the wild ones, see createCalf() */
    young: {
      onBreath(body) {
        if (body.position.distanceTo(camera.position) > 320 || isUnder(world, body.position, scene.planet)) return; // it holds its breath until it is up again
        voices.breath(body, body.length / body.spec.length);
      },
      /** it answers its mother: a small one whispers, a larger one calls, and at last it does so with a grown voice */
      onWhisper(body, age = 0) {
        const { distance, pan } = placeInEar(body);
        const calls = age > EATS;
        if ((!calls && distance > WHISPER + body.length * 3) || scene.time < whisperAt) return;
        whisperAt = scene.time + chance.span(...(calls ? ANSWERS : WHISPERS));
        // nobody calls the wild ones, so it is yours that answers
        const how = { seed: body.seed, distance, pan, strength: calls ? 0.65 : 0.45, calf: age < ALONE, pod: yours() };
        audio.voice(body.species, calls ? 'answer' : 'whisper', how);
        if (calls) return voices.ring(body, 0.5);
        const s = sizeOf(body);
        effects.ring(body.mouth, body.forward, s, 6 * s, 0.9, tints[body.species], { width: 0.06, speed: 20, power: 0.25 });
      },
      /** it has caught something */
      onBite(body) {
        const { velocity } = scene.carrier;
        const colour = colourOf(chance());
        effects.sparks(CRUMBS, () => [
          body.mouth,
          chance.ball().multiplyScalar(body.length).add(velocity),
          0.45,
          colour,
          0.02 * body.length,
        ]);
      },
    },
    /** now and then a voice from far away */
    listen(dt) {
      if ((faintIn -= dt) > 0) return;
      faintIn = chance.span(...FAINT.every);
      const far = groups.filter((g) => g.far > FAINT.from && g.far < FAINT.to && g.social.talk && !SILENT.has(g.mood));
      if (!far.length || !scene.mayTalk(null)) return;
      const group = chance.pick(far);
      scene.spoke(group);
      voices.sound(group.members[0].body, group, 'call', { strength: 0.35 });
    },
  };
  return voices;
}
