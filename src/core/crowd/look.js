// Who is close to whom: everybody looks at its closest neighbours and lists those it could touch soon. The hottest code of the game, thousands of
// bodies with twenty neighbours each. So it goes through a grid instead of asking everybody, and takes each pair only once.
import { max, min, sqrt } from '../math.js';
import { JET } from './swim.js';

const LATER = 1.4; // times as long as until the next look. A little more, because bodies get faster meanwhile
const TOUCH = { size: 0.55, slack: 0.25 }; // how close two bodies come before they are listed, in body lengths of each, and of the kind
const RUSH = 3; // times its usual speed. Whoever gets faster than that comes farther than it can see before the next look
const GAIN = 0.36; // so much of the speed that it still lacks a body has gained until then, on average. A jet begins from one step to the next
const FARTHEST = 6; // so many times its sight it looks ahead at most
const RUSHING = 40; // so many of them look ahead at most. It takes time, and where everybody rushes nobody can tell who touches whom

/* The cells of the grid are as wide as a body can see. It repeats itself, so it needs no limits: bodies far apart may share a cell, their distance
   tells them apart */
const CELLS = 32 * 32 * 8;
const cellOf = (x, y, z) => ((x + 4096) & 31) | (((z + 4096) & 31) << 5) | (((y + 4096) & 7) << 10);
/** the cell that is so many cells aside, up and ahead of cell c */
const cellBeside = (c, step) => ((c + step[0]) & 31) | ((((c >> 5) + step[2]) & 31) << 5) | ((((c >> 10) + step[1]) & 7) << 10);
const amount = new Uint16Array(CELLS); // how many bodies are in each cell
const start = new Uint16Array(CELLS); // where they begin in `packed`
const next = new Uint16Array(CELLS);
const used = new Uint16Array(CELLS); // the cells with somebody in them
// half of the 26 cells around one, the other half looks back
const AROUND = [];
for (let z = 0; z <= 1; z++)
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (z || y > 0 || (!y && x > 0)) AROUND.push([x, y, z]);

/* Everybody in the order of the cells, WIDE numbers each. That is several times as fast as jumping about in the columns */
const WIDE = 11;
let packed = new Float32Array(0); // place, heading, size, fear and movement
let sums = new Float32Array(0); // what they see: the push of the others, their headings, how many they are, and the worst fear among them
let cell = new Uint16Array(0); // the cell of each body
let who = new Uint16Array(0); // which body stands at each place of `packed`

/**
 * Everybody looks at the few closest ones: keeps the distance it likes, turns the way they do, and catches their fright. Also lists the pairs that
 * could touch before the next look.
 * @param {import('../crowd.js').Crowd} crowd
 * @param {import('../crowd.js').Habit} habit
 * @param {number} time seconds until the next look
 */
export function look(crowd, habit, time) {
  const cells = sortIntoCells(crowd, 1 / (habit.sight * habit.size));
  sums.fill(0, 0, crowd.n * WIDE);
  crowd.touching = 0;
  for (let u = 0; u < cells; u++) compare(used[u], crowd, habit, time);
  lookAhead(crowd, habit, time);
  takeIn(crowd, habit.together);
  for (let u = 0; u < cells; u++) amount[used[u]] = 0;
}

/** fine: cells per unit. Returns how many cells have somebody in them */
function sortIntoCells(crowd, fine) {
  const { n, x, y, z, hx, hy, hz, mx, my, mz, size, fear } = crowd;
  if (who.length < n) {
    packed = new Float32Array(n * WIDE);
    sums = new Float32Array(n * WIDE);
    cell = new Uint16Array(n);
    who = new Uint16Array(n);
  }
  let cells = 0;
  for (let i = 0; i < n; i++) {
    const c = cellOf(x[i] * fine, y[i] * fine, z[i] * fine);
    cell[i] = c;
    if (amount[c]++ === 0) used[cells++] = c;
  }
  for (let u = 0, sum = 0; u < cells; u++) {
    const c = used[u];
    start[c] = next[c] = sum;
    sum += amount[c];
  }
  for (let i = 0; i < n; i++) {
    const k = next[cell[i]]++;
    const o = k * WIDE;
    who[k] = i;
    packed[o] = x[i];
    packed[o + 1] = y[i];
    packed[o + 2] = z[i];
    packed[o + 3] = hx[i];
    packed[o + 4] = hy[i];
    packed[o + 5] = hz[i];
    packed[o + 6] = size[i];
    packed[o + 7] = fear[i];
    packed[o + 8] = mx[i];
    packed[o + 9] = my[i];
    packed[o + 10] = mz[i];
  }
  return cells;
}

