// Everything that lives between the worlds: wild groups, your young, the company of sharks, schools of small fish, jellyfish.
// This module ties the pure logic (groups, calf, school) to what can be seen and heard. The rest of the game talks only to this one and to animal.js.
import * as THREE from 'three';
import { now } from '../core/clock.js';
import { chance as luck, createRandom } from '../core/random.js';
import { PHENOMENA } from '../data/phenomena.js';
import { camera, scene as stage } from '../render/stage.js';
import { createEscorts } from './escorts.js';
import { gatheringPlace } from './gathering.js';
import { begin, createScene, isWithYou, lift, onCalf, updateGroup } from './groups.js';
import { createJellyfish } from './jellyfish.js';
import { createAnswers } from './life/answers.js';
import { createClosest } from './life/closest.js';
import { closestStranger, createEyes } from './life/eyes.js';
import { createFamily } from './life/family.js';
import { createHelping } from './life/helping.js';
import { mingle } from './life/herds.js';
import { createHosts } from './life/hosts.js';
import { populate } from './life/population.js';
import { createReactions, turnHeads } from './life/reactions.js';
import { createVisits } from './life/visits.js';
import { createVoices } from './life/voices.js';
import { createWardrobe } from './life/wardrobe.js';
import { createPlankton } from './plankton.js';
import { createShoals } from './shoals.js';
import { SOCIAL } from './social.js';

const FRIGHT = 260; // units: a calf hides from orcas that come closer than this
const RICH = 500; // units around the camera: near a world or a landmark the water is full of sparks

