// The great sun behind it all: its slices ring when you come through, its light fills your song, and in its middle somebody sings.
// How it moves and what it notices stands in world/phenomena/great-sun.js.
import { later, now } from '../../core/clock.js';
import { linear, max, min, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { HER } from '../../data/singers.js';
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { logbook, state } from '../state.js';

const FILLS = 2; // percent of a song in a second
const MIDDLE = 0.4; // radii: this close to its middle you hear who sings in there
const AGAIN = 150; // seconds until you hear and read that again
const TELLS = { call: 6, story: 1.6, light: 11 }; // seconds. The first counts from the finale on, the others from when you have come in
const FLOWS = { count: 90, wide: 14, push: 0.5 }; // sparks that fly along with whoever comes through a slice. wide: units for a humpback, push: of its own speed

/** fill(percent) of a song */
export function createSunlight({ world, phenomena, flight, effects, audio, hud, view, fill }) {
  const colours = (world.voyage.sun?.ink ?? []).map(linear);
  let cameAt = -Infinity;
  let sangAt = -Infinity;

  /** the light that it takes along through the wall */
  function flow() {
    const { position, forward, spec } = flight.animal;
    const wide = FLOWS.wide * spec.view;
    effects.sparks(FLOWS.count, () => [
      chance.ball(v3()).multiplyScalar(wide).add(position),
      chance
        .ball(v3())
        .multiplyScalar(wide)
        .addScaledVector(forward, flight.speed * chance.span(0.2, 1) * FLOWS.push),
      chance.span(1, 3),
      chance.pick(colours),
      chance.span(0.2, 0.7) * spec.view,
    ]);
  }
  function comeIn() {
    if (now() - cameAt < AGAIN) return;
    cameAt = now();
    later(TELLS.story, () => hud.tell(texts.story.sun[state.voyage]));
    later(TELLS.light, () => state.song < 100 && hud.say(texts.news.sunlight, 4));
  }
  /** Over Cetus it is the last song of the whale, in any other sky your own comes back to you */
  function sing() {
    if (now() - sangAt < AGAIN) return;
    sangAt = now();
    const { species, seed } = flight.animal;
    if (state.voyage === 'cetus') audio.voice('humpback', 'song', { ...HER, parts: 10 });
    else audio.voice(SPECIES[species].voice === 'none' ? 'humpback' : species, 'song', { ...HER, seed, parts: 6 });
  }

  const EVENTS = {
    slice({ number, isGap, isIn }) {
      audio.gate(max(1, min(6, number)));
      view.shake(isGap ? 0.14 : 0.4);
      if (!isGap) flow();
      if (isIn) comeIn();
    },
    warm({ phenomenon: sun, strength }) {
      fill(FILLS * strength);
      if (flight.animal.position.distanceTo(sun.position) < sun.radius * MIDDLE) sing();
    },
  };
  phenomena.on?.((event, details) => EVENTS[event]?.(details)); // the tests have skies in which nothing happens
  const sun = phenomena.list.find(({ kind }) => kind === 'greatSun');
  let isCalling = false;
  return {
    /** when the voyage is over there is one place left, and it can be heard from afar */
    step() {
      if (isCalling || !sun || !state.finished || sun.id in logbook.phenomena) return;
      isCalling = true;
      later(TELLS.call, () => hud.tell(texts.story.sun.calls));
    },
  };
}
