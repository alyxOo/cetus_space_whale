// The pictures of the README. At the top of it short scenes one after the other, every picture of them a file of its own, which tools/trailer.py joins:
//   node build.mjs --test && node test/game.mjs test/plays/trailer.mjs 1280 720 quality=ultra && python3 tools/trailer.py
// and with stills=1 those in the table, one moment of a scene each:
//   node test/game.mjs test/plays/trailer.mjs 1920 1080 quality=ultra stills=1
// options: only=sun,kelp (these scenes), rate=30 (pictures a second), times=4 (so many moments of each still, half a second apart, to choose from),
//   quality=low|mid|high|ultra. Without a graphics card this takes long, so on GitHub every scene gets a machine of its own
import fs from 'node:fs';

/**
 * at: the id of a world or a landmark. side: degrees away from the point below the sun, 130 is night, high: degrees above the equator, above: units over the
 * ground, far: radii from the middle instead of that. loop: on a star, so many radii before a loop of fire instead of all that. past: it does not swim toward
 * the place but so many degrees beside it. look: degrees that the camera has gone round the animal, to the right and up, and times the usual distance. turns:
 * degrees that it goes on in a second. does: what the animal does there, see `drive` below, or a game of the autopilot. before: seconds that have passed when
 * the picture begins, lasts: seconds that one sees of it. What a scene leaves out stands in USUAL
 */
const SCENES = [
  { name: 'sun', at: 'greatSun', high: 4, far: 3, past: -130, look: [-112, -8, 0.7], turns: -9, before: 1.2 },
  { name: 'hollow', at: 'greatSun', high: -12, far: 0.8, does: 'hum' },
  { name: 'isles', at: 'xiCeti', side: -40, high: 20, far: 1.15, past: 90, look: [78, 36, 0.9], turns: 9 },
  { name: 'kelp', at: 'diphda', side: 40, high: 8, above: 60, look: [118, 0, 0.75], turns: -9, does: 'dive', before: 8.6 },
  { name: 'ice', at: 'kaffaljidhma', side: 40, high: 8, above: 60, does: 'ram', before: 3.7, lasts: 3.4 },
  { name: 'arc', at: 'cetusArc', side: 20, high: 12, far: 1.9, past: -115, look: [-110, 2, 0.7], turns: -8 },
  { name: 'woods', me: 'orca', at: 'thetaCeti', side: 118, high: 14, above: 30, does: 'sing', before: 2 },
  { name: 'fire', voyage: 'solar', at: 'sun', loop: 0.14, does: 'hoop', before: 3.9, lasts: 3 },
  { name: 'saturn', voyage: 'solar', me: 'manta', at: 'saturn', side: 40, high: 10, far: 3, past: 130, look: [120, -4, 0.6], turns: 8 },
];
/** the same for the table. tells: the first page of the story, so many seconds after it has begun. Only a part of that picture is in the table */
const STILLS = [
  { name: 'sun', at: 'greatSun', high: 4, far: 3.1, past: -130, look: [-122, -8, 0.68], before: 1.5 },
  { name: 'whale', tells: 7.5 },
  { name: 'isles', at: 'xiCeti', side: -40, high: 20, far: 1.15, past: 90, look: [90, 38, 0.85] },
  { name: 'woods', at: 'thetaCeti', side: 112, high: 14, above: 24, look: [60, 2, 0.7], does: 'sing', before: 4.5 },
  { name: 'kelp', at: 'diphda', side: 40, high: 8, above: 60, look: [110, 0, 0.75], does: 'dive', before: 9 },
  { name: 'deep', at: 'kaffaljidhma', side: 40, high: 8, above: 60, look: [110, 0, 0.8], does: 'ram', before: 5.6 },
  { name: 'arc', at: 'cetusArc', side: 20, high: 12, far: 1.9, past: -115, look: [-120, 2, 0.7], before: 2 },
  { name: 'saturn', voyage: 'solar', me: 'manta', at: 'saturn', side: 40, high: 10, far: 3, past: 130, look: [130, -4, 0.6], before: 2 },
];
const USUAL = { voyage: 'cetus', me: 'humpback', side: 0, look: [0, 0, 1], turns: 0, does: 'straight', before: 1, lasts: 2.6 };

