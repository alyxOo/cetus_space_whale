// All the screens around the game, put together from the parts in menus/. Works with mouse, touch, keyboard and gamepad.
import { prefs } from '../core/store.js';
import { SPECIES } from '../data/species.js';
import { texts } from '../data/texts.js';
import { createAnimals } from './menus/animals.js';
import { drawCredits, drawFinale } from './menus/ending.js';
import { createFocus } from './menus/focus.js';
import { createLoading } from './menus/loading.js';
import { drawPage } from './menus/opening.js';
import { countFound, createLogbook } from './menus/logbook.js';
import { createPause } from './menus/pause.js';
import { createProgress } from './menus/progress.js';
import { createQuestion } from './menus/question.js';
import { createSaveTools } from './menus/savetools.js';
import { createScreens } from './menus/screens.js';
import { createSettings } from './menus/settings.js';
import { VOYAGE_IDS } from './menus/skies.js';
import { createTitle } from './menus/title.js';
import { anySky, createVoyages } from './menus/voyages.js';
import { allOf, at, fillTexts } from './page/elements.js';
import { here } from './page/voyage.js';
import { createSaveFile } from './savefile.js';
import { isFriend, lastVoyage, slotOf, state } from './state.js';

/** what the title offers: the last voyage, or a first one */
function readChoice() {
  const last = lastVoyage() ?? {};
  return {
    voyage: VOYAGE_IDS.includes(last.voyage) ? last.voyage : 'cetus',
    seed: last.voyage === 'endless' && last.seed ? last.seed : anySky(),
    species: SPECIES[last.species] && isFriend(last.species) ? last.species : 'humpback',
  };
}
function whyLost() {
  const picture = at('view').getContext('webgl2');
  return !picture ? texts.lost.webgl : picture.isContextLost() ? texts.lost.context : texts.lost.other;
}

/**
 * @typedef {object} Handlers what the menus ask the game to do
 * @property {(wish: { voyage: string, seed: number, species: string, auto?: boolean, fresh?: boolean }) => void} start
 * @property {() => void} turnPage of the story before a voyage
 * @property {() => void} skipTale straight to the voyage
 * @property {() => void} resume from a pause or after the finale
 * @property {() => void} restart
 * @property {() => void} leave back to the title
 * @property {(key: string, value: any) => void} change a setting
 * @property {(part: string, share: number) => void} setVolume of all, music, animals or sounds, 0..1
 * @property {(part: string) => void} tryVolume lets you hear something of this part
 * @property {(isOpen: boolean) => void} listen the volumes have come on the screen or gone from it
 * @property {(species: string) => void} swimAs also on the title
 * @property {() => void} fullscreen turns it on, or off again
 * @property {(place: { x?: number, y?: number } | null) => void} makeRoom where the animal should be in the picture, see camera/room.js
 * @property {(on: boolean) => void} setAuto
 * @property {() => void} restored a loaded save file has brought more, so wake its worlds
 * @property {(id: string) => void} [setCourse] offers "Swim there" in the logbook
 * @property {Record<string, { bodies: any[] }>} [voyages] to count the worlds of voyages that are not loaded
 */
