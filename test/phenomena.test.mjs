// The landmarks between the worlds without a picture: how they carry a swimmer, how they turn, and that what belongs to them is there where they are.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CustomBlending, Group, Vector4, ZeroFactor } from 'three';
import { advanceClock } from './bodies.mjs'; // brings a stand-in for the graphics card
import { v3 } from '../src/core/math.js';
import { createRandom } from '../src/core/random.js';
import { LINKS, STARS } from '../src/data/constellation.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { createSolar, farFromSun, placed } from '../src/data/voyages/solar.js';
import { SPREAD } from '../src/data/scale.js';
import { placeOfPlanet, placeOnOrbit } from '../src/data/voyages/solar/planets.js';
import { SOLAR_LANDMARKS } from '../src/data/phenomena/solar.js';
import { SPECIES } from '../src/data/species.js';
import { createFlight } from '../src/play/flight.js';
import { createWays } from '../src/play/ways.js';
import { fakeAnimal, worldOf } from './standins.mjs';

const { createConstellation } = await import('../src/world/constellation.js');
const { createPhenomena } = await import('../src/world/phenomena.js');
const { createPath } = await import('../src/world/phenomena/comet/path.js');
const { meteors } = await import('../src/world/phenomena/meteors.js');
const { createLightning } = await import('../src/world/bodies/lightning.js');
const { pulsar } = await import('../src/world/phenomena/pulsar.js');
const { createMarks } = await import('../src/world/bodies/marks.js');
const { createWaves } = await import('../src/world/bodies/waves.js');
const { createStar } = await import('../src/world/star.js');
const { createSurvey } = await import('../src/world/survey.js');
const { scene, shared } = await import('../src/render/stage.js');

const DT = 1 / 30;

/** the landmarks of a voyage. see(p): everything moves on for a moment, with your eye at p */
function visit(id, voyage = VOYAGES[id]) {
  const world = { ...worldOf(voyage), sun: voyage.sun, gasAt: () => 0 };
  world.room = (p) => Math.max(0, world.altitude(p, world.nearest(p)));
  for (const body of world.bodies) body.axis = body.spec.axis ?? v3(0, 1, 0);
  shared.uSunP.value.copy(voyage.sun.position);
  const phenomena = createPhenomena(voyage, world);
  const see = (p, dt = 0) => {
    advanceClock(dt);
    phenomena.update(dt, p, null);
  };
  see(v3());
  return { world, phenomena, see, find: (name) => phenomena.list.find((item) => item.id === name) };
}

test('gas behind a black hole or behind the mouth of a wormhole is not drawn before it', () => {
  // The gas comes after everything else and goes on to the distance that the alpha channel of the picture holds. So whatever hides the light behind it has to
  // write how far away it is, or the gas has to know about it
  const saysHowFar = ({ blending, blendSrcAlpha }) => blending !== CustomBlending || blendSrcAlpha !== ZeroFactor;
  for (const { phenomena } of [visit('cetus'), visit('endless', createEndless(9))]) {
    const hiding = new Set();
    for (const { id, kind, thing } of phenomena.list)
      thing.group.traverse(({ material }) => {
        if (!material?.depthWrite) return;
        hiding.add(kind);
        assert.ok(saysHowFar(material) || thing.hides, `${id} hides the light behind it, but not the gas`);
      });
    assert.ok(hiding.has('galaxy') && hiding.has('wormhole'), [...hiding].join());
    const { position, scale, thing } = phenomena.list.find(({ kind }) => kind === 'galaxy');
    assert.deepEqual(phenomena.blackHole, { position, radius: thing.hides * scale });
  }
  assert.equal(visit('solar').phenomena.blackHole, null);
});

test('wherever a landmark is dense there are grains or stones around you', () => {
  const { see, find } = visit('solar');
  const isGrainy = (item) => item.grains.length > 0 && item.grains.every((part) => part.visible);
  // across the asteroid belt, from one edge to the other
  const { distance, wide, scale } = SOLAR_LANDMARKS.find(({ id }) => id === 'belt');
  for (let share = -0.95; share < 1; share += 0.05) {
    see(v3((distance + share * wide) * scale, 0, 0));
    assert.ok(isGrainy(find('belt')), `no stones ${share.toFixed(2)} of the way to the edge of the belt`);
  }
  // down the tail of the comet, as long as it carries you
  const comet = find('halley');
  see(comet.position.clone());
  const away = comet.position.clone().normalize();
  for (let far = 1000; far < 26000; far += 1000) {
    see(comet.position.clone().addScaledVector(away, far));
    assert.ok(isGrainy(comet), `no grains in the tail of the comet, ${far} units from its core`);
  }
});

