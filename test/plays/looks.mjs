// The first minute as a player sees it. options: species, voyage, touch
export default async ({ page, game, run, shot, log, options }) => {
  const { species = 'humpback', voyage = 'cetus' } = options;
  await shot('title');
  await game((s) => (window.game.logbook.animals[s] = 9), species);
  await game(
    async ({ species, voyage }) => {
      await window.game.start({ voyage, species, auto: false });
      window.game.hold(true);
    },
    { species, voyage },
  );
  await run(1.2);
  await shot('a-start');
  await run(4);
  await shot('b-ahead');
  // toward the first world, fast
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(50);
  await run(5);
  await shot('c-fast');
  await page.keyboard.up('ShiftLeft');
  const steer = (seconds, how) =>
    game(
      ({ seconds, how }) => {
        const { game } = window;
        const { parts } = game;
        const { flight, world, swarms } = parts;
        for (let t = 0; t < seconds; t += 1 / 30) {
          const p = game.player.position;
          let goal = parts.rules.target.position;
          const near = flight.altitude < flight.near.radius * 0.6;
          const swarm = swarms.nearest(p, 900);
          if (how === 'feed' && swarm) goal = swarm.center;
          const stick = flight.toward(p.clone().multiplyScalar(-1).add(goal).normalize());
          const old = Object.getOwnPropertyDescriptor(game.input, 'steer');
          Object.defineProperty(game.input, 'steer', { configurable: true, get: () => stick });
          Object.defineProperty(game.input, 'fast', { configurable: true, get: () => how === 'fast' && !near });
          Object.defineProperty(game.input, 'sing', { configurable: true, get: () => how === 'sing' });
          game.tick(1 / 30);
          Object.defineProperty(game.input, 'steer', old);
        }
        void world;
        return { altitude: flight.altitude, near: flight.near.name, song: game.state.song, mouth: parts.feeding.mouth };
      },
      { seconds, how },
    );
  log(JSON.stringify(await steer(14, 'fast')));
  await shot('d-near');
  for (let i = 0; i < 40; i++) {
    const now = await steer(0.35, 'feed');
    if (now.mouth === 'full' || now.mouth === 'open') {
      log('gulp', JSON.stringify(now));
      break;
    }
  }
  await steer(0.5, 'feed');
  await shot('e-gulp');
  log(JSON.stringify(await steer(1.6, 'feed')));
  await shot('f-strain');
  log(JSON.stringify(await steer(14, 'feed')));
  log(JSON.stringify(await steer(2.2, 'sing')));
  await shot('g-sing');
  log(JSON.stringify(await steer(6, 'sing')));
  await shot('h-awake');
};
