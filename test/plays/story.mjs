// The story: the pages before a new voyage, a world that wakes and remembers, its page in the logbook, and the ending.
// options: voyage=cetus|solar|endless, seed=7, auto=1 lets the pages turn by themselves, only=opening|waking|book|ending
export default async ({ page, game, run, shot, check, complete, options }) => {
  const { voyage = 'cetus', seed = '7', auto = '', only = '' } = options;
  const wants = (part) => !only || only === part;
  const mode = () => game(() => window.game.state.mode);
  const words = () => page.textContent('#openingText');
  await complete();
  await game(
    async ([voyage, seed, auto]) => {
      window.game.hold(false);
      await window.game.start({ voyage, seed: Number(seed), species: 'humpback', auto: !!auto, tells: true });
      window.game.hold(true);
    },
    [voyage, seed, auto],
  );
  check('a new voyage begins with its story', (await mode()) === 'opening', await mode());
  if (wants('opening')) {
    for (let i = 1; (await mode()) === 'opening' && i < 9; i++) {
      const text = await words();
      await run(1.5);
      if (i === 1) await shot(`${voyage}-page1-early`);
      await run(5);
      await page.waitForTimeout(300);
      await shot(`${voyage}-page${i}`);
      if (auto) await run(6);
      else await game(() => /** @type {HTMLElement} */ (document.querySelector('[data-do="turnPage"]')).click());
      check(`page ${i} is followed by something else`, (await mode()) === 'play' || (await words()) !== text, text);
    }
    await run(2);
    await shot(`${voyage}-dives`);
  } else await game(() => /** @type {HTMLElement} */ (document.querySelector('[data-do="skipTale"]')).click());
  check('then you swim', (await mode()) === 'play', await mode());
  await run(4);
  await shot(`${voyage}-swims`);

  if (wants('waking') && voyage !== 'solar') {
    await game(() => {
      const { rules, world } = window.game.parts;
      rules.wakeUp(world.bodies.find((body) => body.id === world.voyage.main[0]));
    });
    await run(3);
    await page.waitForTimeout(900);
    await shot(`${voyage}-wakes`);
    await run(6);
    await page.waitForTimeout(500);
    await shot(`${voyage}-remembers`);
  }
  if (wants('book')) {
    await game(() => {
      window.game.hold(false);
      window.game.menus.show('pause');
      window.game.menus.show('logbook');
      window.game.hold(true);
    });
    await game(() => /** @type {HTMLElement} */ (document.querySelector('#logbookTabs [data-tab="story"]')).click());
    await page.waitForTimeout(500);
    await shot(`${voyage}-book`);
    for (const id of ['opening', await game(() => window.game.parts.world.voyage.main[0]), 'ending']) {
      const line = page.locator(`#entries [data-id="${id}"]`);
      if (!(await line.count())) continue;
      await line.click();
      await page.waitForTimeout(300);
      await shot(`${voyage}-book-${id}`);
      const back = page.locator('#entry .to-list');
      if (await back.isVisible()) await back.click();
    }
    await game(() => window.game.menus.hide());
  }
  if (wants('ending')) {
    await game(() => {
      const { rules, world } = window.game.parts;
      for (const id of world.voyage.main) {
        const body = world.bodies.find((x) => x.id === id);
        if (!body.awake) rules.wakeUp(body);
        window.game.state.visited.add(id);
      }
      if (world.voyage.id === 'solar') rules.restore();
    });
    await run(17);
    for (const seconds of [4, 5, 6]) {
      await run(seconds);
      await page.waitForTimeout(400);
      await shot(`${voyage}-ends-${seconds}`);
    }
  }
};
