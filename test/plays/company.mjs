// What those who swim with you do for you, as you see it. For each kind it takes some pictures after your call. options: kinds (species, separated by commas), you (the
// animal that you are), at (seconds after the call, for all of them)
const SCENES = {
  dolphin: { at: [1.8, 2.9] },
  orca: { at: [2, 3.4], you: 'orca' },
  humpback: { place: 'tauCeti', at: [2, 3.4], sleeps: true, high: 1300, dips: 2.6, settles: 3 },
  bluewhale: { at: [1.6, 6.6], isOut: true },
  spermwhale: { at: [1.3, 3.2] },
  narwhal: { place: 'kaffaljidhma', at: [2.2, 4], high: 90, dips: 0.3 },
  whaleshark: { at: [3, 4.6] },
  hammerhead: { at: [2, 5], isOut: true, isFast: true },
  manta: { at: [2.6, 4.2] },
};
const HUNGRY = ['dolphin', 'orca', 'manta']; // they need a swarm before them

export default async ({ page, game, run, shot, log, options, complete }) => {
  let last = '';
  for (const species of (options.kinds ?? Object.keys(SCENES).join(',')).split(',')) {
    const { place = 'diphda', sleeps, isOut = false, isFast = false, high = 120, dips = 0.1, settles = 0.4, ...scene } = SCENES[species];
    const you = options.you ?? scene.you ?? 'humpback';
    await game(
      async ({ species, you, place: id, sleeps, isNew }) => {
        const { game } = window;
        const { logbook, state } = game;
        for (const kind of [you, species]) logbook.animals[kind] = 9;
        game.hold(false); // or nothing can be loaded
        if (isNew) await game.start({ voyage: 'cetus', species: you, fresh: true });
        game.hold(true);
        const { world, rules, life } = game.parts;
        for (const group of life.groups) if (group.mood === 'follow' && !group.kin) group.until = 0; // the last ones say goodbye
        const place = world.bodies.find((body) => body.id === id);
        if (!sleeps) rules.wakeUp(place);
        state.song = 60;
        // low sun, or a bright world would outshine it all, and the nose along the ground
        window.scene = {
          place,
          up: world.sun.position.clone().sub(place.position).normalize().multiplyScalar(0.35).add({ x: 0.1, y: 0.9, z: 0.2 }).normalize(),
        };
        window.scene.beside = (group) => {
          const { player } = game;
          group.centre.copy(player.position);
          group.members.forEach(({ body }, i) => {
            const aside = (i % 2 ? 1 : -1) * (player.length + group.L * (1.2 + 0.7 * i));
            body.position.copy(player.position).addScaledVector(player.right, aside);
            body.heading.copy(player.heading);
          });
          group.carried = 1;
        };
        window.scene.put = (from, to) => {
          const { flight, view } = game.parts;
          flight.put(from, to);
          for (const group of life.groups) if (group.mood === 'follow') window.scene.beside(group);
          view.jump();
        };
      },
      { species, you, place, sleeps, isNew: you !== last },
    );
    if (you !== last) await complete(); // or whoever is not drawn yet is missing in the picture
    last = you;
    /** isOut: far from everything. dips: how much the nose points down */
    const compose = (isOut) =>
      game(
        ({ isOut, high, dips }) => {
          const { place, up, put } = window.scene;
          const { flight, phenomena, world } = window.game.parts;
          const along = up.clone().cross({ x: 0.2, y: 0.1, z: 1 }).normalize();
          if (!isOut) {
            const from = place.position.clone().addScaledVector(up, place.radius + high);
            return put(
              from,
              from
                .clone()
                .addScaledVector(along, 100)
                .addScaledVector(up, -100 * dips),
            );
          }
          // before the closest place that nobody has found
          const from = place.position.clone().addScaledVector(up, place.radius * 5);
          const { visited, heard } = window.game.state;
          const far = (one) => one.position.distanceTo(from) - one.radius;
          const [goal] = [...world.bodies, ...phenomena.list]
            .filter(
              (one) =>
                one.id &&
                one.kind !== 'meteors' &&
                far(one) > one.radius &&
                !visited.has(one.id) &&
                !heard.has(one.id) &&
                !(one.id in window.game.logbook.phenomena),
            )
            .sort((a, b) => far(a) - far(b));
          put(from, goal.position.clone());
          flight.look();
        },
        { isOut, high, dips },
      );
    await compose(false);
    await run(2);
    await game((species) => {
      const group = window.game.parts.life.groups.find((one) => one.species === species && !one.kin && one.mood !== 'follow');
      window.scene.beside(group);
      Object.assign(group, { friend: true, mood: 'curious', since: 60, lasts: 1e9 }); // whoever has been there for a while comes along
    }, species);
    for (let i = 0; i < 24 && !(await game((species) => window.game.parts.company.stateOf(species), species)); i++) await run(0.5);
    await run(4); // the news are read
    await compose(isOut);
    await run(settles); // in the open the others need a while until they are as fast as you
    if (HUNGRY.includes(species))
      await game((species) => {
        const { swarms, flight } = window.game.parts;
        const { place, up, put } = window.scene;
        const along = up.clone().cross({ x: 0.2, y: 0.1, z: 1 }).normalize();
        const from = place.position.clone().addScaledVector(up, place.radius + 110);
        // mantas work beside your way, or you would eat what they have just brought back
        const aside = along.clone().cross(up);
        const isManta = species === 'manta';
        const center = from
          .clone()
          .addScaledVector(along, (isManta ? 210 : 175) * Math.max(0.6, flight.brisk))
          .addScaledVector(up, -25);
        if (isManta) center.addScaledVector(aside, 60);
        swarms.helped.bring(center, isManta ? 0.25 : 1);
        put(from, isManta ? center.clone().addScaledVector(aside, -90) : center);
      }, species);
    if (isFast) await page.keyboard.down('Shift');
    await game(() => {
      window.game.hud.forget(); // only what they do is in the picture
      window.game.parts.rules.call();
    });
    let t = 0.3;
    await run(t);
    // look at what they do
    await game((species) => {
      const { life, flight } = window.game.parts;
      const { task } = life.groups.find((one) => one.species === species && one.mood === 'follow' && !one.kin) ?? {};
      if (task) flight.put(window.game.player.position.clone(), task.place);
    }, species);
    for (const moment of options.at?.split(',').map(Number) ?? scene.at) {
      await run(moment - t);
      t = moment;
      const { state, sign } = await game((species) => {
        const { company } = window.game.parts;
        return { state: company.stateOf(species), sign: company.sign?.name() };
      }, species);
      log(`${species}: ${state} after ${moment} s, ${sign ?? 'no sign'}`);
      await shot(`${species}-${moment}`);
    }
    if (isFast) await page.keyboard.up('Shift');
  }
};
