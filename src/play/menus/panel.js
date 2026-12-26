// The leaning panel on which the pages of the menus stand, see styles/panel.css. It stays while one page follows the other, and it says what is left of the
// picture beside it.
import { at } from '../page/elements.js';

/** makeRoom(place) hears where the animal should be in the picture, see camera/room.js. Null if there is no panel */
export function createPanel(makeRoom) {
  const menus = at('menus');
  let kind = 'none';
  function tell() {
    if (kind === 'wide') return; // it leaves so little that the picture can stay where it is
    if (kind === 'none') return makeRoom(null);
    // This point lies on the middle of its edge. What is free lies to the right of it, or on an upright screen above it. The middle of that, counted from the
    // middle of the screen, is as far away as the panel is wide
    const { left, top } = at('panelEdge').getBoundingClientRect();
    makeRoom(top > 0 ? { y: 1 - top / innerHeight } : { x: left / innerWidth });
  }
  addEventListener('resize', tell);
  return {
    /** 'side': beside the picture, 'wide': for a page with much on it, 'none': gone */
    move(next) {
      menus.dataset.panel = kind = next;
      tell();
    },
  };
}
