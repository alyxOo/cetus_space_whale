// What a hunter does to the portions. His song calls them into a ball before his nose, his open mouth draws them in, and at the end of the way they are
// eaten. What is not caught in time is free again.
import { FEEDING } from '../../config.js';
import { clamp, lerp, max, min, sqrt, v3 } from '../../core/math.js';
import { hurryTo, keepUp, timeFor } from './habits.js';
import { DRAWN, EATEN, FREE, HERDED } from './portions.js';

/** @typedef {import('three').Vector3} Vector3 */
/**
 * Who eats. play/feeding.js writes it, here and in singles/ it is read. Places in his own space are counted from his mouth: left, up, ahead.
 * @typedef {object} Hunter
 * @property {number} size  how large he is, 1 is a humpback. His reach grows with it
 * @property {number} [longer]  how many times as far he reaches because others have stunned what he eats, see play/company/
 * @property {Vector3} mouth  where it is in the world
 * @property {Vector3} forward
 * @property {Vector3} right
 * @property {Vector3} up
 * @property {Vector3} velocity
 * @property {boolean} herding  he sings
 * @property {Vector3} point  where the ball of a singer gathers, in his space
 * @property {number} open  how far his mouth is open, 0..1
 * @property {Vector3} gate  the middle between the lips, in his space
 * @property {Vector3} throat  the place where food disappears, in his space
 * @property {number} wide  how far the lips are apart
 * @property {number} ahead  1: the mouth opens to the front, 0: it lies under the head
 * @property {number} grab  how many portions he may still go for
 * @property {boolean} sure  what he went for cannot get away
 * @property {number} left  seconds until the mouth closes
 * @property {number} steady  1: a gulp, more: a stream that lasts longer
 * @property {(hue: number) => void} onEat  a portion is eaten
 */

const OPEN = 0.25; // from here on the mouth draws in water, 1 is wide open
const BEHIND = 2.4; // units behind the lips of a humpback. It still gets what is there
const BALL = 1.5; // times its reach. From so far it draws in a ball
const PATIENCE = 2.5; // seconds for which a ball waits after the song
const CROWD = 40; // portions. When so many are caught at once, they come one after the other, however close they are
const LASTS = 3; // times as long as usual, the stream of a called ball into the mouth of those who hunt one by one
const ESCAPE = 0.12; // seconds before the lips. If the mouth closes, whoever is closer still gets in

