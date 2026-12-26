// What the bodies are made of, and how they hold themselves. Without a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finish } from '../src/core/slices.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { DETAIL } from '../src/life/anatomy/detail.js';
import { OFF_CHART, PART } from '../src/life/anatomy/parts.js';
import { createAnimal, pointsOf } from './bodies.mjs';

const { growAnimal } = await import('../src/life/anatomy.js');
const DT = 1 / 60;

test('blowholes and back fins are where nature has put them', () => {
  for (const species of SPECIES_IDS) {
    const animal = createAnimal(species, { detail: 'low' });
    animal.uniforms.uWave.value[1] = 0; // it lies still
    animal.place();
    const sides = animal.blowholes.map(({ x }) => Math.sign(Math.round((x / animal.length) * 1000)));
    assert.equal(sides.length, SPECIES[species].blowholes, species);
    // the left side is +x. A sperm whale has its only one on the left, the other toothed whales in the middle
    const expected = { 0: [], 1: [species === 'spermwhale' ? 1 : 0], 2: [1, -1] }[sides.length];
    assert.deepEqual(sides, expected, `${species}: its blowholes are on the wrong side`);
    const height = animal.uniforms.uBackFin.value / animal.length;
    if (['spermwhale', 'narwhal', 'manta'].includes(species)) assert.equal(height, 0, `${species} has a back fin that bends`);
    else assert.ok(height > 0.015 && height < 0.3, `${species}: its back fin is ${height.toFixed(3)} of its length high`);
  }
  const [bull, cow] = [true, false].map((wanted) => {
    let animal = null;
    for (let seed = 1; animal?.bull !== wanted; seed++) animal = createAnimal('orca', { seed, detail: 'low' });
    return animal.uniforms.uBackFin.value;
  });
  assert.ok(bull > 1.7 * cow, `the back fin of an orca bull is ${bull.toFixed(2)} units high, that of a cow ${cow.toFixed(2)}`);
});

test('head and spine bend the same way, also on its back', () => {
  for (const species of SPECIES_IDS) {
    if (species === 'manta') continue; // it has no neck
    for (const halves of [0, 1])
      for (const [yaw, lift] of [
        [0.8, 0],
        [-0.8, 0],
        [0, 0.8],
        [0, -0.8],
      ]) {
        const animal = createAnimal(species, { detail: 'low' }).turnOver(halves);
        for (let i = 0; i < 5 / DT; i++) animal.swim(DT, {});
        for (let i = 0; i < 2 / DT; i++) animal.swim(DT, { yaw, lift });
        const { uTurn, uHead } = animal.uniforms;
        const how = `${species}${halves ? ' on its back' : ''}, yaw ${yaw}, lift ${lift}`;
        const axis = yaw ? 0 : 1; // to the side, or up along its back
        assert.ok(uTurn.value[axis] * (yaw || lift) * (halves ? -1 : 1) > 0, `${how}: the spine bends the wrong way`);
        assert.ok(uTurn.value[axis] * uHead.value[axis] > 0, `${how}: the head turns against the spine`);
      }
  }
});

test('the tusk of a narwhal is wound to the left, also when it is drawn coarsely', () => {
  for (const detail of ['high', 'low']) {
    let animal = null;
    for (let seed = 1; !animal?.bull; seed++) animal = createAnimal('narwhal', { seed, detail });
    const { position, aI } = animal.mesh.geometry.attributes;
    // where the crest of a ridge lies in every ring of the tusk, that is where it stands out farthest from its groove
    const rings = new Map();
    for (let i = 0; i < position.count; i++) {
      if (aI.getX(i) !== PART.tusk) continue;
      const along = aI.getZ(i);
      if (!rings.has(along)) rings.set(along, []);
      rings.get(along).push(aI.getW(i));
    }
    const crests = [...rings.keys()]
      .sort((a, b) => a - b)
      .map((along) => {
        const depths = rings.get(along).slice(0, -1); // the last point is the first one again
        const wave = [Math.cos, Math.sin].map((f) => depths.reduce((sum, d, j) => sum + d * f((4 * Math.PI * j) / depths.length), 0));
        return Math.atan2(wave[1], wave[0]) / 2; // two ridges, half a turn apart
      });
    let turns = 0;
    for (let i = 1; i < crests.length; i++) {
      const step = (crests[i] - crests[i - 1]) / Math.PI;
      turns += (step - Math.round(step)) / 2;
    }
    // angles run from its left side over its back to the right one, and whoever looks to the tip calls that a turn to the right
    assert.ok(turns < -5, `${detail}: from ring to ring its ridges make ${turns.toFixed(1)} turns`);
  }
});