const silent = new Proxy({}, { get: () => () => {} });

test('the way through the asteroid belt takes about as long as the longest other ways between neighbours', () => {
  const [ways, sums] = [['mars jupiter', 'saturn uranus', 'uranus neptune', 'neptune pluto'], {}];
  const days = 6; // in different months, because Mars and Jupiter are not always on the same side of the Sun
  for (let day = 0; day < days; day++) {
    const { world, phenomena, see } = visit('solar', createSolar(new Date(Date.UTC(2027, day * 2, 1))));
    for (const body of world.bodies) Object.assign(body, { ground: () => 0, exactGround: () => 0, ring: null });
    Object.assign(world, createSurvey(world.bodies, world.clouds));
    const flight = createFlight({ world, phenomena, on: silent });
    const { head } = createWays({ world, flight });
    /** seconds from right above one world to a radius above the other one */
    const travel = (from, to, fast) => {
      const animal = fakeAnimal('humpback');
      flight.take(animal);
      flight.put(from.position.clone().lerp(to.position, (from.radius + 150) / from.position.distanceTo(to.position)), to.position);
      let seconds = 0;
      for (; world.altitude(animal.position, to) > to.radius && seconds < 600; seconds += DT) {
        see(animal.position, DT);
        flight.step(DT, { ...head(to.position, to), fast });
      }
      assert.ok(seconds < 600, `nobody ever comes from ${from.id} to ${to.id}`);
      return seconds;
    };
    for (const way of ways) {
      const [from, to] = way.split(' ').map((id) => world.bodies.find((body) => body.id === id));
      for (const pace of ['fast', 'slow']) sums[way + pace] = (sums[way + pace] ?? 0) + travel(from, to, pace === 'fast') / days;
    }
  }
  for (const pace of ['fast', 'slow']) {
    const [through, ...others] = ways.map((way) => sums[way + pace]);
    const longest = Math.max(...others);
    console.log(`  ${pace}: ${through.toFixed(0)} seconds through the belt, ${longest.toFixed(0)} on the longest other way`);
    assert.ok(
      through < longest * 1.15 && through > longest * 0.6,
      `${pace}: ${through.toFixed(0)} seconds instead of about ${longest.toFixed(0)}`,
    );
  }
});

test('nobody who swims through the asteroid belt gets into a stone, whatever side it turns to him', () => {
  // the shader moves the middle of a stone so far away from you: a share of its size, and some units more
  const longest = Math.max(...Object.values(SPECIES).map(({ length }) => length));
  let sorts = 0;
  for (const { geometry, material } of visit('solar').find('belt').grains) {
    const { aTurn, position } = geometry.attributes;
    if (!aTurn) continue; // dust
    sorts++;
    const [share, more] = /need=size\*([\d.]+)\+([\d.]+);/.exec(material.vertexShader).slice(1).map(Number);
    let lump = 0;
    for (let i = 0; i < position.count; i++) lump = Math.max(lump, v3().fromBufferAttribute(position, i).length());
    assert.ok(
      share > lump,
      `its highest lump stands ${lump.toFixed(2)} times its size from its middle, and it moves ${share} times its size away`,
    );
    assert.ok(more > longest / 2, `there is no room for an animal of ${longest} units beside it`);
  }
  assert.equal(sorts, 4);
});

const HALLEY = SOLAR_LANDMARKS.find(({ id }) => id === 'halley');
/** how much free space there is between a place and the ground of a world or its rings, in radii of all that */
const freeOver = (p, { position, radius, ring }) => p.distanceTo(position) / (radius * Math.max(1, ring?.outer ?? 1)) - 1;

