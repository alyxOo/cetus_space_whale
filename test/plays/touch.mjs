// A finger on the picture and the autopilot that only steps aside: run with touch=1
export default async ({ page, game, run, shot, log }) => {
  const check = (name, ok, value) => log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${value ?? ''}`);
  const read = () =>
    game(() => {
      const { state, player, parts, input } = window.game;
      const { goal, busy } = parts.pointing;
      return {
        auto: state.auto,
        helm: state.helm,
        alone: state.alone,
        lead: input.lead,
        busy,
        kind: goal?.kind,
        name: goal?.name,
        far: goal ? goal.position.distanceTo(player.position) - goal.radius : null,
        badge: document.getElementById('badge').textContent,
        marker: document.getElementById('target').hidden ? null : document.getElementById('target').textContent.trim().replace(/\s+/g, ' '),
        picked: document.getElementById('target').classList.contains('picked'),
      };
    });
  /** where something stands on the screen, in pixels, or null */
  const onScreen = (what) =>
    game((what) => {
      const { parts, camera, player } = window.game;
      const lists = {
        world: parts.world.bodies.map((b) => ({ p: b.position, r: b.radius, id: b.id })),
        food: parts.swarms.list.filter((s) => s.left > 20).map((s) => ({ p: s.center, r: s.radius, id: 'food' })),
      };
      /** is a world in between? Nobody could mean what stands behind it */
      const isHidden = (p) => {
        const way = p.clone().sub(camera.position);
        const far = way.length();
        way.divideScalar(far);
        return parts.world.bodies.some((b) => {
          const middle = b.position.clone().sub(camera.position);
          const along = middle.dot(way);
          return along > 0 && along < far && middle.addScaledVector(way, -along).length() < b.radius;
        });
      };
      const seen = lists[what]
        .filter(({ p, id }) => id !== 'food' || !isHidden(p))
        .map(({ p, r, id }) => {
          const q = p.clone().project(camera);
          const front = p.clone().sub(camera.position).dot(player.forward) > 0;
          return {
            id,
            x: (q.x * 0.5 + 0.5) * innerWidth,
            y: (0.5 - q.y * 0.5) * innerHeight,
            front,
            far: p.distanceTo(player.position) - r,
            eye: p.distanceTo(camera.position),
          };
        })
        .filter((s) => s.front && s.x > 20 && s.x < innerWidth - 20 && s.y > 60 && s.y < innerHeight - 60)
        .sort((a, b) => a.far - b.far);
      return seen[0] ?? null;
    }, what);

  await page.locator('#start').tap();
  await page.waitForFunction(() => window.game.state.mode === 'play', null, { timeout: 60000 });
  await run(5);
  await shot('start');

  let target = await onScreen('world');
  if (target) {
    await page.touchscreen.tap(target.x + 30, target.y - 20);
    await run(0.2);
    let now = await read();
    check('a tap beside a world picks it', now.kind === 'world', JSON.stringify(now));
    await shot('picked');
    const before = now.far;
    await run(4);
    now = await read();
    check('it swims there', !now.busy || now.far < before - 50, `${before} -> ${now.far}`);
  } else check('a world is in the picture', false);

  // on toward the ground, until a swarm is close enough to mean it
  for (let i = 0; i < 15 && !(target?.id === 'food' && target.eye < 800); i++) {
    await run(0.7);
    target = await onScreen('food');
  }
  if (target?.id === 'food' && target.eye < 1000) {
    await page.touchscreen.tap(target.x, target.y);
    await run(0.2);
    check('a tap on food picks it', (await read()).kind === 'food', JSON.stringify(await read()));
  } else log('     no food in the picture right now');

  await page.touchscreen.tap(page.viewportSize().width * 0.5, page.viewportSize().height * 0.12);
  await run(0.1);
  await shot('sky');
  log('     after a tap at the sky: ' + JSON.stringify(await read()));

  // the autopilot steps aside and comes back by itself
  await game(() => window.game.setAuto(true));
  await run(3);
  check('the autopilot swims alone', (await read()).alone);
  await page.touchscreen.tap(page.viewportSize().width * 0.7, page.viewportSize().height * 0.4);
  await run(0.3);
  let now = await read();
  check('a tap takes the helm, the autopilot stays on', now.auto && now.helm && !now.alone, now.badge);
  await shot('helm');
  await run(3);
  check('still yours after 3 s', (await read()).helm || (await read()).busy);
  await run(14);
  now = await read();
  check('and then it goes on by itself', now.alone, JSON.stringify(now));
  await shot('alone');

  // the same with keys
  await page.keyboard.down('KeyA');
  await run(6);
  now = await read();
  check('keys hold the helm as long as they are down', now.auto && now.helm, JSON.stringify(now));
  await page.keyboard.up('KeyA');
  await run(3);
  check('it waits a moment', (await read()).helm);
  await run(1.5);
  check('and goes on', (await read()).alone);
  await page.keyboard.press('KeyT');
  await run(0.2);
  check('T really turns it off', !(await read()).auto);
};
