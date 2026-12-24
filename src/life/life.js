// Everything that lives between the worlds: wild groups, your young, the company of sharks, schools of small fish, jellyfish.
// This module ties the pure logic (groups, calf) to what can be seen and heard. The rest of the game talks only to this one and to animal.js.
import * as THREE from 'three';
import { FLIGHT } from '../config.js';
import { later, now } from '../core/clock.js';
import { clamp, linear, max, min, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { PHENOMENA } from '../data/phenomena.js';
import { SPECIES, SPECIES_IDS } from '../data/species.js';
import { byTier, camera, scene as stage } from '../render/stage.js';
import { createAnimal } from './animal.js';
import { createCalf } from './calf.js';
import { createEscorts } from './escorts.js';
import {
  arrival,
  begin,
  createGroup,
  createScene,
  hear,
  isBound,
  meet,
  merge,
  onCalf,
  repliers,
  split,
  TOO_FAST,
  updateGroup,
} from './groups.js';
import { dropBy, homesIn, isCold, journey, routeFrom, suits, wander } from './homes.js';
import { createJellyfish } from './jellyfish.js';
import { createPlankton } from './plankton.js';
import { createShoals, gatheringPlace } from './shoals.js';
import { feeling, SOCIAL } from './social.js';
import { prepareSkins } from './skins.js';
import { copyPose, createGhost } from './steering.js';

const VISIBLE = 320; // an animal is drawn up to this many of its own lengths away
const DRESS = 1750; // units: closer than this a group gets its drawn bodies
const UNDRESS = 5500;
/** groups that travel from world to world, on top of one of every species. How many swim together stands in social.js: rovers */
const ROVERS = byTier(
  ['humpback', 'dolphin'],
  ['humpback', 'dolphin', 'orca', 'spermwhale'],
  ['humpback', 'dolphin', 'orca', 'spermwhale', 'bluewhale', 'whaleshark'],
);
const WHISPER = 16; // the whisper of a calf carries about 30 metres
const WHISPERS = [35, 100]; // seconds from one whisper to the next
const FAR_VOICES = [70, 190]; // seconds between two faint voices from far away
const DEAF_TO_YOU = new Set(['flee', 'guard']);

export function createLife(world, effects, audio, { phenomena = null } = {}) {
  const random = createRandom((world.voyage.id ?? 'x').length * 131 + (world.voyage.seed ?? 0));
  const chance = createRandom((Date.now() & 0xffff) + 7);
  const parent = new THREE.Group();
  stage.add(parent);
  const places = phenomena ?? PHENOMENA[world.voyage.id] ?? [];
  const spots = places.filter((place) => place.position);
  // heavy things from which a calf hides under its mother
  const pits = spots.filter((p) => p.kind === 'galaxy');
  const shoals = createShoals(world, parent, { places: spots });
  const jellyfish = createJellyfish(world, parent, { places: spots });
  const plankton = createPlankton(parent);
  const escorts = createEscorts(parent);
  const handlers = {};
  const emit = (event, detail) => handlers[event]?.forEach((f) => f(detail));
  const tints = Object.fromEntries(SPECIES_IDS.map((id) => [id, linear(SOCIAL[id].tint)]));

  let player = null;
  let calf = null;
  const groups = [];
  const met = new Set();

  /* ---------- sound and light of one animal ---------- */
  const ear = v3();
  const from = v3();
  const ahead = v3();
  /** how far away an animal sounds and on which side */
  const placeInEar = (body) => {
    ear.copy(body.position).sub(camera.position);
    const distance = ear.length();
    const { elements: e } = camera.matrixWorld;
    return {
      distance: player ? body.position.distanceTo(player.position) : distance,
      pan: clamp((ear.x * e[0] + ear.y * e[1] + ear.z * e[2]) / max(distance, 1), -1, 1),
    };
  };
  const podOf = (group) => (group.species === 'orca' ? group.seed % 7 : undefined);
  function sound(body, group, kind, { strength = 0.8, to, calf: young = false, late = 0 } = {}) {
    const { distance, pan } = placeInEar(body);
    // what you hear now left the animal a moment ago
    audio.voice(body.species, kind, {
      seed: body.seed,
      distance,
      pan,
      strength,
      calf: young,
      to,
      pod: group && podOf(group),
      wait: late + distance / FLIGHT.soundSpeed,
    });
  }
  function ring(body, power = 0.7) {
    const s = body.length / 12.6;
    from.copy(body.mouth);
    ahead.copy(body.forward);
    if (player) ahead.subVectors(player.position, from).normalize();
    effects.ring(from, ahead, s, 18 * s + 4, 1.5, tints[body.species], { width: 0.05, speed: 60, power });
  }

  const events = {
    answer(m, group) {
      const { body } = m;
      const same = player && player.species === body.species;
      ring(body, 0.9);
      // dolphins say your name back to you, orcas repeat your call
      if (body.spec.voice !== 'none') sound(body, group, 'answer', { to: same || body.species === 'dolphin' ? player?.seed : undefined });
      scene.loud.animal = body;
      scene.loud.until = scene.time + 3;
      emit('answer', { animal: body, group, exchange: group.exchanges });
      if (group.exchanges === 3) emit('befriend', { species: group.species, group });
    },
    join(group) {
      // no crowd grows larger than in nature: whoever came first says goodbye
      const same = groups.filter((g) => g.mood === 'follow' && g.species === group.species);
      let count = player.species === group.species ? 1 : 0;
      for (const g of same) count += g.members.length;
      const others = groups.filter((g) => g.mood === 'follow' && g !== group).sort((a, b) => a.until - b.until);
      for (const g of others)
        if ((g.species === group.species && count > g.social.largest) || others.length > 2) {
          g.until = min(g.until, scene.time + 5);
          count -= g.members.length;
          if (others.length > 2) break;
        }
      emit('join', { group });
    },
    leave(m, group) {
      ring(m.body, 0.6);
      if (m.body.spec.voice !== 'none') sound(m.body, group, 'call');
      scene.loud.animal = m.body;
      scene.loud.until = scene.time + 2.5;
      emit('leave', { group });
    },
    chat(m, group, kind) {
      sound(m.body, group, kind, { strength: 0.5 });
      if (group.far < 420) ring(m.body, 0.32);
      if (scene.loud.until < scene.time) {
        scene.loud.animal = m.body;
        scene.loud.until = scene.time + 1.5;
      }
    },
    breathe(body) {
      if (body.position.distanceTo(camera.position) > 520) return;
      breath(body, 0.8);
    },
    sign(m, group, sign) {
      if (group.far > 600) return;
      if (sign === 'bubbles') {
        if (chance() < 0.35) effects.bubbles?.(m.body.blowholes[0] ?? m.body.mouth, 2);
      } else if (sign === 'buzz' && !(scene.time < group.buzzAt) && scene.mayTalk(group)) {
        // the last moment of a catch, now and then one that you hear
        group.buzzAt = scene.time + chance.span(40, 110);
        scene.spoke(group);
        sound(m.body, group, 'buzz', { strength: 0.6 });
      }
    },
  };
  function breath(body, strength) {
    body.blow = 1;
    later(0.5, () => (body.blow = 0));
    effects.blow(body, strength);
    const { distance, pan } = placeInEar(body);
    audio.blow?.(body.species, { distance, pan, strength });
  }
  const young = {
    onBreath: (body) => body.position.distanceTo(camera.position) < 320 && breath(body, 0.35),
    onWhisper(body) {
      const { distance, pan } = placeInEar(body);
      if (distance > WHISPER + body.length * 3 || scene.time < whisperAt) return;
      whisperAt = scene.time + chance.span(...WHISPERS);
      audio.voice(body.species, 'whisper', { seed: body.seed, distance, pan, strength: 0.45, calf: true });
      const s = body.length / 12.6;
      effects.ring(body.mouth, body.forward, s, 6 * s, 0.9, tints[body.species], { width: 0.06, speed: 20, power: 0.25 });
    },
  };
  onCalf(young);
  const scene = createScene(world, events);
  let whisperAt = 0;
  let farVoiceIn = chance.span(...FAR_VOICES);
  /** now and then a voice from far away, so faint that you only guess who it is */
  function farVoice(dt) {
    if ((farVoiceIn -= dt) > 0) return;
    farVoiceIn = chance.span(...FAR_VOICES);
    const far = groups.filter((g) => g.far > 900 && g.far < 2600 && g.social.talk && g.mood !== 'rest' && g.mood !== 'hunt');
    if (!far.length || !scene.mayTalk(null)) return;
    const group = chance.pick(far);
    scene.spoke(group);
    sound(group.members[0].body, group, 'call', { strength: 0.35 });
  }

  /* ---------- who lives where ---------- */
  const homeAt = (place) => ({ position: place.position, radius: place.radius, body: place.kind && 'wake' in place ? place : place.body });
  // the same for the logbook and the autopilot
  const homes = (world.voyage.homes = homesIn(world.voyage.homes, world.bodies));
  const hasWoken = (own) => !own.body?.sleeps || own.body.awake;
  /** the home of a resident */
  function homeOf(species) {
    const id = [homes[species] ?? []].flat()[0];
    const body = world.bodies.find((b) => b.id === id);
    if (body) return { place: homeAt(body), body };
    const spot = spots.find((p) => p.id === id);
    return spot ? { place: { position: spot.position, radius: spot.radius } } : null;
  }
  /** the worlds on the way of a nomad, as places. In the cold it eats, in the warmth it rests and sings */
  function wayOf(species, ids) {
    const stops = ids.map((id) => world.bodies.find((b) => b.id === id)).filter(Boolean);
    return stops.map((body) => ({ ...homeAt(body), cold: isCold(species, body) }));
  }
  /** somewhere to be for those whose world still sleeps */
  function camp(species) {
    const solid = world.bodies.filter((b) => b.kind !== 'star' && (!b.sleeps || b.awake));
    const fitting = solid.filter((b) => suits(species, b) > 0);
    const options = [
      ...(fitting.length ? fitting : solid).map(homeAt),
      ...world.clouds.map((c) => ({ position: c.position, radius: c.radius })),
      ...spots,
    ];
    if (options.length) {
      const place = random.pick(options);
      return { position: place.position, radius: place.radius, body: place.body };
    }
    return homeAt(random.pick(world.bodies.filter((b) => b.kind !== 'star')));
  }
  const crowd = byTier(0.6, 0.85, 1);
  /** roves: a group of its kind without a home */
  function settleGroup(species, seed, roves = false) {
    const { cast, rovers, life: ways } = SOCIAL[species];
    const [least, most] = roves ? rovers : cast;
    const count = max(1, Math.round(random.span(least, most + 0.49) * (most > 3 ? crowd : 1)));
    let route = [];
    if (roves) {
      const fitting = world.bodies.filter((b) => suits(species, b) > 0);
      route = wayOf(
        species,
        routeFrom(species, world.bodies, chance.pick(fitting)).map((b) => b.id),
      );
    } else if (ways === 'nomad') route = wayOf(species, [homes[species]].flat());
    const own = roves || ways === 'nomad' ? null : homeOf(species);
    const home = route.length ? chance.pick(route) : own && hasWoken(own) ? own.place : camp(species);
    const group = createGroup({ species, count, young: count > 1 && SOCIAL[species].calf ? 1 : 0, home, seed });
    group.own = own;
    if (route.length) wander(group, route, chance);
    groups.push(group);
    return group;
  }
  let seed = 11 + (world.voyage.seed ?? 0) * 101;
  for (const species of SPECIES_IDS) settleGroup(species, (seed += 37));
  for (const species of ROVERS) settleGroup(species, (seed += 37), true);

  /* ---------- drawn bodies ---------- */
  const detailOf = (group, i) => (byTier(false, group.members.length <= 6 && i < 3, i < 6) ? 'high' : 'low');
  const skinOf = (detail) => (detail === 'high' ? 1024 : undefined);
  /** Shapes are shared by all animals of a kind, but the first of its kind has to build them. Better now than when you meet it */
  function* shapesOf(species) {
    const known = new Set();
    const both = ['orca', 'narwhal'].includes(species); // males and females look different
    for (const group of groups) {
      if (group.species !== species) continue;
      for (const [i, m] of group.members.entries()) {
        const detail = detailOf(group, i);
        if (!known.has(detail + false) || (both && !known.has(detail + true))) {
          const animal = createAnimal(species, { seed: m.body.seed, detail, skin: 64, parent });
          known.add(detail + animal.bull);
          animal.dispose();
          yield;
        }
        if (m.calf && !known.has('calf')) {
          known.add('calf');
          createAnimal(species, { seed: 1, detail: 'low', age: 'calf', skin: 64, parent }).dispose();
          yield;
        }
      }
    }
  }
  /** gives one animal of a group its drawn body. One per frame, so that nothing stutters */
  function dress(group) {
    for (const [i, m] of group.members.entries()) {
      if (m.body.ghost) {
        const old = m.body;
        const spec = SPECIES[group.species];
        const detail = detailOf(group, i);
        const body = createAnimal(group.species, { seed: old.seed, detail, skin: skinOf(detail), scale: old.length / spec.length, parent });
        copyPose(old, body);
        m.body = body;
        if (m.calf) m.calf.dress(body, m.calf.animal);
        body.place();
        return true;
      }
      if (m.calf?.animal.ghost) {
        const old = m.calf.animal;
        const body = copyPose(old, createAnimal(group.species, { seed: old.seed, detail: 'low', age: 'calf', parent }));
        m.calf.dress(m.body, body);
        body.place();
        return true;
      }
    }
    group.dressed = true;
    return false;
  }
  /** back to ghosts, while nobody can see it */
  function undress(group) {
    for (const m of group.members) {
      if (!m.body.ghost) {
        const old = m.body;
        m.body = copyPose(old, createGhost(group.species, { seed: old.seed, scale: old.length / SPECIES[group.species].length }));
        old.gone = true;
        old.dispose();
      }
      if (m.calf) {
        const old = m.calf.animal;
        const body = old.ghost ? old : copyPose(old, createGhost(group.species, { seed: old.seed, age: 'calf' }));
        if (body !== old) old.dispose();
        m.calf.dress(m.body, body);
      }
    }
    group.dressed = false;
  }
  function show(group, dt) {
    const seen = group.far < group.L * VISIBLE;
    for (const m of group.members) {
      if (!m.body.ghost) m.body.mesh.visible = seen;
      if (m.calf && !m.calf.animal.ghost) m.calf.animal.mesh.visible = group.far < m.calf.animal.length * VISIBLE;
      // those that are only carried along still beat their tails
      if (seen && !group.near && !m.body.ghost) {
        m.body.swim(dt, { fast: 0.2 });
        m.body.place();
        if (m.calf && !m.calf.animal.ghost) {
          m.calf.animal.swim(dt, { fast: 0.2 });
          m.calf.animal.place();
        }
      }
    }
  }

  /* ---------- who comes by ---------- */
  let lonely = 0;
  let patience = 2; // the first ones come soon
  let lookIn = 0;
  let visits = 0;
  const spot = v3();
  const away = v3();
  const line = v3();
  /** true if nobody could see something appear there: too far, behind you, or behind the planet */
  function unseen(position, group, planet) {
    line.copy(position).sub(camera.position);
    const d = line.length();
    if (d > group.L * VISIBLE) return true;
    line.divideScalar(d);
    const e = camera.matrixWorld.elements;
    if (line.x * e[8] + line.y * e[9] + line.z * e[10] > 0.1) return true;
    if (!planet) return false;
    away.copy(planet.position).sub(camera.position);
    const along = away.dot(line);
    return along > 0 && along < d && away.lengthSq() - along * along < (planet.radius * 0.97) ** 2;
  }
  /** brings a group that nobody can see closer to where you are. From there it swims over by itself */
  function send(group, place) {
    // on a large world the horizon is farther away
    const farthest = max(2600, place.body ? 0.55 * place.radius : 0);
    for (let i = 0; i < 24; i++) {
      if (place.body) {
        spot.copy(player.position).sub(place.position).normalize();
        // rather ahead of you than behind, so that you meet
        random.ball(away).addScaledVector(player.forward, 1.1);
        away.addScaledVector(spot, -away.dot(spot)).normalize();
        spot.addScaledVector(away, random.span(700, farthest) / place.radius).normalize();
        spot.multiplyScalar(place.radius * 1.003 + random.span(60, 170)).add(place.position);
      } else random.ball(spot).addScaledVector(player.forward, 0.8).normalize().multiplyScalar(random.span(900, 1700)).add(player.position);
      const d = spot.distanceTo(camera.position);
      if (d < 750 || d > farthest * 1.2 || !unseen(spot, group, place.body)) continue;
      if (place.body && world.altitude(spot, place.body) < 30) continue;
      if (group.route) dropBy(group, place, chance);
      else if (!isHome(group, place)) group.home = { position: place.position, radius: place.radius, body: place.body };
      else group.home = group.own.place;
      group.body = place.body ?? null;
      group.centre.copy(spot);
      if (group.mood !== 'travel' && group.mood !== 'feed') begin(group, 'travel', 40);
      visit(group);
      return true;
    }
    return false;
  }
  /** they have noticed you and want to have a look */
  function visit(group) {
    group.restless = 0;
    group.eager = true;
    group.speed = max(group.speed, group.cruise * 3);
    group.goal.copy(player.position);
  }
  const isHome = (group, place) => !!group.own && place?.position === group.own.place.position;
  /** Residents are only found at home, unless their world still sleeps. Nomads pass by everywhere */
  const mayPass = (group, place) => !group.own || !hasWoken(group.own) || isHome(group, place);
  function direct(dt) {
    if ((lookIn -= dt) > 0) return;
    lookIn = 1.5;
    for (const g of groups) if (g.route) journey(g, 1.5, chance);
    scene.planet = world.nearest(player.position);
    if (scene.planet && scene.planet.position.distanceTo(player.position) > scene.planet.radius * 2.2) scene.planet = null;
    let company = false;
    for (const g of groups) {
      if (g.far < 420 && g.mood !== 'leave') company = true;
      // whoever has a home of its own goes back there once you are gone
      if (!g.own || isBound(g) || g.far < 6000 || g.home === g.own.place || !hasWoken(g.own)) continue;
      g.home = g.own.place;
      g.body = g.home.body ?? null;
    }
    lonely = company ? 0 : lonely + 1.5;
    if (company || lonely < patience || scene.carrier.speed > TOO_FAST) return;
    const place = gatheringPlace(world, spots, player.position, 1300) ?? (scene.planet && homeAt(scene.planet));
    if (!place && lonely < 40) return; // far out only nomads pass
    let best = null;
    let most = 0;
    for (const g of groups) {
      if (isBound(g) || g.eager || (g.mood === 'leave' && g.since < 40) || (g.far > 1300 && g.far < 2300) || !mayPass(g, place)) continue;
      const tells = feeling(g.species, player.species);
      let wish = chance() + (met.has(g.species) ? 0 : 0.9);
      if (place && isHome(g, place)) wish += 1.4;
      // a nomad that rests here comes first, then those that have this world on their way
      if (g.route && place)
        wish += place.position === g.home.position && !g.underway ? 1.1 : g.route.some((p) => p.body === place.body) ? 0.5 : 0;
      if (DEAF_TO_YOU.has(tells)) wish *= 0.3;
      if (tells === 'kin' || tells === 'friend') wish += visits ? 0.35 : 2.5;
      if (g.id === lastSent) wish *= 0.15;
      if (wish > most) [best, most] = [g, wish];
    }
    if (!best) return;
    if (best.far <= 1300) visit(best);
    else if (!send(best, place ?? { position: player.position.clone(), radius: 700 })) return;
    lastSent = best.id;
    lonely = 0;
    visits++;
    patience = chance.span(12, 28);
  }
  let lastSent = '';
  let songAt = 0; // from when on somebody answers your song again

  /* ---------- every frame ---------- */
  const near = []; // the animals closest to you, for fish and plankton that make room
  const consider = (body, limit) => {
    const d = body.position.distanceToSquared(camera.position);
    if (d > limit * limit) return;
    body.far2 = d / body.length;
    let i = near.length;
    if (i >= 8 && near[i - 1].far2 <= body.far2) return;
    while (i > 0 && near[i - 1].far2 > body.far2) i--;
    near.splice(i, 0, body);
    if (near.length > 8) near.pop();
  };
  let checkIn = 0;
  let dressIn = 0;

  /** where a group belongs: its home, or its way from world to world */
  const waysOf = ({ own, home, route, leg, way, stay, underway }) => ({ own, home, route, leg, way, stay, underway });
  /** groups meet, join and part. About once a second */
  function mingle() {
    for (let i = 0; i < groups.length; i++) {
      const a = groups[i];
      for (let j = i + 1; j < groups.length; j++) {
        const b = groups[j];
        if (a.far > 3000 && b.far > 3000) continue;
        if (meet(a, b, scene) === 'merge' && a.dressed && b.dressed) {
          a.guests = waysOf(b);
          merge(a, b);
          groups.splice(j--, 1);
          a.together = scene.time;
        }
      }
      const large = a.members.length > a.social.largest;
      if ((large || (a.together && scene.time - a.together > 100)) && !isBound(a) && a.members.length > 3) {
        a.together = 0;
        const other = split(a);
        if (other) {
          Object.assign(other, a.guests ?? waysOf(a));
          a.guests = null;
          other.dressed = a.dressed;
          groups.push(other);
        }
      }
    }
  }

  const life = {
    groups,
    shoals,
    jellyfish,
    /** builds the shapes and brushes of all animals you may meet, a small step each time: for await (const step of life.prepare()) … */
    async *prepare() {
      const wanted = new Set(groups.map((group) => group.species));
      for (const species of wanted) {
        await prepareSkins(species);
        for (const step of shapesOf(species)) yield step;
      }
    },
    get calf() {
      return calf?.animal ?? null;
    },
    /** you are this animal now: it gets its own young, or the company its kind really has */
    setPlayer(animal) {
      if (player) escorts.release(player);
      calf?.dispose();
      calf = null;
      player = animal;
      if (SOCIAL[animal.species].calf) {
        const own = animal.seed * 13 + 5;
        calf = createCalf(animal, createAnimal(animal.species, { seed: own, age: 'calf', detail: byTier('low', 'high', 'high'), parent }), {
          seed: own,
          ...young,
        });
      } else escorts.attach(animal);
      // groups that followed the old you have to get to know the new one
      for (const g of groups) if (isBound(g)) begin(g, 'travel');
    },
    /** a sound left `at` this moment. kind: call, song or click */
    hear({ from: at, species, kind = 'call', strength = 1 }) {
      const listening = groups.filter((g) => arrival(g, at, strength, scene.time, FLIGHT.soundSpeed) < Infinity);
      // one of them answers, now and then a second one a little later. A long song gets an answer every now and then
      const [first, second] = kind === 'song' && scene.time < songAt ? [] : repliers(listening, at, species);
      if (kind === 'song' && first) songAt = scene.time + chance.span(9, 15);
      const joinsIn = chance() < 0.25;
      for (const g of listening)
        hear(g, {
          from: at,
          species,
          kind,
          strength,
          at: arrival(g, at, strength, scene.time, FLIGHT.soundSpeed),
          answers: g === first || (g === second && joinsIn),
          late: g === second ? chance.span(2.5, 6) : 0,
        });
      jellyfish.hear(at, now(), strength);
      if (kind === 'call') calf?.hear(true);
      if (player) {
        scene.loud.animal = player;
        scene.loud.until = scene.time + 2;
      }
    },
    /** the closest wild animal, or null */
    nearest(position, range) {
      let best = null;
      for (const g of groups) {
        if (!g.near) continue;
        for (const { body } of g.members) {
          if (body.ghost) continue;
          const d = body.position.distanceTo(position);
          if (d < range) [best, range] = [body, d];
        }
      }
      return best;
    },
    /** the animals that travel with you at the moment */
    with() {
      const list = [];
      for (const g of groups) if (g.mood === 'follow') for (const m of g.members) list.push(m.body);
      return list;
    },
    /** answer { animal, group, exchange }, join { group }, leave { group }, meet { species, animal }, befriend { species } */
    on(event, handler) {
      (handlers[event] ??= []).push(handler);
    },
    /** a world has woken: whoever belongs there comes home */
    homecoming(body) {
      for (const g of groups) {
        if (g.own?.body !== body) continue;
        g.home = g.own.place;
        g.body = body;
        if (!isBound(g) && g.far > 1200 && player) send(g, g.own.place);
        else g.restless = 0;
      }
    },
    /** call it after your animal has moved */
    update(dt, animal = player) {
      if (animal !== player) life.setPlayer(animal);
      if (!player || dt <= 0) return;

      scene.eye.copy(camera.position);
      scene.follow(dt, player, calf?.animal ?? null);

      // your young first: everybody else makes room for it
      let danger = false;
      for (const g of groups) if (g.species === 'orca' && player.species !== 'orca' && g.far < 260) danger = true;
      for (const pit of pits) if (pit.position.distanceTo(player.position) < pit.radius * 0.45) danger = true;
      if (calf) {
        const toy = jellyfish.nearest(player.position, player.length * 4) ?? null;
        calf.update(dt, { danger, prey: toy?.position ?? null });
        calf.animal.look = lookFor(calf.animal, dt);
      }

      dressIn -= dt;
      for (const g of groups) {
        updateGroup(g, dt, scene);
        if (!g.dressed && dressIn < 0 && g.far < max(DRESS, min(4500, g.L * VISIBLE)) && dress(g)) dressIn = 0.1;
        else if (g.dressed && g.far > max(UNDRESS, g.L * VISIBLE * 1.4)) undress(g);
        if (g.dressed !== undefined) show(g, dt);
        if (g.near && g.shape === 'carousel' && g.far < 900 && g.since < 1) shoals.gather(g.centre, g.lasts);
        // the first time you see one of its kind
        if (g.near && !met.has(g.species) && g.members[0].body.position.distanceTo(player.position) < max(70, 7 * g.L + player.length)) {
          met.add(g.species);
          emit('meet', { species: g.species, animal: g.members[0].body });
        }
      }
      if ((checkIn -= dt) < 0) {
        checkIn = 1;
        mingle();
      }
      direct(dt);
      farVoice(dt);

      near.length = 0;
      consider(player, 1e5);
      if (calf) consider(calf.animal, 1e5);
      for (const g of groups) if (g.near && g.far < 700) for (const m of g.members) consider(m.body, 260);
      shoals.update(dt, camera.position, near);
      jellyfish.update(dt, camera.position, near);
      plankton.update(dt, near, gatheringPlace(world, spots, camera.position, 500) ? 1 : 0);
      escort(dt);
      player.look = lookFor(player, dt);
    },
    dispose() {
      for (const g of groups)
        for (const m of g.members) {
          m.body.dispose();
          m.calf?.dispose();
        }
      calf?.dispose();
      for (const part of [shoals, jellyfish, plankton, escorts]) part.dispose();
      groups.length = 0;
      stage.remove(parent);
    },
  };

  /* wild sharks and rays near you have their company too */
  let guests = null;
  let guestIn = 0;
  function escort(dt) {
    if ((guestIn -= dt) < 0) {
      guestIn = 1.5;
      let best = null;
      let least = 160;
      for (const g of groups) {
        if (!g.dressed || !g.social.escorts.length) continue;
        for (const { body } of g.members) {
          const d = body.position.distanceTo(camera.position) - body.length * 4;
          if (d < least) [best, least] = [body, d];
        }
      }
      if (best !== guests) {
        if (guests && guests !== player) escorts.release(guests);
        guests = best;
        if (best) escorts.attach(best, best.species === 'whaleshark' ? 1 : 0.6);
      }
    }
    escorts.update(dt, scene.time, camera.position, near);
  }

  /* what an animal of yours looks at: whoever sounded, then its mother or young, then the closest stranger */
  const eyes = new Map();
  function lookFor(body, dt) {
    let state = eyes.get(body.age);
    if (!state) eyes.set(body.age, (state = { left: 0, at: null }));
    if ((state.left -= dt) > 0) return state.at;
    state.left = chance.span(1.4, 4);
    const { loud } = scene;
    const other = body === player ? calf?.animal : player;
    if (loud.until > scene.time && loud.animal && loud.animal !== body) return (state.at = loud.animal.position);
    const stranger = life.nearest(body.position, 14 * body.length + 40);
    const k = chance();
    state.at = stranger && k < 0.55 ? stranger.position : other && k < 0.85 && !(calf && calf.mode === 'drink') ? other.position : null;
    return state.at;
  }
  return life;
}
