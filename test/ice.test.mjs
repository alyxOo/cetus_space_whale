// The shell of ice over a hidden sea: what breaks it, where a hole is open, how it freezes over, and that whoever rams it gets through. Real worlds, real
// flights, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3, WebGLCubeRenderTarget } from 'three';
import { at, DT, openWorld, swimmer } from './card.mjs';

const { renderer } = await import('../src/render/stage.js');
const { CORNERS, insideOf, REACH } = await import('../src/world/bodies/ice/outline.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createBeds } = await import('../src/world/growth/beds.js');
const { createRoots } = await import('../src/world/growth/roots.js');
const DEEP = 110;
const pond = await openWorld('ice', () => -DEEP);
const { body } = pond;
const { ice } = body;
const between = (value, low, high, what) => assert.ok(value >= low && value <= high, `${what}: ${value.toFixed(2)}, not ${low} to ${high}`);
/** lets the ice grow for so many seconds */
const wait = (seconds) => {
  for (let t = 0; t < seconds; t += 0.1) ice.update(0.1);
};
const heal = () => wait(200);
const holesNow = () => ice.holes.filter(({ wide }) => wide > 0);

test('the edge of a hole is where its corners are, without any jump on the way round', () => {
  for (const [wide, turn] of [
    [18, 0],
    [4, 0.37],
  ]) {
    const place = (angle, far) => [Math.cos(angle) * far, Math.sin(angle) * far];
    for (let i = 0; i < CORNERS; i++) {
      const angle = (i / CORNERS - turn) * Math.PI * 2;
      const corner = REACH[i] * wide;
      between(insideOf(...place(angle, corner), wide, turn), -1e-6, 1e-6, `corner ${i}`);
      assert.ok(
        insideOf(...place(angle, corner * 0.9), wide, turn) > 0 && insideOf(...place(angle, corner * 1.1), wide, turn) < 0,
        `corner ${i}`,
      );
    }
    let last = insideOf(wide * 0.9, 0, wide, turn);
    for (let angle = 0; angle < 6.4; angle += 0.002) {
      const now = insideOf(...place(angle, wide * 0.9), wide, turn);
      assert.ok(Math.abs(now - last) < wide * 0.004, `a jump at ${angle.toFixed(2)}`);
      last = now;
    }
  }
  between(insideOf(0, 0, 10, 0), 6, 11, 'units from the middle to the edge');
});

test('a hard blow breaks it at once, three weak ones at the same place do so together, and light touches never', () => {
  const place = at(0, 100);
  assert.equal(ice.ram(place, 1.2, 18), 'breaks');
  assert.equal(holesNow().length, 1);
  assert.ok(ice.openAt(place) > 10 && body.isOpen(place));
  heal();

  assert.deepEqual(
    [0.4, 0.4].map((force) => ice.ram(place, force, 18)),
    ['cracks', 'cracks'],
  );
  assert.ok(!body.isOpen(place));
  assert.equal(ice.ram(at(6, 104), 0.4, 18), 'breaks', 'the third one');
  heal();

  for (let i = 0; i < 9; i++) assert.equal(ice.ram(place, 0.15, 18), 'holds');
  for (let i = 0; i < 9; i++) assert.equal(ice.ram(at(i * 60 - 200, -200), 0.4, 18), 'cracks', 'each of them somewhere else');
  for (let i = 0; i < 6; i++) {
    wait(26); // the ice forgets
    assert.equal(ice.ram(place, 0.4, 18), 'cracks');
  }
  assert.equal(holesNow().length, 0);
  heal();
});

test('a world that sleeps does not break', async () => {
  const sleeping = await openWorld('ice', () => -DEEP, { awake: false });
  for (let i = 0; i < 5; i++) assert.equal(sleeping.body.ice.ram(at(0, 100), 3, 18), 'holds');
  assert.equal(sleeping.body.ice.openAt(at(0, 100)), -Infinity);
});

test('a hole stays open for more than a minute, freezes over from its rim, and is gone after two', () => {
  const place = at(0, 100);
  const { level } = body;
  ice.open(place, 18);
  const [hole] = holesNow();
  const rim = () => at(15, 100);
  assert.ok(ice.openAt(rim()) > -4 && ice.openAt(at(30, 100)) < -5);
  assert.ok(hole.level <= level && hole.level < hole.rim, `the water stands at ${hole.level}, and the rim is at ${hole.rim}`);
  wait(70);
  between(hole.wide, 18, 18, 'its radius after 70 seconds');
  let last = hole.wide;
  for (let t = 70; t < 121; t += 3) {
    wait(3);
    assert.ok(hole.wide <= last && last - hole.wide < 2, 'slowly');
    last = hole.wide;
  }
  between(last, 0, 3, 'its radius after two minutes');
  assert.ok(ice.openAt(rim()) < 0);
  wait(4);
  assert.equal(holesNow().length, 0);
  assert.equal(ice.levelAt(place), level);
  assert.equal(body.uniforms.uHoles.value, 1, 'the scar is still seen');
  wait(40);
  assert.equal(body.uniforms.uHoles.value, 0, 'and then nothing at all');
});

test('no hole freezes over while somebody is in it, and all others do', () => {
  const [mine, other] = [at(0, 100), at(0, 400)];
  ice.open(mine, 18);
  ice.open(other, 18);
  for (let t = 0; t < 150; t += 0.1) {
    ice.stir(mine, -10, 6, 0.1);
    ice.update(0.1);
  }
  assert.ok(ice.openAt(mine) > 10);
  assert.ok(ice.openAt(other) < 0);
  heal();
});

test('a hole opens again and its floes make way just as quickly at 30 pictures a second as at 144', () => {
  const place = at(0, 100);
  const swimThere = (pictures) => {
    const dt = 1 / pictures;
    heal();
    ice.open(place, 18);
    const index = ice.holes.findIndex(({ wide }) => wide > 0);
    const [hole] = holesNow();
    const read = (name) =>
      body.own.group.children.flatMap(({ material: { uniforms } }) => uniforms[name]?.value.slice(index * 9, index * 9 + 9) ?? []);
    wait(12);
    const told = { back: 0, tilt: 0, away: 0 };
    for (let t = 0; t < 1; t += dt) {
      ice.stir(place, hole.level, 5, dt);
      ice.update(dt);
      told.tilt = Math.max(told.tilt, ...read('uFloeTurn').map(({ x, y }) => Math.hypot(x, y)));
    }
    told.away = read('uFloeAt').reduce((sum, { x, y }) => sum + Math.hypot(x, y) / 9, 0);
    wait(105 - hole.age);
    const before = hole.age;
    for (let t = 0; t < 2; t += dt) {
      ice.stir(place, hole.level, 5, dt);
      ice.update(dt);
    }
    told.back = before - hole.age;
    return told;
  };
  const [slow, usual, fast] = [30, 60, 144].map(swimThere);
  assert.ok(usual.back > 5 && usual.tilt > 0.1, JSON.stringify(usual));
  for (const other of [slow, fast])
    for (const [what, value] of Object.entries(other))
      between(value / usual[what], 0.8, 1.25, `${what}, compared with 60 pictures a second`);
  heal();
});

test('in a valley the water stands below the ice, and far from the hole where it always is', async () => {
  const place = at(0, 100);
  const { body: low } = await openWorld('ice', () => -170);
  const height = low.exactGround(place);
  assert.ok(height < low.level - 10, `${height} is no valley`);
  low.ice.open(place, 18);
  const { level } = low.ice.holes.find(({ wide }) => wide > 0);
  between(height - level, 0.5, 6, 'units from the water up to the ice');
  assert.equal(low.ice.levelAt(place), level);
  assert.equal(low.ice.levelAt(at(0, 400)), low.level);
  let last = level;
  for (let y = 100; y < 260; y += 2) {
    const now = low.ice.levelAt(at(0, y));
    assert.ok(now >= last - 1e-6 && now - last < 1.5, 'softly');
    last = now;
  }
});

test('the water in a hole stands as high as it is drawn, also when it wells up, and whoever is in there is as deep as it looks', async () => {
  const place = at(0, 100);
  for (const floor of [-90, -110, -170]) {
    const { body: shell, world } = await openWorld('ice', () => floor);
    shell.ice.open(place, 18);
    const index = shell.ice.holes.findIndex(({ wide }) => wide > 0);
    const drawn = () => shell.uniforms.uHoleOf.value[index].w;
    let [last, highest] = [drawn(), -Infinity];
    for (let t = 0; t < 120; t += 0.1) {
      assert.ok(Math.abs(shell.ice.levelAt(place) - drawn()) < 1e-6, `after ${t.toFixed(0)} s it stands at ${drawn().toFixed(1)}`);
      const { x, y, z } = place;
      const under = new Vector3(x, y, z).setLength(place.length() + drawn() - 4);
      assert.ok(Math.abs(world.sunk(under, shell) - 4) < 0.01, `${world.sunk(under, shell).toFixed(1)} units deep`);
      assert.ok(Math.abs(drawn() - last) < 0.6, 'softly');
      last = drawn();
      highest = Math.max(highest, last);
      shell.ice.update(0.1);
    }
    const top = shell.ice.holes[index].rim;
    between(top - highest, 0, 2, 'units from the water to the rim, right before the hole is closed');
    assert.equal(shell.ice.levelAt(at(0, 400)), shell.level);
  }
});

test('a second blow in the same hole does not make another one, and there is room for the newest', () => {
  ice.open(at(0, 100), 18);
  ice.open(at(4, 106), 18);
  assert.equal(holesNow().length, 1);
  for (let i = 0; i < 9; i++) ice.open(at(i * 90 - 360, 500), 18);
  assert.ok(ice.openAt(at(8 * 90 - 360, 500)) > 10);
  assert.ok(holesNow().length <= ice.holes.length);
  heal();
});

test('whoever breaks the ice beside a hole that is still open gets through there too', () => {
  for (const wide of [11, 18, 31])
    for (let share = 0; share <= 2; share += 0.1) {
      const place = at(wide * share, 100);
      ice.open(at(0, 100), wide);
      assert.equal(ice.ram(place, 1.2, wide), 'breaks');
      const open = ice.openAt(place);
      assert.ok(open > 0.3 * wide, `${(wide * share).toFixed(0)} units from the middle of a hole of ${wide}: ${open.toFixed(1)} units`);
      assert.ok(ice.openAt(at(0, 100)) > 0.7 * wide, 'the first one is still open');
      heal();
    }
});

test('the floes stay in their hole, come to rest on the water and make way for whoever swims through', () => {
  const place = at(0, 100);
  ice.open(place, 18, -30);
  const [hole] = holesNow();
  const index = ice.holes.indexOf(hole);
  const floes = () =>
    body.own.group.children.flatMap(({ material }) => material.uniforms?.uFloeAt?.value.slice(index * 9, index * 9 + 9) ?? []);
  assert.equal(floes().length, 9);
  for (let t = 0; t < 20; t += DT) ice.update(DT);
  for (const { x, y, z, w } of floes()) {
    assert.ok([x, y, z, w].every(Number.isFinite));
    assert.ok(Math.hypot(x, y) < 18, `one lies ${Math.hypot(x, y).toFixed(1)} units from the middle`);
    between(z, 0, 2.5, 'units that it looks out of the water');
    between(w, 0.5, 0.9, 'what is left of it');
  }
  for (let t = 0; t < 2; t += DT) {
    ice.stir(place, hole.level, 5, DT);
    ice.update(DT);
  }
  const closest = Math.min(...floes().map(({ x, y }) => Math.hypot(x, y)));
  assert.ok(closest > 5, `one is still ${closest.toFixed(1)} units from whoever swims there`);
  heal();
});

test('no plant hangs over a hole, and they come back when it has frozen over', () => {
  const roots = createRoots(createBeds(1), 1, createWaves());
  roots.settle(body, []);
  /** how far around a place in the ice nothing grows, in units */
  const bareAround = (place) => {
    let bare;
    const { render } = renderer;
    renderer.render = (scene) => (bare = scene.children[0].material.uniforms.uBare.value);
    roots.update(DT, { group: body.own.group, here: at(0, 0, 40), sun: new Vector3(1, 0, 0), animal: null, vents: [] });
    renderer.render = render;
    const out = body.own.inward(new Vector3().copy(place)).normalize();
    return Math.max(0, ...bare.filter(({ x, y, z }) => out.distanceTo({ x, y, z }) < 1e-3).map(({ w }) => w * 0.75));
  };
  const place = at(0, 100);
  assert.equal(bareAround(place), 0);
  ice.open(place, 18);
  assert.ok(bareAround(place) > 18, `only ${bareAround(place)} units`);
  heal();
  assert.equal(bareAround(place), 0);
  roots.dispose();
});

test('whoever comes down hard enough breaks through and swims on, every size', async () => {
  const up = new Vector3();
  const way = new Vector3();
  for (const species of ['humpback', 'dolphin', 'bluewhale', 'narwhal']) {
    const one = swimmer(pond, species, at(0, -300, 90), at(0, -250, 0), {
      touch({ hit, place, stuff, up: away }) {
        if (stuff !== 'ice') return;
        const force = hit / (38 * one.flight.brisk);
        const out = new Vector3().copy(place);
        assert.ok(away.dot(out) > 0, 'from above');
        ice.ram(out, force, one.animal.length * 1.4);
      },
    });
    for (let t = 0; t < 12 && one.flight.sunk < 20; t += DT) {
      up.copy(one.animal.position).normalize();
      one.step(way.copy(up).multiplyScalar(-1), { fast: true });
      await pond.update(one.animal.position);
    }
    assert.ok(one.flight.sunk > 15, `${species} is ${one.flight.sunk.toFixed(1)} units deep`);
    assert.equal(one.flight.sea, body, species);
    heal();
  }
});

test('where the cracks are is read back at any time, even while another map is being painted', async () => {
  renderer.setRenderTarget(new WebGLCubeRenderTarget(16), 3);
  const cracksAt = await body.own.readMask();
  between(cracksAt(new Vector3(0, 0, 1)), 0, 1, 'a crack');
});

test('whoever dives at the ice hits it, however slowly the pictures come', async () => {
  heal();
  for (const species of ['humpback', 'orca', 'narwhal'])
    for (const pictures of [60, 45, 30, 20]) {
      const { flight, animal } = swimmer(pond, species, at(60, -80, 150), at(60, -20, 6));
      let hit = null;
      for (let t = 0; t < 4 && hit === null; t += 1 / pictures) {
        // steeply down, and a little ahead, as the autopilot does it
        const up = new Vector3().copy(animal.position).normalize();
        const ahead = new Vector3().copy(animal.forward).addScaledVector(up, -animal.forward.dot(up)).normalize();
        flight.step(1 / pictures, { ...flight.toward(ahead.addScaledVector(up, -2.4).normalize()), fast: true });
        animal.speed = flight.speed;
        animal.swim(1 / pictures, flight);
        animal.place();
        await pond.update(animal.position, 1 / pictures);
        if (flight.touch.strength > 0.2) hit = flight.touch.hit;
      }
      between(hit ?? 0, 30 * flight.brisk, 200, `${species} at ${pictures} pictures a second hits it with units a second`);
    }
});
