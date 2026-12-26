// The story that is told before a new voyage, page after page, and the song of the whale at its end. The words stand in data/texts/story.js.
// Over Cetus the sky tells it as well: the whale swims, turns to stone, and her stars go out. See world/constellation.js.
import { audio } from '../audio/audio.js';
import { later } from '../core/clock.js';
import { store } from '../core/store.js';
import { SPECIES } from '../data/species.js';
import { texts } from '../data/texts.js';
import { state } from './state.js';

const BEGINS = 20; // seconds of swimming. Whoever has left a voyage before that has not really begun it
const READS = 14; // letters a second, where nobody turns the pages
const SETTLES = 2.5; // seconds more for each of them
const HER = { seed: 88, distance: 60, pan: 0, strength: 1 }; // the voice of the whale in the sky
const RECORD = { seed: 1970, distance: 60, pan: 0, strength: 0.7 }; // the voice on the golden record, as in ambience.js

/**
 * trip(): the voyage that is loaded. player(): the animal that you are. menus: they show the pages. begin(auto, seconds): the voyage begins, and the camera takes
 * that long to come back to you
 */
export function createTale({ trip, player, hud, menus, begin }) {
  let page = 0;
  let auto = false;
  let turned = 0; // counts the pages, so that nobody turns one that is gone already
  const pages = () => texts.story.openings[state.voyage];
  const sing = (parts, voice) => audio.voice('humpback', 'song', { ...voice, parts });

  /** what happens while a page is read */
  const CUES = {
    alive() {
      trip().view.startStory();
      trip().constellation.tell('alive', true);
      sing(16, HER);
    },
    stone() {
      audio.hush();
      audio.rumble(0.9);
      trip().constellation.tell('stone');
    },
    dark() {
      audio.mood('hush');
      trip().constellation.tell('dark');
    },
    /** down to you, and you know how it begins */
    yours() {
      const { species, seed } = player();
      audio.hush();
      if (state.voyage === 'cetus') {
        trip().constellation.tell('none');
        trip().view.glide(5);
      }
      later(
        1.5,
        () => state.mode === 'opening' && audio.voice(SPECIES[species].voice === 'none' ? 'humpback' : species, 'song', { seed, parts: 2 }),
      );
    },
    record: () => sing(8, RECORD),
  };
  /** the cue of each page */
  const SCORES = { cetus: ['alive', null, 'stone', 'dark', 'yours'], solar: [null, 'record', null, null], endless: [null, 'yours', null] };

  function show() {
    const text = pages()[page];
    const mine = ++turned;
    menus.tell(text, page === pages().length - 1);
    CUES[SCORES[state.voyage][page]]?.();
    if (auto) later(SETTLES + text.length / READS, () => mine === turned && state.mode === 'opening' && turn());
  }
  function end() {
    if (state.mode !== 'opening') return;
    turned++;
    audio.hush();
    trip().constellation?.tell('none');
    begin(auto, state.voyage === 'cetus' && page < pages().length - 1 ? 5 : 2.8);
  }
  function turn() {
    if (state.mode !== 'opening') return;
    if (++page < pages().length) show();
    else end();
  }
  const told = () => store.get('told') ?? [];

  return {
    /** Is there something to tell? isFresh: it was begun anew by hand, and so its story begins again as well */
    isDue: (isFresh) =>
      state.seconds <= BEGINS && !state.awake.size && !state.visited.size && !state.finished && (isFresh || !told().includes(state.voyage)),
    /** isAuto: the animal is going to swim by itself, so the pages turn by themselves too */
    start(isAuto) {
      auto = isAuto;
      page = 0;
      state.mode = 'opening';
      store.set('told', [...new Set([...told(), state.voyage])]);
      hud.show(false);
      if (state.voyage !== 'cetus') trip().view.glide(2.5); // the animal moves aside for the words
      show();
    },
    /** the next page, and after the last one the voyage */
    turn,
    /** straight to the voyage */
    skip: end,
    /** the voyage is over, and as soon as she is in the sky she sings */
    farewell: () => trip().constellation && later(7, () => state.mode === 'finale' && sing(12, HER)),
  };
}
