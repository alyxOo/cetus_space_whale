// Low over a world on which something grows: what it looks like from behind the animal, how plants bend before it, and what a song does to them.
// options: world (thetaCeti), species, day=1 (else it is night), height (units above the ground, 24), song (seconds after the call at which pictures are taken),
// asleep=1 (nobody has woken it), hold=1 (a long song instead of one call)
export default async ({ game, run, shot, check, log, options }) => {
  const { world: id = 'thetaCeti', species = 'humpback', song = '0.35,0.9,1.8,3.2' } = options;
  const { day, asleep, height = 24, hold } = options;
  const began = Date.now();
  const seconds = () => ((Date.now() - began) / 1000).toFixed(0);
  await game(
    async ({ species }) => {
      window.game.logbook.animals[species] = 9;
      await window.game.start({ voyage: 'cetus', species, auto: false });
      window.game.hold(true);
      await window.game.complete;
    },
    { species },
  );
  const place = await game(
    async ({ id, day, asleep, height }) => {
      const { parts, tick, player } = window.game;
      const { world, flight, view } = parts;
      const body = world.bodies.find((one) => one.id === id);
      if (!asleep) Object.assign(body, { awake: true, wake: 1 });
      const V = player.position.constructor;
      const sun = new V().subVectors(world.sun.position, body.position).normalize();
      // somewhere on the dark or on the bright side where the most plants stand
      let best = { many: -1 };
      const dice = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
      for (let i = 0, n = 0; i < 14 && n < 6000; n++) {
        const d = new V(dice(n) * 2 - 1, dice(n + 0.3) * 2 - 1, dice(n + 0.7) * 2 - 1);
        if (d.length() > 1 || d.length() < 0.1) continue;
        const up = d.normalize();
        const lit = up.dot(sun);
        const p = up.clone().multiplyScalar(body.radius).add(body.position);
        const ground = body.ground(p);
        if (lit > (day ? 0.75 : -0.35) || lit < (day ? 0.45 : -0.75) || (body.deep && !body.ice && ground < 2)) continue;
        i++;
        world.growth.finish(p.addScaledVector(up, ground + height));
        const many = world.growth.beds.list.reduce((sum, bed) => sum + bed.count * (bed.crop === 0 ? 1 : 0.1), 0);
        if (many > best.many) best = { many, up, ground };
      }
      const { up, ground } = best;
      const spot = up
        .clone()
        .multiplyScalar(body.radius + ground + height)
        .add(body.position);
      const ahead = new V().crossVectors(up, sun).normalize();
      flight.put(spot, spot.clone().addScaledVector(ahead, 100));
      view.jump();
      // only those sides of the world are painted finely that you see
      const local = body.own.inward(up.clone());
      const faces = ['x', 'y', 'z'].flatMap((axis, i) => (Math.abs(local[axis]) > 0.5 ? [i * 2 + (local[axis] < 0 ? 1 : 0)] : []));
      await world.sharpen(player.position, faces);
      for (let i = 0; i < 3; i++) tick(1 / 60);
      window.ahead = ahead;
      return { many: Math.round(best.many), ground: Math.round(ground), beds: world.growth.beds.list.length };
    },
    { id, day, asleep, height: Number(height) },
  );
  log(`${seconds()} s`, JSON.stringify(place));
  check('something grows there', place.beds > 20, place);
  /** swims on along the ground, as high as it was. sing: the key is held */
  const swim = (length, sing = false) =>
    game(
      ({ length, sing, height }) => {
        const { input, parts, player, tick } = window.game;
        const { flight } = parts;
        const V = player.position.constructor;
        let slowest = 0;
        for (let t = 0; t < length - 1e-3; t += 1 / 30) {
          const up = new V().subVectors(player.position, flight.near.position).normalize();
          const way = window.ahead.clone().addScaledVector(up, -window.ahead.dot(up)).normalize();
          window.ahead.copy(way);
          const stick = flight.toward(way.addScaledVector(up, (height - flight.altitude) * 0.02).normalize());
          const old = Object.getOwnPropertyDescriptor(input, 'steer');
          Object.defineProperty(input, 'steer', { configurable: true, get: () => stick });
          Object.defineProperty(input, 'sing', { configurable: true, get: () => sing });
          const began = performance.now();
          tick(1 / 30);
          slowest = Math.max(slowest, performance.now() - began);
          if (old) Object.defineProperty(input, 'steer', old);
        }
        return { altitude: +flight.altitude.toFixed(1), speed: +flight.speed.toFixed(0), slowest: +slowest.toFixed(1) };
      },
      { length, sing, height: Number(height) },
    );
  log(JSON.stringify(await swim(2.5)));
  const name = `${id}-${species}${day ? '-day' : ''}${asleep ? '-asleep' : ''}`;
  await shot(name, { bare: true });
  log(`${seconds()} s until the first picture`);
  if (!hold) await game(() => window.game.parts.rules.call());
  let before = 0;
  for (const at of song.split(',').map(Number)) {
    log(at, JSON.stringify(await swim(at - before, !!hold)));
    before = at;
    await shot(`${name}-${hold ? 'song' : 'call'}${at}`, { bare: true });
  }
  const drawn = await game(() => {
    const { parts } = window.game;
    const seen = [];
    parts.world.group.traverse(
      (o) =>
        o.visible &&
        o.geometry?.getAttribute?.('aK') &&
        o.geometry.instanceCount &&
        seen.push([o.geometry.instanceCount, o.geometry.attributes.position.count]),
    );
    return {
      plants: seen.reduce((sum, [n]) => sum + n, 0),
      corners: seen.reduce((sum, [n, corners]) => sum + n * corners, 0),
      rings: parts.world.waves.uniforms.uSongs.value,
    };
  });
  check('plants are in the picture', drawn.plants > 100, drawn);
  check('the song runs over the ground', drawn.rings > 0, drawn.rings);
  await run(0.1);
};