test("Halley's Comet comes in on its real orbit", () => {
  const orbit = { size: 17.834, round: 0.96714, lean: 162.26, closest: 169.75, node: 58.42 };
  const real = Array.from({ length: 12000 }, (_, i) => placed(placeOnOrbit(orbit, (i / 12000) * 2 * Math.PI)));
  const way = createPath(HALLEY.path, []);
  const beside = (p) => Math.sqrt(real.reduce((least, q) => Math.min(least, p.distanceToSquared(q)), Infinity));
  let closest = Infinity;
  for (let share = 0; share < 1; share += 0.001) {
    const p = way.at(share);
    closest = Math.min(closest, p.length());
    assert.ok(beside(p) < 300, `${Math.round(beside(p))} units beside it, ${Math.round(p.length())} from the Sun`);
  }
  // so many astronomical units from the Sun: https://nssdc.gsfc.nasa.gov/planetary/factsheet/cometfact.html
  assert.ok(Math.abs(closest / (farFromSun(0.587) * SPREAD) - 1) < 0.005, `it comes to ${Math.round(closest)} units from the Sun`);
});

test("Halley's Comet keeps away from every world on every day of a year", () => {
  // Venus is the planet that it comes closest to. And on the twentieth of May 2031 its real orbit leads through our moon, which stands much farther away from
  // Earth here than in truth, compared with the space between the planets
  const real = createPath(HALLEY.path, []);
  // the giants are never near, so only its way round the Sun is looked at closely
  const shares = Array.from({ length: 4000 }, (_, i) => i / 4000).filter((share, i) => i % 40 === 0 || real.at(share).length() < 250000);
  for (let day = 0; day < 365; day++) {
    const date = new Date(Date.UTC(2031, 0, 1) + day * 86400000);
    const worlds = createSolar(date).bodies.map(({ id, at, radius, ring }) => ({ id, position: at, radius, ring }));
    const way = createPath(HALLEY.path, worlds);
    for (const share of shares) {
      const p = way.at(share);
      const close = worlds.find((world) => freeOver(p, world) < 0.9);
      if (close) assert.fail(`${date.toISOString().slice(0, 10)}: ${freeOver(p, close).toFixed(2)} radii over ${close.id}`);
    }
  }
  // and the comet itself, all the way round the Sun on that day in May
  const { world, see, find } = visit('solar', createSolar(new Date('2031-05-20T22:00Z')));
  const { position } = find('halley');
  const before = position.clone();
  let nearest = Infinity;
  for (let seconds = 0; seconds < 1200; seconds++) {
    see(v3(), 1);
    assert.ok(position.distanceTo(before) < 1000, 'it jumps');
    before.copy(position);
    for (const body of world.bodies) assert.ok(freeOver(position, body) > 0.9, `it comes too close to ${body.id}`);
    nearest = Math.min(nearest, position.length());
  }
  assert.ok(nearest < 120000, 'it never came to the Sun');
});

test('low over a world there is shelter from every current, so that one can stay on Io and where the tail of Mira begins', () => {
  for (const [voyage, id, other] of [
    ['solar', 'io', 'jupiter'],
    ['cetus', 'mira', 'kaffaljidhma'],
  ]) {
    const { world, phenomena, see } = visit(voyage);
    const [body, neighbour] = [id, other].map((name) => world.bodies.find((one) => one.id === name));
    body.wake = 1;
    see(body.position);
    const way = neighbour.position.clone().sub(body.position).normalize(); // that is where the tail of Mira streams
    if (id === 'io') way.cross(neighbour.axis).normalize(); // and the ring runs round Jupiter
    const push = [0.05, 0.14, 0.3, 0.45, 0.65].map((high) =>
      phenomena.current(body.position.clone().addScaledVector(way, body.radius * (1 + high)), v3()).length(),
    );
    assert.deepEqual(push.slice(0, 2), [0, 0], id);
    assert.ok(push[2] > 0 && push[3] > push[2] && push[4] > 300, `farther up it grows, ${id}: ${push.map(Math.round)}`);
  }
});

test('the solar wind blows as far as it can be seen, and no farther', () => {
  const { phenomena, see, find } = visit('solar');
  const wind = find('solarWind');
  const { reach, scale } = SOLAR_LANDMARKS.find(({ id }) => id === 'solarWind');
  const pushAt = (p) => phenomena.current(p, v3()).length();
  for (const share of [0.2, 0.5, 0.9]) {
    see(v3(reach * scale * share, 0, 0));
    assert.ok(pushAt(wind.position) > 900, `no wind in the middle of a stream, ${share} of the way out`);
  }
  // its streams wander round the Sun. In an hour each planet beyond them had one of them in its direction
  for (let minute = 0; minute < 60; minute += 0.25) {
    for (const id of ['saturn', 'uranus', 'neptune']) {
      const { at, radius } = VOYAGES.solar.bodies.find((body) => body.id === id);
      const p = at.clone().add(v3(0, radius * 1.6, 0));
      assert.equal(pushAt(p), 0, `a wind that nobody sees blows at ${id} after ${minute} minutes`);
    }
    see(v3(), 15);
  }
});