/** dress(i): from now on this portion is seen as animals, if there is room. habitAt(i): how the animals of this portion live, see habits.js */
export function createHunt(portions, dress, habitAt) {
  const { base, mood, dressed, home, at, age, span, hue } = portions;
  /** @type {Hunter | null} */
  let hunter = null;
  let reach = 0; // units from which the mouth draws in food
  let behind = 0; // units behind the lips that still count
  let isPulling = false; // the mouth is open
  let silence = 0; // seconds since he has sung last
  const mouth = v3(); // seen from the base
  const caught = []; // the portions before the open mouth
  const distance = new Float32Array(portions.count);
  const trouble = new Float32Array(portions.count); // how hard it is to get hold of them
  const a = v3();

  const hunt = {
    /** portions right before the mouth */
    inReach: 0,
    /** portions that a singer has gathered */
    herded: 0,
    /** portions on their way into the mouth */
    drawn: 0,

    /** once a frame, before meet(). newHunter: null if nobody is there */
    begin(newHunter, dt) {
      hunter = newHunter;
      silence = hunter?.herding ? 0 : silence + dt;
      hunt.inReach = hunt.herded = hunt.drawn = 0;
      caught.length = 0;
      if (!hunter) return;
      reach = hunter.size * FEEDING.reach * (hunter.longer ?? 1);
      behind = hunter.size * BEHIND;
      isPulling = hunter.open > OPEN;
      mouth.subVectors(hunter.mouth, base);
    },

    /** a portion that is not eaten yet comes close to the hunter, or is on its way to him already */
    meet(swarm, i, dt) {
      const isFree = mood[i] === FREE;
      // free food counts where it belongs, even if it has just dodged the hunter
      const { x, y, z } = isFree ? home : at;
      const dx = x[i] - mouth.x;
      const dy = y[i] - mouth.y;
      const dz = z[i] - mouth.z;
      const far = sqrt(dx * dx + dy * dy + dz * dz);
      const ahead = dx * hunter.forward.x + dy * hunter.forward.y + dz * hunter.forward.z;
      const isInReach = far < reach && ahead > -behind;
      if (isInReach) hunt.inReach++;
      if (!isFree) {
        age[i] += dt;
        if (mood[i] === HERDED) wait(i, far);
        else swimIn(swarm, i);
      } else if (isPulling && hunter.grab > 0 && isInReach) caught.push(i);
      else if (hunter.herding && far < FEEDING.herd) {
        mood[i] = HERDED;
        age[i] = 0;
      }
    },

    /** The flow takes hold of what is before the open mouth: first what is close and right in front of it, last what has to come round the head */
    take() {
      if (!caught.length) return;
      let farthest = reach * 0.35;
      for (const i of caught) {
        a.set(at.x[i], at.y[i], at.z[i]).add(base).sub(hunter.mouth);
        const far = (distance[i] = a.length());
        trouble[i] = far + 0.6 * (far - a.dot(hunter.forward)) + (1 - hunter.ahead) * max(0, a.dot(hunter.up));
        farthest = max(farthest, far);
      }
      caught.sort((i, j) => trouble[i] - trouble[j]);
      const queue = hunter.sure ? 0 : min(1, caught.length / CROWD);
      let turn = 0;
      for (const i of caught) {
        // a hunter does not have to go for what he has called, it is his already
        const isCalled = mood[i] === HERDED;
        if (!isCalled && hunter.grab <= 0) continue;
        const habit = habitAt(i);
        const far = lerp(clamp(distance[i] / farthest), turn++ / caught.length, isCalled ? 1 : queue);
        const seconds = min(timeFor(habit, far, isCalled && hunter.sure ? LASTS : hunter.steady), hunter.left - 0.05);
        if (seconds < timeFor(habit, 0, 1) * 0.7) break; // the mouth closes before anybody else can get in
        if (!isCalled) hunter.grab--;
        if (!dressed[i]) dress(i);
        mood[i] = DRAWN;
        age[i] = 0;
        span[i] = seconds;
      }
    },

    /** the portions of a swarm that are not seen as animals go the same ways as a light: to the ball, or straight into the mouth */
    carry({ first, end }, dt) {
      if (!hunter) return;
      for (let i = first; i < end; i++) {
        if (dressed[i]) continue;
        if (mood[i] === DRAWN) carryTo(i, hunter.gate, dt / max(dt, span[i] - age[i]), dt);
        else if (mood[i] === HERDED) carryTo(i, hunter.point, hurryTo(age[i], dt), keepUp(age[i]) * dt);
      }
    },
  };

  /** goal: a place right before his mouth or in it. share: of the way there. along: seconds for which it moves the way he does */
  function carryTo(i, goal, share, along) {
    const { forward, up, velocity } = hunter;
    a.copy(hunter.mouth).sub(base).addScaledVector(forward, goal.z).addScaledVector(up, goal.y);
    at.x[i] += velocity.x * along + (a.x - at.x[i]) * share;
    at.y[i] += velocity.y * along + (a.y - at.y[i]) * share;
    at.z[i] += velocity.z * along + (a.z - at.z[i]) * share;
  }
  /** in the ball, or on the way there */
  function wait(i, far) {
    if (isPulling && far < reach * BALL) caught.push(i);
    else if (silence > PATIENCE) portions.release(i);
    else {
      hunt.herded++;
      // called from far away it comes as a light, and at the ball everybody can see what it is
      if (!dressed[i] && far < reach) dress(i);
    }
  }
  /** on the way into the mouth, until it is eaten */
  function swimIn(swarm, i) {
    if (!isPulling && !hunter.sure && span[i] - age[i] > ESCAPE) portions.release(i);
    else if (age[i] > span[i]) {
      mood[i] = EATEN;
      dressed[i] = 0;
      swarm.left--;
      hunter.onEat(hue[i]);
    } else hunt.drawn++;
  }
  return hunt;
}