/* where to look from one cell: from firsts[r] to lasts[r] in `packed`. The first range is what is left of the own cell */
const firsts = new Uint16Array(1 + AROUND.length);
const lasts = new Uint16Array(1 + AROUND.length);
/** finds the bodies in the cells around one. Returns how many ranges there are */
function findRanges(c) {
  let ranges = 1;
  for (let k = 0; k < AROUND.length; k++) {
    const other = cellBeside(c, AROUND[k]);
    if (amount[other] === 0) continue;
    firsts[ranges] = start[other];
    lasts[ranges++] = start[other] + amount[other];
  }
  return ranges;
}

/** everybody in one cell looks at the others in it and around it. Both sides of a pair add to their sums */
function compare(c, crowd, habit, time) {
  const { pairs } = crowd;
  const { beside } = habit;
  const sight = habit.sight * habit.size;
  const far = sight * sight;
  const longer = habit.before - beside;
  const slack = TOUCH.slack * habit.size;
  const later = LATER * time;
  const most = pairs.length;
  let count = crowd.touching;
  const ranges = findRanges(c);
  const to = start[c] + amount[c];
  for (let a = start[c]; a < to; a++) {
    const i = a * WIDE;
    const px = packed[i];
    const py = packed[i + 1];
    const pz = packed[i + 2];
    const nx = packed[i + 3];
    const ny = packed[i + 4];
    const nz = packed[i + 5];
    const long = packed[i + 6];
    const fright = packed[i + 7];
    const ux = packed[i + 8];
    const uy = packed[i + 9];
    const uz = packed[i + 10];
    let ax = 0;
    let ay = 0;
    let az = 0;
    let ox = 0;
    let oy = 0;
    let oz = 0;
    let seen = 0;
    let worst = 0;
    firsts[0] = a + 1;
    lasts[0] = to;
    for (let r = 0; r < ranges; r++) {
      const last = lasts[r];
      for (let b = firsts[r]; b < last; b++) {
        const j = b * WIDE;
        const dx = packed[j] - px;
        const dy = packed[j + 1] - py;
        const dz = packed[j + 2] - pz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= far) continue;
        const d = sqrt(d2) + 1e-5;
        const inverse = 1 / d;
        const along = (dx * nx + dy * ny + dz * nz) * inverse;
        // bodies are long, so everybody wants more water ahead and behind than beside
        const both = long + packed[j + 6];
        const q = d / ((beside + longer * along * along) * 0.5 * both);
        // too close: away from each other. Farther than they like: a little closer again
        const w = (q < 1 ? q - 1 : (q - 1) * 0.008) * inverse;
        const wx = dx * w;
        const wy = dy * w;
        const wz = dz * w;
        ax += wx;
        ay += wy;
        az += wz;
        sums[j] -= wx;
        sums[j + 1] -= wy;
        sums[j + 2] -= wz;
        ox += packed[j + 3];
        oy += packed[j + 4];
        oz += packed[j + 5];
        sums[j + 3] += nx;
        sums[j + 4] += ny;
        sums[j + 5] += nz;
        seen++;
        sums[j + 6]++;
        const other = packed[j + 7];
        if (other > worst) worst = other;
        if (fright > sums[j + 7]) sums[j + 7] = fright;
        // do they come closer?
        const away = (dx * (packed[j + 8] - ux) + dy * (packed[j + 9] - uy) + dz * (packed[j + 10] - uz)) * inverse;
        if (d + (away < 0 ? away * later : 0) < TOUCH.size * both + slack && count < most) {
          pairs[count++] = who[a];
          pairs[count++] = who[b];
        }
      }
    }
    sums[i] += ax;
    sums[i + 1] += ay;
    sums[i + 2] += az;
    sums[i + 3] += ox;
    sums[i + 4] += oy;
    sums[i + 5] += oz;
    sums[i + 6] += seen;
    if (worst > sums[i + 7]) sums[i + 7] = worst;
  }
  crowd.touching = count;
}