/** the height at which an upright line through x and z meets a triangle, or null */
function meets([a, b, c], x, z) {
  const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
  if (Math.abs(area) < 1e-14) return null;
  const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area;
  const v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
  // with a hair of tolerance, or a point right on the line between two of them would meet neither
  return u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6 ? null : a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
}

/** the triangles of its mesh, each as the numbers of its three corners */
const trianglesOf = ({ mesh: { geometry } }) =>
  Array.from({ length: geometry.index.count / 3 }, (_, i) => [0, 1, 2].map((k) => geometry.index.getX(i * 3 + k)));
const middleOf = (places) => [0, 1, 2].map((k) => places.reduce((sum, place) => sum + place[k] / places.length, 0));

test('no mouth is empty, and from afar it has as many teeth as from close by', () => {
  const inside = { lunge: ['baleen', 'tongue'], snap: ['tooth'], suction: ['tongue'], filter: [] }; // the sieve of those that filter is painted
  for (const species of SPECIES_IDS) {
    const teeth = Object.keys(DETAIL).map((detail) => {
      const { aI } = createAnimal(species, { detail }).mesh.geometry.attributes;
      const count = (part) => Array.from({ length: aI.count }, (_, i) => aI.getX(i)).filter((mark) => mark === part).length;
      for (const part of inside[SPECIES[species].feeding])
        assert.ok(count(PART[part]) > 20, `${species}, ${detail}: where is its ${part}?`);
      const { rows, sides } = DETAIL[detail].teeth;
      return count(PART.tooth) / ((rows + 1) * (sides + 1));
    });
    assert.equal(new Set(teeth).size, 1, `${species}: it has ${teeth.join(', ')} teeth`);
  }
});

test('the inside of a closed mouth never sticks out through the skin', () => {
  for (const [species, detail] of [...SPECIES_IDS.map((id) => [id, 'low']), ['manta', 'high']]) {
    const animal = createAnimal(species, { detail });
    const { aI } = animal.mesh.geometry.attributes;
    const corners = trianglesOf(animal);
    const at = pointsOf(animal);
    const places = (list) => list.map(at);
    const skin = corners.filter(([i]) => aI.getX(i) === PART.body).map(places);
    const ways = { [PART.floor]: [-1], [PART.palate]: [1], [PART.baleen]: [-1, 1], [PART.tooth]: [-1, 1], [PART.tongue]: [-1, 1] };
    let [outside, looked] = [0, 0];
    for (const list of corners) {
      const part = aI.getX(list[0]);
      if (!ways[part]) continue;
      const [across, deep] = [1, 2].map((k) => list.reduce((sum, i) => sum + aI.getComponent(i, k) / 3, 0));
      if (ways[part].length === 1 && (Math.abs(across) > 0.8 || deep < 0.06)) continue; // there it meets the lips
      const [x, y, z] = middleOf(places(list));
      // below the floor and above the palate there has to be skin, and on both sides of what grows between them. Nobody sees a millimetre
      const isInside = ways[part].every((way) =>
        skin.some((triangle) => {
          const height = meets(triangle, x, z);
          return height !== null && (height - y) * way > -0.0004 * animal.length;
        }),
      );
      looked++;
      if (!isInside) outside++;
    }
    assert.ok(looked > 50, `${species}: only ${looked} places to look at`);
    assert.equal(outside, 0, `${species}, ${detail}: ${outside} of ${looked} pieces of its mouth lie outside of its skin`);
  }
});

