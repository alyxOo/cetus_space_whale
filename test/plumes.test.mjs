// What a ground answers when somebody touches it: what flies up, in which colours, by day and by night, what stays behind, and the cracks that run through ice.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { advanceClock } from './bodies.mjs'; // and a stand-in for the graphics card
import { fakeAnimal } from './standins.mjs';
import { createEndless, VOYAGES } from '../src/data/voyages.js';

const { createMedium } = await import('../src/world/bodies/medium.js');
const { createCracks } = await import('../src/play/happenings/grounds/cracks.js');
const { createPlumes } = await import('../src/play/happenings/grounds/plumes.js');
const { tonesOf } = await import('../src/play/happenings/grounds/tones.js');
const { createTrail } = await import('../src/play/happenings/grounds/trail.js');
const { createMarks } = await import('../src/world/bodies/marks.js');
const { renderer } = await import('../src/render/stage.js');

const GROUNDS = ['sand', 'dust', 'ash', 'earth', 'salt', 'snow', 'leaves', 'ice', 'crystal', 'metal', 'water', 'gas', 'fire'];
const DT = 1 / 60;
const R = 1000;
const SUN = { day: new Vector3(0, 1e6, 0), night: new Vector3(0, -1e6, 0) };
const specOf = (id) => VOYAGES.cetus.bodies.find((spec) => spec.id === id);
const bodyOf = (id, more = {}) => ({
  id,
  name: id,
  position: new Vector3(),
  radius: R,
  wake: 1,
  deep: 0,
  own: {},
  stuff: 'sand',
  spec: specOf(id),
  ...more,
});

/** an animal at the north pole of a world, swimming along z, and what it touches there */
function lie(species, stuff, { body = bodyOf('iotaCeti'), strength = 1, rub = 0, speed = 30 } = {}) {
  const animal = Object.assign(fakeAnimal(species), { tips: [new Vector3(), new Vector3()] });
  animal.speed = speed * animal.spec.view ** 0.7;
  animal.position.set(0, R + animal.girth, 0);
  return { animal, touch: { strength, rub, stuff, body, place: new Vector3(0, R, 0), up: new Vector3(0, 1, 0), hit: 0 } };
}
/** everything that flies up. sun: 'day' or 'night' */
function catchGrains(sun = 'day') {
  const thrown = [];
  const grains = (count, look, make) => {
    for (let i = 0; i < count; i++) {
      const [place, push, seconds, colour, size] = make(i);
      thrown.push({
        kind: look.kind,
        fall: look.fall.clone(),
        place: place.clone(),
        push: push.clone(),
        seconds,
        colour: colour.clone(),
        size,
      });
    }
  };
  return { thrown, plumes: createPlumes({ grains }, () => SUN[sun]) };
}
const stirFor = (seconds, { plumes }, { animal, touch }) => {
  for (let t = 0; t < seconds; t += DT) plumes.stir(animal, touch, DT);
};
const bright = ({ colour }) => Math.max(colour.x, colour.y, colour.z);
const mean = (list, read) => list.reduce((sum, one) => sum + read(one), 0) / list.length;

test('every ground answers in its own way, on both sides of the animal, and nothing in it is broken', () => {
  const looks = new Set();
  for (const stuff of GROUNDS) {
    const net = catchGrains();
    const { animal, touch } = lie('humpback', stuff);
    stirFor(4, net, { animal, touch });
    const { thrown } = net;
    assert.ok(thrown.length > 20, `${stuff}: only ${thrown.length}`);
    for (const { place, push, fall, seconds, colour, size, kind } of thrown) {
      assert.ok([...place, ...push, ...fall, ...colour, seconds, size].every(Number.isFinite), `${stuff} ${kind}`);
      assert.ok(seconds > 0.2 && size > 0 && place.distanceTo(touch.place) < animal.length, `${stuff} ${kind}`);
    }
    const right = thrown.filter(({ place }) => place.x > 0).length / thrown.length;
    assert.ok(right > 0.4 && right < 0.6, `${stuff}: ${(right * 100).toFixed(0)} % of it on one side`);
    looks.add([...new Set(thrown.map(({ kind }) => kind))].sort().join());
  }
  assert.ok(looks.size >= 7, 'they all look the same');
});