/** @param {Handlers} handlers */
export function createMenus(handlers) {
  fillTexts();
  drawCredits();
  const choice = readChoice();
  const saving = createSaveFile({
    show() {
      refresh();
      if (saving.news) at('live').textContent = saving.news; // for screen readers
    },
    restored,
    change: handlers.change,
  });
  const screens = createScreens({
    draw: {
      title: () => title.draw(),
      voyages: () => voyages.draw(),
      animals: () => animals.draw(),
      logbook: () => logbook.draw(),
      settings: () => settings.draw(),
      pause: () => pause.draw(),
      finale: drawFinale,
      lost: () => (at('lostText').textContent = whyLost()),
    },
    onLeave(next) {
      if (next === 'title') here.position = null;
      saving.hush();
    },
    makeRoom: handlers.makeRoom,
    onOpen(name, { isFirst, isBack }) {
      if (name !== 'settings') listen(false);
      if (isFirst) saving.begin();
      else if (!isBack && ['pause', 'title', 'finale'].includes(name)) saving.moment();
    },
  });
  let isListening = false;
  function listen(on) {
    if (on !== isListening) handlers.listen(on);
    isListening = on;
  }
  const question = createQuestion(screens);
  const progress = createProgress(handlers.voyages);
  const loading = createLoading();
  const change = (key, value) => {
    handlers.change(key, value);
    refresh();
  };
  const news = () => saving.news;
  const title = createTitle({ choice, progress, screens, start, change, fullscreen: handlers.fullscreen, news });
  const pause = createPause({ progress, news, found: countFound });
  const voyages = createVoyages({ choice, progress, screens, ask: question.ask, start });
  const animals = createAnimals({ choice, screens, swimAs: handlers.swimAs, isPlaying: () => screens.cameFrom('pause') });
  const logbook = createLogbook({ screens, setCourse: handlers.setCourse && setCourse, resume });
  const saveTools = createSaveTools({ saving, screens, ask: question.ask, see: () => screens.open === 'settings' && turnTo('file') });
  const settings = createSettings({ handlers: { ...handlers, listen }, change, saveRow: saveTools.row });
  function turnTo(tab) {
    settings.turnTo(tab);
    refresh();
  }

  /** every button that sets you swimming ends in one of these three */
  function start(wish) {
    handlers.start({ ...choice, fresh: false, ...wish });
    saving.started();
  }
  function resume() {
    handlers.resume();
    saving.started();
  }
  function startOver() {
    handlers.restart();
    saving.started();
  }
  /** the logbook tells of the voyage that is loaded. On the title another one may be chosen, but the way to this place begins in its own */
  function setCourse(id) {
    Object.assign(choice, { voyage: state.voyage, seed: state.seed });
    handlers.setCourse(id);
  }
  function back() {
    if (screens.open === 'question') question.close();
    else if (screens.open === 'opening') handlers.skipTale();
    else if (!screens.back() && (screens.open === 'pause' || screens.open === 'finale')) resume();
  }
  /** what Escape, the B button and the back button of a phone do. The button at the top leaves the logbook at once, they go back to its list first */
  function stepBack() {
    if (screens.open !== 'logbook' || !logbook.goBack()) back();
  }
  /** a save file was loaded. What is on the screen follows at once, and so does the world behind it */
  function restored() {
    if (!['play', 'paused', 'finale'].includes(state.mode)) {
      Object.assign(choice, readChoice());
      const isLoaded = slotOf(choice.voyage, choice.seed) === slotOf(state.voyage, state.seed);
      if (isLoaded && choice.species !== state.species) handlers.swimAs(choice.species); // the animal behind the title
    }
    handlers.restored();
    screens.redraw();
  }
  function refresh() {
    document.body.classList.toggle('calm', prefs.calm);
    title.drawSound();
    if (['title', 'settings', 'pause'].includes(screens.open)) screens.redraw();
  }

  const actions = {
    resume,
    turnPage: handlers.turnPage,
    skipTale: handlers.skipTale,
    /** the autopilot takes over, or gives back the helm */
    other() {
      handlers.setAuto(!state.auto);
      resume();
    },
    restart: () => question.ask(texts.voyages[state.voyage].startOver, { yes: startOver, no: null }),
    leave: handlers.leave,
    reload: () => location.reload(),
  };
  for (const button of allOf('[data-do]')) button.onclick = () => actions[button.dataset.do]();
  for (const button of allOf('[data-show]')) button.onclick = () => screens.show(button.dataset.show);
  for (const button of allOf('[data-back]')) button.onclick = back;
  document.addEventListener('fullscreenchange', refresh);
  createFocus({ screens, back: stepBack });
  refresh();

  return {
    get open() {
      return screens.open;
    },
    get choice() {
      return { ...choice };
    },
    /** the volumes are on the screen, so there has to be something to hear */
    get isListening() {
      return isListening;
    },
    /** names: loading, title, voyages, animals, logbook, settings, credits, pause, finale, lost */
    show: screens.show,
    /** a page of the story before a voyage */
    tell(text, isLast) {
      if (screens.open !== 'opening') screens.show('opening');
      drawPage(text, isLast);
    },
    /** opens the settings with one of their tabs: controls, graphics, sound or file */
    showSettings(tab) {
      settings.turnTo(tab);
      screens.show('settings');
    },
    hide() {
      listen(false);
      screens.hide();
    },
    /** the same as Escape. false if there is nowhere to go back to */
    goBack() {
      if (['loading', 'title', 'lost'].includes(screens.open)) return false;
      stepBack();
      return true;
    },
    progress: loading.progress,
    refresh,
    /** the voyage that is loaded, for the logbook and for the count in the corner of the display */
    setVoyage(voyage, phenomena = []) {
      Object.assign(here, { voyage, phenomena });
      logbook.closeAll();
    },
  };
}
