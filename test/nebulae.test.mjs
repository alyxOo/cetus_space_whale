// The nebulae: that the processor and the graphics card see the same gas, where they stand in every sky, what they are called, and what lives in them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import './bodies.mjs'; // brings a stand-in for the graphics card
import { readShader } from './glsl.mjs';
import { createRandom } from '../src/core/random.js';
import { place, STARS } from '../src/data/constellation.js';
import { NEBULAE } from '../src/data/nebulae.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { check } from '../src/play/savefile/check.js';

const { dustAt, GAS, GAS_AT, gasAt, gasUniforms, showClouds } = await import('../src/render/gas.js');
const { LAMPS, lampVertex, lightBefore, OWN } = await import('../src/render/lamps.js');
const { createMaterial, GLOW, LAMP } = await import('../src/render/material.js');
const { noiseAt } = await import('../src/render/noise.js');
const { findPlace } = await import('../src/world/swarms/places.js');
const { NEBULAE_HUM } = await import('../src/audio/sounds/nebulae.js');

const KINDS = Object.keys(NEBULAE);
const { clouds } = VOYAGES.cetus;
const skies = Array.from({ length: 150 }, (_, i) => createEndless(i * 37 + 1));
const random = createRandom(5);
/** so many places in a nebula, from its middle to its edge */
const placesIn = ({ position, radius, stretch }, count) =>
  Array.from({ length: count }, () => {
    const [x, y, z] = random.ball(new Vector3()).toArray();
    return new Vector3(x * stretch[0], y * stretch[1], z * stretch[2]).multiplyScalar(radius).add(position);
  });
const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;

test('the small reader of shaders counts as GLSL does', () => {
  const code =
    'vec2 gK;\nfloat twice(float a){return a*2.;}\n// a remark\nvec3 f(vec3 p,float t){vec2 a=p.xy-.5,b=vec2(1.)/4.;a*=2.;if(t>=1.&&p.z<0.)return vec3(0.);return vec3(a.y>b.x?a:gK,-p.z*twice(t)+1.);}';
  const shader = readShader(code);
  shader.gK = [7, 8];
  assert.deepEqual(shader.f([1, 2, 3], 0.5), [1, 3, -2]);
  assert.deepEqual(shader.f([1, 0, 3], 2), [7, 8, -11]);
  assert.deepEqual(shader.f([1, 2, -3], 1), [0, 0, 0]);
});

test('the processor finds the same gas as the shader, in every kind of nebula', () => {
  const VOL = ([x, y, z]) => [noiseAt(x, y, z, 0), noiseAt(x, y, z, 1)];
  const texelFetch = ({ image }, [column, row]) => [
    ...image.data.slice((row * image.width + column) * 4, (row * image.width + column + 1) * 4),
  ];
  const shader = readShader(GAS_AT, { VOL, texelFetch, uGasLook: gasUniforms.uGasLook.value });
  const seen = new Set();
  for (const sky of [clouds, skies[3].clouds, skies[8].clouds, VOYAGES.solar.clouds]) {
    showClouds(sky, new Vector3());
    sky.forEach((nebula, row) => {
      shader.takeGas(row);
      let most = 0;
      for (const at of placesIn(nebula, 400)) {
        const q = at.clone().sub(nebula.position).divideScalar(nebula.radius).toArray();
        const [here, there] = [gasAt([nebula], at), shader.gasAt(q.map((x, i) => x / nebula.stretch[i]))];
        assert.ok(Math.abs(here - there) < 2e-4, `${nebula.gas}: ${here} and ${there} at ${q}`);
        most = Math.max(most, here);
      }
      assert.ok(most > 0.3, `${nebula.gas}: only ${most} at most`);
      seen.add(nebula.gas);
    });
  }
  for (const kind of KINDS) assert.ok(seen.has(kind), kind);
});

