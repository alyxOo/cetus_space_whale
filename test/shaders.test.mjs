// The shaders are put together from many pieces, and in GLSL no name may be declared twice. Whoever adds a uniform cannot know all the others, and a graphics
// card only complains about the one world that has both. So every material of every world is read here, as the graphics card would read it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Scene, Texture, Vector3 } from 'three';
import './bodies.mjs';
import { createEndless, VOYAGES } from '../src/data/voyages.js';

const { createBody } = await import('../src/world/bodies.js');
const { createMarks } = await import('../src/world/bodies/marks.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createEffects } = await import('../src/world/effects.js');
const { createGrowth } = await import('../src/world/growth.js');
const { createVents } = await import('../src/world/vents.js');
const { pictureMaterials } = await import('../src/render/post.js');
const { renderer, scene } = await import('../src/render/stage.js');

const without = (code) => code.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
/** what is left of the code once #if and its relatives have been followed. defines: those of the material */
function preprocess(code, defines) {
  const known = new Map(Object.entries(defines ?? {}).map(([name, value]) => [name, String(value)]));
  const isTrue = (words) => {
    const numbers = words
      .replace(/defined\s*\(?\s*(\w+)\s*\)?/g, (_, name) => (known.has(name) ? 1 : 0))
      .replace(/[A-Za-z_]\w*/g, (name) => known.get(name) || 0);
    return !!new Function(`return (${numbers})`)();
  };
  const open = []; // for each #if that has not ended: is this part of it in force, and has any part been so far
  const lines = [];
  for (const line of without(code).split('\n')) {
    const [, word, rest = ''] = /^\s*#\s*(\w+)\s*(.*)$/.exec(line) ?? [];
    const isIn = open.every(({ holds }) => holds);
    if (word === 'ifdef') open.push({ holds: known.has(rest.trim()) });
    else if (word === 'ifndef') open.push({ holds: !known.has(rest.trim()) });
    else if (word === 'if') open.push({ holds: isIn && isTrue(rest) });
    else if (word === 'else') open.at(-1).holds = !open.at(-1).holds;
    else if (word === 'endif') open.pop();
    else if (word === 'define' && isIn) known.set(...(/^(\w+)\s*(.*)$/.exec(rest)?.slice(1) ?? []));
    else if (isIn) lines.push(line);
  }
  assert.equal(open.length, 0, 'an #if without an end');
  return lines.join('\n');
}
/** names that stand twice at the top of a shader: uniforms, varyings, attributes, constants and functions with the same arguments */
function doubles(code) {
  const seen = new Set();
  const twice = new Set();
  const note = (name) => (seen.has(name) ? twice.add(name) : seen.add(name));
  for (const [, list] of code.matchAll(/\b(?:uniform|varying|attribute)\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([^;]+);/g))
    for (const name of list.replace(/\[[^\]]*\]/g, '').split(',')) note(name.trim());
  for (const [, name, list] of code.matchAll(/^\s*(?:float|int|bool|vec[234]|mat[234]|void)\s+(\w+)\s*\(([^)]*)\)\s*\{/gm)) {
    const types = list
      .split(',')
      .map(
        (argument) =>
          argument
            .trim()
            .replace(/^(in|out|inout|const)\s+/, '')
            .split(/\s+/)[0],
      )
      .join();
    note(`${name}(${types})`);
  }
  return [...twice];
}
/** reads the two shaders of a material. who: whose it is, for the message */
function check(material, who) {
  if (!material?.fragmentShader) return;
  const shared = ['position', 'normal', 'uv']; // three.js declares these by itself
  for (const [stage, code] of [
    ['vertex', material.vertexShader],
    ['fragment', material.fragmentShader],
  ])
    assert.deepEqual(
      doubles(preprocess(code, material.defines)).filter((name) => !shared.includes(name)),
      [],
      `${who}, ${stage} shader`,
    );
}
const checkAll = (object, who) => object.traverse((part) => [part.material].flat().forEach((material) => check(material, who)));

test('the reader finds a name that stands twice, and only where it counts', () => {
  assert.deepEqual(doubles('uniform vec4 uA,uB;\nuniform float uB;'), ['uB']);
  assert.deepEqual(doubles('float f(vec3 p){}\nfloat f(vec2 p){}\nfloat f(vec3 q){}'), ['f(vec3)']);
  const code =
    '#ifdef SEA\nuniform float uA;\n#else\nuniform vec2 uA;\n#endif\n#if CLOUDS>1\nuniform float uB;\n#endif\nuniform float uB; // uniform float uB;';
  assert.deepEqual(doubles(preprocess(code, { SEA: 1, CLOUDS: 1 })), []);
  assert.deepEqual(doubles(preprocess(code, { CLOUDS: 2 })), ['uB']);
});

test('no name is declared twice in any material of any world', () => {
  const picture = () => new Texture();
  let count = 0;
  for (const voyage of [VOYAGES.cetus, VOYAGES.solar, createEndless(1), createEndless(2), createEndless(3)])
    for (const spec of voyage.bodies) {
      if (spec.kind === 'star') continue;
      const parent = new Group();
      const maps = spec.map ? { map: picture(), extra: picture(), night: picture() } : null;
      createBody({ spec, maps }, { sunAt: new Vector3(1e6, 0, 0), parent, awake: true, marks: createMarks(), waves: createWaves() });
      checkAll(parent, `${voyage.id} ${spec.id}`);
      count++;
    }
  assert.ok(count > 60, `${count} worlds`);
});

test('nor in the passes of the picture, in the effects and in what blows out of a ground', () => {
  pictureMaterials.forEach((material, i) => check(material, `pass ${i}`));
  const effects = createEffects();
  effects.meshes.forEach((mesh) => check(mesh.material, 'effects'));
  const parent = new Scene();
  createVents({ voyage: VOYAGES.cetus, bodies: [], waves: createWaves(), parent });
  checkAll(parent, 'vents');
  checkAll(scene, 'the scene');
});

test('nor in what grows, on open ground, in a sea and under ice', async () => {
  const seen = [];
  Object.assign(renderer, { compileAsync: async (object) => seen.push(object) }); // whatever gets ready behind the title comes past here
  const waves = createWaves();
  const parent = new Group();
  const specs = VOYAGES.cetus.bodies.filter(({ id }) => ['thetaCeti', 'kaffaljidhma'].includes(id));
  const options = { sunAt: new Vector3(1e6, 0, 0), parent, awake: true, marks: createMarks(), waves };
  const growth = createGrowth({ bodies: specs.map((spec) => createBody({ spec, maps: null }, options)), waves, parent });
  await growth.openNext();
  seen.forEach((object) => checkAll(object, 'growth'));
  const materials = new Set();
  for (const object of seen) object.traverse(({ material }) => material && materials.add(material));
  assert.ok(materials.size >= 4, `only ${materials.size} materials`); // two for the roots, one for the shade and one for all plants
});
