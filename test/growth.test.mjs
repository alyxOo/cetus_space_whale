// What grows on worlds, as far as it can be tried without a picture: the grid over a world, and that the same plants stand at the same place for ever.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Matrix3, PerspectiveCamera, Vector3 } from 'three';
import { at, openWorld } from './card.mjs';
import { createRandom } from '../src/core/random.js';
import { VOYAGES } from '../src/data/voyages.js';

const { createWaves } = await import('../src/world/bodies/waves.js');
const { createGrowth } = await import('../src/world/growth.js');
const { createBeds, NUMBERS, PLACES, shareOf } = await import('../src/world/growth/beds.js');
const { aimAt } = await import('../src/world/growth/gap.js');
const { createGrid } = await import('../src/world/growth/grid.js');
const { whatGrows } = await import('../src/world/growth/grounds.js');
const { createSight } = await import('../src/world/growth/sight.js');

const R = 3750;
/** directions of all kinds: the middles, edges and corners of the cube, and some by chance */
function directions(count) {
  const random = createRandom(5);
  const list = [];
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) list.push(new Vector3(x, y, z).normalize());
  while (list.length < count) list.push(random.ball().normalize());
  return list;
}

test('the cells around a place are exactly those that a circle touches, also across the edges and corners of the cube', () => {
  for (const [radius, wide, reach] of [
    [R, 220, 480],
    [700, 60, 330],
    [9900, 500, 600],
  ]) {
    const grid = createGrid(radius, wide);
    const angle = reach / radius;
    const middle = new Vector3();
    for (const eye of directions(60)) {
      const found = new Map();
      grid.around(eye, angle, middle, (cell, closeness) => {
        assert.ok(!found.has(cell), 'a cell was found twice');
        assert.ok(Math.abs(closeness - middle.dot(eye)) < 1e-9);
        found.set(cell, middle.clone());
      });
      // places all over the circle, and the cells in which they lie: every one of them has to be there
      const random = createRandom(9);
      const [side, over] = [new Vector3(), new Vector3()];
      side.crossVectors(eye, Math.abs(eye.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize();
      over.crossVectors(eye, side);
      for (let i = 0; i < 300; i++) {
        const [far, way] = [angle * Math.sqrt(random()), random() * 7];
        const p = eye.clone().multiplyScalar(Math.cos(far));
        p.addScaledVector(side, Math.sin(far) * Math.cos(way)).addScaledVector(over, Math.sin(far) * Math.sin(way));
        const close = [...found.values()].some((at) => at.angleTo(p) <= grid.corner + 1e-6);
        assert.ok(close, `nothing around ${p.toArray().map((x) => x.toFixed(3))}`);
      }
      for (const at of found.values()) assert.ok(at.angleTo(eye) <= angle + grid.corner + 1e-6, 'a cell that is too far away');
    }
  }
});

test('all cells of a world are nearly equally large, and no two of them lie on each other', () => {
  const grid = createGrid(R, 400);
  const middle = new Vector3();
  const all = new Map();
  for (const eye of directions(400)) grid.around(eye, 0.3, middle, (cell) => all.set(cell, middle.clone()));
  const share = (4 * Math.PI * R * R) / all.size; // so much ground belongs to each of them
  assert.ok(share > 0.7 * 400 ** 2 && share < 1.05 * 400 ** 2, `${share.toFixed(0)} square units each`);
  const list = [...all.entries()];
  const [a, b] = [new Vector3(), new Vector3()];
  for (const [cell, at] of list.slice(0, 200)) {
    // from one corner to the opposite one it is never much more than the diagonal of a square
    const wide = grid.placeIn(cell, 0, 0, a).distanceTo(grid.placeIn(cell, 1, 1, b)) * R;
    assert.ok(wide > 380 && wide < 660, `${wide.toFixed(0)} units from corner to corner`);
    for (const [other, there] of list)
      if (other !== cell) assert.ok(there.distanceTo(at) * R > 230, `${cell} and ${other} lie on each other`);
  }
});

/** a world without a picture. height(direction): that of its ground in units, below 0 in a sea */
function worldOf(height, { radius = R, highest = 90, deep = 100, seed = 7 } = {}) {
  const group = new Group();
  group.position.set(30000, -8000, 12000);
  group.quaternion.set(0.1, 0.5, -0.2, 0.6).normalize(); // it has turned
  const back = group.quaternion.clone().invert();
  const position = group.position;
  const own = {
    group,
    inward: (v) => v.applyQuaternion(back),
    outward: (v) => v.applyQuaternion(group.quaternion),
    height,
    isReady: () => true,
  };
  const floor = (p) => height(own.inward(p.clone().sub(position)).normalize());
  return { spec: { seed }, radius, highest, deep, ice: null, roof: 0, position, floor, own };
}
const tree = { kind: { tall: [15, 30], wide: 0.4, each: 170, reach: 480, steep: 1 }, high: [0.01, 0.6] };
/** what stands around, as { place, size }, sorted. Only what is closer to the eye than the whole reach, because at the border it depends on the way */
function standing({ plants, list }, here, reach) {
  const all = [];
  for (const { first, count } of list)
    for (let i = first; i < first + count; i++) {
      const [x, y, z, size, turn, hue, own] = plants.subarray(i * NUMBERS, (i + 1) * NUMBERS);
      const place = new Vector3(x, y, z);
      if (place.clone().multiplyScalar(R).distanceTo(here) < reach * 0.9)
        all.push([x, y, z, size, turn, hue, own].map((k) => k.toFixed(5)).join(' '));
    }
  return all.sort();
}
/** swims from one place over the ground to another. perFrame: so many beds are sown in a step */
function wander(beds, from, to, { height = 20, steps = 200, perFrame = 12 } = {}) {
  const here = new Vector3();
  for (let i = 0; i <= steps; i++) {
    here.lerpVectors(from, to, i / steps).setLength(R + height);
    beds.tend(here, i / 60, perFrame);
  }
  return here;
}

test('the same plants stand at the same place, wherever you come from', () => {
  const world = worldOf(() => 8);
  const goal = new Vector3(0.7, 0.72, 0.1).normalize();
  const ways = [new Vector3(0.6, 0.9, 0.1), new Vector3(0.75, 0.6, 0.3), new Vector3(0.9, 0.5, -0.3)].map((from) => {
    const beds = createBeds(640);
    beds.settle(world, [tree]);
    return standing(beds, wander(beds, from.normalize(), goal), tree.kind.reach);
  });
  assert.ok(ways[0].length > 1800, `only ${ways[0].length} trees`);
  assert.deepEqual(ways[1], ways[0]);
  assert.deepEqual(ways[2], ways[0]);
  // and another world has others
  const beds = createBeds(640);
  beds.settle(
    worldOf(() => 8, { seed: 8 }),
    [tree],
  );
  assert.notDeepEqual(standing(beds, wander(beds, goal, goal), tree.kind.reach), ways[0]);
});

test('they stand as close to each other as they should, on every side of a world', () => {
  const world = worldOf(() => 8);
  const beds = createBeds(640);
  beds.settle(world, [tree]);
  for (const eye of directions(40)) {
    const here = eye.clone().multiplyScalar(R + 5);
    beds.finish(here);
    const reach = 300;
    const { length } = standing(beds, here, reach / 0.9);
    const each = (Math.PI * reach ** 2) / length;
    assert.ok(
      each > 0.62 * 170 && each < 1.2 * 170,
      `${each.toFixed(0)} square units for each tree at ${eye.toArray().map((x) => x.toFixed(2))}`,
    );
  }
});

test('nothing grows in water, and nothing on dry land that lives in the sea', () => {
  // one half is a sea with a slope to the shore
  const world = worldOf((d) => Math.max(-90, Math.min(40, d.x * 900)));
  const weed = { kind: { ...tree.kind, wet: true, each: 60, reach: 200 }, high: [-0.9, -0.02] };
  const beds = createBeds(1024);
  beds.settle(world, [tree, weed]);
  beds.finish(new Vector3(0, 0, 1).multiplyScalar(R + 10));
  const found = [0, 0];
  const place = new Vector3();
  for (const { first, count, crop } of beds.list)
    for (let i = first; i < first + count; i++) {
      place.fromArray(beds.plants, i * NUMBERS);
      const share = shareOf(Math.max(-90, Math.min(40, place.x * 900)), world, !!crop);
      assert.equal(Math.floor(beds.plants[i * NUMBERS + 6]), crop);
      assert.ok(crop ? share < 0 : share > 0, `${crop ? 'weed' : 'a tree'} at a height of ${share.toFixed(3)}`);
      found[crop]++;
    }
  assert.ok(
    found.every((count) => count > 200),
    found.join(),
  );
});

test('what looks for a certain place on the ground is sown nowhere else', () => {
  const world = worldOf(() => 8);
  const flower = { ...tree, mask: [0.4, 0.6] };
  const beds = createBeds(640);
  // the mask rises from one side of the world to the other
  beds.settle(world, [flower], (d) => 0.5 + d.x * 6);
  beds.finish(new Vector3(0, 0, 1).multiplyScalar(R + 10));
  const places = beds.list.flatMap(({ first, count }) => Array.from({ length: count }, (_, i) => beds.plants[(first + i) * NUMBERS] * 6));
  assert.ok(places.length > 100, `only ${places.length}`);
  // a little more on both sides, because the shader looks once more and closely
  assert.ok(Math.max(...places) < 0.3 && Math.min(...places) > -0.3, `${Math.min(...places)} to ${Math.max(...places)}`);
});

test('on a shell of ice everything stays where it is in deep valleys, and below the shell there is what lives in the hidden sea', () => {
  const needle = { kind: { ...tree.kind, reach: 200 }, high: [-1, 1] };
  const fan = { kind: { ...tree.kind, wet: true, reach: 200 }, high: [-1, 1] };
  const world = { ...worldOf(() => -60, { deep: 400 }), ice: {}, roof: -80, floor: () => -300 };
  const grown = (height) => {
    const beds = createBeds(1024);
    beds.settle(world, [needle, fan]);
    beds.finish(new Vector3(0.3, 0.2, 1).setLength(R + height));
    return [0, 1].map((crop) => beds.list.some((bed) => bed.crop === crop && bed.count));
  };
  assert.deepEqual(grown(-50), [true, false], 'ten units over the ice');
  assert.deepEqual(grown(-200), [false, true], 'in the sea below it');
});

test('beds are used again, and those that stay are left alone', () => {
  const world = worldOf(() => 8);
  const beds = createBeds(400);
  beds.settle(world, [tree]);
  const from = new Vector3(1, 0.1, 0.2).normalize();
  const here = from.clone().multiplyScalar(R + 20);
  beds.finish(here);
  const before = beds.list.length;
  const kept = new Map(beds.list.map((bed) => [bed.cell, bed.first]));
  beds.fresh.length = 0;
  here.add(new Vector3(0, 60, 0));
  beds.finish(here);
  assert.ok(beds.fresh.length > 10 && beds.fresh.length < before / 3, `${beds.fresh.length} of ${before} were sown after 60 units`);
  for (const bed of beds.list) if (kept.has(bed.cell)) assert.equal(bed.first, kept.get(bed.cell), 'a bed has moved');
  // once round half of the world nothing gets lost
  for (let a = 0; a < 3; a += 0.02)
    beds.finish(
      from
        .clone()
        .applyAxisAngle(new Vector3(0, 0, 1), a)
        .multiplyScalar(R + 20),
    );
  assert.ok(Math.abs(beds.list.length - before) < before * 0.3, `${beds.list.length} beds, and there were ${before}`);
  const places = beds.list.map(({ first }) => first);
  assert.equal(new Set(places).size, places.length, 'two cells share a bed');
  assert.ok(places.every((first) => first % PLACES === 0 && first < 400 * PLACES));
  beds.settle(null);
  assert.equal(beds.list.length, 0);
});

test('at a coast, where most kinds are neighbours, no plant is missing close to the eye, and with too few beds only the farthest are', () => {
  const spec = VOYAGES.cetus.bodies.find(({ id }) => id === 'diphda');
  const radius = spec.radius;
  const crops = whatGrows({ own: {}, sleeps: true, spec });
  // hills and bays
  const height = (d) => (d.x * radius > 0 ? 9 : -40) * (0.6 + 0.4 * Math.sin(d.y * radius * 0.02));
  const coast = worldOf(height, { radius, highest: 121, deep: 223 });
  const here = new Vector3();
  /** the plants around the eye, by their number in the list of crops and their place. far: as a share of how far their kind is seen */
  const around = ({ plants, list }, far) => {
    const all = new Set();
    const place = new Vector3();
    for (const { first, count, crop } of list)
      for (let i = first * NUMBERS; i < (first + count) * NUMBERS; i += NUMBERS)
        if (place.fromArray(plants, i).multiplyScalar(radius).distanceTo(here) < far * crops[crop].kind.reach)
          all.add([crop, ...plants.subarray(i, i + 3)].join());
    return all;
  };
  // as many beds as there are on the middle level, and as on the lowest
  for (const [most, far] of [
    [640, 1],
    [384, 0.6],
  ]) {
    const beds = createBeds(most);
    beds.settle(coast, crops);
    for (let k = 0; k < 700; k++) beds.tend(here.set((k * 0.75 - 260) / radius, k * 2e-5, 1).setLength(radius + 22), k / 60, 12);
    const all = createBeds(4000);
    all.settle(coast, crops);
    all.finish(here);
    const [is, should] = [around(beds, far), around(all, far)];
    const missing = [...should].filter((plant) => !is.has(plant)).length;
    assert.ok(should.size > 300, `only ${should.size} plants`);
    assert.equal(missing, 0, `${most} beds: ${missing} of ${should.size} plants up to ${far} of the way to the edge of sight are missing`);
  }
});

test('far above the ground nothing has to be there, and only a few beds are sown in one step', () => {
  const beds = createBeds(640);
  beds.settle(
    worldOf(() => 8),
    [tree],
  );
  const up = new Vector3(0.2, 1, 0.4).normalize();
  beds.finish(up.clone().multiplyScalar(R + 600));
  assert.equal(beds.list.length, 0);
  beds.tend(up.clone().multiplyScalar(R + 30), 1, 12);
  assert.equal(beds.list.length, 12);
  // the closest ones come first
  const close = beds.list.map(({ at }) => at.angleTo(up) * R);
  assert.ok(Math.max(...close) < 160, `${Math.max(...close).toFixed(0)} units away`);
});

test('whoever swims along finds as many beds and as many kinds with a few pictures a second as with many', async () => {
  const { body } = await openWorld('ocean', (x) => (x > 0 ? 12 : -30), { sleeps: true });
  const sown = [];
  for (const rate of [20, 60, 144]) {
    const growth = createGrowth({ bodies: [body], waves: createWaves(), parent: new Group() });
    while (await growth.openNext());
    for (let i = 1; i <= rate; i++) growth.update(1 / rate, at((100 * i) / rate, 20, 30));
    const { list } = growth.beds;
    sown.push({ rate, beds: list.length, kinds: new Set(list.map(({ crop }) => crop)).size });
    growth.dispose();
  }
  const [{ beds: least, kinds }, , { beds: most }] = sown.toSorted((a, b) => a.beds - b.beds);
  assert.ok(least > 300 && least > 0.95 * most, `after a second: ${sown.map(({ rate, beds }) => `${beds} beds at ${rate}`)}`);
  for (const { rate, kinds: there } of sown) assert.equal(there, kinds, `${there} kinds at ${rate}`);
});

test('whatever is in the picture is drawn, also while a menu has moved the picture aside, and hardly anything behind you is', () => {
  const world = worldOf(() => 8);
  // small plants, because a bed of trees is so wide that some of it reaches into the picture anyway
  const meadow = { ...tree, kind: { tall: [1.3, 3.8], wide: 0.6, each: 8, reach: 95, steep: 1 } };
  const beds = createBeds(640);
  beds.settle(world, [meadow]);
  const here = new Vector3(0.4, 0.7, 0.3).setLength(R + 14);
  beds.finish(here);
  const camera = new PerspectiveCamera(56, 16 / 9, 0.5, 1e5);
  const drawn = new Set();
  const ids = Array.from({ length: 4 }, () => new Float32Array(640 * PLACES));
  const picture = {
    ids: () => ids,
    show(crop, counts) {
      drawn.clear();
      counts.forEach((count, fine) => ids[fine].slice(0, count).forEach((id) => drawn.add(id)));
    },
  };
  const sight = createSight({ beds, picture, camera, fineness: 1 });
  const inSpace = (v) => world.own.outward(v).add(world.position);
  const up = here.clone().normalize();
  const place = new Vector3();
  camera.position.copy(inSpace(here.clone()));
  camera.up.copy(world.own.outward(up.clone()));
  for (const [x, y] of [
    [0, 0],
    [0.7, 0],
    [-0.7, 0],
    [0, 0.6],
    [0.5, -0.4],
  ]) {
    // as play/camera/room.js does it: x and y say how far the picture is moved, 1 is half the screen
    camera.view = { enabled: !!(x || y), fullWidth: 1, fullHeight: 1, offsetX: -x / 2, offsetY: y / 2, width: 1, height: 1 };
    camera.updateProjectionMatrix();
    for (let turn = 0; turn < 6; turn += 1.1) {
      const ahead = new Vector3(0, 1, 0).cross(up).normalize().applyAxisAngle(up, turn);
      camera.lookAt(inSpace(here.clone().addScaledVector(ahead, 100).addScaledVector(up, -15)));
      camera.updateMatrixWorld();
      // twice, because a camera that has just turned sees a little farther to the side
      for (let i = 0; i < 2; i++) sight.choose({ body: world, crops: [meadow], hidden: [false], here });
      let [all, seen] = [0, 0];
      for (const { first, count } of beds.list)
        for (let id = first; id < first + count; id++) {
          all++;
          inSpace(place.fromArray(beds.plants, id * NUMBERS).multiplyScalar(R + 8)).project(camera);
          if (Math.max(Math.abs(place.x), Math.abs(place.y)) > 1 || Math.abs(place.z) > 1) continue;
          seen++;
          assert.ok(drawn.has(id), `moved by ${x} and ${y}: a plant at ${place.x.toFixed(2)}, ${place.y.toFixed(2)} is missing`);
        }
      assert.ok(seen > 100, `only ${seen} plants in the picture`);
      assert.ok(drawn.size < 0.62 * all, `${drawn.size} of ${all} are drawn, and ${seen} are in the picture`);
    }
  }
});

test('the gap in the plants is around the animal that you are, from behind as from the side, and nowhere else', () => {
  const matrix = new Matrix3();
  const [position, heading, up] = [new Vector3(41000, -7000, 9000), new Vector3(0.6, 0.1, -0.8).normalize(), new Vector3(0.2, 1, 0.1)];
  const side = new Vector3().crossVectors(heading, up).normalize();
  up.crossVectors(side, heading);
  /** the same as in the shader. past: how far it leads past the animal, 1 is where the plants are whole again. on: how far on the way to it, 1 is its middle */
  const seen = (eye, place) => {
    const w = place.clone().sub(eye);
    const [x, y, on] = [0, 1, 2].map((k) => w.dot(new Vector3().setFromMatrix3Column(matrix, k)));
    return { past: Math.hypot(x, y) / on, on };
  };
  const at = (size, ahead, right, above) =>
    position
      .clone()
      .addScaledVector(heading, ahead * size)
      .addScaledVector(side, right * size)
      .addScaledVector(up, above * size);
  for (const size of [1, 1.4, 0.19]) {
    const eyes = {
      behind: [-22, 0, 5],
      beside: [2, 24, 3],
      before: [30, -6, 2],
      above: [-3, 2, 26],
      below: [-14, -9, -12],
      far: [-60, 90, 20],
    };
    for (const [from, where] of Object.entries(eyes)) {
      const eye = at(size, ...where);
      aimAt(matrix, { eye, position, heading, size });
      const who = `${size} from ${from}`;
      // nose, tail, the tips of both fins, back and belly
      for (const [name, ...part] of [
        ['nose', 6.3, 0, 0],
        ['tail', -6.3, 0, 0],
        ['right fin', 1, 4.3, 0],
        ['left fin', 1, -4.3, 0],
        ['back', 0, 0, 1.6],
        ['belly', 0, 0, -1.6],
      ])
        assert.ok(
          seen(eye, at(size, ...part)).past < 0.78,
          `${who}: the ${name} is hidden, ${seen(eye, at(size, ...part)).past.toFixed(2)}`,
        );
      // a leaf right between the two is in the gap, wherever it is on the way
      for (const t of [0.05, 0.5, 0.79]) {
        const { past, on } = seen(eye, eye.clone().lerp(position, t));
        assert.ok(past < 1e-3 && Math.abs(on - t) < 1e-6, `${who}: ${past} past it, ${on} on the way`);
      }
      // whatever is to be seen a length beside it stays whole, and so does what is behind the eye
      const toMe = position.clone().sub(eye).normalize();
      const beside = new Vector3().crossVectors(toMe, heading).normalize();
      for (const way of [-1, 1]) {
        const place = position.clone().addScaledVector(beside, way * 7.2 * size);
        assert.ok(seen(eye, eye.clone().lerp(place, 0.6)).past > 1, `${who}: the gap is too wide`);
      }
      assert.ok(seen(eye, eye.clone().addScaledVector(toMe, -3)).on < 0);
    }
  }
  // also when it dives straight down right below you, or rises straight toward you
  for (const way of [-1, 1]) {
    const eye = position.clone().add(new Vector3(0, 25, 0));
    aimAt(matrix, { eye, position, heading: new Vector3(0, way, 0), size: 1 });
    assert.ok(seen(eye, position.clone().add(new Vector3(3, 0, 3))).past < 0.78, 'its fins are hidden');
    for (const [x, z] of [
      [7.2, 0],
      [0, 7.2],
      [-5.2, 5.2],
    ])
      assert.ok(seen(eye, position.clone().add(new Vector3(x, 8, z))).past > 1, 'the gap takes everything');
  }
  // it changes softly while the animal turns through the line on which you look at it
  const eye = at(1, -22, 0, 0);
  let before = null;
  for (let angle = -0.2; angle <= 0.2; angle += 0.01) {
    aimAt(matrix, { eye, position, heading: heading.clone().applyAxisAngle(up, angle), size: 1 });
    const leaf = eye.clone().lerp(at(1, 0, 3, 2), 0.5);
    const { past } = seen(eye, leaf);
    if (before !== null) assert.ok(Math.abs(past - before) < 0.02, `${before} and then ${past}`);
    before = past;
  }
});
