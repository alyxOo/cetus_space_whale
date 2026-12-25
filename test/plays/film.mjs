// Where is the animal in the picture while the film camera runs? Takes bare pictures of moments when it is out of sight.
// options: species, voyage, seconds, shots (pictures at most)
export default async ({ game, run, shot, log, options }) => {
  const { species = 'humpback', seconds = 60, shots = 6, voyage = 'cetus' } = options;
  await game(
    async ({ species, voyage }) => {
      window.game.logbook.animals[species] = 9;
      await window.game.start({ voyage, species, auto: true });
      window.game.hold(true);
    },
    { species, voyage },
  );
  let lost = 0;
  let taken = 0;
  for (let t = 0; t < seconds; t += 2) {
    await run(2);
    const at = await game(() => {
      const { camera, player, parts } = window.game;
      const p = player.position.clone().project(camera);
      return {
        x: p.x,
        y: p.y,
        z: p.z,
        far: player.position.distanceTo(camera.position),
        stage: parts.pilot.goal?.thing.name,
        height: parts.world.altitude(camera.position, parts.flight.near),
        mine: parts.flight.altitude,
      };
    });
    const out = Math.abs(at.x) > 1 || Math.abs(at.y) > 1 || at.z > 1;
    if (out) lost++;
    log(
      `${t + 2} s  x ${at.x.toFixed(2)} y ${at.y.toFixed(2)} far ${at.far.toFixed(0)} camera ${at.height.toFixed(0)} high, animal ${at.mine.toFixed(0)}${out ? '  OUT OF SIGHT' : ''}`,
    );
    if ((out || t % 10 === 0) && taken < shots)
      (await shot(`${String(t + 2).padStart(3, '0')}${out ? '-lost' : ''}`, { bare: true }), taken++);
  }
  log('out of sight', lost, 'of', seconds / 2);
};
