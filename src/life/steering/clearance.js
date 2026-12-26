// How much free water two outlines have between them, now and in the next seconds, with all fins, flukes and wings.
import { max, min, sqrt } from '../../core/math.js';
import { createEllipsoid, wayOut } from './ellipsoid.js';
import { PART } from './outline.js';

/** @import { Outline } from './outline.js' */

const SLIM = 0.86; // a body is thin at both ends, so the fins of others fit in there
const ROUND = 1.12; // the outlines of fins are boxes, and this much larger a ball holds nearly all of them

/** b as a sees it: its place, and its axes (right, up, ahead) along right, up and ahead of a */
const view = { x: 0, y: 0, z: 0, rr: 0, ur: 0, fr: 0, ru: 0, uu: 0, fu: 0, rf: 0, uf: 0, ff: 0 };
/** works it out. False if the two are farther apart than `reach` units on top of their own size */
function lookOver(a, b, reach) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const far = a.r + b.r + reach;
  if (dx * dx + dy * dy + dz * dz > far * far) return false;
  view.x = dx * a.rx + dy * a.ry + dz * a.rz;
  view.y = dx * a.ux + dy * a.uy + dz * a.uz;
  view.z = dx * a.fx + dy * a.fy + dz * a.fz;
  view.rr = b.rx * a.rx + b.ry * a.ry + b.rz * a.rz;
  view.ur = b.ux * a.rx + b.uy * a.ry + b.uz * a.rz;
  view.fr = b.fx * a.rx + b.fy * a.ry + b.fz * a.rz;
  view.ru = b.rx * a.ux + b.ry * a.uy + b.rz * a.uz;
  view.uu = b.ux * a.ux + b.uy * a.uy + b.uz * a.uz;
  view.fu = b.fx * a.ux + b.fy * a.uy + b.fz * a.uz;
  view.rf = b.rx * a.fx + b.ry * a.fy + b.rz * a.fz;
  view.uf = b.ux * a.fx + b.uy * a.fy + b.uz * a.fz;
  view.ff = b.fx * a.fx + b.fy * a.fy + b.fz * a.fz;
  return true;
}

/** one part of b as a sees it: where its middle is and how far it reaches along the axes of a */
const seen = { x: 0, y: 0, z: 0, w: 0, h: 0, l: 0 };
function lookAt(size, j) {
  const side = size[j];
  const up = size[j + 1];
  const on = size[j + 2];
  const w = size[j + 3] * size[j + 3];
  const h = size[j + 4] * size[j + 4];
  const l = size[j + 5] * size[j + 5];
  const { rr, ur, fr, ru, uu, fu, rf, uf, ff } = view;
  seen.x = view.x + rr * side + ur * up + fr * on;
  seen.y = view.y + ru * side + uu * up + fu * on;
  seen.z = view.z + rf * side + uf * up + ff * on;
  seen.w = sqrt(rr * rr * w + ur * ur * h + fr * fr * l);
  seen.h = sqrt(ru * ru * w + uu * uu * h + fu * fu * l);
  seen.l = sqrt(rf * rf * w + uf * uf * h + ff * ff * l);
}

/** the part of b that a looks at and one of its own, taken together. They are boxes unless both are bodies */
const both = createEllipsoid();
function pairUp(size, i, j) {
  const fins = i + j > 0;
  both.x = seen.x - size[i];
  both.y = seen.y - size[i + 1];
  both.z = seen.z - size[i + 2];
  both.w = size[i + 3] + seen.w;
  both.h = size[i + 4] + seen.h;
  both.l = size[i + 5] * (fins && !i ? SLIM : 1) + seen.l * (fins && !j ? SLIM : 1);
  both.boxy = fins;
}

/** the way from a to b along the axes of a. The parts that are closest decide where to go */
const way = { x: 0, y: 0, z: 0 };
function addWay(e, lack) {
  way.x += e.x * lack * lack;
  way.y += e.y * lack * lack;
  way.z += e.z * lack * lack;
}
/** the same way in the world, of length 1 */
function turnBack(a, out) {
  const { x, y, z } = way;
  const k = 1 / (sqrt(x * x + y * y + z * z) || 1);
  out.x = (a.rx * x + a.ux * y + a.fx * z) * k;
  out.y = (a.ry * x + a.uy * y + a.fy * z) * k;
  out.z = (a.rz * x + a.uz * y + a.fz * z) * k;
}

const found = { gap: 0, lack: 0, x: 0, y: 0, z: 0 };
/**
 * How much room there is between two outlines right now. soft: free water that the two bodies want, firm: the same for fins and tails.
 * Returns { gap: the smallest free space, Infinity if it is larger than wanted, lack: how much is missing, x, y, z: the way from a to b }, reused
 * @param {Outline} a
 * @param {Outline} b
 */
export function clearance(a, b, soft, firm) {
  found.gap = Infinity;
  found.lack = way.x = way.y = way.z = 0;
  if (!lookOver(a, b, max(soft, firm))) return found;
  const s = a.size;
  const t = b.size;
  for (let j = 0; j < t.length; j += PART) {
    lookAt(t, j);
    for (let i = 0; i < s.length; i += PART) {
      pairUp(s, i, j);
      const out = wayOut(both);
      const lack = (both.boxy ? firm : soft) - out.gap;
      if (lack <= 0) continue;
      if (out.gap < found.gap) found.gap = out.gap;
      if (lack > found.lack) found.lack = lack;
      addWay(out, lack);
    }
  }
  if (found.lack > 0) turnBack(a, found);
  return found;
}