test('no fold of the skin comes up into an open mouth, and nothing falls out of it, also when the throat is full', () => {
  for (const species of SPECIES_IDS)
    for (const [detail, pouch] of [
      ['low', 0],
      ['high', 0],
      ['low', 1],
    ]) {
      const animal = Object.assign(createAnimal(species, { detail }), { gape: 1, pouch });
      for (let i = 0; i < 3 / DT; i++) animal.swim(DT, {});
      const { aI, aJ } = animal.mesh.geometry.attributes;
      const at = pointsOf(animal);
      const lowerJaw = [];
      const inside = [];
      for (const list of trianglesOf(animal)) {
        const part = aI.getX(list[0]);
        const places = list.map(at);
        if (part === PART.body && list.some((i) => aJ.getX(i) > 0 || aJ.getY(i) > 0)) lowerJaw.push(places);
        const [across, deep] = [1, 2].map((k) => list.reduce((sum, i) => sum + aI.getComponent(i, k) / 3, 0));
        if ((part === PART.floor || part === PART.tongue) && Math.abs(across) < 0.8 && deep > 0.06) inside.push(middleOf(places)); // the edges are lips
      }
      let wrong = 0;
      for (const [x, y, z] of inside)
        for (const triangle of lowerJaw) {
          const height = meets(triangle, x, z);
          if (height !== null && height - y > 0.0004 * animal.length) wrong++;
        }
      assert.ok(inside.length > 50, `${species}: only ${inside.length} places to look at`);
      assert.equal(
        wrong,
        0,
        `${species}, ${detail}, throat ${pouch}: over ${wrong} of ${inside.length} pieces of its mouth lies the skin of its jaw`,
      );
    }
});

/** the edges of a sheet, those that belong to one of its triangles only */
function borderOf(triangles) {
  const edges = new Map();
  for (const corners of triangles)
    corners.forEach((a, k) => {
      const b = corners[(k + 1) % 3];
      const name = `${Math.min(a, b)} ${Math.max(a, b)}`;
      edges.set(name, edges.has(name) ? null : [a, b]);
    });
  return [...edges.values()].filter(Boolean);
}
/** how far a point is from an edge */
function distanceTo([a, b], point) {
  const way = a.map((v, k) => b[k] - v);
  const square = way.reduce((sum, v) => sum + v * v, 0);
  const share = square && Math.min(1, Math.max(0, way.reduce((sum, v, k) => sum + v * (point[k] - a[k]), 0) / square));
  return Math.hypot(...a.map((v, k) => v + way[k] * share - point[k]));
}

test('the floor of a mouth ends at its lips and at the palate, so nobody looks into the body past it', () => {
  for (const species of SPECIES_IDS)
    for (const [gape, pouch] of [
      [1, 0],
      [1, 1],
      [0.15, 1],
    ]) {
      const animal = Object.assign(createAnimal(species, { detail: 'high' }), { gape, pouch });
      for (let i = 0; i < 3 / DT; i++) animal.swim(DT, {});
      const { aI } = animal.mesh.geometry.attributes;
      const at = pointsOf(animal);
      const triangles = trianglesOf(animal);
      const border = (part) => borderOf(triangles.filter(([i]) => aI.getX(i) === part));
      const around = [...border(PART.body), ...border(PART.palate)].map((edge) => edge.map(at));
      const sides = [...new Set(border(PART.floor).flat())].filter((i) => Math.abs(aI.getY(i)) > 0.99);
      const gap = Math.max(...sides.map((i) => Math.min(...around.map((edge) => distanceTo(edge, at(i))))));
      assert.ok(sides.length > 30, `${species}: only ${sides.length} places to look at`);
      assert.ok(
        gap < 0.005 * animal.length,
        `${species}, open ${gape}, throat ${pouch}: a gap of ${gap.toFixed(3)} units beside its mouth`,
      );
    }
});

