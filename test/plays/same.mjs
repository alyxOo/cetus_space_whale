// Proves that a change of the code did not change the game. Everything it does is repeatable, so two builds that behave alike give the same numbers:
// every shape, shader, colour and place in the scene, every sound that is asked for, every picture.
//   node build.mjs --test && node test/game.mjs test/plays/same.mjs steady=1 320 180 save=shots/before.json     before the change
//   node build.mjs --test && node test/game.mjs test/plays/same.mjs steady=1 320 180 with=shots/before.json     after it
// options: only=cetus|solar|endless, species=orca,manta, seconds=12 for each species
import fs from 'node:fs';

const EVERYBODY = ['humpback', 'bluewhale', 'spermwhale', 'orca', 'dolphin', 'narwhal', 'whaleshark', 'hammerhead', 'manta'];
const PARTS = [
  { voyage: 'cetus', species: EVERYBODY },
  { voyage: 'solar', species: ['dolphin', 'spermwhale'] },
  { voyage: 'endless', seed: 5, species: ['manta', 'orca'] },
];

export default async ({ page, game, complete, check, log, options }) => {
  const seconds = Number(options.seconds ?? 12);
  await complete();
  await page.evaluate(prepare);
  const found = {};
  const note = async (name) => {
    found[name] = await page.evaluate(() => window.look());
    log(name, found[name].picture);
  };
  await note('title');
  await game((all) => all.forEach((s) => (window.game.logbook.animals[s] = 9)), EVERYBODY);
  for (const { voyage, seed = 1, species } of PARTS) {
    if (options.only && options.only !== voyage) continue;
    const wanted = species.filter((s) => !options.species || options.species.split(',').includes(s));
    if (!wanted.length) continue;
    await game(
      async (wish) => {
        window.steady.run(false);
        await window.game.start(wish);
        window.game.hold(true);
        await window.game.complete;
        window.steady.run(true);
      },
      { voyage, seed, species: wanted[0], auto: true },
    );
    for (const s of wanted) {
      await game((id) => window.game.swimAs(id), s);
      for (const part of [0.4, 0.6]) {
        await page.evaluate((time) => window.swim(time), seconds * part);
        await note(`${voyage} ${s} ${part === 0.4 ? 'early' : 'late'}`);
      }
    }
  }
  if (options.save) fs.writeFileSync(options.save, JSON.stringify(found));
  if (options.with) check('the game is the same as before', compare(JSON.parse(fs.readFileSync(options.with, 'utf8')), found, log));
};

/** tells every difference. Returns whether there is none */
function compare(before, after, log) {
  let same = true;
  for (const [name, now] of Object.entries(after)) {
    const then = before[name];
    if (!then) {
      same = false;
      log(`NOTHING TO COMPARE ${name} WITH, it was saved with other options`);
      continue;
    }
    const lines = [];
    if (then.picture !== now.picture) lines.push('the picture');
    for (const [what, value] of Object.entries(now.state))
      if (then.state[what] !== value) lines.push(`${what}: ${then.state[what]} -> ${value}`);
    if (then.things.length !== now.things.length) lines.push(`${then.things.length} -> ${now.things.length} things in the scene`);
    let shown = 0;
    now.things.forEach(([label, ...values], i) => {
      const [oldLabel, ...old] = then.things[i] ?? ['nothing'];
      const off = ['place', 'shape', 'material', 'shader', 'values'].filter((_, k) => values[k] !== old[k]);
      if ((label !== oldLabel || off.length) && shown++ < 12)
        lines.push(`${label}${label === oldLabel ? '' : ' was ' + oldLabel}: ${off.join(', ')}`);
    });
    if (shown > 12) lines.push(`and ${shown - 12} more`);
    if (lines.length) {
      same = false;
      log(`DIFFERENT ${name}\n    ${lines.join('\n    ')}`);
    }
  }
  log(same ? 'THE SAME' : 'NOT THE SAME');
  return same;
}

