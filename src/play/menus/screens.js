// One screen is open at a time, and the trail remembers the way back.
import { at } from '../page/elements.js';

/** these belong to another screen and lead back to it. Whoever opens one of the others begins a new trail */
const BELOW = new Set(['voyages', 'animals', 'logbook', 'settings', 'volume', 'graphics', 'credits', 'question']);
const SCREENS = ['loading', 'title', ...BELOW, 'pause', 'finale', 'lost'];

/**
 * draw: { name: () => void } fills a screen before it is shown. onOpen(name, { isFirst, isBack }) hears of every screen that was opened,
 * onLeave(name) of the change right before it
 */
export function createScreens({ draw, onLeave, onOpen }) {
  const canvas = at('view');
  const hud = at('hud');
  const trail = [];
  let open = null;

  function show(name, { isBack = false } = {}) {
    document.body.dataset.started = 'yes'; // from here on the emergency exit in index.html is not needed
    const isFirst = name === 'title' && open === 'loading';
    onLeave(name);
    if (!BELOW.has(name)) trail.length = 0;
    else if (open && open !== name && !isBack) trail.push(open);
    draw[name]?.();
    for (const id of SCREENS) at(id).hidden = id !== name;
    if (name !== 'loading' && name !== 'lost') canvas.classList.add('ready');
    open = name;
    hud.inert = true;
    const screen = at(name);
    screen.scrollTop = 0;
    (screen.querySelector('[data-first]:not(:disabled)') ?? screen.querySelector('button'))?.focus({ preventScroll: true });
    onOpen(name, { isFirst, isBack });
  }
  return {
    get open() {
      return open;
    },
    show,
    /** was this screen opened on the way to the present one? */
    cameFrom: (name) => trail.includes(name),
    /** false if there is no way back */
    back() {
      if (!trail.length) return false;
      show(trail.pop(), { isBack: true });
      return true;
    },
    redraw: () => draw[open]?.(),
    hide() {
      for (const id of SCREENS) at(id).hidden = true;
      open = null;
      trail.length = 0;
      hud.inert = false;
      canvas.classList.add('ready');
      canvas.focus({ preventScroll: true });
    },
  };
}
