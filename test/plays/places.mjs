// Goes to places and takes a picture of each. options: voyage, species, seed, at=id,id,... of worlds and landmarks, far (radii from the middle),
// side (degrees away from the line to the sun), high (degrees above the plane)
export default async ({ game, run, shot, check, options }) => {
  const { voyage = 'solar', species = 'humpback', seed = 1, at = 'earth,jupiter,saturn', far = 3.4, side = 50, high = 12 } = options;
  await game(
    async ({ voyage, species, seed }) => {
      window.game.logbook.animals[species] = 9;
      await window.game.start({ voyage, seed: Number(seed), species, auto: false });
      window.game.hold(true);
      await window.game.complete;
    },
    { voyage, species, seed },
  );
  await run(2);
  await shot('start');
  for (const id of at.split(',')) {
    const found = await game(
      async ({ id, far, side, high }) => {
        const { player, parts } = window.game;
        const { world, phenomena, flight, view } = parts;
        const place = [...world.bodies, ...phenomena.list].find((one) => one.id === id);
        if (!place) return null;
        const sun = world.sun.position.clone().sub(place.position);
        const away = sun.lengthSq() ? sun.normalize() : sun.set(1, 0, 0);
        away.applyAxisAngle(player.up.clone().set(0, 1, 0), (side * Math.PI) / 180);
        away.y = Math.sin((high * Math.PI) / 180);
        const spot = away
          .normalize()
          .multiplyScalar(place.radius * far)
          .add(place.position);
        flight.put(spot, place.position);
        view.jump();
        for (let i = 0; i < 30; i++) window.game.tick(1 / 30);
        await world.sharpen?.(player.position);
        return { name: place.name, units: Math.round(place.position.length()), room: Math.round(flight.room) };
      },
      { id, far: Number(far), side: Number(side), high: Number(high) },
    );
    check(`${id} is in this voyage`, !!found, found ?? 'nobody knows it');
    if (found) await shot(id);
  }
};
