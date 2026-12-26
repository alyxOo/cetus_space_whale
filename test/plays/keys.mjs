// Real keys, mouse and buttons
export default async ({ page, game, run, shot, check, pastStory }) => {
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
  await shot('title');
  await page.keyboard.press('Tab');
  await page.locator('[data-start], #start').first().click();
  await pastStory(() => page.keyboard.press('Escape'));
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
  // the mouse looks around and marks places, but it never steers
  const camera = () =>
    game(() => {
      const { camera, player, parts } = window.game;
      const offset = camera.position.clone().sub(player.position);
      const far = offset.length() / player.spec.view;
      return { behind: -offset.normalize().dot(player.forward), far, isYours: parts.view.isYours, turned: parts.flight.yaw };
    });
  /** a world that can be seen, and where it stands in the picture, in pixels */
  const visible = () =>
    game(() => {
      const { camera, parts } = window.game;
      for (const body of parts.world.bodies) {
        const at = body.position.clone().project(camera);
        const [x, y] = [(at.x * 0.5 + 0.5) * innerWidth, (0.5 - at.y * 0.5) * innerHeight];
        const isFree = at.z < 1 && x > 200 && x < innerWidth - 200 && y > 100 && y < innerHeight - 160;
        if (isFree && parts.pointing.look(x / innerWidth, y / innerHeight)?.thing === body) return { x, y, id: body.id, name: body.name };
      }
      return null;
    });
  const drag = async (x, y) => {
    await page.mouse.move(500, 300);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(500 + (x * i) / 10, 300 + (y * i) / 10);
      await run(1 / 30);
    }
    await page.mouse.up();
    await run(0.3);
  };
  await level();
  await run(3);
  await drag(380, 0);
  let view = await camera();
  check('dragging turns the camera', view.behind < 0.2 && Math.abs(view.turned) < 0.05, JSON.stringify(view));
  await shot('turned');
  await page.keyboard.down('KeyD');
  await run(6);
  await page.keyboard.up('KeyD');
  await run(1.5);
  view = await camera();
  check('steering brings it back', view.behind > 0.8, JSON.stringify(view));
  const usual = view.far;
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(60);
  await run(1);
  view = await camera();
  check('the wheel moves it away', view.far > usual * 1.6, `${usual.toFixed(1)} to ${view.far.toFixed(1)}`);
  await page.keyboard.press('KeyC');
  await run(3);
  view = await camera();
  check('C puts it back', Math.abs(view.far - usual) < usual * 0.25, view.far.toFixed(1));

  await page.keyboard.press('KeyT');
  await run(0.5);
  check('T starts the autopilot', (await read()).auto);
  await run(6);
  await drag(-200, -60);
  view = await camera();
  check('on autopilot the camera is yours', view.isYours, JSON.stringify(view));
  await run(4);
  await shot('auto');
  let world = null;
  for (let i = 0; !world && i < 12; i++) {
    await drag(260, 0);
    world = await visible();
  }
  await page.mouse.move(world.x, world.y);
  await run(0.1);
  await shot('hover');
  check('the name shows under the mouse', (await page.textContent('#hover')) === world.name, world.name);
  await page.mouse.click(world.x, world.y);
  await run(0.5);
  // to the very place that was meant the helm leads the way, and to a world as a whole the autopilot
  const goal = await game(() => (window.game.parts.pointing.goal ?? window.game.parts.pilot.goal)?.thing.id);
  check('a click sends the autopilot there', goal === world.id, `${goal} ${world.id}`);
  check('with a sign', (await page.locator('#target.picked b').textContent()) === world.name);
  await shot('marked');
  await page.keyboard.press('KeyC');
  await run(2);
  check('C gives the camera back to the film', !(await camera()).isYours);
  await page.keyboard.press('KeyT');
  await run(0.5);
  check('T stops it', !(await read()).auto);
  await page.keyboard.press('KeyP');
  await game(() => window.game.hold(false));
  /** its clock runs by itself from here on, and on a busy machine the next frame may take a second */
  const becomes = (mode) =>
    page
      .waitForFunction((wanted) => window.game.state.mode === wanted, mode, { timeout: 60000 })
      .then(
        () => true,
        () => false,
      );
  check('P pauses', await becomes('paused'), (await read()).open);
  await page.waitForTimeout(800); // until the page has faded in
  await shot('pause');
  await page.keyboard.press('Escape');
  check('Escape goes on', await becomes('play'));
};