test('what flies up from the floor of a sea has the colours of that floor, and not those of the land', () => {
  const deep = 200;
  for (const id of ['thetaCeti', 'xiCeti', 'diphda']) {
    const medium = createMedium(specOf(id), deep);
    const [sand, rock] = medium.uniforms.uFloor.value;
    const net = catchGrains();
    const { animal, touch } = lie('humpback', 'sand', { body: bodyOf(id, { deep, medium }) });
    touch.place.setY(R - deep * 0.7);
    stirFor(2, net, { animal, touch });
    assert.ok(net.thrown.length > 20, `${id}: only ${net.thrown.length}`);
    for (const axis of ['x', 'z']) {
      const shareOf = (colour) => colour[axis] / (colour.x + colour.y + colour.z);
      const [least, most] = [sand, rock].map(shareOf).sort((a, b) => a - b);
      for (const { colour } of net.thrown) {
        const share = shareOf(colour);
        assert.ok(
          share > least - 0.01 && share < most + 0.01,
          `${id}: ${share.toFixed(2)} of ${axis}, the floor has ${least.toFixed(2)} to ${most.toFixed(2)}`,
        );
      }
    }
  }
});

test('two worlds of the same name, in two endless skies, keep their own colours', () => {
  const [one, other] = ['iotaCeti', 'xiCeti'].map((id) => bodyOf(id, { name: 'Lunael' }));
  assert.notDeepEqual(tonesOf(one, 'sand').usual, tonesOf(other, 'sand').usual);
  assert.equal(tonesOf(one, 'sand'), tonesOf(one, 'sand'), 'they are mixed once');
});

test('much flies up where somebody is fast, heavy or rolls about, little from a dolphin that glides along, and nothing from a light touch', () => {
  const amount = (species, more) => {
    const net = catchGrains();
    stirFor(6, net, lie(species, 'sand', more));
    return net.thrown;
  };
  const usual = amount('humpback').length;
  assert.ok(amount('humpback', { speed: 90 }).length > 1.6 * usual);
  assert.ok(amount('humpback', { rub: 1 }).length > 1.4 * usual);
  assert.ok(amount('humpback', { strength: 0.4 }).length < 0.6 * usual);
  assert.equal(amount('humpback', { strength: 0.1 }).length, 0);
  assert.ok(mean(amount('dolphin'), ({ size }) => size) < 0.3 * mean(amount('humpback'), ({ size }) => size));
});

test('a slow machine gets as much of it as a fast one, but never all at once', () => {
  const count = (dt) => {
    const net = catchGrains();
    const { animal, touch } = lie('humpback', 'sand');
    let most = 0;
    for (let t = 0; t < 8; t += dt) {
      const before = net.thrown.length;
      net.plumes.stir(animal, touch, dt);
      most = Math.max(most, net.thrown.length - before);
    }
    return { all: net.thrown.length, most };
  };
  const [slow, fast] = [count(1 / 15), count(1 / 144)];
  assert.ok(Math.abs(slow.all / fast.all - 1) < 0.1, `${slow.all} and ${fast.all}`);
  assert.ok(count(2).most < 90);
});

test('the harder somebody lands, the more is thrown up, and the higher', () => {
  const land = (power) => {
    const net = catchGrains();
    const { animal, touch } = lie('humpback', 'snow');
    net.plumes.land(animal, touch, power);
    return net.thrown;
  };
  assert.equal(land(0).length, 0);
  assert.ok(land(1).length > 2 * land(0.3).length);
  assert.ok(mean(land(1), ({ push }) => push.y) > mean(land(0.3), ({ push }) => push.y));
});