/** phenomena: the landmarks, by default those of the voyage */
export function createLife(world, effects, audio, { phenomena = PHENOMENA[world.voyage.id] ?? [] } = {}) {
  const random = createRandom(world.voyage.id.length * 131 + (world.voyage.seed ?? 0)); // the same in every visit
  const chance = createRandom(Math.floor(luck() * 65536) + 7); // another one every time you play
  const parent = new THREE.Group();
  stage.add(parent);
  const landmarks = phenomena.filter((place) => place.position);
  const pits = landmarks.filter((place) => place.kind === 'galaxy'); // heavy things from which a calf hides under its mother
  const shoals = createShoals(world, parent, { places: landmarks });
  const jellyfish = createJellyfish(world, parent, { places: landmarks });
  const plankton = createPlankton(parent);
  const escorts = createEscorts(parent);

  const handlers = {};
  const emit = (event, detail) => handlers[event]?.forEach((f) => f(detail));
  const groups = [];
  const met = new Set(); // the species you have seen
  const reactions = {}; // they need the scene themselves, so they are filled in below
  const scene = createScene(world, reactions);
  const voices = createVoices({ world, scene, groups, effects, audio, chance });
  Object.assign(reactions, createReactions({ scene, groups, voices, effects, chance, emit }));
  onCalf(voices.young);
  groups.push(...populate(world, landmarks, random, chance));

  const wardrobe = createWardrobe(groups, parent);
  const visits = createVisits({ world, landmarks, groups, scene, met, random, chance });
  const closest = createClosest();
  const lookFor = createEyes({ scene, groups, chance });
  const spread = createAnswers({ scene, groups, chance });
  const serveHosts = createHosts({ scene, groups, escorts });
  const family = createFamily({ scene, groups, parent, voices, chance, emit });
  let isPrepared = false;
  let mingleIn = 0;

  /** something from which your calf hides */
  function isDangerous({ species, position }) {
    if (species !== 'orca' && groups.some((g) => g.species === 'orca' && g.far < FRIGHT)) return true;
    return pits.some((pit) => pit.position.distanceTo(position) < pit.radius * 0.45);
  }
  /** units from the middle of an animal down to what stops it there. Stars are far below everybody */
  function heightOf({ position }) {
    const body = world.nearest(position);
    return body && body.kind !== 'star' ? (world.exactRoom ?? world.altitude)(position, body) : Infinity;
  }
  /** the first time you see one of its kind */
  function greet(group) {
    if (!group.near || group.kin || met.has(group.species)) return;
    const [{ body }] = group.members;
    if (body.position.distanceTo(scene.player.position) >= Math.max(70, 7 * group.L + scene.player.length)) return;
    met.add(group.species);
    emit('meet', { species: group.species, animal: body });
  }
  function moveGroups(dt, isMeeting) {
    wardrobe.tick(dt);
    for (const g of groups) {
      updateGroup(g, dt, scene);
      wardrobe.care(g, dt);
      if (g.near && g.shape === 'carousel' && g.far < 900 && g.since < 1) shoals.gather(g.centre, g.lasts);
      if (isMeeting) greet(g);
    }
    if ((mingleIn -= dt) >= 0) return;
    mingleIn = 1;
    mingle(groups, scene);
  }
  /** all that is small makes room for the large ones */
  function moveSmallLife(dt) {
    closest.clear();
    closest.consider(scene.player, 1e5);
    if (family.calf) closest.consider(family.calf.animal, 1e5);
    for (const g of groups) if (g.near && g.far < 700) for (const m of g.members) closest.consider(m.body, 260);
    shoals.update(dt, camera.position, closest.list);
    jellyfish.update(dt, camera.position, closest.list);
    plankton.update(dt, closest.list, gatheringPlace(world, landmarks, camera.position, RICH) ? 1 : 0);
    serveHosts(dt);
    escorts.update(dt, camera.position, closest.list);
  }

  const life = {
    groups,
    shoals,
    jellyfish,
    /** builds the shapes and brushes of all animals you may meet, a small step each time: for await (const step of life.prepare()) … */
    async *prepare() {
      yield* wardrobe.prepare();
      yield* family.prepare();
      isPrepared = true;
    },
    /** your calf, or null */
    get calf() {
      return family.calf?.animal ?? null;
    },
    /** how far it has grown up, as { age: 0..1, number }. Null for a kind that does not look after its young */
    get childhood() {
      return family.childhood;
    },
    /** you have been swimming for dt seconds, so your calf is older now */
    raise: family.raise,
    /** You are this animal now: it gets its own young, or the company its kind really has. childhood: that of its calf when you left it */
    setPlayer(animal, childhood = null) {
      if (scene.player) escorts.release(scene.player);
      const isNew = scene.player !== animal;
      scene.player = animal;
      for (const g of groups) {
        if (isWithYou(g)) begin(g, 'travel');
        // friends of the old you have to get to know the new one
        if (isNew) Object.assign(g, { friend: false, exchanges: 0 });
      }
      family.take(childhood);
      if (!SOCIAL[animal.species].calf) escorts.attach(animal);
      if (isPrepared) for (const step of family.prepare()) void step; // later on nobody waits for small steps
    },
    /** a sound left `from` this moment. kind: call, song or click */
    hear({ from, species, kind = 'call', strength = 1 }) {
      spread({ from, species, kind, strength });
      jellyfish.hear(from, now(), strength);
      if (kind === 'call') family.calf?.hear();
      if (scene.player) turnHeads(scene, scene.player, 2);
    },
    /** The closest wild animal, or null. counts(species): is it one of those that are meant? */
    nearest: (position, range, counts) => closestStranger(groups, position, range, counts),
    /** the animals that travel with you at the moment */
    with: () => groups.flatMap((g) => (g.mood === 'follow' ? g.members.map((m) => m.body) : [])),
    ...createHelping({ scene, groups, voices, chance }),
    /** answer { animal, group, exchange }, join { group }, leave { group }, meet { species, animal }, befriend { species, group }, calf { what } */
    on(event, handler) {
      (handlers[event] ??= []).push(handler);
    },
    /** a world has woken: whoever belongs there comes home */
    homecoming: visits.homecoming,
    /** call it after your animal has moved. isMeeting: whoever you see for the first time is news */
    update(dt, player, isMeeting = true) {
      if (player !== scene.player) life.setPlayer(player);
      if (dt <= 0) return;
      const { calf } = family;
      scene.eye.copy(camera.position);
      scene.follow(dt, player, calf?.animal ?? null);
      // your young first: everybody else makes room for it
      if (calf) {
        const toy = jellyfish.nearest(player.position, player.length * 4);
        const resting = player.speed < player.length; // whoever swims less than its own length in a second takes a nap
        calf.update(dt, { danger: isDangerous(player), resting, prey: toy?.position ?? null, high: heightOf(player) });
        if (scene.planet && scene.planet.kind !== 'star') lift(calf.animal, scene.planet, world); // a hill or the ice may still be in its way
        calf.animal.look = lookFor(calf.animal, calf, dt);
      }
      family.update(dt);
      moveGroups(dt, isMeeting);
      visits.update(dt);
      voices.listen(dt);
      moveSmallLife(dt);
      player.look = lookFor(player, calf, dt);
    },
    dispose() {
      for (const g of groups)
        for (const m of g.members) {
          m.body.dispose();
          m.calf?.dispose();
        }
      family.dispose();
      for (const part of [shoals, jellyfish, plankton, escorts]) part.dispose();
      groups.length = 0;
      stage.remove(parent);
    },
  };
  return life;
}