test('the Sun winds up its wind the way it turns itself, which is the way of the planets', () => {
  const { see, find } = visit('solar');
  const wind = find('solarWind');
  /** how far round the Sun it is from a to b, in radians, counted as the planets go */
  const way = (a, b) => {
    const turn = Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x);
    return Math.atan2(Math.sin(turn), Math.cos(turn));
  };
  const [today, tomorrow] = [Date.UTC(2026, 11, 24), Date.UTC(2026, 11, 25)].map((time) => placeOfPlanet('earth', new Date(time)));
  assert.ok(way(today, tomorrow) > 0);
  const streamNear = (p) => {
    see(p);
    return wind.position.clone();
  };
  const here = streamNear(v3(100000, 0, 0));
  see(here, 5);
  assert.ok(way(here, streamNear(here)) > 0, 'the streams go round the wrong way');
  assert.ok(way(here, streamNear(here.clone().setY(0).setLength(110000))) < 0, 'they run ahead of the Sun instead of lagging behind');
});

test('every shower of shooting stars begins with a few', () => {
  const thing = meteors({ scale: 4 });
  const { aStart: start } = thing.group.children[0].geometry.attributes;
  const me = { position: v3(), forward: v3(0, 0, 1), voice: 0 };
  const showers = []; // how many stars fall in the first second of each
  let since = 0; // seconds of a shower
  for (let seconds = 0; seconds < 1200 && showers.length < 5; seconds += DT) {
    advanceClock(DT);
    thing.update(DT, me.position, me, () => {
      showers.push(0);
      since = 0;
    });
    since += DT;
    if (!showers.length || since > 1) continue;
    const now = Math.fround(shared.uT.value);
    const born = Array.from({ length: start.count }, (_, i) => start.getW(i)).filter((time) => time === now);
    assert.ok(born.length < 7, `${born.length} shooting stars at the same moment in shower ${showers.length}`);
    showers[showers.length - 1] += born.length;
  }
  const begun = showers.slice(0, 4); // the fifth has only just begun
  assert.ok(begun.length === 4 && begun.every((count) => count > 0), `that many in the first second of each shower: ${begun}`);
});

test('shooting stars fall toward the ground, also below a world and wherever you look', () => {
  const planet = { position: v3(40000, 2000, 0), radius: 5000 };
  for (const [up, bodies] of [
    [v3(0, -1, 0), [planet]],
    [v3(0.6, -0.8, 0), [planet]],
    [v3(0, 1, 0), []], // out in the open they come from the north of the sky
  ])
    for (const forward of [v3(0, -1, 0), v3(0, 1, 0), v3(0, 0, 1)]) {
      const thing = meteors({ scale: 4 }, { world: { bodies } });
      const { aStart: start, aGo: go } = thing.group.children[0].geometry.attributes;
      const eye = up.clone().multiplyScalar(5300).add(planet.position).divideScalar(4);
      thing.begin();
      for (let seconds = 0; seconds < 8; seconds += DT) {
        advanceClock(DT);
        thing.update(DT, eye, { position: eye, forward, voice: 0 }, () => {});
      }
      let fallen = 0;
      for (let i = 0; i < start.count; i++) {
        if (start.getW(i) < 0) continue;
        fallen++;
        const way = v3(go.getX(i), go.getY(i), go.getZ(i)).normalize();
        assert.ok(way.dot(up) < -0.15, `one goes up from the ground: ${way.dot(up).toFixed(2)}, looking ${forward.toArray()}`);
      }
      assert.ok(fallen > 10, `only ${fallen}`);
      thing.dispose();
    }
});