test('without air there are no clouds, and dust falls slowly', () => {
  const kinds = (id) => {
    const net = catchGrains();
    stirFor(4, net, lie('humpback', 'dust', { body: bodyOf(id) }));
    return net.thrown;
  };
  const [airless, airy] = [kinds('piCeti'), kinds('iotaCeti')];
  assert.ok(!specOf('piCeti').air && specOf('iotaCeti').air);
  assert.ok(!airless.some(({ kind }) => kind === 'cloud') && airless.some(({ kind }) => kind === 'plume'));
  assert.ok(airy.some(({ kind }) => kind === 'cloud'));
  const falls = (list) =>
    mean(
      list.filter(({ kind }) => kind === 'grain'),
      ({ fall }) => fall.length(),
    );
  assert.ok(falls(airless) < 0.5 * falls(airy));
});

test('the colours come from the ink of a world, a world that sleeps is grey, and at night the ground lights up what flies over it, but not on real worlds', () => {
  const dunes = bodyOf('iotaCeti');
  const { usual, other } = tonesOf(dunes, 'sand');
  assert.ok(usual.x > 2 * usual.z, 'golden sand');
  assert.ok(usual.distanceTo(other) > 0.05);
  const asleep = tonesOf(bodyOf('iotaCeti', { wake: 0 }), 'sand').usual;
  assert.ok(asleep.z > asleep.x && asleep.length() < usual.length(), 'frozen');
  const dust = (body, sun) => {
    const net = catchGrains(sun);
    stirFor(4, net, lie('humpback', 'sand', { body }));
    return mean(
      net.thrown.filter(({ kind }) => kind === 'cloud'),
      bright,
    );
  };
  assert.ok(dust(dunes, 'night') > 1.5 * dust(dunes, 'day'));
  const mars = bodyOf('mars', { spec: { ...specOf('iotaCeti'), map: 'mars' } });
  assert.ok(Math.abs(dust(mars, 'night') / dust(mars, 'day') - 1) < 0.15);
});

test('two worlds of different skies may have the same name, and still each has dust of its own', () => {
  const [one, other] = [1, 2].map((seed) => createEndless(seed).bodies.find(({ name }) => name === 'Lunael'));
  assert.ok(one.surface === other.surface && one.ink[4] !== other.ink[4], 'the same ground in other colours');
  const [here, there] = [one, other].map((spec) => tonesOf({ ...bodyOf('iotaCeti'), id: spec.id, name: spec.name, spec }, 'salt').usual);
  assert.ok(here.distanceTo(there) > 0.02, 'as if you had never left the first sky');
});

test('a furrow stays behind without a gap, ash glows in it, hard ground gets scratches, and whoever jumps begins a new one', () => {
  const drawn = [];
  const marks = { add: (body, place, look) => drawn.push({ ...look, place: place.clone(), along: look.along.clone() }) };
  const trail = createTrail({ world: () => ({ marks, exactRoom: () => 9 }), onDrag() {} });
  const slide = (stuff, steps, from = 0) => {
    drawn.length = 0;
    const { animal, touch } = lie('humpback', stuff);
    for (let i = 0; i < steps; i++) {
      touch.place.set(0, R, from + i * 0.6);
      trail.draw(animal, touch);
    }
    return drawn.slice();
  };
  const furrow = slide('sand', 60);
  assert.ok(furrow.length > 10 && furrow.every(({ kind }) => kind === 'furrow'));
  furrow.forEach(({ place, along }, i) => {
    if (i)
      assert.ok(
        place
          .clone()
          .sub(along)
          .distanceTo(furrow[i - 1].place) < 1e-6,
        'each one begins where the last one ended',
      );
  });
  assert.ok(
    slide('sand', 4, 500).every(({ along }) => along.length() < 20),
    'no line across half of the world',
  );
  trail.stop();
  assert.deepEqual([...new Set(slide('ash', 60).map(({ kind }) => kind))].sort(), ['ember', 'furrow']);
  trail.stop();
  for (const stuff of ['ice', 'metal', 'crystal']) {
    assert.ok(
      slide(stuff, 60).every(({ kind }) => kind === 'scratch'),
      stuff,
    );
    trail.stop();
  }
  assert.equal(slide('gas', 60).length, 0);
});

