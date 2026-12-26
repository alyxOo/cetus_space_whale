// Close pictures of the player with its calf in the real light: from the side toward the sun, and lit from the front.
// options: list (species, separated by commas), voyage
export default async ({ game, run, log, options }) => {
  const { voyage = 'cetus', list = 'humpback,dolphin,narwhal,whaleshark,orca,spermwhale' } = options;
  await game(
    async ({ voyage, list }) => {
      for (const s of list.split(',')) window.game.logbook.animals[s] = 9;
      await window.game.start({ voyage, species: list.split(',')[0], auto: false });
      window.game.hold(true);
    },
    { voyage, list },
  );
  const fs = await import('node:fs');
  for (const species of list.split(',')) {
    await game((s) => window.game.swimAs(s), species);
    await run(6);
    for (const [name, side] of [
      ['lit', 1],
      ['back', -1],
    ]) {
      const data = await game(
        ({ side }) => {
          const { player, camera, draw, parts } = window.game;
          const V = player.position.clone().constructor;
          const sun = new V().subVectors(parts.world.sun.position, player.position).normalize();
          const L = player.length;
          const across = new V().crossVectors(player.forward, player.up).normalize();
          const s = Math.sign(across.dot(sun)) || 1;
          camera.position
            .copy(player.position)
            .addScaledVector(across, s * side * L * 0.95)
            .addScaledVector(player.forward, L * 0.35)
            .addScaledVector(player.up, L * 0.2);
          camera.up.copy(player.up);
          camera.lookAt(player.position);
          camera.fov = 46;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          draw();
          return document.querySelector('canvas').toDataURL('image/jpeg', 0.9);
        },
        { side },
      );
      fs.writeFileSync(new URL(`../../shots/portrait-${species}-${name}.jpg`, import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
    }
    log(species);
  }
};
