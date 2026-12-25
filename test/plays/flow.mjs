// Everything between the title and the finale: menus, another animal, another voyage, starting over, going back, the finale
export default async ({ page, game, run, shot, check, complete, log }) => {
  /** Is the game where it should be? wanted: the mode, the voyage, the animal, what is open and how many worlds are awake */
  const expect = async (what, wanted) => {
    const now = await game(() => {
      const { state, menus } = window.game;
      return `${state.mode} ${state.voyage} ${state.species}, open: ${menus.open}, ${state.awake.size} worlds awake`;
    });
    check(what, now.startsWith(wanted), now);
  };
  const open = async (name) => check(`${name} opens`, (await game(() => window.game.menus.open)) === name);
  const wait = (test) => page.waitForFunction(test, null, { timeout: 200000 });
  await shot('1-title');
  await page.getByText('Animal', { exact: true }).first().click();
  await page.waitForTimeout(500);
  await open('animals');
  await shot('2-animals');
  await page.keyboard.press('Escape');
  await page.getByText('Voyage', { exact: true }).first().click();
  await page.waitForTimeout(500);
  await open('voyages');
  await shot('3-voyages');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await expect('back on the title', 'title cetus humpback, open: title, 0 worlds awake');
  await page.locator('#start').click();
  await wait(() => window.game.state.mode === 'play');
  await expect('the voyage begins', 'play cetus humpback, open: null, 0 worlds awake');
  await run(5);
  await shot('4-play');
  // wake two worlds by hand, look into the menus and become an orca
  await game(() => {
    const { parts, logbook } = window.game;
    logbook.animals.orca = 9;
    for (const id of ['diphda', 'tauCeti']) parts.rules.wakeUp(parts.world.bodies.find((b) => b.id === id));
  });
  await run(3);
  await shot('5-awake');
  await page.keyboard.press('p');
  await game(() => window.game.hold(false));
  await page.waitForTimeout(700);
  await expect('two worlds are awake in the pause', 'paused cetus humpback, open: pause, 2 worlds awake');
  await page.getByText('Swim as another animal').click();
  await page.waitForTimeout(500);
  await open('animals');
  await shot('6-pause-animals');
  await game(() => window.game.menus.show('pause'));
  await page.getByText('Logbook').last().click();
  await page.waitForTimeout(500);
  await open('logbook');
  await shot('7-logbook');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  await expect('Escape leads out of the logbook and out of the pause', 'play cetus humpback, open: null, 2 worlds awake');
  await game(() => window.game.swimAs('orca'));
  await run(4);
  await shot('8-orca');
  // the finale
  await game(() => {
    const { parts } = window.game;
    for (const id of parts.world.voyage.main) {
      const b = parts.world.bodies.find((x) => x.id === id);
      if (!b.awake) parts.rules.wakeUp(b);
    }
  });
  await run(12);
  await expect('the finale begins with the last world', 'finale cetus orca, open: null, 6 worlds awake');
  await run(8);
  await shot('9-finale');
  await expect('and ends with a page', 'finale cetus orca, open: finale, 6 worlds awake');
  await game(() => window.game.menus.open === 'finale' && document.querySelector('#finale button, [data-screen="finale"] button')?.click());
  await page.waitForTimeout(500);
  await run(3);
  await expect('after it you swim on', 'play cetus orca, open: null, 6 worlds awake');
  await shot('10-on');
  // another voyage
  await game(async () => {
    window.game.hold(false);
    await window.game.start({ voyage: 'endless', seed: 4711, species: 'orca', auto: true });
    window.game.hold(true);
  });
  await run(25);
  await expect('another voyage', 'play endless orca, open: null');
  await complete(); // or a slow machine paints worlds while it should take a picture
  await shot('11-endless');
  await game(() => {
    window.game.hold(false);
    window.game.leave();
  });
  await page.waitForTimeout(700);
  await expect('leaving it', 'title endless orca, open: title');
  await game(() => window.game.hold(true));
  await run(1);
  await shot('12-title-endless');
  // start over
  await game(async () => {
    window.game.hold(false);
    await window.game.start({ voyage: 'cetus', seed: 1, species: 'orca', auto: false, fresh: true });
    window.game.hold(true);
  });
  await expect('starting over', 'play cetus orca, open: null, 0 worlds awake');
  const info = await game(() => ({ ...window.game.renderer.info.memory, programs: window.game.renderer.info.programs.length }));
  log('left in memory', JSON.stringify(info));
};
