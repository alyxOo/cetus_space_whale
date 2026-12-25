// The settings: one page with four tabs. What stands on each of them comes from controls.js, graphics.js, volume.js and savetools.js.
import { texts } from '../../data/texts.js';
import { at } from '../page/elements.js';
import { createControls } from './controls.js';
import { createGraphics } from './graphics.js';
import { redrawRows } from './options.js';
import { createTabs } from './tabs.js';
import { createVolume } from './volume.js';

/** handlers: see menus.js. change(key, value) for prefs, saveRow() makes the row of the save file */
export function createSettings({ handlers, change, saveRow }) {
  const words = texts.settings;
  const pages = {
    controls: createControls({ change }).rows,
    graphics: createGraphics({ change, fullscreen: handlers.fullscreen, redraw: drawPage }).rows,
    sound: createVolume({ setVolume: handlers.setVolume, tryVolume: handlers.tryVolume, change }).rows,
    file: () => [saveRow()],
  };
  const names = Object.keys(pages);
  let open = names[0];
  const tabs = createTabs({
    box: at('settingsTabs'),
    list: () => names.map((id) => ({ id, name: words.tabs[id] })),
    open(id) {
      open = id;
      draw();
      at('settingsPage').scrollTop = 0;
    },
  });
  function drawPage() {
    redrawRows(at('settingsPage'), pages[open]().filter(Boolean));
  }
  function draw() {
    tabs.draw(open);
    drawPage();
    handlers.listen(open === 'sound'); // so that every fader can be heard, even in a pause
  }
  return {
    draw,
    /** the next time the settings begin with this page. id: controls, graphics, sound or file */
    turnTo(id) {
      open = id;
    },
    get open() {
      return open;
    },
  };
}
