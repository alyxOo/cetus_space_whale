// Real keys, mouse and buttons
export default async ({ page, game, run, shot, log }) => {
  const read = () =>
    game(() => {
      const { state, player, parts } = window.game;
      return {
        mode: state.mode,
        auto: state.auto,
        up: player.forward.dot(parts.flight.up),
        turned: player.turnedGoal,
        fast: parts.flight.want,
        voice: parts.rules.voice,
        open: window.game.menus.open,
      };
    });
  const check = (name, ok, value) => log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${value ?? ''}`);
  await shot('title');
  await page.keyboard.press('Tab');
  await page.locator('[data-start], #start').first().click();
  await page.waitForFunction(() => window.game.state.mode === 'play', null, { timeout: 60000 });
  await run(3);
  check('plays', (await read()).mode === 'play');
  /** straight and level again, so that up and down can be measured */
  const level = () =>
    game(() => {
      const { parts, player } = window.game;
      const { flight } = parts;
      flight.yaw = flight.lift = 0;
      const p = player.position;
      flight.put(p.clone(), p.clone().add({ x: 100, y: 0, z: 0 }));
    });
  const press = async (code, seconds) => {
    await level();
    await page.keyboard.down(code);
    await page.waitForTimeout(320); // a press only counts as held after a quarter of a second
    await run(seconds);
    const now = await read();
    await page.keyboard.up(code);
    await run(0.1);
    return now;
  };
  let now = await press('KeyW', 0.8);
  check('W dives', now.up < -0.3, now.up.toFixed(2));
  now = await press('KeyS', 0.8);
  check('S climbs', now.up > 0.3, now.up.toFixed(2));
  now = await press('ShiftLeft', 0.5);
  check('Shift is fast', now.fast > 90, now.fast.toFixed(0));
  now = await press('Space', 1);
  check('Space sings', now.voice === true);
  check('and stops', (await read()).voice === false);
  const before = await read();
  await page.keyboard.press('KeyE');
  await run(0.2);
  now = await read();
  check('E rolls right', now.turned - before.turned > 3, (now.turned - before.turned).toFixed(2));
  await page.keyboard.press('KeyQ');
  await run(0.2);
  check('Q rolls left', (await read()).turned - now.turned < -3);
  // everything at once
  for (const k of ['KeyD', 'ShiftLeft', 'Space', 'KeyE']) await page.keyboard.down(k);
  await page.waitForTimeout(320);
  await run(2);
  now = await read();
  check('all at once', now.voice && now.fast > 90 && now.turned > 0, JSON.stringify(now));
  for (const k of ['KeyD', 'ShiftLeft', 'Space', 'KeyE']) await page.keyboard.up(k);
  await page.keyboard.press('KeyT');
  await run(0.5);
  check('T starts the autopilot', (await read()).auto);
  await shot('auto');
  await page.keyboard.press('KeyT');
  await run(0.5);
  check('T stops it', !(await read()).auto);
  await page.keyboard.press('KeyP');
  await game(() => window.game.hold(false));
  await page.waitForTimeout(800);
  check('P pauses', (await read()).mode === 'paused', (await read()).open);
  await shot('pause');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  check('Escape goes on', (await read()).mode === 'play');
};