const EVERYWHERE = [[0, 0, 0], ...AROUND, ...AROUND.map((step) => step.map((n) => -n))]; // a cell and the 26 around it
let met = new Uint16Array(0); // the last one that rushed and has met this body on its way: its number + 1
/**
 * Whoever rushes, for example after its portion, gets farther than it can see before the next look, and could come out right in the middle of somebody.
 * So it also looks into the cells that lie on its way, and lists whom it could run into there. Nobody else pays for that
 */
function lookAhead(crowd, habit, time) {
  const { n, x, y, z, hx, hy, hz, speed, want, pace, push } = crowd;
  const sight = habit.sight * habit.size;
  const slack = TOUCH.slack * habit.size;
  const later = LATER * time;
  const fine = 1 / sight;
  const hasty = max(RUSH * habit.speed, (sight - 2 * TOUCH.size * habit.size - slack) / later);
  const burst = habit.pulses ? JET : 1;
  let rushing = 0;
  for (let i = 0; i < n && rushing < RUSHING; i++) {
    const now = speed[i];
    const most = want[i] * pace[i] * (push[i] > burst ? push[i] : burst);
    const v = most > now ? now + (most - now) * GAIN : now;
    if (v < hasty) continue;
    if (rushing++ === 0) met = met.length < n ? new Uint16Array(n) : met.fill(0);
    const reach = { v, later, slack };
    const last = min(FARTHEST * sight, v * later + sight);
    for (let far = 0; far < last; far += sight) {
      const c = cellOf((x[i] + hx[i] * far) * fine, (y[i] + hy[i] * far) * fine, (z[i] + hz[i] * far) * fine);
      for (const step of EVERYWHERE) meetIn(cellBeside(c, step), crowd, i, reach);
    }
  }
}
/** lists those in one cell whom body i could run into. If compare() has listed a pair already, twice does no harm */
function meetIn(c, crowd, i, { v, later, slack }) {
  const { x, y, z, hx, hy, hz, mx, my, mz, size, pairs } = crowd;
  // where its nose points, because its last step may have been a push to the side
  const ux = hx[i] * v;
  const uy = hy[i] * v;
  const uz = hz[i] * v;
  const end = start[c] + amount[c];
  for (let k = start[c]; k < end; k++) {
    const j = who[k];
    if (j === i || met[j] === i + 1) continue;
    met[j] = i + 1;
    const dx = x[j] - x[i];
    const dy = y[j] - y[i];
    const dz = z[j] - z[i];
    const d = sqrt(dx * dx + dy * dy + dz * dz) + 1e-5;
    const away = (dx * (mx[j] - ux) + dy * (my[j] - uy) + dz * (mz[j] - uz)) / d;
    if (d + min(0, away) * later > TOUCH.size * (size[i] + size[j]) + slack || crowd.touching >= pairs.length) continue;
    pairs[crowd.touching++] = i;
    pairs[crowd.touching++] = j;
  }
}

/** what everybody has seen becomes a wish, and fright */
function takeIn({ n, hx, hy, hz, sx, sy, sz, fear }, together) {
  for (let k = 0; k < n; k++) {
    const o = k * WIDE;
    const i = who[k];
    const seen = sums[o + 6];
    const own = seen > 0 ? together : 0;
    const same = seen > 0 ? together / seen : 0;
    sx[i] = sums[o] * 1.6 + sums[o + 3] * same - hx[i] * own;
    sy[i] = sums[o + 1] * 1.6 + sums[o + 4] * same - hy[i] * own;
    sz[i] = sums[o + 2] * 1.6 + sums[o + 5] * same - hz[i] * own;
    // fright runs from one to the next and fades on its way
    const caught = sums[o + 7] * 0.72;
    if (caught > fear[i]) fear[i] = caught;
  }
}
