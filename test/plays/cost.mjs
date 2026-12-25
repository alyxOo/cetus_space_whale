// What a picture costs in the open and close to a world: milliseconds, triangles and draw calls. Without a graphics card only the shares count.
// options: at=diphda,thetaCeti (ids of worlds), voyage, me (the species), side (degrees away from the point below the sun)
export default async ({ game, log, options }) => {
  const { voyage = 'cetus', at = 'diphda,thetaCeti,kaffaljidhma', me = 'humpback', side = 50 } = options;
  await game(
    async ({ voyage, me, ids }) => {
      const { game } = window;
      game.logbook.animals[me] = 9;
      for (const id of ids) game.state.awake.add(id);
      await game.start({ voyage, seed: 1, species: me, auto: false });
      game.hold(true);
      await game.complete;
    },
    { voyage, me, ids: at.split(',') },
  );
  const measure = async (name) => {
    const now = await game(() => {
      const { game } = window;
      const { renderer, draw, tick } = game;
      const gl = renderer.getContext();
      /** until it is really drawn. The heights of the ground may be on their way back through the same door */
      const wait = () => {
        const door = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, door);
      };
      renderer.info.autoReset = false;
      draw();
      wait();
      renderer.info.reset();
      let began = performance.now();
      for (let i = 0; i < 4; i++) draw();
      wait();
      const picture = (performance.now() - began) / 4;
      const { calls, triangles } = renderer.info.render;
      renderer.info.autoReset = true;
      began = performance.now();
      for (let i = 0; i < 60; i++) tick(1 / 60);
      return { picture, step: (performance.now() - began) / 60, calls: calls / 4, triangles: triangles / 4 };
    });
    const { picture, step, calls, triangles } = now;
    log(
      `${name.padEnd(28)} ${picture.toFixed(0).padStart(6)} ms a picture  ${step.toFixed(1).padStart(5)} ms a step  ${String(Math.round(calls)).padStart(5)} calls  ${(triangles / 1000).toFixed(0).padStart(6)} thousand triangles`,
    );
  };
  await game(() => {
    for (let i = 0; i < 90; i++) window.game.tick(1 / 30);
  });
  await measure('in the open');
  for (const id of at.split(',')) {
    /** height: units above the ground, below 0 under the surface of a sea */
    const go = (height) =>
      game(
        async ({ id, side, height }) => {
          const { game } = window;
          const { world, flight, view } = game.parts;
          const body = world.bodies.find((one) => one.id === id);
          Object.assign(body, { wake: 1, awake: true });
          const day = world.sun.position.clone().sub(body.position).setY(0).normalize();
          const up = day.applyAxisAngle(game.player.up.clone().set(0, 1, 0), (side * Math.PI) / 180);
          const spot = up.clone().multiplyScalar(body.radius).add(body.position);
          spot.addScaledVector(up, height < 0 ? height : Math.max(0, body.ground(spot)) + height);
          flight.put(spot, spot.clone().addScaledVector(up.clone().cross({ x: 0, y: 1, z: 0 }).normalize(), 100));
          view.jump();
          for (let i = 0; i < 40; i++) game.tick(1 / 30);
          await world.sharpen?.(game.player.position);
          for (let i = 0; i < 40; i++) {
            game.tick(1 / 30);
            await new Promise((ready) => setTimeout(ready, 20));
          }
        },
        { id, side: Number(side), height },
      );
    await go(4000);
    await measure(`${id} from afar`);
    await go(40);
    await measure(`${id} low over the ground`);
    await go(-40);
    await measure(`${id} below the surface`);
  }
};
