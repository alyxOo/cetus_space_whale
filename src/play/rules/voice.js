// Your voice: the song that wakes a world, what it costs and who hears it, and the calls to other animals.
import { SONG } from '../../config.js';
import { later } from '../../core/clock.js';
import { damp, min, v3 } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { state } from '../state.js';
import { effortOf } from '../story.js';
import { BLUE, CYAN, PINK, SUN } from './colours.js';

const CLOSED = { gape: 0.3, open: 0.35 }; // so far may the mouth of a baleen whale be open: what it wants, or what it is
const RINGS = 0.28; // seconds between two rings of the song
const CARRIES = 1.1; // seconds after which the animals around hear it again, and another ring runs over the ground below
/** how many plants answer: all along the way of the first ring, and only a few while you sing on. calm: seconds of silence that make it the first one again */
const ANSWERS = { first: 14, others: 5, calm: 4 };
const REMIND = 14; // seconds between two lines about a song that is too short
// how large a ring gets, how much faster than you it swims and how bright it is, for a song that wakes a world and for any other
const WAKING = { size: 15, speed: 105, power: 1 };
const PLAIN = { size: 8, speed: 50, power: 0.7 };

/** @typedef {ReturnType<typeof createVoice>} Voice */

/** company: see play/company.js. onAwake(world) is called at the moment in which a world has heard enough */
export function createVoice({ world, flight, feeding, effects, audio, life, hud, company, onAwake }) {
  let hearing = null; // the sleeping world that hears you
  let sounds = false; // the song really sounds
  let ringIn = 0;
  let carryIn = 0;
  let remindIn = 0;
  let quiet = Infinity; // seconds since a song ran over the ground
  const way = v3();

  function setSong(on) {
    if (on === sounds) return;
    sounds = on;
    if (!sounds) return audio.singStop();
    const { animal } = flight;
    audio.singStart(animal.species, animal.seed);
    hud.learned('sing');
  }
  /** the closest world that still sleeps hears you from far away, and hums as long as it does */
  function findListener(dt) {
    const p = flight.animal.position;
    let least = Infinity;
    hearing = null;
    for (const body of world.bodies) {
      if (!body.sleeps || body.awake) continue;
      const height = world.altitude(p, body);
      if (height < body.radius * SONG.earshot + 80 && height < least) [hearing, least] = [body, height];
    }
    for (const body of world.bodies) body.hum = damp(body.hum, body === hearing ? 1 : 0, 3, dt);
  }
  /** the song flows into the world that hears it. When others sing along it wakes sooner, and with less of yours */
  function give(dt) {
    const whole = (100 * effortOf(hearing)) / company.now.chorus;
    const spent = min(SONG.spend * dt, state.song, (1 - hearing.wake) * whole + 0.01);
    state.song -= spent;
    hear(spent / whole);
  }
  /** it has heard so much more of what it needs, 0..1 */
  function hear(share) {
    if (!hearing.wake) hearing.wakeFrom.subVectors(flight.animal.position, hearing.position).normalize();
    hearing.wake = min(1, hearing.wake + share);
    state.half.set(hearing.id, hearing.wake);
    if (hearing.wake >= 0.999) onAwake(hearing);
  }
  function remind(dt) {
    if ((remindIn -= dt) > 0) return;
    remindIn = REMIND;
    hud.say(texts.news.hungry(hearing.name), 4);
  }
  /** low over a world its ground lights up, and what grows there answers. Fish only hum, which does not carry as far */
  function echo() {
    const { position, spec } = flight.animal;
    const strength = spec.voice === 'none' ? 0.7 : 1;
    audio.chimes(world.echo(position, { strength, count: quiet > ANSWERS.calm ? ANSWERS.first : ANSWERS.others }));
    quiet = 0;
  }
  function sendRing(isWaking) {
    const { animal } = flight;
    const { view, voice } = animal.spec;
    const { size, speed, power } = isWaking ? WAKING : PLAIN;
    if (hearing) way.subVectors(hearing.position, animal.mouth).normalize();
    else way.copy(animal.forward);
    const colour = isWaking ? SUN : voice === 'none' ? BLUE : CYAN;
    effects.ring(animal.mouth, way, view, size * view, 1.35, colour, { width: 0.05, speed: flight.speed + speed * view, power });
  }

  return {
    /** the sleeping world that hears you, or null */
    get hearing() {
      return hearing;
    },
    get sounds() {
      return sounds;
    },
    /** wanted: the key is held. Baleen whales first have to close the mouth */
    step(dt, wanted) {
      const { animal } = flight;
      const isReady = animal.spec.voice !== 'larynx' || animal.gape < CLOSED.gape || feeding.hunter.open < CLOSED.open;
      setSong(!!wanted && isReady);
      animal.voice = damp(animal.voice, sounds ? 1 : 0, sounds ? 9 : 4, dt);
      findListener(dt);
      quiet += dt;
      if (!sounds) return;

      const isWaking = !!hearing && state.song > 0;
      if (isWaking) give(dt);
      else if (hearing && !state.alone) remind(dt);
      audio.singMove(animal.forward.dot(flight.up), isWaking ? 1 : 0); // it rises as you climb, on every side of a world
      if ((ringIn -= dt) <= 0) {
        ringIn = RINGS;
        sendRing(isWaking);
      }
      if ((carryIn -= dt) <= 0) {
        carryIn = CARRIES;
        life.hear({ from: animal.position, species: animal.species, kind: 'song', strength: 1 });
        echo();
      }
    },
    /** others sing to the world that hears you: so many percent of a song, which are none of yours */
    receive(percent) {
      if (hearing && !hearing.awake) hear(percent / (100 * effortOf(hearing)));
    },
    silence() {
      if (sounds) audio.singStop();
      sounds = false;
      flight.animal.voice = 0; // nobody asks step() during the finale, and the animal would shine as if it sang on
    },
    /** one call: a click that shows what lies ahead for those who hear with it, two rings for all others */
    call() {
      const { animal } = flight;
      const { species, seed, spec, mouth, forward, position } = animal;
      const { view } = spec;
      hud.learned('call');
      animal.voice = 1;
      audio.voice(species, 'call', { seed, distance: 0, pan: 0, strength: 1 });
      if (spec.voice === 'nose') effects.sonar(mouth, forward, 900);
      else
        [CYAN, PINK].forEach((colour, i) =>
          later(i * 0.16, () =>
            effects.ring(mouth, forward, view, 26 * view, 1.6, colour, { width: 0.05, speed: flight.speed + 160 * view, power: 0.9 }),
          ),
        );
      life.hear({ from: position, species, kind: 'call', strength: 1 });
      echo();
      if (company.ask()) hud.learned('help');
    },
  };
}