test('no circle shows where the rays run along a soft shell, and a thin one is met right where it is', () => {
  const shader = readShader(`vec4 gForm,gShells;${/float gasLook[^]*?\n {2}\}/.exec(GAS)[0]}`);
  const look = (s0, s1, through = 1) => shader.gasLook(s0, s1, through);
  const found = Object.entries(NEBULAE).map(([gas, { look: one }]) => {
    const [[middle]] = one.shells;
    Object.assign(shader, { gForm: [0, 1, 0, one.thin ?? 0], gShells: [middle, 1, 0, 1] });
    // a step that touches the shell with its middle, and the same step in the pixels beside that one, where it begins and ends a little later or earlier. If each
    // of them looked at the end that is closer to the shell, they would see two different places
    const places = Array.from({ length: 41 }, (_, i) => {
      const [s0, s1] = [i - 60, i + 20].map((x) => Math.hypot(middle + 0.001, x / 1000));
      return look(s0, s1, ((s1 - s0) / 0.08) ** 2);
    });
    const aside = Math.max(...places.map((place) => Math.abs(place - 0.5)));
    // and one that goes straight through it
    return [gas, aside < 0.01, +look(middle - 0.02, middle + 0.06).toFixed(6)];
  });
  assert.deepEqual(found, [
    ['pillars', true, 0.5],
    ['silk', true, 0.25],
    ['dark', true, 0.5],
    ['rings', true, 0.25],
    ['web', false, 0.25],
    ['hourglass', false, 0.25],
    ['bubble', false, 0.25],
  ]);
});

test('a nebula ends where it should, and the closest one comes first', () => {
  const eye = clouds[4].position.clone();
  showClouds(clouds, eye);
  const { uGasAt, uGasCount, uGasLong } = gasUniforms;
  assert.deepEqual([uGasCount.value, uGasLong.value[0].w, uGasAt.value[0].w], [8, 4, clouds[4].radius]);
  for (const nebula of clouds) {
    const longest = Math.max(...nebula.stretch) * nebula.radius;
    for (const way of placesIn(nebula, 40))
      assert.equal(gasAt([nebula], way.sub(nebula.position).setLength(longest).add(nebula.position)), 0);
  }
  showClouds([], eye);
  assert.equal(uGasCount.value, 0, 'in a sea nothing of them is seen');
});

test('the voyage through Cetus has all kinds, the real ones where they really are, and none in a world', () => {
  assert.equal(clouds.length, 8);
  assert.deepEqual([...new Set(clouds.map(({ gas }) => gas))].sort(), [...KINDS].sort());
  const find = (id) => clouds.find((nebula) => nebula.id === id).position;
  const flat = (p) => p.clone().setY(0);
  assert.ok(flat(find('skull')).distanceTo(place(11.764, -11.872)) < 100, 'NGC 246');
  // the ridge of the Cetus Arc: a circle of 92 degrees round a point at 351 and 27 degrees, the ridge itself some degrees wide
  const [ra, dec] = [26 - find('cetusArc').x / 7650, -5 - find('cetusArc').z / 7650];
  const to = ([a, d]) => new Vector3().setFromSphericalCoords(1, ((90 - d) * Math.PI) / 180, (a * Math.PI) / 180);
  const far = (to([ra, dec]).angleTo(to([351, 27])) * 180) / Math.PI;
  assert.ok(Math.abs(far - 46) < 6, `${far.toFixed(1)} degrees from the middle of the loop`);
  for (const { name, position, radius } of clouds)
    for (const body of VOYAGES.cetus.bodies)
      assert.ok(position.distanceTo(body.at) > radius * 0.8 + body.radius, `${name} covers ${body.name}`);
});

test('the way of the story leads past most of them, so close that nobody misses them', () => {
  const way = VOYAGES.cetus.main.map((id) => STARS[id].at);
  const ahead = new Vector3();
  const beside = ({ position, radius }) =>
    Math.min(
      ...way.slice(1).map((to, i) => {
        ahead.subVectors(to, way[i]);
        const t = Math.min(1, Math.max(0, position.clone().sub(way[i]).dot(ahead) / ahead.lengthSq()));
        return position.distanceTo(way[i].clone().addScaledVector(ahead, t)) / radius;
      }),
    );
  const close = clouds.filter((nebula) => beside(nebula) < 3.2);
  assert.ok(close.length >= 6, close.map(({ name }) => name).join());
  assert.ok(clouds.filter((nebula) => beside(nebula) < 1).length >= 4, 'and right through four of them');
});

