// The compressor of a browser, as the standard describes it: linear up to the threshold, then a knee, then so many decibels in for one out. It looks 6 milliseconds
// ahead, lets go the faster the harder it holds, and makes up for a part of what it takes.
const LOOKS = 0.006; // seconds
const LETS_GO = [0.09, 0.16, 0.42, 0.98]; // shares of the release time, from holding hard to hardly at all
const { abs, asin, ceil, exp, log10, max, min, PI, pow, sin, sqrt } = Math;
const db = (x) => 20 * log10(x);
const linear = (x) => 10 ** (x / 20);

/** what comes out for what goes in, when it has had time */
function curveOf({ threshold, knee, ratio }) {
  const bend = linear(threshold);
  const kneeOf = (x, k) => (x < bend ? x : bend + (1 - exp(-k * (x - bend))) / k);
  const end = linear(threshold + knee);
  let [low, high, k] = [0.1, 10000, 5];
  for (let i = 0; i < 15; i++) {
    const slope = end < bend ? 1 : (db(kneeOf(end * 1.001, k)) - db(kneeOf(end, k))) / (db(end * 1.001) - db(end));
    if (slope < 1 / ratio) high = k;
    else low = k;
    k = sqrt(low * high);
  }
  const top = db(kneeOf(end, k));
  return (x) => (x < end ? kneeOf(x, k) : linear(top + (db(x) - threshold - knee) / ratio));
}
/** seconds until it has let go, by how many decibels it holds: a curve through four points at -12, -8, -4 and 0 */
function releaseOf(frames) {
  const y = LETS_GO.map((share) => share * frames);
  const rows = [
    [1, 0, 0, 0],
    [-1.5788320352845888, 2.3305837032074286, -0.9141194204840429, 0.1623677525612032],
    [0.5334142869106424, -1.272736789213631, 0.9258856042207512, -0.18656310191776226],
    [0.08783463138207234, -0.1694162967925622, 0.08588057951595272, -0.00429891410546283],
    [-0.042416883008123074, 0.1115693827987602, -0.09764676325265872, 0.028494263462021576],
  ].map((row) => row.reduce((sum, share, i) => sum + share * y[i], 0));
  return (difference) => {
    const x = 0.25 * (min(0, max(-12, difference)) + 12);
    return rows[0] + x * (rows[1] + x * (rows[2] + x * (rows[3] + x * rows[4])));
  };
}

/** rate: samples a second. Gives a function that takes a block of one or two sides and returns it pressed */
export function compress(rate, { attack, release, ...shape }) {
  const curve = curveOf(shape);
  const makeUp = pow(1 / curve(1), 0.6);
  const attackFrames = max(0.001, attack) * rate;
  const releaseFrames = releaseOf(rate * release);
  const forgets = 0.0025 * rate;
  const ahead = ceil(LOOKS * rate);
  const tape = [new Float32Array(ahead), new Float32Array(ahead)];
  let place = 0;
  let average = 1; // of what the detector wants
  let holds = 1; // the gain, warped
  let hardest = -1;
  /** how fast it goes to where it should be. Below 1 it closes, above 1 it opens */
  function rateTo(goal) {
    let difference = db(holds / goal);
    if (goal > holds) {
      hardest = -1;
      return linear(5 / releaseFrames(Number.isFinite(difference) ? difference : -1));
    }
    if (!Number.isFinite(difference)) difference = 1;
    if (hardest === -1 || hardest < difference) hardest = difference;
    return 1 - pow(0.25 / max(0.5, hardest), 1 / attackFrames);
  }
  return (a, b) => {
    const out = [new Float32Array(a.length), new Float32Array(a.length)];
    for (let from = 0; from < a.length; from += 32) {
      const goal = asin(average) / (PI / 2);
      const speed = rateTo(goal);
      for (let i = from; i < from + 32; i++) {
        const loud = max(abs(a[i]), b ? abs(b[i]) : 0);
        const wanted = loud <= 0.0001 ? 1 : curve(loud) / loud;
        const lets = wanted > average ? linear(max(2, -db(wanted)) / forgets) - 1 : 1;
        average = min(1, average + (wanted - average) * lets);
        holds = speed < 1 ? holds + (goal - holds) * speed : min(1, holds * speed);
        const level = makeUp * sin((PI / 2) * holds);
        out[0][i] = tape[0][place] * level;
        out[1][i] = tape[1][place] * level;
        tape[0][place] = a[i];
        tape[1][place] = (b ?? a)[i];
        place = (place + 1) % ahead;
      }
    }
    return out;
  };
}