test('in calm motion no bright light flashes, and the storm goes on all the same', () => {
  /** the largest step of each light from one picture to the next, and how many strikes there were */
  const watch = (seconds, eye) => {
    const flash = new Vector4();
    const lightning = createLightning(flash, 1);
    const parent = new Group();
    const star = createStar(
      { ...VOYAGES.cetus.bodies.find((body) => body.flares) },
      { parent, awake: true, marks: createMarks(), waves: createWaves() },
    );
    const { uFlare } = parent.children[0].children[0].material.uniforms;
    const lights = { lightning: () => flash.w, pulsar: () => glow.value, flares: () => uFlare.value };
    const before = {};
    const steps = { lightning: 0, pulsar: 0, flares: 0 };
    for (let t = 0; t < seconds; t += DT) {
      advanceClock(DT);
      lightning.update(DT, eye);
      beacon.update(DT, eye, null, () => {});
      star.update(DT, eye, t);
      for (const [name, read] of Object.entries(lights)) {
        steps[name] = Math.max(steps[name], Math.abs(read() - (before[name] ?? read())));
        before[name] = read();
      }
    }
    return { ...steps, strikes: lightning.count };
  };
  const beacon = pulsar({ scale: 1 }, { random: createRandom(3) });
  const glow = beacon.group.children.map(({ material }) => material?.uniforms?.uFlash).find(Boolean);
  /** a place that one of its beams passes over, or they would not be seen to flash */
  const inTheBeam = () => {
    const random = createRandom(8);
    for (let tries = 0; tries < 400; tries++) {
      const eye = random.ball(v3()).setLength(300);
      for (let t = 0; t < 3.4; t += DT) {
        beacon.update(DT, eye, null, () => {});
        if (glow.value > 0.9) return eye;
      }
    }
    return assert.fail('its beams reach nobody');
  };
  const eye = inTheBeam();
  const usual = watch(60, eye);
  assert.ok(usual.lightning > 0.4 && usual.pulsar > 0.05 && usual.flares > 0.05, JSON.stringify(usual));
  shared.uStill.value = 1;
  const calm = watch(60, eye);
  shared.uStill.value = 0;
  assert.ok(calm.lightning === 0 && calm.pulsar === 0 && calm.flares < 0.03, JSON.stringify(calm));
  assert.ok(calm.strikes > 3, 'its thunder is still to be heard');
});

test('the whale of the finale is drawn to its end, also if you swim on at once', () => {
  const figure = createConstellation({ bodies: [] });
  const lit = scene.children.find((mesh) => mesh.material?.uniforms.uLit).material.uniforms.uLit.value;
  for (const [id, { main }] of Object.entries(STARS)) if (main) figure.wake(id, true);
  const whale = () => [...lit.slice(LINKS.length)];
  figure.update(60);
  assert.ok(
    whale().every((share) => share === 0),
    'nobody sees the whale before the finale',
  );
  for (let seconds = 0; seconds < 8.6; seconds += DT) {
    figure.finale(seconds);
    figure.update(DT);
  }
  assert.ok(whale().some((share) => share < 1));
  for (let seconds = 0; seconds < 4; seconds += DT) figure.update(DT);
  assert.deepEqual(whale(), [1, 1, 1]);
  figure.dispose();
});

test('the Sun leans as it really does, and turns the way its planets go', () => {
  const sun = VOYAGES.solar.bodies.find((body) => body.id === 'sun');
  assert.ok(Math.abs(sun.axis.angleTo(v3(0, 1, 0)) * (180 / Math.PI) - 7.25) < 0.05, 'its axis against the pole of the orbit of Earth');
  const parent = new Group();
  const star = createStar(sun, { parent, awake: true, marks: createMarks(), waves: createWaves() });
  const spotAt = (local) => local.applyQuaternion(parent.children[0].quaternion);
  star.update(0, v3(), 0);
  assert.ok(spotAt(v3(0, 1, 0)).distanceTo(sun.axis) < 1e-6);
  const before = spotAt(v3(1, 0, 0));
  star.update(10, v3(), 0);
  assert.ok(before.cross(spotAt(v3(1, 0, 0))).dot(sun.axis) > 0);
  star.dispose();
});

