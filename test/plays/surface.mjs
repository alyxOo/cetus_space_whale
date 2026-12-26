// What an animal does with a world, seen as you see it when you steer: into a sea and out of it, over the ground, through ice, up with a geyser, through a loop of
// fire on a star.
// options: voyage, at (the id of a world), do=dive,leap,rub,ram,ride,ring,hoop,sing,look (one after the other), me (the species), side (degrees away from the point below
// the sun, 130 is night), high (degrees above its equator), every (seconds between two pictures), auto=1 (the camera of the autopilot)
export default async ({ game, shot, check, log, options }) => {
  const { voyage = 'cetus', at = 'diphda', me = 'humpback', side = 40, high = 8, every = 1.5, auto } = options;
  await game(
    async ({ voyage, at, me }) => {
      const { game } = window;
      game.logbook.animals[me] = 9;
      game.state.awake.add(at);
      await game.start({ voyage, seed: 1, species: me, auto: false });
      game.hold(true);
      game.state.awake.add(at);
      await game.complete;
    },
    { voyage, at, me },
  );
  /** low over the ground, with the detail of the world painted */
  const start = () =>
    game(
      async ({ at, side, high }) => {
        const { game } = window;
        const { world, flight, view } = game.parts;
        const body = world.bodies.find(({ id }) => id === at);
        if (!body) return null;
        Object.assign(body, { wake: 1, awake: true });
        const { sin, cos, PI } = Math;
        const day = world.sun.position.clone().sub(body.position).setY(0).normalize();
        const up = day.applyAxisAngle(game.player.up.clone().set(0, 1, 0), (side * PI) / 180);
        up.multiplyScalar(cos((high * PI) / 180)).y = sin((high * PI) / 180);
        const { view: size } = game.player.spec;
        const spot = up.clone().multiplyScalar(body.radius).add(body.position);
        spot.addScaledVector(up, body.ground(spot) + 26 + 34 * size);
        const ahead = up.clone().cross({ x: 0, y: 1, z: 0 }).normalize();
        flight.put(spot, spot.clone().addScaledVector(ahead, 100));
        view.jump();
        for (let i = 0; i < 40; i++) game.tick(1 / 30);
        await world.sharpen?.(game.player.position);
        for (let i = 0; i < 20; i++) {
          game.tick(1 / 30);
          await new Promise((go) => setTimeout(go, 20)); // the heights around the eye are read back meanwhile
        }
        return { name: body.name, deep: Math.round(body.deep), vents: world.vents.list.length };
      },
      { at, side: Number(side), high: Number(high) },
    );
  /** beside one of its geysers, volcanoes or whirls. Tells how many units high it throws somebody, or null if there is none */
  const goToVent = () =>
    game(() => {
      const { game } = window;
      const { world, flight, view } = game.parts;
      const [vent] = world.vents.list;
      if (!vent) return null;
      const aside = vent.up.clone().cross({ x: 0, y: 1, z: 0 }).normalize();
      const { view: size } = game.player.spec;
      const spot = vent.place.clone().addScaledVector(aside, vent.wide + 90 * size);
      spot.addScaledVector(vent.up, 30 + 14 * size);
      flight.put(spot, vent.place.clone().addScaledVector(vent.up, 20));
      view.jump();
      for (let i = 0; i < 30; i++) game.tick(1 / 30);
      return vent.high;
    });
  /** before a loop of fire, half a radius away and a little to the side. Tells how high above the ground, in units, or null if there is none */
  const goToLoop = () =>
    game(() => {
      const { game } = window;
      const { flight, view } = game.parts;
      const { near } = flight;
      const loop = near.loops?.list.find(near.loops.isWhole);
      if (!loop) return null;
      const { position } = near;
      const out = loop.place.clone().sub(position).normalize();
      const through = near.loops.through(loop, out.clone());
      const spot = loop.place.clone().addScaledVector(through, near.radius * 0.5);
      spot.addScaledVector(out.clone().cross(through), near.radius * 0.12).sub(position);
      spot.setLength(near.radius * 1.09).add(position);
      flight.put(spot, loop.place);
      view.jump();
      for (let i = 0; i < 30; i++) game.tick(1 / 30);
      return flight.altitude;
    });
  const found = await start();
  check(`${at} is in this voyage`, !!found, found ?? 'nobody knows it');
  if (!found) return;
  await shot(`${at}-${me}-start`);
  for (const name of (options.do ?? 'dive').split(',')) {
    const isGame = !['sing', 'look'].includes(name); // these are only swimming along, with and without a song
    const high = name === 'ride' && (await goToVent());
    if (name === 'ride') check('it has something to ride on', high !== null, high);
    const low = name === 'hoop' && (await goToLoop());
    if (name === 'hoop') check('it has a loop to swim through', low !== null, low);
    const hasBegun = await game(
      ({ name, auto, isGame }) => {
        const { game } = window;
        if (auto) game.setAuto(true);
        return !isGame || game.parts.pilot.play(name);
      },
      { name, auto, isGame },
    );
    check(`it can ${name} there`, hasBegun);
    const seen = [];
    for (let i = 1; hasBegun && i < (isGame ? 40 : 6); i++) {
      const now = await game(
        ({ seconds, auto, name, isGame }) => {
          const { game } = window;
          const { flight, pilot } = game.parts;
          const { input, player } = game;
          for (let t = 0; t < seconds; t += 1 / 30) {
            if (auto) {
              game.tick(1 / 30);
              continue;
            }
            const stick = isGame
              ? pilot.step(1 / 30)
              : { ...game.parts.ways.along(flight.near, 22 * player.spec.view + 8), sing: name === 'sing' };
            for (const tap of pilot.taps.splice(0)) player.turnOver(1, tap === 'rollRight' ? 1 : -1);
            const own = ['steer', 'fast', 'sing'].map((key) => [key, Object.getOwnPropertyDescriptor(input, key)]);
            for (const [key, value] of Object.entries({ steer: stick, fast: !!stick.fast, sing: !!stick.sing }))
              Object.defineProperty(input, key, { configurable: true, get: () => value });
            game.tick(1 / 30);
            for (const [key, value] of own) value ? Object.defineProperty(input, key, value) : delete input[key];
          }
          const { sunk = 0, altitude, touch, sea, speed, near } = flight;
          const star = near.own?.group.children.find(({ material }) => material?.uniforms?.uRings); // the ground of a star
          return {
            isPlaying: pilot.isPlaying || flight.thrown.isOn,
            sunk: Math.round(sunk),
            altitude: Math.round(altitude),
            touch: touch.strength.toFixed(2),
            sea: !!sea,
            speed: Math.round(speed),
            rings: Number((star?.material.uniforms.uRings.value ?? 0).toFixed(2)),
          };
        },
        { seconds: Number(every), auto, name, isGame },
      );
      seen.push(now);
      log(name, (i * Number(every)).toFixed(1) + ' s', JSON.stringify(now));
      await shot(`${at}-${me}-${name}-${String(i).padStart(2, '0')}`);
      if (isGame && !now.isPlaying) break;
    }
    if (name === 'dive' || name === 'leap' || name === 'ram')
      check(
        `${name}: it was below the surface`,
        seen.some(({ sea }) => sea),
      );
    if (name === 'rub')
      check(
        'rub: it touched the ground',
        seen.some(({ touch }) => touch > 0.2),
      );
    if (name === 'ride')
      check(
        'ride: it was thrown up',
        seen.some(({ altitude }) => altitude > high * 0.6),
      );
    if (name === 'ring')
      check(
        'ring: it sang to the star',
        seen.some(({ rings }) => rings > 0.3),
      );
    if (name === 'hoop')
      check(
        'hoop: it was thrown out',
        seen.some(({ altitude }) => altitude > low * 4),
      );
    check(`${name} comes to an end`, !seen.at(-1)?.isPlaying);
  }
};