export default async ({ game, log, check, options }) => {
  const rate = Number(options.rate ?? 30);
  const wanted = options.only?.split(',');
  const keep = (file, data) =>
    fs.writeFileSync(new URL(`../../shots/${file}.jpg`, import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
  await game(prepare, options.quality);
  let now = '';
  for (const one of options.stills ? STILLS : SCENES) {
    if (wanted && !wanted.includes(one.name)) continue;
    const scene = { ...USUAL, ...one };
    if (now !== scene.voyage + scene.me || scene.tells) await game((s) => window.trailer.begin(s), scene);
    now = scene.voyage + scene.me;
    const found = await game((s) => window.trailer.go(s), scene);
    check(`${scene.name}: there is such a place`, found);
    if (!found) continue;
    const count = options.stills ? Number(options.times ?? 1) : Math.round(scene.lasts * rate);
    const file = options.stills ? `readme-${scene.name}` : `trailer-${SCENES.indexOf(one)}-${scene.name}`;
    const step = options.stills ? 0.5 : 1 / rate;
    for (let i = 0; i < count; i++) {
      const data = await game(({ does, step }) => window.trailer.picture(does, step), { does: scene.does, step });
      keep(`${file}-${String(i).padStart(3, '0')}`, data);
      if (!(i % 10)) log(`${scene.name}: picture ${i} of ${count}`); // it takes a while
    }
  }
};

/** runs in the page. quality: the name of a mix, see src/data/graphics.js */
async function prepare(quality) {
  const { game } = window;
  const { sin, cos, PI } = Math;
  const turn = (degrees) => (degrees * PI) / 180;
  const up = () => game.player.up.clone().set(0, 1, 0);

  const hand = { x: 0, y: 0, zoom: 1, held: true }; // it holds the camera, and moves it on in every picture
  let turns = 0;

  /** what the player would do with the keys */
  const drive = {
    touch: () => ({ x: 0.01, y: 0 }), // until somebody steers, a voyage begins with a turn toward the first goal
    straight: () => ({ x: 0, y: 0 }),
    hum: () => ({ x: 0, y: 0, sing: true }),
    along: () => game.parts.ways.along(game.parts.flight.near, 22 * game.player.spec.view + 8),
    sing: () => ({ ...drive.along(), sing: true }),
  };
  function swim(seconds, does) {
    const { pilot } = game.parts;
    for (let t = 0; t < seconds - 1e-6; t += 1 / 60) {
      hand.x += turn(turns) / 60;
      const { sing = false, fast = false, ...steer } = drive[does]?.() ?? pilot.step(1 / 60);
      for (const tap of pilot.taps.splice(0)) game.player.turnOver(1, tap === 'rollRight' ? 1 : -1);
      const own = ['steer', 'fast', 'sing'].map((key) => [key, Object.getOwnPropertyDescriptor(game.input, key)]);
      for (const [key, value] of Object.entries({ steer, fast, sing }))
        Object.defineProperty(game.input, key, { configurable: true, get: () => value });
      game.tick(1 / 60);
      for (const [key, value] of own) value ? Object.defineProperty(game.input, key, value) : delete game.input[key];
    }
  }

  /** Where a scene begins, and what lies ahead there */
  function around(place, { side, high, above, far, past = 0 }) {
    const toSun = game.parts.world.sun.position.clone().sub(place.position);
    if (!toSun.lengthSq()) toSun.copy(place.position).negate(); // the great sun itself, seen from the middle of the voyage
    const out = toSun.setY(0).normalize().applyAxisAngle(up(), turn(side));
    out.multiplyScalar(cos(turn(high))).y = sin(turn(high));
    const spot = out
      .clone()
      .multiplyScalar(place.radius * (far ?? 1))
      .add(place.position);
    if (!far) spot.addScaledVector(out, Math.max(0, place.ground(spot)) + above);
    const ahead = far ? out.clone().negate() : out.clone().cross(up()).normalize();
    return [
      spot,
      ahead
        .applyAxisAngle(far ? up() : out, turn(past))
        .multiplyScalar(100)
        .add(spot),
    ];
  }
  /** the same so many radii before a loop of fire, a little to the side */
  function beforeLoop({ loops, position, radius }, far) {
    const loop = loops.list.find(loops.isWhole);
    const out = loop.place.clone().sub(position).normalize();
    const through = loops.through(loop, out.clone());
    const spot = loop.place.clone().addScaledVector(through, radius * far);
    return [spot.addScaledVector(out.cross(through), radius * far * 0.25), loop.place];
  }

  window.trailer = {
    async begin({ voyage, me, tells }) {
      game.hold(false);
      game.logbook.animals[me] = 9;
      await game.start({ voyage, seed: 1, species: me, auto: false, tells: !!tells, fresh: !!tells });
      game.hold(true);
      await game.complete;
    },
    async go({ at, does, before, tells, look, turns: faster, ...where }) {
      const { world, flight, view, phenomena } = game.parts;
      turns = 0;
      if (tells) {
        for (let t = 0; t < tells; t += 1 / 60) game.tick(1 / 60);
        return game.state.mode === 'opening';
      }
      if (at) {
        swim(1 / 60, 'touch');
        const place = [...world.bodies, ...phenomena.list].find(({ id }) => id === at);
        if (!place) return false;
        if (place.kind !== 'greatSun') Object.assign(place, { wake: 1, awake: true });
        flight.put(...(where.loop ? beforeLoop(place, where.loop) : around(place, where)));
        view.giveBack();
        view.jump();
        Object.assign(hand, { x: turn(look[0]), y: turn(look[1]), zoom: look[2] });
        game.input.takeLook = () => {
          const now = { ...hand };
          Object.assign(hand, { x: 0, y: 0, zoom: 1 });
          return now;
        };
        for (let i = 0; i < 40; i++) game.tick(1 / 30);
        await world.sharpen?.(game.player.position);
        for (let i = 0; i < 20; i++) {
          game.tick(1 / 30);
          await new Promise((go) => setTimeout(go, 20)); // the heights around the eye are read back meanwhile
        }
      }
      if (!drive[does] && !game.parts.pilot.play(does)) return false;
      swim(before, does);
      turns = faster;
      return true;
    },
    picture(does, step) {
      if (does) swim(step, does);
      game.draw();
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.95);
    },
  };
  if (!quality) return;
  game.change('quality', quality);
  do await new Promise((go) => setTimeout(go, 100));
  while (game.menus.open === 'loading');
}
