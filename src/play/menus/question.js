// A question with two answers, on a screen of its own.
import { texts } from '../../data/texts.js';
import { allOf, at } from '../page/elements.js';

export function createQuestion(screens) {
  let replies = {};
  /** name: yes, no or nothing, if the question was only closed */
  function answer(name) {
    const action = replies[name];
    if (!screens.back()) screens.show('title', { isBack: true });
    action?.();
  }
  for (const button of allOf('[data-answer]')) button.onclick = () => answer(button.dataset.answer);
  return {
    /** yes and no: what happens then, both may be missing. words: for the two buttons */
    ask(question, { yes, no }, words = texts.common) {
      replies = { yes, no };
      at('questionText').textContent = question;
      for (const button of allOf('[data-answer]')) button.firstElementChild.textContent = words[button.dataset.answer];
      screens.show('question');
    },
    close: () => answer(),
  };
}
