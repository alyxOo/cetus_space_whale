// What you read about those who swim with you: when they join, the first times also what they do for you, and what has answered a blue whale.
import { store } from '../../core/store.js';
import { texts } from '../../data/texts.js';

const TIMES = 3; // so often the news say what a kind does for you. After that you know it, and it still stands beside its name
const LASTS = { line: 6, answer: 6 }; // seconds

/** company: see play/company.js */
export function watchCompany({ world, life, company, hud }) {
  const { news, helps } = texts;
  /** how often it was said, for each kind. It stays on this device @type {Record<string, number>} */
  const told = store.get('helps') ?? {};

  const isAwake = () => world.bodies.every(({ sleeps, awake }) => !sleeps || awake);
  life.on('join', ({ group: { species, members, kin } }) => {
    if (kin || (told[species] ?? 0) >= TIMES || !company.canHelp(species)) return;
    told[species] = (told[species] ?? 0) + 1;
    store.set('helps', told);
    hud.say(helps.line(species, members.length === 1, isAwake()), LASTS.line);
  });
  company.on('answer', ({ name }) => hud.say(news.answered(name), LASTS.answer));
}
