// The single animals of one kind of food. The rules count in portions, and here each portion is a few animals with a place, a way and a will of their own:
// a dozen krill for a whale, one fish for a dolphin. They live in one of three groups.
//   wild     out in the water, loosely around the place of their portion, see singles/wild.js
//   ball     gathered before the nose of a singer, each on its own circle, see singles/ball.js
//   stream   on their way into a mouth, each on its own path, until they are deep in the throat, see singles/stream.js
// Ball and stream live in the space of the hunter, see singles/space.js. How all of them look stands in singles/picture.js.
import { v3 } from '../../core/math.js';
import { byTier } from '../../render/stage.js';
import { PREY } from '../prey.js';
import { DRAWN, FREE, HERDED } from './portions.js';
import { createBall } from './singles/ball.js';
import { GUEST, NOBODY } from './singles/group.js';
import { createPicture } from './singles/picture.js';
import { createSpace } from './singles/space.js';
import { createStream } from './singles/stream.js';
import { createWild } from './singles/wild.js';

/** @typedef {import('./habits.js').Habit} Habit */
/** @typedef {import('./hunt.js').Hunter} Hunter */

const STEP = 1 / 30; // seconds. Ball and wild ones move in even steps, so a fast machine does not work more
const CLOSING = 0.12; // how far a mouth is open that lets nobody in any more

/**
 * A portion is where its animals are. Returns a function that finds the middle of all of them. mark: what stands in `dressed` for portions of this kind
 * @param {import('./portions.js').Portions} portions
 */
function createFinder({ count, mood, dressed, home, at }, { groups, space, mark }) {
  const column = () => new Float32Array(count);
  const animals = new Uint16Array(count); // of each portion
  const missing = new Uint16Array(count); // and so many of them are in the mouths of others for a moment, see singles/guests.js
  const sum = { x: column(), y: column(), z: column() };
  const a = v3();
  return () => {
    for (const list of [animals, missing, sum.x, sum.y, sum.z]) list.fill(0);
    for (const { crowd, of, from } of groups) {
      const { n, x, y, z } = crowd;
      for (let i = 0; i < n; i++) {
        const k = of[i];
        if (k === GUEST) missing[from[i]]++;
        if (k < 0) continue;
        animals[k]++;
        sum.x[k] += x[i];
        sum.y[k] += y[i];
        sum.z[k] += z[i];
      }
    }
    for (let k = 0; k < count; k++) {
      if (dressed[k] !== mark) continue;
      if (animals[k] === 0) {
        if (!missing[k]) dressed[k] = 0; // there was no room for them
        a.set(home.x[k], home.y[k], home.z[k]);
      } else {
        const share = 1 / animals[k];
        a.set(sum.x[k] * share, sum.y[k] * share, sum.z[k] * share);
        if (mood[k] !== FREE) space.placeOutward(a, a.x, a.y, a.z);
      }
      at.x[k] = a.x;
      at.y[k] = a.y;
      at.z[k] = a.z;
    }
  };
}

/**
 * mark: the number of this kind, from 1 on. It stands in `dressed` for all portions that are seen as animals of it
 * @param {import('./portions.js').Portions} portions
 */
