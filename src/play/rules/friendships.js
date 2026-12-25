// What the voices of the animals lead to: you meet a kind, it answers, after a few answers it trusts you, and some of them come along.
import { later, now } from '../../core/clock.js';
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { feeling, MANNERS } from '../../life/social.js';
import { isFriend, noteExchange, noteMeeting, state } from '../state.js';
import { nameOf, pluralOf } from './names.js';

const PAUSE = 2.5; // seconds between two exchanges that count, however many answer at once

export function watchFriendships({ life, hud, audio }) {
  const { news } = texts;
  let lastAnswer = 0;

  life.on('meet', ({ species }) => {
    if (!noteMeeting(species)) return;
    hud.say(news.met(nameOf(species)), 5);
    // hunters keep silent, and so does whoever flees from you
    if (!isFriend(species) && MANNERS[feeling(species, state.species)].answers) later(4, () => hud.teach('talk'));
  });
  life.on('answer', ({ animal: { species } }) => {
    noteMeeting(species);
    if (species === state.species || isFriend(species)) return;
    if (now() - lastAnswer < PAUSE) return;
    lastAnswer = now();
    hud.learned('talk');
    const step = noteExchange(species);
    const tell = SPECIES[species].voice === 'none' ? news.felt : news.answer;
    hud.say(tell(nameOf(species)), 3);
    if (step !== 'friend') return;
    later(1.2, () => {
      hud.flash('friend');
      hud.say(news.friend(nameOf(species)), 7);
      audio.friend();
    });
  });
  life.on('join', ({ group }) => hud.say(news.join(pluralOf(group.species)), 4));
  life.on('leave', ({ group }) => hud.say(news.leave(pluralOf(group.species)), 4));
}
