// The player looks away: a tab that is hidden, a screen that goes dark, a voyage that begins behind your back, and a picture that is lost
export default async ({ page, game, run, log }) => {
  const check = (name, ok, value) => log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${value === undefined ? '' : JSON.stringify(value)}`);
  const wait = (ms) => page.waitForTimeout(ms);
  const mode = () => game(() => window.game.state.mode);
  const open = () => game(() => window.game.menus.open);
  await game(() => {
    window.locks = { asked: 0, held: 0 };
    const request = async () => {
      window.locks.asked++;
      window.locks.held++;
      return { release: async () => window.locks.held-- };
    };
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    window.hide = (on) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  const locks = () => game(() => ({ ...window.locks }));

  await game(() => window.game.start({ auto: true }));
  await wait(1500);
  check('the autopilot keeps the screen on', (await locks()).held === 1, await locks());
  await game(() => window.hide(true));
  await wait(800);
  check('a hidden tab pauses and lets go of the screen', (await locks()).held === 0 && (await mode()) === 'paused', await locks());
  await game(() => window.hide(false));
  await game(() => document.querySelector('#pause [data-do="resume"]').click());
  await wait(1500);
  check('going on asks for it again', (await locks()).held === 1, await locks());
  await game(() => window.game.leave());
  await wait(1500);
  check('on the title it may go dark', (await locks()).held === 0, await locks());

  // everything is built anew when the detail changes, and the way back stays the same
  await game(() => {
    for (const name of ['title', 'settings', 'graphics']) window.game.menus.show(name);
    const levels = [...document.querySelectorAll('#graphicsRows [data-id^="detail"]')];
    levels.find((button) => button.getAttribute('aria-checked') !== 'true').click();
  });
  await page.waitForFunction(() => window.game.menus.open === 'graphics' && window.game.parts, null, { timeout: 400000, polling: 300 });
  await page.keyboard.press('Escape');
  check('from the graphics back to the settings', (await open()) === 'settings');
  await page.keyboard.press('Escape');
  check('and to the title', (await open()) === 'title');

  const began = game(() => window.game.start({ voyage: 'endless', seed: 4711, auto: false }));
  await wait(300);
  await game(() => window.hide(true));
  await began;
  check('a voyage begins while the tab is hidden', (await mode()) === 'play');
  await game(() => window.hide(false));
  await wait(1500);
  check('and has its sound', await game(() => window.game.audio.running));

  // the last world was woken at an earlier visit, and the page was closed before the finale
  await game(() => {
    const { state, parts } = window.game;
    for (const id of parts.world.voyage.main) state.awake.add(id) && state.visited.add(id);
    parts.rules.restore();
  });
  await run(14);
  check('the finale comes all the same', (await mode()) === 'finale' && (await game(() => window.game.state.finished)));
  await run(9);
  await game(() => {
    window.game.hold(false);
    document.querySelector('#finale [data-do="resume"]').click();
  });
  await wait(600);

  await game(() => window.game.renderer.getContext().getExtension('WEBGL_lose_context').loseContext());
  await wait(800);
  await game(() => window.hide(true));
  await game(() => window.hide(false));
  await page.keyboard.press('p');
  await wait(300);
  check('nothing covers the words about a lost picture', (await open()) === 'lost', await open());
};
