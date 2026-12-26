// The signs to what a sperm whale has found for you: food, the geyser that erupts next, and the deep below you. A picture of each of them, and where its words stand.
// options: at (ids of worlds, separated by commas), me (the species), turn (degrees by which the geyser lies to the right of your nose), high (units above the ground)
const TIMES = { food: 1.6, vent: 6.6, deep: 11.6 }; // seconds after the call, the sperm whale shows one after the other

export default async ({ game, shot, check, log, complete, options }) => {
  const { me = 'humpback', turn = 20, high = 70 } = options;
  /** you swim on, so high over the ground */
  const swim = (seconds) =>
    game(
      ({ seconds, high }) => {
        const { game } = window;
        const { flight, ways } = game.parts;
        const { input } = game;
        const own = Object.getOwnPropertyDescriptor(input, 'steer');
        for (let t = 0; t < seconds; t += 1 / 30) {
          const stick = ways.along(flight.near, high);
          Object.defineProperty(input, 'steer', { configurable: true, get: () => stick });
          game.tick(1 / 30);
        }
        if (own) Object.defineProperty(input, 'steer', own);
        else delete input.steer;
      },
      { seconds, high: Number(high) },
    );
  await game(async (me) => {
    const { game } = window;
    for (const id of [me, 'spermwhale']) game.logbook.animals[id] = 9;
    await game.start({ voyage: 'cetus', species: me, auto: false, fresh: true });
    game.hold(true);
  }, me);
  await complete();
  for (const at of (options.at ?? 'diphda,batenKaitos').split(',')) {
    /** beside its first geyser, or anywhere on its day side */
    const place = await game(
      async ({ at, turn, high }) => {
        const { game } = window;
        const { world, flight, view, rules, life } = game.parts;
        const body = world.bodies.find(({ id }) => id === at);
        rules.wakeUp(body);
        Object.assign(body, { awake: true, wake: 1 });
        const settle = (n) => {
          for (let i = 0; i < n; i++) game.tick(1 / 30);
        };
        const day = world.sun.position.clone().sub(body.position).normalize();
        const over = (up, height) =>
          body.position
            .clone()
            .addScaledVector(up, body.radius)
            .addScaledVector(
              up,
              (height < 0 ? 0 : Math.max(0, body.ground?.(body.position.clone().addScaledVector(up, body.radius)) ?? 0)) + height,
            );
        const go = (up, along, height) => {
          const from = over(up, height);
          flight.put(from, from.clone().addScaledVector(along, 100));
          view.jump();
        };
        go(day, day.clone().cross({ x: 0, y: 1, z: 0 }).normalize(), 900);
        settle(20);
        for (let i = 0; i < 100 && !world.vents.list.length; i++) {
          await new Promise((ready) => setTimeout(ready, 30)); // it still looks for places where one could stand
          settle(1);
        }
        const [vent] = [...world.vents.list].sort((a, b) => b.up.dot(day) - a.up.dot(day));
        const up = (vent?.up ?? day).clone();
        const aside = up.clone().cross({ x: 0.3, y: 1, z: 0.1 }).normalize();
        const size = game.player.spec.view;
        const start = up
          .clone()
          .addScaledVector(aside, -(260 + 160 * size) / body.radius)
          .normalize();
        const nose = aside.clone().applyAxisAngle(up, (turn * Math.PI) / 180);
        go(start, nose, high);
        await world.sharpen(game.player.position);
        settle(3);
        for (let i = 0; i < 20; i++) {
          settle(1);
          await new Promise((ready) => setTimeout(ready, 20)); // the heights around the eye are read back meanwhile
        }
        go(start, nose, high);
        // a sperm whale at your side
        const group = life.groups.find((one) => one.species === 'spermwhale' && !one.kin);
        const { player } = game;
        group.centre.copy(player.position);
        group.members.forEach(({ body: other }, i) => {
          other.position
            .copy(player.position)
            .addScaledVector(player.right, (i % 2 ? 1 : -1) * (player.length + group.L * (1.2 + 0.7 * i)));
          other.heading.copy(player.heading);
        });
        Object.assign(group, { friend: true, mood: 'curious', since: 60, lasts: 1e9, carried: 1 }); // whoever has been there for a while comes along
        window.vent = vent;
        return { name: body.name, vents: world.vents.list.length, deep: Math.round(body.deep) };
      },
      { at, turn: Number(turn), high: Number(high) },
    );
    log(at, JSON.stringify(place));
    for (let i = 0; i < 24 && !(await game(() => window.game.parts.company.stateOf('spermwhale'))); i++) await swim(0.25);
    await game(() => {
      const { game, vent } = window;
      const { swarms, rules } = game.parts;
      const { player } = game;
      const ahead = player.position.clone().addScaledVector(player.forward, 260).addScaledVector(player.right, -120);
      swarms.helped.bring(ahead, 1);
      if (vent) vent.next = game.parts.world.vents.list.reduce((least, one) => Math.min(least, one.next), Infinity) - 0.01; // this one is the next
      game.hud.forget();
      rules.call();
    });
    let t = 0;
    for (const [what, time] of Object.entries(TIMES)) {
      await swim(time - t);
      t = time;
      const now = await game(() => {
        const { company, flight, world } = window.game.parts;
        const { sign } = company;
        const box = (selector) => {
          const e = document.querySelector(selector);
          if (!e || e.closest('[hidden]') || e.classList.contains('away') || Number(getComputedStyle(e).opacity) < 0.1) return null;
          const { left, top, right, bottom } = e.getBoundingClientRect();
          return right > left ? [left, top, right, bottom].map(Math.round) : null;
        };
        const { near, animal } = flight;
        return {
          sign: sign?.name() ?? null,
          units: sign && Math.round(sign.position.distanceTo(animal.position)),
          words: document.querySelector('#target p').innerText.replace(/\n/g, ' | '),
          side: document.getElementById('target').dataset.side,
          classes: document.getElementById('target').className,
          box: box('#target p'),
          others: Object.fromEntries(
            ['#lesson', '#news', '#company', '#pads', '#talk p', '#song', '#tally', '#corner', '#badge'].map((one) => [one, box(one)]),
          ),
          high: Math.round(world.altitude(animal.position, near)),
          floor: near.floor ? Math.round(near.floor(animal.position)) : null,
          size: [innerWidth, innerHeight],
        };
      });
      const { sign, box, others, size, ...rest } = now;
      log(`  ${what}: ${JSON.stringify({ sign, box, ...rest })}`);
      if (sign) {
        const isInside = !!box && box[0] >= 0 && box[1] >= 0 && box[2] <= size[0] && box[3] <= size[1];
        check(`${at}, ${what}: its words are on the screen`, isInside || !box, box ?? 'nobody sees them');
        const over = Object.entries(others).filter(([, b]) => b && box && box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
        check(`${at}, ${what}: they lie over nothing`, !over.length, over);
      }
      await shot(`${size[0]}-${at}-${me}-${what}`);
    }
    await swim(8);
  }
};
