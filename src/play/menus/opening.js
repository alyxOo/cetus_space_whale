// The story before a voyage: one page at a time stands below the picture, and a button turns it.
import { texts } from '../../data/texts.js';
import { at, restart } from '../page/elements.js';

export function drawPage(text, isLast) {
  const words = at('openingText');
  words.textContent = text;
  restart(words, 'comes');
  at('openingNext').textContent = isLast ? texts.story.swim : texts.story.next;
  at('openingSkip').hidden = isLast; // both would do the same
  at('live').textContent = text; // for screen readers, because the button keeps the focus
}
