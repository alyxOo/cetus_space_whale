// Lets the autopilot swim and takes a picture now and then. options: voyage, seed, species, minutes, every (seconds between pictures)
export default async ({ game, run, shot, log, options }) => {
  const { voyage = 'cetus', species = 'humpback', minutes = 4, every = 20, seed = 7, shots = 12 } = options;
  await game(() => {
    const { hud } = window.game;
    const since = () => window.game.state.seconds.toFixed(0) + ' s';
    for (const name of ['say', 'arrive']) {
      const old = hud[name];
      hud[name] = (...args) => {
        console.log(since(), name + ':', args.filter((x) => typeof x === 'string').join(' | '));
        return old(...args);
      };
    }
  });
  await shot('title');
  await game(
    async ({ voyage, species, seed }) => {
      const { logbook } = await Promise.resolve(window.game);
      void logbook;
      localStorage.setItem('cetus2-logbook', JSON.stringify({ animals: { [species]: 9 } }));
      await window.game.start({ voyage, seed: Number(seed), species, auto: true });
      window.game.hold(true);
    },
    { voyage, species, seed },
  );
  const worst = [];
  let taken = 0;
  for (let t = 0; t < minutes * 60; t += Number(every)) {
    const began = Date.now();
    await run(Number(every));
    worst.push((Date.now() - began) / (Number(every) * 30));
    const now = await game(() => {
      const { state, parts, player } = window.game;
      const { flight, pilot } = parts;
      return {
        mode: state.mode,
        seconds: state.seconds,
        song: state.song,
        awake: [...state.awake],
        visited: state.visited.size,
        krill: state.krill,
        goal: pilot.goal && `${pilot.goal.kind} ${pilot.goal.thing.name ?? pilot.goal.thing.species}`,
        speed: flight.speed,
        near: flight.near?.name,
        altitude: flight.altitude,
        bad: [...player.position.toArray(), ...player.heading.toArray()].some((v) => !Number.isFinite(v)),
      };
    });
    log(
      `${now.seconds.toFixed(0).padStart(4)} s ${now.mode} speed ${now.speed.toFixed(0)} near ${now.near} at ${now.altitude.toFixed(0)}, song ${now.song.toFixed(0)}, krill ${now.krill}, awake ${now.awake.length}, visited ${now.visited}, goal ${now.goal}${now.bad ? ' NOT A NUMBER' : ''}`,
    );
    if (now.bad) throw new Error('not a number');
    if (taken < shots) await shot(String(++taken).padStart(2, '0'));
  }
  log('ms per step', (worst.reduce((a, b) => a + b) / worst.length).toFixed(2), 'most', Math.max(...worst).toFixed(2));
};
