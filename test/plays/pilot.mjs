// What the autopilot does and why, without pictures. options: voyage, seed, species, minutes
export default async ({ game, log, complete, options }) => {
  const { voyage = 'cetus', species = 'humpback', seed = 7, minutes = 8 } = options;
  await complete();
  await game(
    async ({ voyage, species, seed }) => {
      const { game } = window;
      Object.assign(game.logbook, { worlds: {}, animals: { [species]: 9 }, phenomena: {} });
      game.hold(false);
      await game.start({ voyage, seed: Number(seed), species, auto: true });
      game.hold(true);
      await game.complete;
      const { pilot, life, flight } = game.parts;
      const at = () => game.state.seconds.toFixed(0).padStart(4) + ' s ';
      const nameOf = (goal) => `${goal.kind} ${goal.thing.name ?? goal.thing.species}`;
      let before = null;
      let left = 0;
      const tick = game.tick;
      game.watch = (dt) => {
        tick(dt);
        const { goal } = pilot;
        if (goal !== before) {
          if (before)
            console.log(
              at() +
                `   after ${left.toFixed(0)} s, ${Math.round(before.thing.position.distanceTo(game.player.position))} away, ${before.calls ?? 0} calls`,
            );
          console.log(
            at() + nameOf(goal),
            'is',
            Math.round(goal.thing.position.distanceTo(game.player.position)),
            'away, song',
            Math.round(game.state.song),
            'height',
            Math.round(flight.altitude),
          );
          before = goal;
          left = 0;
        }
        left += dt;
      };
      life.on('answer', ({ animal }) =>
        console.log(at() + '   answer from', animal.species, Math.round(animal.position.distanceTo(game.player.position)), 'away'),
      );
      life.on('join', ({ group }) => console.log(at() + '   joined by', group.species));
      for (const name of ['say', 'arrive']) {
        const old = game.hud[name];
        game.hud[name] = (...args) => {
          console.log(at() + '   ' + name + ': ' + args.filter((x) => typeof x === 'string').join(' | '));
          return old(...args);
        };
      }
    },
    { voyage, species, seed },
  );
  for (let t = 0; t < minutes * 60; t += 20)
    await game(() => {
      for (let i = 0; i < 20 * 30; i++) window.game.watch(1 / 30);
    });
  const end = await game(() => ({
    awake: [...window.game.state.awake],
    visited: window.game.state.visited.size,
    animals: window.game.logbook.animals,
    phenomena: Object.keys(window.game.logbook.phenomena),
    krill: window.game.state.krill,
  }));
  log(JSON.stringify(end));
};
