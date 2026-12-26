// The reverb of a browser: everything that is sent in rings on as one clap does in there. Worked out in blocks with Fourier sums, a small size for the first echoes,
// which must not come late, and a large one for the long tail.
const HEAD = 2048; // samples of the clap that are worked out in small blocks

const turns = new Map();
/** the Fourier sum of re + i im in place, its length is a power of two. way: -1 there, 1 back, without dividing */
function fourier(re, im, way) {
  const count = re.length;
  if (!turns.has(count))
    turns.set(
      count,
      [Math.cos, Math.sin].map((f) => Float64Array.from({ length: count / 2 }, (_, i) => f((2 * Math.PI * i) / count))),
    );
  const [cos, sin] = turns.get(count);
  for (let i = 1, j = 0; i < count; i++) {
    let bit = count >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i >= j) continue;
    [re[i], re[j]] = [re[j], re[i]];
    [im[i], im[j]] = [im[j], im[i]];
  }
  for (let size = 2; size <= count; size *= 2) {
    const half = size / 2;
    const stride = count / size;
    for (let k = 0; k < half; k++) {
      const c = cos[k * stride];
      const s = way * sin[k * stride];
      for (let a = k; a < count; a += size) {
        const b = a + half;
        const x = re[b] * c - im[b] * s;
        const y = re[b] * s + im[b] * c;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
}
/** left and right go through together, as the two halves of one complex number. Gives [re, im] of each, from 0 to the middle */
function spectra(left, right, count) {
  const re = new Float64Array(count);
  const im = new Float64Array(count);
  re.set(left);
  im.set(right);
  fourier(re, im, -1);
  const half = count / 2 + 1;
  const out = Array.from({ length: 4 }, () => new Float64Array(half));
  for (let k = 0; k < half; k++) {
    const m = (count - k) % count;
    out[0][k] = (re[k] + re[m]) / 2;
    out[1][k] = (im[k] - im[m]) / 2;
    out[2][k] = (im[k] + im[m]) / 2;
    out[3][k] = (re[m] - re[k]) / 2;
  }
  return out;
}
/** rings a part of the clap. Takes `size` samples of both sides at a time and gives as many, with an overlap of one block */
function createPart(left, right, size) {
  const count = size * 2;
  const parts = [];
  for (let from = 0; from < left.length; from += size)
    parts.push(spectra(left.subarray(from, from + size), right.subarray(from, from + size), count));
  const heard = []; // the spectra of the last blocks, the newest first
  const before = [new Float32Array(size), new Float32Array(size)];
  let quiet = Infinity; // blocks without a sound
  return (a, b) => {
    quiet = a ? 0 : quiet + 1;
    if (quiet > parts.length) return null;
    const both = [a ?? new Float32Array(size), b ?? new Float32Array(size)].map((now, side) => {
      const window = new Float32Array(count);
      window.set(before[side]);
      window.set(now, size);
      before[side] = now;
      return window;
    });
    heard.unshift(spectra(both[0], both[1], count));
    if (heard.length > parts.length) heard.pop();
    const sum = Array.from({ length: 4 }, () => new Float64Array(size + 1));
    heard.forEach((x, i) => {
      const h = parts[i];
      for (let k = 0; k <= size; k++) {
        sum[0][k] += x[0][k] * h[0][k] - x[1][k] * h[1][k];
        sum[1][k] += x[0][k] * h[1][k] + x[1][k] * h[0][k];
        sum[2][k] += x[2][k] * h[2][k] - x[3][k] * h[3][k];
        sum[3][k] += x[2][k] * h[3][k] + x[3][k] * h[2][k];
      }
    });
    const re = new Float64Array(count);
    const im = new Float64Array(count);
    for (let k = 0; k <= size; k++) {
      re[k] = sum[0][k] - sum[3][k];
      im[k] = sum[1][k] + sum[2][k];
      if (!k || k === size) continue;
      re[count - k] = sum[0][k] + sum[3][k];
      im[count - k] = sum[2][k] - sum[1][k];
    }
    fourier(re, im, 1);
    return [re, im].map((wave) => Float32Array.from(wave.subarray(size), (x) => x / count));
  };
}

/** how loud browsers play a clap, so that a long one is not louder than a short one */
function scaleOf(buffer) {
  let power = 0;
  for (const side of [0, 1]) for (const x of buffer.getChannelData(side)) power += x * x;
  return (0.00125 / Math.max(0.000125, Math.sqrt(power / (2 * buffer.length)))) * (44100 / buffer.sampleRate);
}
/**
 * buffer: the clap, block: how many samples come at a time. Gives a function that takes a block of both sides, or nothing, and returns what is heard
 * @returns {(a?: Float32Array, b?: Float32Array) => Float32Array[]}
 */
export function createReverb(buffer, block) {
  const scale = scaleOf(buffer);
  const [left, right] = [0, 1].map((side) => buffer.getChannelData(side).map((x) => x * scale));
  const head = createPart(left.subarray(0, HEAD), right.subarray(0, HEAD), block);
  const tail = createPart(left.subarray(HEAD), right.subarray(HEAD), HEAD);
  let [inA, inB] = [new Float32Array(HEAD), new Float32Array(HEAD)];
  let late = null; // what the tail gives in this large block
  let place = 0;
  let isQuiet = true;
  return (a, b) => {
    const first = head(a?.slice(), b?.slice());
    const out = first ?? [new Float32Array(block), new Float32Array(block)];
    if (late) for (const side of [0, 1]) for (let i = 0; i < block; i++) out[side][i] += late[side][place + i];
    const isHeard = !!first || !!late;
    if (a) {
      inA.set(a, place);
      inB.set(b, place);
      isQuiet = false;
    }
    place += block;
    if (place >= HEAD) {
      late = isQuiet ? tail() : tail(inA, inB);
      if (!isQuiet) [inA, inB] = [new Float32Array(HEAD), new Float32Array(HEAD)];
      [place, isQuiet] = [0, true];
    }
    return isHeard ? out : [];
  };
}