/**
 * how far a point in the world is outside an outline, and the way out: { gap, x, y, z }, reused. Beyond `need` it is only known to be farther
 * @param {Outline} o
 */
export function roomAt(o, x, y, z, need) {
  found.gap = Infinity;
  const dx = x - o.x;
  const dy = y - o.y;
  const dz = z - o.z;
  if (dx * dx + dy * dy + dz * dz > (o.r + need) ** 2) return found;
  const right = dx * o.rx + dy * o.ry + dz * o.rz;
  const up = dx * o.ux + dy * o.uy + dz * o.uz;
  const ahead = dx * o.fx + dy * o.fy + dz * o.fz;
  const { size } = o;
  for (let i = 0; i < size.length; i += PART) {
    both.x = right - size[i];
    both.y = up - size[i + 1];
    both.z = ahead - size[i + 2];
    both.w = size[i + 3];
    both.h = size[i + 4];
    both.l = size[i + 5];
    both.boxy = i > 0;
    const out = wayOut(both);
    if (out.gap >= found.gap) continue;
    found.gap = out.gap;
    found.x = o.rx * out.x + o.ux * out.y + o.fx * out.z;
    found.y = o.ry * out.x + o.uy * out.y + o.fy * out.z;
    found.z = o.rz * out.x + o.uz * out.y + o.fz * out.z;
  }
  return found;
}

const course = { when: 0, lack: 0, late: 0, x: 0, y: 0, z: 0 };
/** how fast b comes toward a, along the axes of a */
const pace = { x: 0, y: 0, z: 0 };
/**
 * Looks ahead: when will the first part of b come too close to a, if both swim on like this?
 * Returns { when: seconds, Infinity if not within `look`, lack: how much free water is missing already, late: the same for the last hand's breadth,
 * x, y, z: the way from a to b where they meet }. The result is reused.
 * @param {Outline} a
 * @param {Outline} b
 */
export function lookAhead(a, b, soft, firm, look) {
  course.when = Infinity;
  course.lack = course.late = way.x = way.y = way.z = 0;
  const vx = b.vx - a.vx;
  const vy = b.vy - a.vy;
  const vz = b.vz - a.vz;
  if (!lookOver(a, b, max(soft, firm) + look * sqrt(vx * vx + vy * vy + vz * vz))) return course;
  pace.x = vx * a.rx + vy * a.ry + vz * a.rz;
  pace.y = vx * a.ux + vy * a.uy + vz * a.uz;
  pace.z = vx * a.fx + vy * a.fy + vz * a.fz;
  const s = a.size;
  const t = b.size;
  const small = min(a.L, b.L);
  for (let j = 0; j < t.length; j += PART) {
    lookAt(t, j);
    for (let i = 0; i < s.length; i += PART) {
      pairUp(s, i, j);
      const need = both.boxy ? firm : soft;
      const outside = widen(need);
      if (outside <= 0) noteTooClose(need, small);
      else if (course.when > 0 && outside < Infinity) noteMeeting(outside, look);
    }
  }
  if (course.when < Infinity) turnBack(a, course);
  return course;
}

/** the two parts with all the free water around them that they want. w, h, l: 1 divided by half of each axis */
const wide = { w: 0, h: 0, l: 0 };
/**
 * Puts this water around them. Returns more than 0 if they are still outside of it. Below 0 they may overlap by so much, and Infinity comes back for
 * those that are thinner than that: they can never be too close
 */
function widen(need) {
  const { x, y, z } = both;
  const round = both.boxy ? ROUND : 1;
  if (round * min(both.w, both.h, both.l) + need <= 0) return Infinity;
  wide.w = 1 / (round * both.w + need);
  wide.h = 1 / (round * both.h + need);
  wide.l = 1 / (round * both.l + need);
  const { w, h, l } = wide;
  return x * x * w * w + y * y * h * h + z * z * l * l - 1;
}

function noteTooClose(need, small) {
  if (course.when > 0) course.when = way.x = way.y = way.z = 0; // where others would meet later does not matter any more
  const out = wayOut(both);
  const lack = max(need - out.gap, 1e-4 * small);
  if (lack > course.lack) course.lack = lack;
  const late = min(need, (both.boxy ? 0.006 : 0.03) * small) - out.gap;
  if (late > course.late) course.late = late;
  addWay(out, lack);
}

/** when do the two parts come too close, if they are the first to do so? */
function noteMeeting(outside, look) {
  const { x, y, z } = both;
  const { w, h, l } = wide;
  const along = x * pace.x * w * w + y * pace.y * h * h + z * pace.z * l * l;
  if (along >= 0) return; // it swims away
  const quick = pace.x * pace.x * w * w + pace.y * pace.y * h * h + pace.z * pace.z * l * l;
  const hit = along * along - quick * outside;
  if (hit < 0) return; // it passes by
  const when = (-along - sqrt(hit)) / quick;
  if (when >= course.when || when > look) return;
  course.when = when;
  way.x = (x + pace.x * when) * w * w;
  way.y = (y + pace.y * when) * h * h;
  way.z = (z + pace.z * when) * l * l;
}