test('no current and no free space changes from one moment to the next', () => {
  const random = createRandom(5);
  for (const id of ['cetus', 'solar']) {
    const { phenomena, see } = visit(id);
    see(VOYAGES[id].start.position);
    for (const { id: name, kind, radius, scale, position, thing } of phenomena.list) {
      if (kind === 'meteors') continue;
      const { group, current = (p, out) => out, room = () => 0 } = thing;
      const middle = group.position;
      // Nobody gets into a planet of the nursery, see the next test. In the middle of one everything turns round as well, and where they are depends on the time
      const planets = kind === 'protodisc' ? group.children.filter((part) => part.scale.x > 1) : [];
      const isInPlanet = (p) => planets.some((planet) => planet.getWorldPosition(v3()).distanceTo(p) < (planet.scale.x + 4) * scale);
      const flowAt = (p) => current(group.worldToLocal(p.clone()), v3());
      const roomAt = (p) => room(group.worldToLocal(p.clone()));
      const compare = (p, q) => {
        if (p.distanceTo(middle) < 420 * scale || isInPlanet(p)) return; // right in the middle everything turns round
        const [a, b] = [flowAt(p), flowAt(q)];
        const where = `${name}, ${Math.round(p.distanceTo(middle) / scale)} from its middle`;
        // before something solid it grows quickly, but never at once
        assert.ok(a.distanceTo(b) < 60, `${where}: the current jumps from ${a.length()} to ${b.length()}`);
        assert.ok(Math.abs(roomAt(p) - roomAt(q)) < 2.5, `${where}: the free space jumps from ${roomAt(p)} to ${roomAt(q)}`);
      };
      /** a place near the middle of its space or near the one where you meet it, and a short way in any direction */
      const place = () =>
        random
          .ball(v3())
          .multiplyScalar(radius * 2.2 * random() ** 2)
          .add(random() < 0.5 ? middle : position);
      const step = () =>
        random
          .ball(v3())
          .normalize()
          .multiplyScalar(2 * scale);
      for (let i = 0; i < 3000; i++) {
        const p = place();
        compare(p, p.clone().add(step()));
      }
      // Some streams are too narrow to meet their edge by chance. So it also goes straight out of them
      for (let way = 0; way < 10; way++) {
        let p = place();
        for (let i = 0; i < 300 && flowAt(p).length() < 5; i++) p = place();
        const on = step();
        for (let i = 0; i < 500; i++) {
          const q = p.clone().add(on);
          compare(p, q);
          p = q;
        }
      }
    }
  }
});

test('nobody swims into something solid, however fast', () => {
  const { world, phenomena, see, find } = visit('cetus');
  const middleOf = (name) => () => find(name).thing.group.position;
  const planets = find('nursery').thing.group.children.filter((part) => part.scale.x > 1);
  assert.equal(planets.length, 3);
  // the core of the comet is a stone. Its shader makes it larger, and its highest lumps stick out half as far again
  const core = find('comet').thing.group.children[0];
  const lumps = core.geometry.attributes.position;
  const highest = Math.max(...Array.from({ length: lumps.count }, (_, i) => v3().fromBufferAttribute(lumps, i).length()));
  const solid = [
    ['earendel', 64, middleOf('earendel')],
    ['nursery', 95, middleOf('nursery')],
    ['flower', 26, middleOf('flower')],
    ['visitor', 52, middleOf('visitor')],
    ['comet', highest * Number(/position\*([\d.]+),1\./.exec(core.material.vertexShader)[1]), middleOf('comet')],
    ...planets.map((planet) => ['nursery', planet.scale.x, () => planet.getWorldPosition(v3())]),
  ];
  for (const [name, size, place] of solid)
    for (const [species, pictures] of [
      ['humpback', 60],
      ['dolphin', 20], // small ones are quicker for their size, and at 20 pictures a second every step is a large one
    ]) {
      const { radius, scale } = find(name);
      const flight = createFlight({ world, phenomena, on: silent });
      const animal = fakeAnimal(species);
      flight.take(animal);
      // whatever travels comes toward you, and that is when you meet it fastest
      const target = place().clone();
      see(target, 0.1);
      const ahead = place().clone().sub(target);
      if (!ahead.lengthSq()) ahead.set(0.3, 0.8, 0.5);
      flight.put(target.clone().add(ahead.setLength(radius * 0.4)), target);
      let least = Infinity;
      for (let i = 0; i < 25 * pictures; i++) {
        flight.boost = 1; // as after some gates
        see(animal.position, 1 / pictures);
        target.copy(place());
        flight.step(1 / pictures, { ...flight.toward(v3().subVectors(target, animal.position).normalize()), fast: true });
        least = Math.min(least, animal.position.distanceTo(target) / scale);
      }
      const nose = least - animal.spec.length / 2 / scale;
      assert.ok(
        nose > size + 4,
        `the nose of a ${species} is ${nose.toFixed(1)} units from the middle of ${name}, which is ${size.toFixed(1)} large`,
      );
      assert.ok(least < size * 4 + 60, `it never got near: ${name}, ${least.toFixed(0)}`);
    }
});
