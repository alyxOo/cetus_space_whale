// the finale from its first second, and the logbook with its chart
export default async ({ page, game, run, shot, complete }) => {
  await complete();
  await game(async () => {
    window.game.hold(false);
    await window.game.start({ voyage: 'cetus', species: 'humpback', auto: false });
    window.game.hold(true);
  });
  await run(1);
  await game(() => {
    const { parts } = window.game;
    for (const id of parts.world.voyage.main) {
      const body = parts.world.bodies.find((x) => x.id === id);
      if (!body.awake) parts.rules.wakeUp(body);
    }
  });
  await run(10);
  for (const [i, seconds] of [2, 4, 4, 7].entries()) {
    await run(seconds);
    await page.waitForTimeout(400);
    await shot(`${page.viewportSize().width}-${i}`);
  }
  await game(() => document.querySelector('#finale button')?.click());
  await page.waitForTimeout(300);
  await run(6);
  await shot(`${page.viewportSize().width}-on`);
};
