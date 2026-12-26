// A small sea without a picture: one planet, you, and a group beside you. For the tests of the social life.
import { Vector3 } from 'three';
import { createGroup, createScene, hear, settle, updateGroup } from '../src/life/groups.js';
import { SOCIAL } from '../src/life/social.js';
import { createGhost, spinBody } from '../src/life/steering.js';

export const DT = 1 / 60;
export const planet = { id: 'p', kind: 'planet', position: new Vector3(), radius: 1200 };
export const world = { altitude: (p, b) => p.distanceTo(b.position) - b.radius };

export function stage(species, me = 'humpback', { count, young = 0, seed = 5 } = {}) {
  const log = [];
  const note = (what) => (a, b) => log.push({ what, at: scene.time, group: b ?? a });
  const events = { answer: note('answer'), join: note('join'), leave: note('leave'), chat() {}, breathe() {}, sign() {} };
  const scene = createScene(world, events);
  scene.planet = planet;
  const player = createGhost(me);
  player.position.set(0, 1500, 0);
  const home = { position: planet.position, radius: planet.radius, body: planet };
  const group = createGroup({ species, count: count ?? SOCIAL[species].cast[1], young, home, seed });
  group.centre.set(150, 1450, 120);
  group.goal.set(300, 1450, 300);
  settle(group);
  return { scene, player, group, log, events };
}
/** you swim along on gentle curves, or as steer(t) says */
export function swim(s, seconds, { speed = 42, steer = (t) => [0.35 * Math.sin(t * 0.23), 0.15 * Math.sin(t * 0.31)], each } = {}) {
  const { scene, player, group } = s;
  for (let i = 0; i < seconds * 60; i++) {
    const [yaw, lift] = steer(scene.time);
    player.speed += (speed - player.speed) * 0.03;
    spinBody(player, yaw * DT, lift * DT, 0);
    player.position.addScaledVector(player.forward, player.speed * DT);
    if (player.position.length() < 1290) player.position.setLength(1290);
    scene.eye.copy(player.position);
    s.calf?.update(DT);
    scene.follow(DT, player, s.calf?.animal ?? null);
    updateGroup(group, DT, scene);
    each?.(scene.time);
  }
}
export const call = (s, wait = 0.3) =>
  hear(s.group, { from: s.player.position, species: s.player.species, kind: 'call', at: s.scene.time + wait });