test('whoever comes to the Skull Nebula from Diphda sees two dark eyes in it, and from beside or above it is only gas', () => {
  const skull = clouds.find(({ id }) => id === 'skull');
  const { radius, position } = skull;
  /** how much gas there is behind a point of its face, seen from `side`. x, y: so many radii to the right and up */
  const seen = (side, x, y) => {
    const right = new Vector3(0, 1, 0).cross(side).normalize();
    const up = side.clone().cross(right);
    const at = new Vector3();
    let sum = 0;
    for (let z = -1; z <= 1; z += 0.008) {
      at.copy(position).addScaledVector(right, x * radius);
      sum += gasAt([skull], at.addScaledVector(up, y * radius).addScaledVector(side, z * radius));
    }
    return sum;
  };
  /** the same in a circle, on average */
  const round = (side, x, y, wide, count = 24) =>
    mean(
      Array.from({ length: count }, (_, i) => {
        const [turn, far] = [i * 2.4, wide * Math.sqrt((i + 0.5) / count)];
        return seen(side, x + far * Math.cos(turn), y + far * Math.sin(turn));
      }),
    );
  /** how dark both eyes are at least, compared with forehead, cheeks and what is between them */
  const eyes = (side) => {
    const face = [round(side, 0, 0.1, 0.05), round(side, 0, 0.32, 0.1), round(side, -0.22, -0.3, 0.07), round(side, 0.22, -0.3, 0.07)];
    return Math.max(...[-0.23, 0.23].map((x) => round(side, x, 0, 0.07))) / mean(face);
  };
  const from = (at) => new Vector3().subVectors(at, position).normalize();
  for (const [name, at] of [
    ['the start', VOYAGES.cetus.start.position],
    ['Diphda', STARS.diphda.at],
  ])
    assert.ok(eyes(from(at)) < 0.5, `from ${name} the eyes are ${eyes(from(at)).toFixed(2)} times as bright as the face`);
  for (const [name, side] of Object.entries({ left: [-1, 0, 0.2], right: [1, 0, -0.2], above: [0.1, 1, 0.1], below: [0.1, -1, 0.1] }))
    assert.ok(eyes(new Vector3(...side).normalize()) > 0.55, `${name}: ${eyes(new Vector3(...side).normalize()).toFixed(2)}`);
});

test('in an endless sky no two of them are alike, each has a name of its own, and a number always leads to the same ones', () => {
  const first = new Set();
  for (const sky of skies) {
    const { clouds: own, seed, bodies } = sky;
    assert.equal(own.length, 5, sky.name);
    assert.equal(new Set(own.map(({ gas }) => gas)).size, 5, sky.name);
    const names = own.map(({ name }) => name);
    assert.equal(new Set(names).size, 5);
    for (const name of names) assert.ok(!bodies.some((body) => name.includes(body.name)), `${name} in ${sky.name}`);
    for (const { id, gas, facts, todo } of own) assert.ok(id === `${gas}-${seed}` && facts.length > 1 && todo);
    first.add(own[0].gas);
  }
  assert.equal(first.size, KINDS.length, 'any kind can be the first one');
  assert.deepEqual(createEndless(38).clouds, createEndless(38).clouds);
});

test('a save file brings back the nebulae that somebody has found, and only those that exist', () => {
  const phenomena = Object.fromEntries(
    ['skull', 'cetusArc', 'inkCloud', 'pillars-4711', 'dark-1', 'fog-12', 'dark-'].map((id) => [id, true]),
  );
  assert.deepEqual(Object.keys(check({ logbook: { phenomena } }).logbook.phenomena), [
    'skull',
    'cetusArc',
    'inkCloud',
    'pillars-4711',
    'dark-1',
  ]);
});

test('food gathers where the gas is, along the threads and in the shells', () => {
  for (const nebula of clouds) {
    const world = { clouds: [nebula], nearest: () => null, altitude: () => Infinity, gasAt: (p) => gasAt([nebula], p) };
    const eye = nebula.position.clone();
    const found = Array.from({ length: 120 }, () => {
      const at = new Vector3();
      assert.equal(findPlace(at, world, eye, new Vector3(0, 0, 1)), nebula);
      assert.ok(at.distanceTo(eye) >= 200);
      return gasAt([nebula], at);
    });
    const anywhere = placesIn({ ...nebula, radius: nebula.radius * 0.6, stretch: [1, 1, 1] }, 400).map((p) => gasAt([nebula], p));
    assert.ok(mean(found) > 1.15 * mean(anywhere), `${nebula.name}: ${mean(found).toFixed(2)} and ${mean(anywhere).toFixed(2)}`);
  }
});

