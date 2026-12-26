// Every graphics option in the real game: a picture of each, what it costs, and a change of detail in the middle of a voyage.
// options: quick=1 leaves out the single options. Each of them stands for a button, those without a value turn something off
const SINGLE = ['resolution0.5', 'resolution1.5', 'cloudslow', 'cloudsfinest', 'edgesoff', 'glowoff', 'shafts', 'film', 'brightness1.8'];
const KEPT = /\breliefOf\b/; // the relief of its skin is painted once for every species, see src/life/skins.js

export default async ({ page, game, complete, pastStory, run, shot, check, log, options }) => {
  await complete();
  /** presses a button of the page while the game is free to answer, and waits until everything is built */
  const press = (selector) =>
    game(async (button) => {
      window.game.hold(false);
      document.querySelector(button).click();
      await new Promise((go) => setTimeout(go, 100));
      while (window.game.menus.open === 'loading') await new Promise((go) => setTimeout(go, 100));
      await window.game.complete;
      window.game.hold(true);
    }, selector);
  const choose = (id) => press(`#settings [data-id="${id}"]`);
  const graphics = () => press('#settingsTabs [data-tab="graphics"]');
  /** milliseconds for one picture, until the graphics card is really through */
  const cost = () =>
    game(() => {
      const gl = window.game.renderer.getContext();
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      window.game.draw();
      wait();
      const began = performance.now();
      for (let i = 0; i < 3; i++) window.game.draw();
      wait();
      return Math.round((performance.now() - began) / 3);
    });
  const look = async (name) => {
    const notes = await page.locator('#settingsPage .note').allInnerTexts();
    log(`${name.padEnd(14)} ${String(await cost()).padStart(6)} ms  ${notes.filter((note) => /pixels right|mix/.test(note)).join(' / ')}`);
    await shot(name);
  };
  await press('#title [data-show="settings"]');
  await graphics();
  await look('title');
  for (const id of options.quick ? [] : SINGLE) {
    await choose('qualityauto');
    await choose('brightness1');
    await choose(id);
    await look(id);
  }
  await choose('brightness1');
  await choose('qualityauto');

  // on the way, far from the start
  await press('#settings [data-back]');
  await press('#watch');
  await game(() => window.game.hold(false));
  await pastStory();
  await run(40);
  const where = () =>
    game(() => {
      const { player, state, parts, renderer } = window.game;
      const { textures, geometries } = renderer.info.memory;
      const [at, forward] = [player.position.toArray(), player.forward.toArray()];
      const { song, auto, mode, awake } = state;
      return { at, forward, song, auto, mode, awake: awake.size, near: parts.flight.near.name, textures, geometries };
    });
  // Every texture that is made from now on, and who made it. How many there are depends on what was already in the picture, what is left of the old ones does not
  await game(() => {
    const gl = window.game.renderer.getContext();
    const { createTexture, deleteTexture } = gl;
    const made = new Map();
    gl.createTexture = () => {
      const texture = createTexture.call(gl);
      made.set(texture, new Error().stack);
      return texture;
    };
    gl.deleteTexture = (texture) => {
      made.delete(texture);
      deleteTexture.call(gl, texture);
    };
    let old = new Map();
    const callers = (stack) => [...stack.matchAll(/^\s*(?:at )?([\w$.]+)(?: \(|@)/gm)].map(([, name]) => name).join(' < ');
    window.textures = {
      remember: () => void (old = new Map(made)),
      left: () => [...old].filter(([texture]) => made.has(texture)).map(([, stack]) => callers(stack)),
    };
  });
  const before = await where();
  await game(() => (window.game.hold(false), window.game.pause(true), window.game.hold(true)));
  await press('#pause [data-show="settings"]');
  const first = {}; // how many shapes each level had on the graphics card the first time
  for (const level of ['high', 'low', 'mid', 'low', 'mid']) {
    await game(() => window.textures.remember());
    await choose('detail' + level);
    const now = await where();
    const left = (await game(() => window.textures.left())).filter((callers) => !KEPT.test(callers));
    const far = Math.hypot(...now.at.map((x, i) => x - before.at[i]));
    const turned = Math.acos(
      Math.min(
        1,
        now.forward.reduce((sum, x, i) => sum + x * before.forward[i], 0),
      ),
    );
    const { mode, auto, song, awake, near, textures, geometries } = now;
    const isThere = far < 5 && turned < 0.02 && near === before.near && mode === 'paused';
    check(
      `detail ${level}: you are where you were`,
      isThere,
      `${far.toFixed(1)} units and ${turned.toFixed(2)} radians away, near ${near}, ${mode}`,
    );
    const isKept = Math.abs(song - before.song) < 1 && auto === before.auto && awake === before.awake;
    check(
      '    with what you had',
      isKept,
      `song ${before.song.toFixed(0)} and now ${song.toFixed(0)}, autopilot ${auto}, ${awake} worlds awake`,
    );
    first[level] ??= geometries;
    // A shape moves to the card when it is seen for the first time, so there may be one or two more than at first. What is left over would be dozens
    const isClean = !left.length && geometries <= first[level] + 2;
    check('    and nothing is left over from before', isClean, [`${textures} textures, ${geometries} shapes`, ...left]);
    await look('detail-' + level);
  }
  await press('#settings [data-back]');
  await press('#pause [data-do="resume"]');
  await run(5);
  const after = await where();
  check('it goes on', after.mode === 'play' && after.at.some((x, i) => Math.abs(x - before.at[i]) > 1), after);
  await shot('goes-on');
};
