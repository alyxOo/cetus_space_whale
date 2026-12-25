// The tabs at the top of a page, as in the settings and in the logbook.
import { make } from '../page/elements.js';

/**
 * box: where they stand. list(): all of them, note is a word beside the name and isEmpty one that leads nowhere. open(id) hears what was picked, and draws the tabs
 * @param {{ box: HTMLElement, list: () => { id: string, name: string, note?: string, isEmpty?: boolean }[], open: (id: string) => void }} tabs
 */
export function createTabs({ box, list, open }) {
  function pick(id) {
    open(id);
    /** @type {HTMLElement | null} */ (box.querySelector('[aria-selected="true"]'))?.focus({ preventScroll: true });
  }
  return {
    draw(chosen) {
      const tabs = list().map(({ id, name, note, isEmpty }) =>
        make(
          'button',
          {
            role: 'tab',
            'aria-selected': id === chosen,
            'data-first': id === chosen,
            'data-tab': id,
            disabled: !!isEmpty,
            onclick: () => pick(id),
          },
          name,
          note && make('small', {}, note),
        ),
      );
      const hadFocus = box.contains(document.activeElement);
      box.replaceChildren(...tabs);
      if (hadFocus) tabs.find((tab) => tab.dataset.tab === chosen)?.focus({ preventScroll: true });
    },
  };
}
