// Looks for shaders that are built only after everything has got ready behind the title: each of them stops the picture for a moment. It goes to every world of
// a voyage, touches its ground, dives, rides, sings, and visits whatever else there is out there. options: voyage, me (the species), at (only these worlds)
const GAMES = ['rub', 'ram', 'dive', 'leap', 'ride'];

export default async ({ game, complete, check, log, options }) => {
  const { voyage = 'cetus', me = 'humpback', at } = options;
  await game(
    async ({ voyage, me }) => {
      const { game } = window;
      game.logbook.animals[me] = 9;
      if (voyage !== game.parts.voyage.id || me !== game.state.species) await game.start({ voyage, seed: 1, species: me, auto: false });
    },
    { voyage, me },
  );
  await complete();
  await game(() => {
    const { prototype } = WebGL2RenderingContext;
    const { linkProgram } = prototype;
    Object.assign(window, { late: [], place: 'in the open' });
    prototype.linkProgram = function (program) {
      const ends = this.getAttachedShaders(program).map((shader) => this.getShaderSource(shader).trim().slice(-110));
      window.late.push({ place: window.place, ends });
      return linkProgram.call(this, program);
    };
    if (window.game.state.mode === 'title') return window.game.start({ auto: false });
  });
  await complete();
  const places = await game(() => {
    const { world, phenomena } = window.game.parts;
    return [...world.bodies.map(({ id }) => id), ...phenomena.list.map((_, i) => i)];
  });
  for (const place of places.filter((id) => !at || at.split(',').includes(String(id)))) {
    const began = Date.now();
    const late = await game(
      async ({ place, GAMES }) => {
        const { game } = window;
        const { world, flight, view, pilot, phenomena, ways } = game.parts;
        const { player, input } = game;
        const size = player.spec.view;
        const swim = (seconds, stick) => {
          for (let t = 0; t < seconds; t += 1 / 30) {
            const { fast = false, sing = false, ...steer } = stick();
            const own = ['steer', 'fast', 'sing'].map((key) => [key, Object.getOwnPropertyDescriptor(input, key)]);
            for (const [key, value] of Object.entries({ steer, fast, sing }))
              Object.defineProperty(input, key, { configurable: true, get: () => value });
            game.tick(1 / 30);
            for (const [key, value] of own) value ? Object.defineProperty(input, key, value) : delete input[key];
            if (Math.floor(t * 1.5) !== Math.floor((t + 1 / 30) * 1.5)) game.draw();
          }
        };
        const land = (spot, ahead) => {
          flight.put(spot, spot.clone().addScaledVector(ahead, 100));
          view.jump();
          for (let i = 0; i < 20; i++) game.tick(1 / 30);
        };
        const { length } = window.late;
        window.place = String(place);
        const body = world.bodies.find(({ id }) => id === place);
        if (body) {
          Object.assign(body, { wake: 1, awake: true });
          const day = world.sun.position.clone().sub(body.position).normalize();
          const up = day.applyAxisAngle(player.up.clone().set(0, 1, 0), 0.6);
          const spot = up.clone().multiplyScalar(body.radius).add(body.position);
          spot.addScaledVector(up, (body.ground?.(spot) ?? 0) + 26 + 34 * size);
          const ahead = up.clone().cross({ x: 0, y: 1, z: 0 }).normalize();
          land(spot, ahead);
          await world.sharpen?.(player.position);
          for (let i = 0; i < 20; i++) {
            game.tick(1 / 30);
            await new Promise((go) => setTimeout(go, 20)); // the heights around the eye are read back meanwhile
          }
          swim(2, () => ({ ...ways.along(flight.near, 22 * size + 8), sing: true }));
          for (const name of GAMES) {
            window.place = `${place}, ${name}`;
            if (name === 'ride') {
              const [vent] = world.vents.list;
              if (!vent) continue;
              const aside = vent.up.clone().cross({ x: 0, y: 1, z: 0 }).normalize();
              const beside = vent.place.clone().addScaledVector(aside, vent.wide + 90 * size);
              land(beside.addScaledVector(vent.up, 30 + 14 * size), aside.negate());
            }
            if (!pilot.play(name)) continue;
            for (let i = 0; i < 12 && pilot.isPlaying; i++) swim(2, () => pilot.step(1 / 30));
          }
        } else {
          const { position: at, radius = 500 } = phenomena.list[place];
          const beside = at.clone().add({ x: radius * 0.4, y: 0, z: radius * 0.4 });
          land(beside, at.clone().sub(beside).normalize());
          swim(8, () => ({ x: 0, y: 0, sing: true }));
        }
        return window.late.slice(length);
      },
      { place, GAMES },
    );
    log(`${place}: ${late.length} built, ${((Date.now() - began) / 1000).toFixed(0)} s`);
    for (const { place: where, ends } of late) log(`  ${where}\n    ${ends.join('\n    ').replace(/\n(?! {4})/g, ' ')}`);
  }
  const all = await game(() => window.late.length);
  check('no shader is built while you play', !all, all);
};
