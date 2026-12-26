// Goes to places and takes a picture of each. options: voyage, species, seed, at=id,id,... of worlds and landmarks, far=radii,radii,... from the middle,
// side (degrees away from the line to the sun), high (degrees above the plane), sing=1 (it sings meanwhile), detail=low|mid|high (of the graphics)
export default async ({ game, run, shot, check, options }) => {
  const {
    voyage = 'solar',
    species = 'humpback',
    seed = 1,
    at = 'earth,jupiter,saturn',
    far = '3.4',
    side = 50,
    high = 12,
    sing = 0,
    detail = '',
  } = options;
  await game(
    async ({ voyage, species, seed, detail }) => {
      window.game.logbook.animals[species] = 9;
      if (detail) {
        window.game.change('detail', detail);
        do await new Promise((go) => setTimeout(go, 100));
        while (window.game.menus.open === 'loading');
      }
      await window.game.start({ voyage, seed: Number(seed), species, auto: false });
      window.game.hold(true);
      await window.game.complete;
    },
    { voyage, species, seed, detail },
  );
  await run(2);
  await shot('start');
  const stops = at.split(',').flatMap((id) => far.split(',').map((radii) => ({ id, radii })));
  for (const { id, radii } of stops) {
    const found = await game(
      async ({ id, radii, side, high, sing }) => {
        const { player, parts } = window.game;
        const { world, phenomena, flight, view } = parts;
        const place = [...world.bodies, ...phenomena.list].find((one) => one.id === id);
        if (!place) return null;
        const sun = world.sun.position.clone().sub(place.position);
        if (!sun.lengthSq()) sun.copy(place.position).negate(); // the great sun itself is seen from the middle of the voyage
        const away = sun.lengthSq() ? sun.normalize() : sun.set(1, 0, 0);
        away.applyAxisAngle(player.up.clone().set(0, 1, 0), (side * Math.PI) / 180);
        away.y = Math.sin((high * Math.PI) / 180);
        const spot = away
          .normalize()
          .multiplyScalar(place.radius * radii)
          .add(place.position);
        flight.put(spot, place.position);
        view.jump();
        for (let i = 0; i < 30; i++) {
          if (sing) player.voice = 1;
          window.game.tick(1 / 30);
        }
        await world.sharpen?.(player.position);
        return { name: place.name, units: Math.round(place.position.length()), room: Math.round(flight.room) };
      },
      { id, radii: Number(radii), side: Number(side), high: Number(high), sing: Number(sing) },
    );
    check(`${id} is in this voyage`, !!found, found ?? 'nobody knows it');
    if (found) await shot(far.includes(',') ? `${id}-${radii}` : id);
  }
};
