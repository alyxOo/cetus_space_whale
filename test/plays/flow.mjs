// Everything between the title and the finale: menus, another animal, another voyage, starting over, going back, the finale
export default async ({ page, game, run, shot, log }) => {
  const mode = () =>
    game(
      () =>
        `${window.game.state.mode} ${window.game.state.voyage} ${window.game.state.species} open:${window.game.menus.open} awake ${window.game.state.awake.size}`,
    );
  const wait = (test) => page.waitForFunction(test, null, { timeout: 200000 });
  await shot('1-title');
  await page.getByText('Animal', { exact: true }).first().click();
  await page.waitForTimeout(500);
  await shot('2-animals');
  await page.keyboard.press('Escape');
  await page.getByText('Voyage', { exact: true }).first().click();
  await page.waitForTimeout(500);
  await shot('3-voyages');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  log('1', await mode());
  await page.locator('#start').click();
  await wait(() => window.game.state.mode === 'play');
  log('2', await mode());
  await run(5);
  await shot('4-play');
  // wake three worlds by hand, become an orca, talk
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
  log('3', await mode());
  await page.getByText('Swim as another animal').click();
  await page.waitForTimeout(500);
  await shot('6-pause-animals');
  await game(() => window.game.menus.show('pause'));
  await page.getByText('Logbook').last().click();
  await page.waitForTimeout(500);
  await shot('7-logbook');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  log('4', await mode());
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
  log('5', await mode());
  await run(8);
  await shot('9-finale');
  log('6', await mode());
  await game(() => window.game.menus.open === 'finale' && document.querySelector('#finale button, [data-screen="finale"] button')?.click());
  await page.waitForTimeout(500);
  await run(3);
  log('7', await mode());
  await shot('10-on');
  // another voyage
  await game(async () => {
    window.game.hold(false);
    await window.game.start({ voyage: 'endless', seed: 4711, species: 'orca', auto: true });
    window.game.hold(true);
  });
  await run(25);
  log('8', await mode());
  await shot('11-endless');
  await game(() => {
    window.game.hold(false);
    window.game.leave();
  });
  await page.waitForTimeout(700);
  log('9', await mode());
  await game(() => window.game.hold(true));
  await run(1);
  await shot('12-title-endless');
  // start over
  await game(async () => {
    window.game.hold(false);
    await window.game.start({ voyage: 'cetus', seed: 1, species: 'orca', auto: false, fresh: true });
    window.game.hold(true);
  });
  log('10', await mode());
  const info = await game(() => ({ ...window.game.renderer.info.memory, programs: window.game.renderer.info.programs.length }));
  log('left in memory', JSON.stringify(info));
};
