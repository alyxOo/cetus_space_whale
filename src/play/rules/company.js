// What you read about those who swim with you: when they join, the first times also what they do for you, what has answered a blue whale, and when others have just
// done something that you can use from this moment on and might miss.
import { now } from '../../core/clock.js';
import { store } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { state } from '../state.js';

const TIMES = { line: 3, now: 2 }; // so often the news say what a kind does for you, and that it has just done it. After that you know it
const AGAIN = 900; // seconds. After such a long time it is worth a word once more
const LASTS = { line: 6, now: 5, answer: 6 }; // seconds
const FRESH = 4; // seconds for which it is still news. Until then it waits for something more important on the screen

/** company: see play/company.js */
export function watchCompany({ world, life, company, hud }) {
  const { news, helps } = texts;
  /** how often each of them was said, for each kind. It stays on this device @type {Record<string, number>} */
  const told = store.get('helps') ?? {};
  /** when it was said last, for each kind. Whoever knows it already does not hear it in the first minutes @type {Record<string, number>} */
  const toldAt = {};
  const began = now();
  let waiting = null; // { text, key, until }

  const count = (key) => {
    told[key] = (told[key] ?? 0) + 1;
    store.set('helps', told);
  };
  const isNews = (key) => (told[key] ?? 0) < TIMES.now || now() - (toldAt[key] ?? began) > AGAIN;
  const isAwake = () => world.bodies.every(({ sleeps, awake }) => !sleeps || awake);

  life.on('join', ({ group: { species, members, kin } }) => {
    if (kin || (told[species] ?? 0) >= TIMES.line || !company.canHelp(species)) return;
    count(species);
    hud.say(helps.line(species, members.length === 1, isAwake()), LASTS.line);
  });
  company.on('answer', ({ name }) => hud.say(news.answered(name), LASTS.answer));
  // the autopilot makes use of it by itself
  company.on('help', ({ species, group: { members }, ...about }) => {
    const key = `${species} now`;
    const text = state.alone || !isNews(key) ? null : helps.now(species, members.length === 1, about);
    if (text) waiting = { text, key, until: now() + FRESH };
  });

  return {
    /** once a frame: it is said as soon as nothing else is on the screen to read, or not at all */
    step() {
      if (!waiting || hud.isTelling) return;
      const { text, key, until } = waiting;
      waiting = null;
      if (now() > until) return;
      count(key);
      toldAt[key] = now();
      hud.say(text, LASTS.now);
    },
  };
}