export function createSingles(portions, parent, mark = 1) {
  const most = byTier(1000, 2600, 4000); // animals out in the water, and as many in the ball
  const room = most * 2; // for all of them together. Each group could take them all in, so nobody has to vanish who changes over
  const { base, mood, dressed, span } = portions;
  const space = createSpace();
  const wild = createWild(room, portions);
  const ball = createBall(room, space);
  const stream = createStream(room);
  const groups = [wild, ball, stream];
  const findPortions = createFinder(portions, { groups, space, mark });

  // where the places of a group are counted from, for the shaders
  /** @type {Hunter | null} */
  let owner = null; // of the space that ball and stream live in
  const standInWater = ({ uFrom }, lens) => uFrom.value.copy(base).sub(lens);
  const standBefore = (uniforms, lens) => {
    if (!owner) return standInWater(uniforms, lens);
    const { right: r, up: u, forward: f, mouth } = owner;
    uniforms.uFrom.value.copy(mouth).sub(lens);
    uniforms.uAxes.value.set(-r.x, u.x, f.x, -r.y, u.y, f.y, -r.z, u.z, f.z);
  };
  const wildPicture = createPicture(wild.crowd, room, parent, standInWater);
  const ballPicture = createPicture(ball.crowd, room, parent, standBefore);
  const streamPicture = createPicture(stream.crowd, room, parent, standBefore);
  const pictures = [wildPicture, ballPicture, streamPicture];
  /** @type {Record<string, import('three').BufferGeometry[]>} */
  const shapes = {}; // the fine and the simple body of each kind, made when somebody first eats it

  let late = 0; // seconds since the last step
  const a = v3();

  /* ---------- from one group to another ---------- */
  function call(i) {
    const j = ball.join(wild, i);
    if (j < 0) return;
    space.takeIn(ball.crowd, j);
    ball.findCircle(j);
  }
  function drawIn(from, i, hunter) {
    const seconds = span[from.of[i]];
    const j = stream.join(from, i);
    if (j < 0) return;
    if (from === wild) {
      const { crowd } = stream;
      space.takeIn(crowd, j);
      // the water around the hunter stands still, so for him it comes toward him
      space.inward(a, hunter.velocity.x, hunter.velocity.y, hunter.velocity.z);
      crowd.mx[j] -= a.x;
      crowd.my[j] -= a.y;
      crowd.mz[j] -= a.z;
    }
    stream.begin(j, seconds, singles.habit);
  }
  function letGo(from, i, isLost = false) {
    const j = wild.join(from, i);
    if (j < 0) return;
    space.letOut(wild.crowd, j);
    wild.comeBack(j, isLost, singles.habit);
  }
  /** those that got away are gone once they are too small to be seen */
  function isOutOfSight(i, eye) {
    const { x, y, z } = wild.crowd;
    const far2 = (x[i] + base.x - eye.x) ** 2 + (y[i] + base.y - eye.y) ** 2 + (z[i] + base.z - eye.z) ** 2;
    return far2 > singles.habit.range ** 2 * 0.5;
  }
  // Who belongs into another group now? What has happened to the portions since the last picture happens to their animals
  function sortWild(eye, hunter) {
    for (let i = wild.crowd.n; i--;) {
      const k = wild.of[i];
      if (k === GUEST) continue;
      // its portion is eaten, or only a light again, or it has shrunk to nothing to make room
      const isGone = k === NOBODY ? isOutOfSight(i, eye) : dressed[k] !== mark || (wild.shrinking.has(k) && wild.crowd.extra[i] <= 0);
      if (isGone) wild.leave(i);
      else if (mood[k] === HERDED) call(i);
      else if (mood[k] === DRAWN && !wild.guests.takes(i, hunter, singles.habit)) drawIn(wild, i, hunter);
    }
  }
  function sortBall(hunter) {
    for (let i = ball.crowd.n; i--;) {
      const state = mood[ball.of[i]];
      if (hunter && state === HERDED) continue;
      if (hunter && state === DRAWN) drawIn(ball, i, hunter);
      else letGo(ball, i);
    }
  }
  function sortStream(hunter) {
    for (let i = stream.crowd.n; i--;) {
      const k = stream.of[i];
      if (hunter && mood[k] === DRAWN) continue;
      // Its portion counts as eaten once the first ones are in, and may already begin anew somewhere else. The last ones still have to make it before
      // the mouth closes
      const isLost = mood[k] !== FREE || dressed[k] !== mark;
      if (hunter && isLost && (hunter.open > CLOSING || hunter.sure || stream.isInside(i))) continue;
      letGo(stream, i, isLost);
    }
  }

  const singles = {
    mark,
    wild,
    ball,
    stream,
    /** how they swim and how much room they need at the moment @type {Habit | null} */
    habit: null,
    /** they live like this from now on. Whoever was there is gone */
    become(habit) {
      const { shape } = habit;
      singles.habit = habit;
      shapes[shape] ??= [PREY[shape](true), PREY[shape](false)];
      // a squid swims with its back first, but goes in with its arms first
      for (const picture of pictures) picture.wear(shapes[shape], habit, habit.pulses && picture !== streamPicture);
      singles.clear();
    },
    clear() {
      for (const group of groups) group.crowd.n = 0;
      wild.shrinking.clear();
      for (const picture of pictures) picture.clear();
    },
    /** From now on portion k is seen as animals. Returns false if there is no room for them out in the water */
    dress(k) {
      const { habit } = singles;
      // Those that are called or drawn in go on into another group at once. If the ball is full they stay a light, and nobody else could make room for them
      if (mood[k] !== FREE && ball.crowd.n + habit.many > most) return true;
      const all = wild.crowd.n + ball.crowd.n + stream.crowd.n;
      if (wild.crowd.n + habit.many > most || all + habit.many > room || !wild.dress(k, habit)) return false;
      dressed[k] = mark;
      return true;
    },
    /** the portions whose animals shrink until only their light is left, because others need their room */
    shrinking: wild.shrinking,
    shift: wild.shift,
    /** hunter: null if nobody is there */
    update(dt, eye, hunter) {
      const { habit } = singles;
      if (hunter) space.follow(hunter, base);
      sortWild(eye, hunter);
      sortBall(hunter);
      sortStream(hunter);
      late += dt;
      let steps = 0;
      for (; late >= STEP; late -= STEP) {
        // a slow machine leaves some out
        if (++steps > 2) continue;
        wild.step(habit, hunter, STEP);
        if (hunter) ball.step(habit, hunter, STEP);
      }
      if (hunter) stream.flow(habit, hunter, dt);
      findPortions();
      // whoever is called or drawn in meanwhile grows again, whatever others need
      for (const k of wild.shrinking) if (dressed[k] !== mark || mood[k] !== FREE) wild.shrinking.delete(k);

      owner = hunter;
      wildPicture.glide(late - STEP);
      ballPicture.glide(late - STEP);
      if (steps) wildPicture.send(a.subVectors(eye, base), habit);
      space.placeInward(a, eye.x - base.x, eye.y - base.y, eye.z - base.z);
      if (steps) ballPicture.send(a, habit);
      streamPicture.send(a, habit);
    },
    dispose() {
      for (const picture of pictures) picture.dispose();
      for (const pair of Object.values(shapes)) for (const shape of pair) shape.dispose();
    },
  };
  return singles;
}
