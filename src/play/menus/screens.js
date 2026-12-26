// One screen is open at a time, and the trail remembers the way back.
import { allOf, at } from '../page/elements.js';
import { createPanel } from './panel.js';

/** these belong to another screen and lead back to it. Whoever opens one of the others begins a new trail */
const BELOW = new Set(['voyages', 'animals', 'logbook', 'settings', 'credits', 'question']);
const SCREENS = ['loading', 'title', ...BELOW, 'opening', 'pause', 'finale', 'lost'];
/** what the panel does, see panel.js. Beside the picture, if nothing else stands here */
const PANEL = { logbook: 'wide', ...Object.fromEntries(['loading', 'title', 'opening', 'finale', 'lost'].map((name) => [name, 'none'])) };

/**
 * draw: { name: () => void } fills a screen. onOpen(name, { isFirst, isBack }) hears of every screen that was opened,
 * onLeave(name) of the change right before it. makeRoom: see panel.js
 */
export function createScreens({ draw, onLeave, onOpen, makeRoom }) {
  const canvas = at('view');
  const hud = at('hud');
  const panel = createPanel(makeRoom);
  const trail = [];
  let open = null;

  function show(name, { isBack = false } = {}) {
    document.body.dataset.started = 'yes'; // from here on the emergency exit in index.html is not needed
    const isFirst = name === 'title' && open === 'loading';
    onLeave(name);
    if (!BELOW.has(name)) trail.length = 0;
    else if (open && open !== name && !isBack) trail.push(open);
    for (const id of SCREENS) at(id).hidden = id !== name;
    draw[name]?.(); // now that it is there, it can measure itself
    if (name !== 'loading' && name !== 'lost') canvas.classList.add('ready');
    canvas.classList.remove('still', 'over'); // beside a menu one sees the mouse, and nothing in the picture can be clicked
    open = name;
    hud.inert = true;
    panel.move(PANEL[name] ?? 'side');
    const screen = at(name);
    for (const part of [screen, ...allOf('.page', screen)]) part.scrollTop = 0;
    const first = screen.querySelector('[data-first]:not(:disabled)') ?? screen.querySelector('button');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'nearest' }); // what is chosen may stand far down on a phone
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
      panel.move('none');
      canvas.classList.add('ready');
      canvas.focus({ preventScroll: true });
    },
  };
}
