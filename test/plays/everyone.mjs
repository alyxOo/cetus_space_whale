// Every species swims by itself for a while in one voyage, without pictures except one each. options: voyage, seed, seconds
export default async ({ game, run, shot, check, log, options }) => {
  const { voyage = 'cetus', seed = 5, seconds = 70 } = options;
  const all = ['humpback', 'bluewhale', 'spermwhale', 'orca', 'dolphin', 'narwhal', 'whaleshark', 'hammerhead', 'manta'];
  await game(
    ({ all }) => {
      const { hud, logbook, state } = window.game;
      for (const s of all) logbook.animals[s] = 9;
      window.news = [];
      for (const name of ['say', 'arrive']) {
        const old = hud[name];
        hud[name] = (...args) => (
          window.news.push(state.seconds.toFixed(0) + ' s ' + args.filter((x) => typeof x === 'string').join(' | ')),
          old(...args)
        );
      }
    },
    { all },
  );
  await game(
    async ({ voyage, seed }) => {
      await window.game.start({ voyage, seed: Number(seed), species: 'humpback', auto: true });
      window.game.hold(true);
    },
    { voyage, seed },
  );
  for (const species of all) {
    await game((s) => {
      window.game.swimAs(s);
      window.news.length = 0;
    }, species);
    const before = await game(() => ({ krill: window.game.state.krill, awake: window.game.state.awake.size }));
    const mouth = {};
    let turned = 0;
    let bad = 0;
    for (let t = 0; t < seconds; t += 2) {
      await run(2);
      const now = await game(() => {
        const { parts, player } = window.game;
        const { calf } = parts.life;
        return {
          mouth: parts.feeding.mouth,
          turned: player.turnedGoal,
          finite: [...player.position.toArray(), ...player.heading.toArray()].every(Number.isFinite),
          calf: calf ? calf.position.distanceTo(player.position) / player.length : null,
          voice: parts.rules.voice,
        };
      });
      mouth[now.mouth] = (mouth[now.mouth] ?? 0) + 1;
      if (now.voice) mouth.singing = (mouth.singing ?? 0) + 1;
      turned = Math.max(turned, Math.abs(now.turned));
      if (!now.finite) bad++;
      if (now.calf !== null) (mouth.calf ??= []).push(+now.calf.toFixed(2));
    }
    const after = await game(() => ({
      krill: window.game.state.krill,
      awake: window.game.state.awake.size,
      visited: window.game.state.visited.size,
      near: window.game.parts.flight.near.name,
      news: window.news.slice(0, 12),
    }));
    const { calf, ...rest } = mouth;
    log(
      `${species}: eaten ${after.krill - before.krill}, woke ${after.awake - before.awake}, near ${after.near}, mouth ${JSON.stringify(rest)}, turned ${turned.toFixed(1)}`,
    );
    check(`${species} is somewhere, with its nose in some direction`, !bad, `${bad} times not`);
    if (calf) log(`    calf, mother lengths away: median ${calf.sort((a, b) => a - b)[calf.length >> 1]}, most ${calf.at(-1)}`);
    log('    ' + after.news.join('\n    '));
    await shot(`${voyage}-${species}`, { bare: true });
  }
};
