// Dives into the sea of a world, goes down to its floor and leaps out again, and takes pictures on the way.
// options: voyage, at (id of a world), species, sun (sine of how high it stands, below 0 it is night), steep (of the dive), only=a,b,... (names of the pictures)
export default async ({ game, run, shot, check, log, options }) => {
  const { voyage = 'cetus', at = 'diphda', species = 'humpback', sun = 0.75, steep = 1.1, seed = 1 } = options;
  const only = options.only?.split(',');
  const name = `${at}-${species}`;
  await game(
    async ({ voyage, species, seed }) => {
      window.game.logbook.animals[species] = 9;
      await window.game.start({ voyage, seed: Number(seed), species, auto: false });
      window.game.hold(true);
      await window.game.complete;
    },
    { voyage, species, seed },
  );
  const place = await game(
    async ({ at, sun }) => {
      const { parts, player } = window.game;
      const { world, flight, view, rules } = parts;
      const body = world.bodies.find((one) => one.id === at);
      rules.wakeUp?.(body);
      Object.assign(body, { awake: true, wake: 1 });
      const v = (x, y, z) => player.position.clone().set(x, y, z);
      const toSun = world.sun.position.clone().sub(body.position).normalize();
      // the deepest of many places where the sun stands as high as it should
      let best = null;
      let least = Infinity;
      for (let i = 0; i < 4000; i++) {
        const [a, y] = [i * 2.39996, 1 - (2 * (i + 0.5)) / 4000];
        const d = v(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
        const deep = -body.floor(body.position.clone().addScaledVector(d, body.radius)) / body.deep;
        const cost = Math.abs(d.dot(toSun) - sun) * 4 - Math.min(deep, 0.75);
        if (cost < least) [least, best] = [cost, d];
      }
      const size = player.spec.view;
      const spot = body.position.clone().addScaledVector(best, body.radius + 60 * size ** 0.6);
      const along = v(0, 1, 0).addScaledVector(best, -best.y).normalize();
      flight.put(spot, spot.clone().addScaledVector(along, 100));
      view.jump();
      for (let i = 0; i < 20; i++) window.game.tick(1 / 30);
      await world.sharpen(player.position);
      for (let i = 0; i < 20; i++) window.game.tick(1 / 30);
      return { name: body.name, deep: Math.round(-body.floor(player.position)) };
    },
    { at, sun: Number(sun) },
  );
  log(JSON.stringify(place));
  /** steers so steep for some seconds, or until something holds. Tells where it is then */
  const swim = (seconds, climb, { fast = false, until = 'false' } = {}) =>
    game(
      ({ seconds, climb, fast, until }) => {
        const { parts, player, input } = window.game;
        const { flight, view, world } = parts;
        const isDone = new Function('flight', 'eye', `return ${until}`);
        const eyeDepth = () => world.sunk(view.eye, flight.near);
        let t = 0;
        const old =
          Object.getOwnPropertyDescriptor(input, 'steer') ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'steer');
        const oldFast =
          Object.getOwnPropertyDescriptor(input, 'fast') ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'fast');
        for (; t < seconds && !isDone(flight, eyeDepth()); t += 1 / 30) {
          const { up } = flight;
          const way = player.forward
            .clone()
            .addScaledVector(up, -player.forward.dot(up))
            .normalize()
            .addScaledVector(up, climb)
            .normalize();
          const stick = flight.toward(way);
          Object.defineProperty(input, 'steer', { configurable: true, get: () => stick });
          Object.defineProperty(input, 'fast', { configurable: true, get: () => fast });
          window.game.tick(1 / 30);
        }
        Object.defineProperty(input, 'steer', old);
        Object.defineProperty(input, 'fast', oldFast);
        return {
          t: +t.toFixed(2),
          sunk: +flight.sunk.toFixed(1),
          eye: +eyeDepth().toFixed(1),
          speed: Math.round(flight.speed),
          sea: flight.sea?.id ?? null,
        };
      },
      { seconds, climb, fast, until },
    );
  const snap = async (what) => {
    if (!only || only.includes(what)) await shot(`${name}-${what}`, { bare: true });
  };
  await snap('a-above');
  log('to the surface', JSON.stringify(await swim(12, -Number(steep), { until: 'flight.sea' })));
  await swim(0.1, -Number(steep));
  await snap('b-splash');
  log('under it', JSON.stringify(await swim(3, -Number(steep), { until: 'eye > 0' })));
  await swim(0.35, -Number(steep));
  await snap('c-in');
  const deep = await swim(2.2, -0.5);
  check(`one gets into the sea of ${place.name}`, deep.sea === at && deep.sunk > 0, deep);
  await snap('d-below');
  log('at the floor', JSON.stringify(await swim(14, -0.8, { until: `flight.sunk > ${place.deep * 0.8}` })));
  await swim(2.5, -0.15);
  await snap('e-floor');
  log('on the way up', JSON.stringify(await swim(20, 1.6, { fast: true, until: 'flight.sunk < 14' })));
  await snap('f-rising');
  log('out', JSON.stringify(await swim(3, 1.6, { fast: true, until: 'flight.sunk <= 0' })));
  await swim(0.14, 1.4, { fast: true });
  await snap('g-leap');
  const leap = await swim(0.32, 1.2, { fast: true });
  check('the camera is out again', leap.eye <= 0, leap);
  await snap('h-fountain');
  await swim(0.6, 0.6);
  await snap('i-falling');
  await run(0.5);
};