/** runs inside the page */
function prepare() {
  const { game, steady } = window;
  const heard = [];
  for (const [name, value] of Object.entries(Object.getOwnPropertyDescriptors(game.audio)))
    if (typeof value.value === 'function')
      game.audio[name] = (...args) => {
        const result = value.value(...args);
        if (!['speed', 'near', 'singMove', 'filterRush', 'inCloud'].includes(name)) heard.push([name, ...args]);
        return result;
      };

  /** a short word for a lot of numbers */
  const hash = (bytes, h = 0x811c9dc5) => {
    const whole = bytes.byteLength >> 2;
    const words =
      bytes.byteOffset % 4 ? new Uint32Array(bytes.slice(0, whole * 4).buffer) : new Uint32Array(bytes.buffer, bytes.byteOffset, whole);
    for (let i = 0; i < whole; i++) h = Math.imul(h ^ words[i], 0x01000193) ^ (h >>> 15);
    for (let i = whole * 4; i < bytes.byteLength; i++) h = Math.imul(h ^ bytes[i], 0x01000193) ^ (h >>> 15);
    return (h >>> 0).toString(36);
  };
  const ofText = (text) => hash(new TextEncoder().encode(text));
  const ofArray = (array) => hash(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  const known = new WeakMap();
  const ofAttribute = (attribute) => {
    const source = attribute.data ?? attribute;
    const old = known.get(source);
    if (old?.version === source.version) return old.word;
    const word = ofArray(source.array);
    known.set(source, { version: source.version, word });
    return word;
  };
  const plain = (value) => {
    if (value === null || value === undefined) return 'none';
    if (value.isTexture) return `texture ${value.image?.width ?? ''}`;
    if (value.toArray) return value.toArray().join();
    if (ArrayBuffer.isView(value)) return ofArray(value);
    if (Array.isArray(value)) return value.map(plain).join(';');
    return typeof value === 'object' ? Object.values(value).map(plain).join(';') : String(value);
  };
  const LOOK = [
    'side',
    'transparent',
    'depthWrite',
    'depthTest',
    'depthFunc',
    'blending',
    'blendSrc',
    'blendDst',
    'blendEquation',
    'premultipliedAlpha',
  ];
  const shaderWords = new Map();
  const shaderOf = (m) => {
    const code = (m.vertexShader ?? '') + '|' + (m.fragmentShader ?? '');
    if (!shaderWords.has(code)) shaderWords.set(code, ofText(code.replace(/\s+/g, '')));
    return shaderWords.get(code);
  };
  const thing = (o, path) => {
    const g = o.geometry;
    const materials = [o.material ?? []].flat();
    return [
      `${path} ${o.type} ${o.name}`,
      [o.visible, o.renderOrder, o.layers.mask, o.frustumCulled, ofText(o.matrixWorld.elements.join())].join(' '),
      g
        ? [
            ...Object.keys(g.attributes)
              .sort()
              .map((k) => k + ofAttribute(g.attributes[k])),
            g.index ? ofAttribute(g.index) : '',
            g.drawRange.start,
            g.drawRange.count,
            g.instanceCount ?? '',
            o.count ?? '',
            o.instanceMatrix ? ofAttribute(o.instanceMatrix) : '',
          ].join(' ')
        : '',
      materials.map((m) => m.type + LOOK.map((k) => m[k]).join() + JSON.stringify(m.defines ?? {})).join(' '),
      materials.map(shaderOf).join(' '),
      materials
        .map((m) =>
          ofText(
            Object.keys(m.uniforms ?? {})
              .sort()
              .map((k) => k + '=' + plain(m.uniforms[k].value))
              .join('|'),
          ),
        )
        .join(' '),
    ];
  };
  window.look = () => {
    game.draw();
    const picture = ofText(document.querySelector('canvas').toDataURL('image/png'));
    const things = [];
    const walk = (o, path) => {
      things.push(thing(o, path));
      o.children.forEach((child, i) => walk(child, path + '/' + i));
    };
    let root = game.player.mesh;
    while (root.parent) root = root.parent;
    walk(root, '');
    const { flight, life, swarms, rules, pilot } = game.parts;
    const places = (list) => ofText((list ?? []).map((m) => (m.position ?? m.center ?? m.place)?.toArray?.().join() ?? '').join(';'));
    const state = {
      position: game.player.position.toArray().join(),
      heading: game.player.heading.toArray().join(),
      flight: [flight.speed, flight.yaw, flight.lift, flight.room].join(),
      krill: game.state.krill,
      awake: [...game.state.awake].join(),
      visited: [...game.state.visited].join(),
      swarms: places(swarms.list),
      groups: life.groups.map((g) => `${g.species} ${g.members.length} ${places(g.members)}`).join(' | '),
      goal: `${pilot.scene} ${pilot.goal?.kind ?? ''} ${pilot.goal?.thing?.id ?? pilot.goal?.thing?.name ?? ''}`,
      target: rules.target?.id ?? rules.target?.name ?? '',
      sounds: heard.length + ' ' + ofText(JSON.stringify(heard, (key, value) => (value?.isVector3 ? value.toArray() : value))),
      page: ofText(document.getElementById('hud').textContent.replace(/\s+/g, ' ')),
    };
    return { picture, things, state };
  };
  window.swim = (time) => {
    for (let i = 0; i < Math.round(time * 30); i++) {
      steady.step(1000 / 30);
      game.tick(1 / 30);
    }
  };
  steady.run(true);
}
