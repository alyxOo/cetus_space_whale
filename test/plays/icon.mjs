// The picture for the icons and the one in the readme: node test/game.mjs test/plays/icon.mjs 1024 1024  and  1600 900
export default async ({ game, run, shot, page }) => {
  await run(9);
  const { width } = page.viewportSize();
  if (width !== 1024) return shot('readme');
  await game(() => {
    const { camera, player, parts, draw } = window.game;
    const V = player.position.clone().constructor;
    const sun = new V().subVectors(parts.world.sun.position, player.position).normalize();
    const side = new V().crossVectors(sun, new V(0, 1, 0)).normalize();
    camera.position.copy(player.position).addScaledVector(sun, -21).addScaledVector(side, 0.6);
    camera.up.set(0, 1, 0);
    camera.lookAt(
      player.position
        .clone()
        .addScaledVector(sun, 6)
        .add(new V(0, 0.4, 0)),
    );
    camera.fov = 44;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    draw();
  });
  return shot('icon', { bare: true });
};