test('below the ice splinters float in the water, and the upper side gets no scratches', () => {
  const { animal, touch } = lie('humpback', 'ice', { body: bodyOf('kaffaljidhma', { stuff: 'ice', deep: 130 }) });
  const chipsOf = (now) => {
    const net = catchGrains();
    stirFor(3, net, { animal, touch: now });
    return net.thrown.filter(({ kind }) => kind === 'chip');
  };
  const below = { ...touch, up: new Vector3(0, -1, 0) }; // from there up leads to the middle of the world
  const [above, floating] = [chipsOf(touch), chipsOf(below)];
  assert.ok(above.length > 20 && floating.length > 20);
  assert.ok(
    above.every(({ fall }) => fall.y < -10),
    'above the ice they fall back',
  );
  for (const { fall, push } of floating)
    assert.ok(fall.y > 0 && fall.y < 5 && push.y < 0, 'and below it they come away from it and float up again');
  const drawn = [];
  const world = { marks: { add: () => drawn.push(1) }, exactRoom: () => 9 };
  const trail = createTrail({ world: () => world, onDrag() {} });
  for (const now of [below, touch]) {
    for (let z = 0; z < 40; z++) trail.draw(animal, { ...now, place: new Vector3(0, R, z) });
    assert.equal(drawn.length > 0, now === touch);
  }
});

test('cracks run away over the ground, bend and fork, and come to an end', () => {
  const drawn = [];
  const animal = fakeAnimal('humpback');
  const marks = { add: (body, place, look) => drawn.push({ ...look, place: place.clone() }) };
  const cracks = createCracks({ marks: () => marks, player: () => animal });
  const body = bodyOf('iotaCeti');
  cracks.star(body, new Vector3(0, R, 0), 7, { from: 10, reach: 60, wide: 0.6 });
  let farthest = 0;
  for (let t = 0; t < 4; t += DT) {
    const before = drawn.length;
    cracks.update(DT);
    if (t > 3) assert.equal(drawn.length, before, 'they never end');
  }
  for (const { place, wide, strength, kind } of drawn) {
    assert.equal(kind, 'crack');
    assert.ok(wide > 0 && wide < 1 && strength > 0 && strength <= 1);
    farthest = Math.max(farthest, Math.hypot(place.x, place.z));
  }
  assert.ok(drawn.length > 30 && farthest > 40 && farthest < 160, `${drawn.length} pieces, up to ${farthest.toFixed(0)} units away`);
  assert.ok(
    drawn.every(({ place }) => Math.hypot(place.x, place.z) > 6),
    'none of them runs back into the hole',
  );
});

test('cracks that still run when you leave for another voyage stay behind, and the shadow lies on the world where you are', () => {
  const animal = { ...fakeAnimal('humpback'), tips: Array.from({ length: 4 }, () => new Vector3()) };
  Object.assign(renderer, { getClearAlpha: () => 1, setClearAlpha() {} });
  const [left, now] = [createMarks(), createMarks()];
  let marks = left;
  const cracks = createCracks({ marks: () => marks, player: () => animal });
  const own = new Group();
  own.inward = (p) => p;
  cracks.star(bodyOf('kaffaljidhma', { own }), new Vector3(0, R, 0), 7, { reach: 60, wide: 0.6 });
  cracks.update(DT);
  marks = now;
  advanceClock(DT);
  const world = bodyOf('iotaCeti', { own, position: new Vector3(90000, 0, 0) });
  for (let i = 0; i < 9; i++) {
    cracks.update(DT);
    marks.shade(animal, world, 10);
    marks.update(DT, new Vector3(90000, R + 20, 0));
  }
  assert.ok(now.uniforms.uShade.value > 0 && now.uniforms.uMarkCtr.value.equals(world.position), 'the shadow has stayed behind too');
});
