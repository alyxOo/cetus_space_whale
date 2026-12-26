// Every page of the menus over the real game: on the title and in a pause. The picture moves aside for the panel, the animal stays in sight, and it all comes back.
// options: touch=1. Give the size of a phone to see it there
export default async ({ page, game, run, shot, check, options }) => {
  /** the panel and the picture come to rest. The game stands still meanwhile, unless another animal has to find its place */
  const settle = async (seconds = 0) => {
    await game((seconds) => {
      const { room, tick } = window.game;
      for (let i = 0; i < 80; i++) room.step(0.05);
      for (let t = 0; t < seconds; t += 1 / 30) tick(1 / 30);
    }, seconds);
    await page.waitForTimeout(700);
  };
  const press = async (selector) => {
    await game((button) => /** @type {HTMLElement} */ (document.querySelector(button)).click(), selector);
    await settle();
  };
  /** where the animal is in the picture, from -1 to 1, and whether a page of the menus lies over it */
  const animal = () =>
    game(() => {
      const { player, camera } = window.game;
      camera.updateMatrixWorld();
      const { x, y } = player.position.clone().project(camera);
      const [left, top] = [((x + 1) / 2) * innerWidth, ((1 - y) / 2) * innerHeight];
      const edge = document.getElementById('panelEdge').getBoundingClientRect();
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)), isFree: edge.top > 0 ? top < edge.top : left > edge.left };
    });
  const name = options.touch ? 'touch-' : '';

  await shot(name + '01-title');
  await press('#pickAnimal');
  await shot(name + '02-animals');
  await press('#animals [data-back]');
  await press('#pickVoyage');
  await shot(name + '03-voyages');
  await press('#voyages [data-back]');
  await press('#title [data-show="credits"]');
  await shot(name + '04-credits');
  await press('#credits [data-back]');

  await game(async () => {
    window.game.hold(false);
    for (const [species, calls] of Object.entries({ orca: 9, dolphin: 2, manta: 1, spermwhale: 9 }))
      window.game.logbook.animals[species] = calls;
    await window.game.start({ auto: false });
    window.game.hold(true);
  });
  await run(4);
  await game(() => {
    const { rules, world } = window.game.parts;
    for (const id of ['diphda', 'tauCeti', 'etaCeti']) rules.wakeUp(world.bodies.find((body) => body.id === id));
  });
  await run(12);
  const before = await animal();
  await game(() => window.game.hold(false));
  await page.keyboard.press('p');
  await game(() => window.game.hold(true));
  await settle();
  check('the game is paused', (await game(() => window.game.menus.open)) === 'pause');
  await shot(name + '05-pause');
  const beside = await animal();
  check('the animal is beside the panel', beside.isFree, { before, beside });

  await press('#pause [data-show="animals"]');
  await shot(name + '06-animals');
  await press('#animalList [data-id="orca"]');
  await settle(1.6);
  await shot(name + '07-orca');
  check('another animal in the middle of a pause', (await game(() => window.game.player.species ?? window.game.state.species)) === 'orca');
  check('it is beside the panel too', (await animal()).isFree, await animal());
  await press('#animalList [data-id="orca"]');
  check('one more press leads back', (await game(() => window.game.menus.open)) === 'pause');

  await press('#pause [data-show="logbook"]');
  await shot(name + '08-logbook');
  await press('#entries [data-id="diphda"]');
  await shot(name + '09-entry');
  await press('#logbookTabs [data-tab="animals"]');
  await press('#entries [data-id="orca"]');
  await shot(name + '10-animal');
  await press('#logbook [data-back]');

  await press('#pause [data-show="settings"]');
  for (const tab of ['controls', 'graphics', 'sound', 'file']) {
    await press(`#settingsTabs [data-tab="${tab}"]`);
    await shot(`${name}11-${tab}`);
  }
  await press('#settings [data-back]');
  await press('#pause [data-do="restart"]');
  await shot(name + '12-question');
  await press('#question [data-answer="no"]');
  await press('#pause [data-do="resume"]');
  const after = await animal();
  check('the picture is back where it was', Math.abs(after.x - before.x) < 0.25 && Math.abs(after.y - before.y) < 0.35, { before, after });
  await run(1);
  await shot(name + '13-goes-on');
};
