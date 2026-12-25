// Those of your young who are grown. They become a group like all the others, so they swim, talk and touch as their kind does. Whoever goes its own way
// calls a last time and joins the wild ones. Whoever stays is at your side for good, also after a jump, and slowly becomes as large as others are.
import { later } from '../../core/clock.js';
import { abs, min, PI, round, TAU, v3 } from '../../core/math.js';
import { growTo } from '../calf/growing.js';
import { attend, createGroup, isUnder, measure, merge } from '../groups.js';
import { waysOf } from './herds.js';
import { turnHeads } from './reactions.js';

const FAREWELL = { lasts: 16, calls: [1.5, 6, 11] }; // seconds: so long it still swims with you, and then it calls
const LOOKS = 0.5; // seconds from one look after those who stay to the next
const LOST = 1500; // units: whoever is farther away than this has lost you
const BEHIND = 5; // lengths of yours behind you: there they turn up again
const GREW = 0.01; // when one has grown by this share the whole group is measured again

const way = v3();
const last = v3();
/** how far it lies turned over, in half turns: 0 upright, 1 or -1 on its back */
const halvesOf = ({ turnedGoal }) => turnedGoal / PI - 2 * round(turnedGoal / TAU);

/**
 * scene: the one that all groups share. groups: the grown ones join them. voices: see voices.js.
 * lengthOf(body): how long it is by now, in units
 */
export function createKin({ scene, groups, voices, lengthOf }) {
  let staying = null; // the group of those who stay
  let lookIn = 0;

  /** Makes a group of these bodies, right where they are and with you. Its home is where the others of their kind live */
  function gather(bodies) {
    const { species, position } = scene.player;
    const wild = groups.find((group) => group.species === species);
    const poses = bodies.map((body) => ({ position: body.position.clone(), heading: body.heading.clone() }));
    const left = [...bodies];
    const home = wild?.home ?? { position: position.clone(), radius: LOST };
    const group = createGroup({ species, count: bodies.length, home, seed: bodies[0].seed, makeBody: () => left.shift() });
    // a new group begins at its home
    group.members.forEach((member, i) => {
      const { body, velocity } = member;
      body.position.copy(poses[i].position);
      body.heading.copy(poses[i].heading);
      body.axes();
      velocity.set(0, 0, 0);
      member.turnedBy = halvesOf(body); // it may have rolled on its back beside you. From now on it gets up by itself
      member.isUnder = isUnder(scene.world, body.position, scene.planet); // or it would dive in with a splash where it is already
    });
    group.centre.copy(poses[0].position);
    group.heading.copy(poses[0].heading);
    group.axes();
    const dressed = bodies.every((body) => !body.ghost) || undefined;
    Object.assign(group, wild && waysOf(wild), { kin: true, dressed });
    keep(group);
    return group;
  }
  /** from now on it swims with you until you hear otherwise */
  function keep(group) {
    attend(group, 'follow', Infinity);
    Object.assign(group, { until: Infinity, near: true, carried: 1 });
  }
  /** and you look after it */
  function call(group) {
    const [member] = group.members;
    member.sounding = 1.3;
    turnHeads(scene, member.body, 3);
    voices.ring(member.body, 0.6);
    voices.sound(member.body, group, 'call');
  }

  function moveAll(by) {
    for (const { body } of staying.members) body.position.add(by);
    staying.centre.add(by);
  }
  /** a jump of yours takes them along */
  function jumpAlong(dt) {
    const { position } = scene.player;
    way.subVectors(position, last);
    last.copy(position);
    if (!staying || !scene.isJump(way, dt)) return;
    moveAll(way);
    lookIn = 0;
  }
  /** something has frightened them, or they have lost you */
  function comeBack() {
    const { position, forward, length } = scene.player;
    const isLost = staying.centre.distanceTo(position) > LOST;
    if (staying.mood === 'follow' && !isLost) return;
    way.copy(position).addScaledVector(forward, -BEHIND * length);
    if (isLost) moveAll(way.sub(staying.centre));
    keep(staying);
  }
  function growOn() {
    let hasGrown = false;
    for (const member of staying.members) {
      const { body } = member;
      const length = lengthOf(body);
      if (abs(length / body.length - 1) < GREW) continue;
      growTo(body, length);
      member.outline = null; // the others look again how large it is
      hasGrown = true;
    }
    if (hasGrown) measure(staying);
  }
  /** Whoever was about to say goodbye, but was frightened or is not yours any more, is one of the wild ones too */
  function letGo() {
    for (const group of groups) if (group !== staying && group.mood !== 'follow') group.kin = false;
  }
  /** Those who stay have the places at your side. Others of your kind that swim along begin next to them */
  function lineUp() {
    const taken = staying?.members.length ?? 0;
    for (const { species, mood, members, kin } of groups) {
      if (kin || species !== scene.player.species) continue;
      const first = mood === 'follow' ? taken : 0;
      if (first === min(...members.map(({ slot }) => slot))) continue;
      [...members].sort((a, b) => a.slot - b.slot).forEach((member, i) => (member.slot = first + i));
    }
  }

  return {
    /** they stay with you. bodies: drawn animals or ghosts, at your side already */
    welcome(bodies) {
      const group = gather(bodies);
      if (staying) return void merge(staying, group);
      staying = group;
      groups.push(group);
    },
    /** it swims with you a little longer and calls, then it is on its own */
    farewell(body) {
      const group = gather([body]);
      group.until = scene.time + FAREWELL.lasts;
      groups.push(group);
      for (const seconds of FAREWELL.calls) later(seconds, () => group.mood === 'follow' && call(group));
    },
    /** call it before the groups move */
    update(dt) {
      jumpAlong(dt);
      if ((lookIn -= dt) > 0) return;
      lookIn = LOOKS;
      if (staying) {
        comeBack();
        growOn();
      }
      letGo();
      lineUp();
    },
    /** you are somebody else now, so they are not yours any more */
    dismiss() {
      if (!staying) return;
      for (const { body } of staying.members) {
        body.gone = true;
        body.dispose();
      }
      staying.members = [];
      groups.splice(groups.indexOf(staying), 1);
      staying = null;
    },
  };
}