test('small lights shine before the dust of a nebula, what lies before them hides them, and nothing else is changed by it', () => {
  const [vs, fs] = ['void main(){gl_Position=vec4(1.);}', 'void main(){gl_FragColor=vec4(1.);}'];
  const [lamp, glow] = [LAMP, GLOW].map((light) => createMaterial({ ...light, vs, fs }));
  assert.ok(
    lamp.vertexShader.includes('void corner()') && lamp.fragmentShader.includes('void shine()') && lamp.uniforms.uDust === LAMPS.uDust,
  );
  assert.ok(glow.vertexShader.endsWith(vs) && glow.fragmentShader.endsWith(fs) && !glow.uniforms.uDust);
  const { uDust, uHides } = LAMPS;
  const code = /uniform vec4 uDust[^]*?(?=void main)/.exec(lampVertex(vs))[0].replace('varying float vClear;', '');
  const shader = readShader(code, { exp: Math.exp });
  const fade = (x) => ((t) => t * t * (3 - 2 * t))(Math.min(1, Math.max(0, x)));
  const [eye, way, at] = [new Vector3(), new Vector3(), new Vector3()];
  for (const cloud of clouds.filter(({ look }) => look.dust)) {
    const { position, radius, look } = cloud;
    let hidden = 0;
    let off = 0;
    for (let i = 0; i < 300; i++) {
      random
        .ball(eye)
        .multiplyScalar(radius * 0.8)
        .add(position);
      random.ball(way).setLength(100 + (i % 6) * 100);
      lightBefore([cloud], eye);
      Object.assign(shader, { uDust: uDust.value.toArray(), uHides: uHides.value.toArray() });
      // what lies on the way, in many small steps, as the march through the gas counts it
      const far = way.length();
      let thick = 0;
      for (let t = 0.01; t < 1; t += 0.02)
        thick +=
          0.02 *
          Math.min(1, Math.max(0, dustAt(cloud, at.copy(eye).addScaledVector(way, t)))) *
          fade((far * t - 12) / (radius * 0.16 - 12));
      const [guess, real] = [shader.clearTo(way.toArray()), Math.exp((-thick * far * look.dust.opaque) / radius)];
      off += Math.abs(guess - real) / 300;
      if (real < 0.9) hidden++;
      assert.ok(Math.abs(guess - real) < 0.5, `${cloud.name}: ${guess} and not ${real}, ${far.toFixed(0)} units away`);
    }
    assert.ok(off < 0.03, `${cloud.name}: off by ${off}`);
    if (look.dust.isBehind) assert.ok(hidden > 10, `${cloud.name} hides only ${hidden}`);
  }
  // nobody has to care where no dust is near, nor behind steam and ash
  const dark = clouds.find(({ id }) => id === 'blackWhale');
  const matters = (radii, sky = clouds, hasPlumes = false) => {
    const shade = lightBefore(sky, eye.copy(dark.position).add(way.set(0, radii * dark.radius, 0)), hasPlumes);
    return [uHides.value.z, shade > 0.5];
  };
  assert.deepEqual(
    [matters(0), matters(0, clouds, true)],
    [
      [1, true],
      [0, true],
    ],
  ); // no light of the sun gets in there
  assert.deepEqual(
    [matters(3), matters(7, [dark]), matters(0, []), matters(0, VOYAGES.solar.clouds)],
    [
      [1, false],
      [0, false],
      [0, false],
      [0, false],
    ],
  );
  // the share of a pixel: nothing in the open sky and on what is solid
  const { own } = readShader(OWN);
  assert.ok(lamp.fragmentShader.includes('#define SOLID') && lamp.fragmentShader.includes('*.001,488.)'));
  assert.deepEqual([500, 499, 494, 489, 488, 300, 0.02].map(own), [0, 0, 0.5, 1, 0, 0, 0]);
});

test('each kind has a hum of its own', () => {
  assert.deepEqual(Object.keys(NEBULAE_HUM), KINDS);
});
