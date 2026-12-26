// The moving picture at the top of the README: short scenes one after the other, every picture of them a file of its own. tools/trailer.py joins them.
//   node build.mjs --test && node test/game.mjs test/plays/trailer.mjs 800 450 && python3 tools/trailer.py
// options: only=sun,kelp (these scenes), rate=15 (pictures a second)
import fs from 'node:fs';

/**
 * at: the id of a world or a landmark. Without it the scene is where the voyage begins. side: degrees away from the point below the sun, 130 is night, high:
 * degrees above the equator, above: units over the ground, far: radii from the middle instead of that. loop: on a star, so many radii before a loop of fire
 * instead of all that. does: what the animal does there, see `drive` below, or a game of the autopilot. before: seconds that have passed when the picture
 * begins, lasts: seconds that one sees of it
 */
const SCENES = [
  { name: 'sun', voyage: 'cetus', me: 'humpback', does: 'straight', before: 1.5, lasts: 2.6 },
  { name: 'hollow', voyage: 'cetus', me: 'humpback', at: 'greatSun', side: 0, high: -12, far: 0.8, does: 'hum', before: 1, lasts: 2.4 },
  { name: 'arc', voyage: 'cetus', me: 'humpback', at: 'cetusArc', side: 20, high: 12, far: 1.9, does: 'straight', before: 1, lasts: 2.4 },
  { name: 'kelp', voyage: 'cetus', me: 'humpback', at: 'diphda', side: 40, high: 8, above: 60, does: 'dive', before: 9, lasts: 2.6 },
  { name: 'ice', voyage: 'cetus', me: 'humpback', at: 'kaffaljidhma', side: 40, high: 8, above: 60, does: 'ram', before: 2.6, lasts: 2.6 },
  { name: 'woods', voyage: 'cetus', me: 'orca', at: 'thetaCeti', side: 118, high: 14, above: 30, does: 'sing', before: 2, lasts: 2.6 },
  { name: 'fire', voyage: 'solar', me: 'humpback', at: 'sun', loop: 0.14, does: 'hoop', before: 3.9, lasts: 3 },
  { name: 'saturn', voyage: 'solar', me: 'manta', at: 'saturn', side: 62, high: 16, far: 2.6, does: 'straight', before: 1, lasts: 2.4 },
];

export default async ({ game, log, check, options }) => {
  const rate = Number(options.rate ?? 15);
  const wanted = options.only?.split(',');
  await game(prepare);
  let now = '';
  for (const scene of SCENES) {
    if (wanted && !wanted.includes(scene.name)) continue;
    if (now !== scene.voyage + scene.me) await game((s) => window.trailer.begin(s), scene);
    now = scene.voyage + scene.me;
    const found = await game((s) => window.trailer.go(s), scene);
    check(`${scene.name}: there is such a place`, found);
    if (!found) continue;
    const count = Math.round(scene.lasts * rate);
    for (let i = 0; i < count; i++) {
      const data = await game(({ does, step }) => window.trailer.picture(does, step), { does: scene.does, step: 1 / rate });
      const file = `trailer-${SCENES.indexOf(scene)}-${scene.name}-${String(i).padStart(3, '0')}.jpg`;
      fs.writeFileSync(new URL(`../../shots/${file}`, import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
    }
    log(`${scene.name}: ${count} pictures`);
  }
};

/** runs in the page */
function prepare() {
  const { game } = window;
  const { sin, cos, PI } = Math;
  const turn = (degrees) => (degrees * PI) / 180;
  const up = () => game.player.up.clone().set(0, 1, 0);

  /** what the player would do with the keys */
  const drive = {
    straight: () => ({ x: 0, y: 0 }),
    hum: () => ({ x: 0, y: 0, sing: true }),
    along: () => game.parts.ways.along(game.parts.flight.near, 22 * game.player.spec.view + 8),
    sing: () => ({ ...drive.along(), sing: true }),
  };
  function swim(seconds, does) {
    const { pilot } = game.parts;
    for (let t = 0; t < seconds - 1e-6; t += 1 / 60) {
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
  function around(place, { side = 0, high = 0, above, far }) {
    const toSun = game.parts.world.sun.position.clone().sub(place.position);
    if (!toSun.lengthSq()) toSun.copy(place.position).negate(); // the great sun itself, seen from the middle of the voyage
    const out = toSun.setY(0).normalize().applyAxisAngle(up(), turn(side));
    out.multiplyScalar(cos(turn(high))).y = sin(turn(high));
    const spot = out
      .clone()
      .multiplyScalar(place.radius * (far ?? 1))
      .add(place.position);
    if (!far) spot.addScaledVector(out, Math.max(0, place.ground(spot)) + above);
    return [spot, far ? place.position : spot.clone().addScaledVector(out.clone().cross(up()).normalize(), 100)];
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
    async begin({ voyage, me }) {
      game.hold(false);
      game.logbook.animals[me] = 9;
      await game.start({ voyage, seed: 1, species: me, auto: false });
      game.hold(true);
      await game.complete;
    },
    async go({ at, does, before, ...where }) {
      const { world, flight, view, phenomena } = game.parts;
      if (at) {
        const place = [...world.bodies, ...phenomena.list].find(({ id }) => id === at);
        if (!place) return false;
        if (place.kind !== 'greatSun') Object.assign(place, { wake: 1, awake: true });
        flight.put(...(where.loop ? beforeLoop(place, where.loop) : around(place, where)));
        view.jump();
        for (let i = 0; i < 40; i++) game.tick(1 / 30);
        await world.sharpen?.(game.player.position);
        for (let i = 0; i < 20; i++) {
          game.tick(1 / 30);
          await new Promise((go) => setTimeout(go, 20)); // the heights around the eye are read back meanwhile
        }
      }
      if (!drive[does] && !game.parts.pilot.play(does)) return false;
      swim(before, does);
      return true;
    },
    picture(does, step) {
      swim(step, does);
      game.draw();
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
    },
  };
}
