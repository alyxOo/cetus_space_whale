// Low over worlds on which something grows: what it looks like from behind the animal, how plants bend before it, and what a song does to them.
// options: worlds (thetaCeti, or some of them with commas, and with :under behind it in its sea), when (night,day,asleep), species, height (units above the ground or
// above the floor of a sea, 24), swim (seconds before the call, 2.5), song (seconds after the call at which pictures are taken), hold=1 (a long song instead of one
// call), cost=1 (what the plants add to a picture and to a step), gap=1 (every picture once more without the gap between the eye and the animal)
export default async ({ game, shot, check, log, options }) => {
  const { worlds = 'thetaCeti', when = 'night', species = 'humpback', song = '0.35,0.9,1.8,3.2', hold, cost, gap } = options;
  const height = Number(options.height ?? 24);
  const began = Date.now();
  const tell = (what, value = '') => log(`${((Date.now() - began) / 1000).toFixed(0)} s ${what} ${JSON.stringify(value)}`);
  await game(
    async ({ species, voyage }) => {
      window.game.logbook.animals[species] = 9;
      await window.game.start({ voyage, species, auto: false });
      window.game.hold(true);
      await window.game.complete;
    },
    { species, voyage: worlds === 'earth' ? 'solar' : 'cetus' },
  );
  tell('the voyage is ready');

  /** goes to where the most plants stand, on the dark or on the bright side of a world */
  const visit = (id, time, under) =>
    game(
      async ({ id, time, height, under }) => {
        const { parts, tick, player } = window.game;
        const { world, flight, view } = parts;
        const body = world.bodies.find((one) => one.id === id);
        Object.assign(body, time === 'asleep' ? { awake: false, wake: 0 } : { awake: true, wake: 1 });
        const V = player.position.constructor;
        const sun = new V().subVectors(world.sun.position, body.position).normalize();
        const [from, to] = time === 'night' ? [-0.75, -0.35] : [0.45, 0.75];
        let best = { many: -1 };
        const dice = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
        for (let i = 0, n = 0; i < 14 && n < 9000; n++) {
          const up = new V(dice(n) * 2 - 1, dice(n + 0.3) * 2 - 1, dice(n + 0.7) * 2 - 1);
          if (up.length() > 1 || up.length() < 0.1) continue;
          const lit = up.normalize().dot(sun);
          const p = up.clone().multiplyScalar(body.radius).add(body.position);
          const ground = under ? body.floor(p) : body.ground(p);
          if (lit > to || lit < from || (under ? ground > -height - 14 : body.deep && !body.ice && ground < 2)) continue;
          i++;
          world.growth.finish(p.addScaledVector(up, ground + height));
          const many = world.growth.beds.list.reduce((sum, bed) => sum + bed.count, 0);
          if (many > best.many) best = { many, up, ground };
        }
        if (!best.up) return { many: 0, beds: 0 };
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
        return { many: best.many, ground: Math.round(ground), beds: world.growth.beds.list.length };
      },
      { id, time, height, under },
    );
  /** a picture, and if it is wanted the same one with the leaves that stand before the animal */
  const take = async (name) => {
    await shot(name, { bare: true });
    if (!gap) return;
    const open = (values) =>
      game((values) => {
        let uniforms;
        window.game.parts.world.group.traverse((o) => (uniforms ??= o.geometry?.getAttribute?.('aK') && o.material.uniforms));
        const { uToMe, uLens } = uniforms;
        const old = { toMe: [...uToMe.value.elements], lens: uLens.value };
        uToMe.value.fromArray(values?.toMe ?? new Array(9).fill(0));
        uLens.value = values?.lens ?? 0;
        return old;
      }, values);
    const old = await open(null);
    await shot(`${name}-closed`, { bare: true });
    await open(old);
  };
  /** swims on along the ground, as high as it was. sing: the key is held */
  const swim = (length, sing = false) =>
    game(
      ({ length, sing, height }) => {
        const { input, parts, player, tick } = window.game;
        const { flight, world } = parts;
        const V = player.position.constructor;
        const old = ['steer', 'sing'].map((name) => [name, Object.getOwnPropertyDescriptor(input, name)]);
        let slowest = 0;
        for (let t = 0; t < length - 1e-3; t += 1 / 30) {
          const up = new V().subVectors(player.position, flight.near.position).normalize();
          const way = window.ahead.clone().addScaledVector(up, -window.ahead.dot(up)).normalize();
          window.ahead.copy(way);
          const high = world.clearance(player.position, flight.near);
          const stick = flight.toward(way.addScaledVector(up, (height - high) * 0.02).normalize());
          Object.defineProperty(input, 'steer', { configurable: true, get: () => stick });
          Object.defineProperty(input, 'sing', { configurable: true, get: () => sing });
          const began = performance.now();
          tick(1 / 30);
          slowest = Math.max(slowest, performance.now() - began);
        }
        for (const [name, descriptor] of old) if (descriptor) Object.defineProperty(input, name, descriptor);
        return {
          high: Math.round(world.clearance(player.position, flight.near)),
          speed: Math.round(flight.speed),
          slowest: Math.round(slowest),
        };
      },
      { length, sing, height },
    );
  /** what is drawn right now */
  const count = () =>
    game(() => {
      const { world } = window.game.parts;
      const seen = [];
      world.group.traverse(({ visible, geometry }) => {
        const many = geometry?.instanceCount;
        if (visible && many && geometry.getAttribute('aK')) seen.push([many, geometry.attributes.position.count]);
      });
      const sum = (of) => seen.reduce((all, row) => all + of(row), 0);
      return { plants: sum(([many]) => many), corners: sum(([many, corners]) => many * corners), rings: world.waves.uniforms.uSongs.value };
    });

  /**
   * Milliseconds for the same picture with and without the plants, and for one step of theirs: by itself, and until the graphics card is through with it. Without a
   * card only the shares count
   */
  const measure = () =>
    game(() => {
      const { renderer, draw, parts, tick } = window.game;
      const { world } = parts;
      const gl = renderer.getContext();
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // until it is really drawn
      const plants = [];
      world.group.traverse((o) => o.visible && o.geometry?.getAttribute?.('aK') && plants.push(o));
      const spent = { with: 0, without: 0 };
      const calls = {};
      renderer.info.autoReset = false;
      // in turns, because other programs run on this machine as well
      for (let i = 0; i < 6; i++) {
        const which = i % 2 ? 'without' : 'with';
        for (const mesh of plants) mesh.visible = which === 'with';
        draw();
        wait();
        renderer.info.reset();
        const began = performance.now();
        draw();
        wait();
        spent[which] += (performance.now() - began) / 3;
        calls[which] = renderer.info.render.calls;
      }
      for (const mesh of plants) mesh.visible = true;
      renderer.info.autoReset = true;
      const { growth } = world;
      const { update } = growth;
      let asked = [];
      growth.update = (...what) => update(...(asked = what));
      tick(1 / 60);
      growth.update = update;
      const step = { alone: 0, drawn: 0 };
      for (let i = 0; i < 30; i++) {
        wait();
        const began = performance.now();
        update(...asked);
        step.alone += (performance.now() - began) / 30;
        wait();
        step.drawn += (performance.now() - began) / 30;
      }
      const round = (number) => +number.toFixed(2);
      return {
        ...{ picture: Math.round(spent.with), without: Math.round(spent.without), calls: calls.with - calls.without },
        ...{ step: round(step.alone), untilDrawn: round(step.drawn) },
      };
    });

  for (const [id, under] of worlds.split(',').map((one) => one.split(':')))
    for (const time of when.split(',')) {
      const name = `${id}-${species}-${time}${under ? '-under' : ''}`;
      const place = await visit(id, time, under);
      check(`something grows on ${name}`, place.beds > 20, place);
      tell('swims', await swim(Number(options.swim ?? 2.5)));
      await take(name);
      if (cost) tell('milliseconds', { ...(await measure()), ...(await count()) });
      if (!hold) await game(() => window.game.parts.rules.call());
      let before = 0;
      for (const at of song.split(',').filter(Boolean).map(Number)) {
        tell(`${at} s after the call`, await swim(at - before, !!hold));
        before = at;
        await take(`${name}-${hold ? 'song' : 'call'}${at}`);
      }
      const drawn = await count();
      check('plants are in the picture', drawn.plants > 100, drawn);
      if (before > 0) check('the song runs over the ground', drawn.rings > 0, drawn.rings);
      await swim(6); // until the light has gone out
    }
};