test('teeth stand inside the lips, however far the mouth is open', () => {
  const toothed = SPECIES_IDS.filter((id) => id === 'spermwhale' || SPECIES[id].feeding === 'snap');
  for (const species of toothed)
    for (const detail of ['low', 'high']) {
      const animal = createAnimal(species, { detail });
      const { position, aI, aJ, uv } = animal.mesh.geometry.attributes;
      const index = animal.mesh.geometry.index.array;
      const unit = animal.uniforms.uUnit.value;
      /** seen from its own jaw a tooth only comes out of hiding while the mouth opens. shown: how far it has come, 0 to 1 */
      const pointAt = (i, shown) => {
        const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
        const hidden = (1 - shown) * unit;
        return [x - (uv.getX(i) - OFF_CHART[0]) * hidden, y - (uv.getY(i) - OFF_CHART[1]) * hidden, z];
      };
      // the skin of the head and that of the lower jaw, which goes along with the teeth in it
      const skins = [[], []];
      const teeth = [new Set(), new Set()];
      for (let i = 0; i < index.length; i += 3) {
        const list = [index[i], index[i + 1], index[i + 2]];
        const jaw = aJ.getX(list[0]) > 0.5 ? 1 : 0;
        if (aI.getX(list[0]) === PART.tooth) for (const point of list) teeth[jaw].add(point);
        if (aI.getX(list[0]) !== PART.body || aI.getZ(list[0]) > 0.4) continue;
        const places = list.map((point) => [position.getX(point), position.getY(point), position.getZ(point)]);
        const [across, along] = [0, 2].map((k) => places.map((place) => place[k]));
        skins[jaw].push({ places, from: [Math.min(...across), Math.min(...along)], to: [Math.max(...across), Math.max(...along)] });
      }
      assert.ok(teeth[0].size + teeth[1].size > 100, `${species}: only ${teeth[0].size + teeth[1].size} points of teeth`);
      let outside = 0;
      for (const shown of [0.3, 0.6, 1])
        for (const jaw of [0, 1])
          for (const point of teeth[jaw]) {
            const [x, y, z] = pointAt(point, shown);
            // above it there has to be the skin of the head, or below it that of the lower jaw. Nobody sees a millimetre
            const isInside = skins[jaw].some(({ places, from, to }) => {
              if (x < from[0] || x > to[0] || z < from[1] || z > to[1]) return false;
              const height = meets(places, x, z);
              return height !== null && (jaw ? y - height : height - y) > -0.0004 * animal.length;
            });
            if (!isInside) outside++;
          }
      assert.equal(outside, 0, `${species}, ${detail}: ${outside} points of its teeth stand outside of its lips`);
    }
});

test('two animals that grow at the same time, a slice of one and a slice of the other, become the same as if each was built at once', () => {
  const words = ({ geometry, form, ...rest }) => [
    JSON.stringify(rest),
    ...Object.entries(geometry.attributes).map(([name, { array }]) => `${name} ${Buffer.from(array.buffer).toString('base64')}`),
    geometry.index.array.join(),
  ];
  const begin = (species, variant) => growAnimal(species, SPECIES[species].length, 'mid', variant);
  const grown = { bull: false, young: 0 };
  for (const [i, species] of SPECIES_IDS.entries()) {
    const other = SPECIES_IDS[(i + 1) % SPECIES_IDS.length];
    const pair = [begin(species, grown), begin(other, { bull: false, young: 1 })];
    const made = [null, null];
    let slices = 0;
    while (made.includes(null))
      pair.forEach((work, k) => {
        if (made[k]) return;
        const { done, value } = work.next();
        if (done) made[k] = value;
        else if (!k) slices++;
      });
    assert.ok(slices > 9, `${species} is built in ${slices} slices`);
    assert.ok(words(made[0]).join() === words(finish(begin(species, grown))).join(), species);
    assert.ok(words(made[1]).join() === words(finish(begin(other, { bull: false, young: 1 }))).join(), `a young ${other}`);
  }
});
