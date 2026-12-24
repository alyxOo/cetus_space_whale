// The song as a line of bars, shaped like a phrase of a real humpback song: two long moans, a row of grunts, a rising call. It fills from the left.
import { abs, bump, clamp, max, min, PI, round, sin } from '../../core/math.js';

const BARS = 50;
const COLOURS = [
  [0, '#3fe9ff'],
  [0.36, '#8f7bff'],
  [0.62, '#ff2f92'],
  [0.84, '#ff7a48'],
  [1, '#ffd85f'],
];
const HEIGHTS = Array.from({ length: BARS }, (_, i) => {
  const t = i / (BARS - 1);
  const moans = bump(t, 0.13, 0.085) * 0.95 + bump(t, 0.35, 0.062) * 0.78;
  const grunts = t > 0.47 && t < 0.74 ? 0.26 + 0.42 * abs(sin(((t - 0.47) / 0.27) * 4 * PI)) : 0;
  const call = t > 0.76 ? 0.2 + 0.8 * ((t - 0.76) / 0.24) ** 1.4 : 0;
  return clamp(max(moans, grunts, call), 0.17, 1);
});

/** @param {HTMLCanvasElement} canvas */
export function createWave(canvas) {
  const pen = canvas.getContext('2d');
  const size = { width: 0, height: 0 };
  let colours = null;
  let last = ''; // what stands there now, to draw only when something has changed

  function measure() {
    const box = canvas.getBoundingClientRect();
    const density = min(devicePixelRatio || 1, 2);
    const width = max(2, round(box.width * density));
    const height = max(2, round(box.height * density));
    if (width === size.width && height === size.height) return;
    Object.assign(size, { width, height });
    Object.assign(canvas, size);
    colours = pen.createLinearGradient(0, 0, width, 0);
    for (const [stop, colour] of COLOURS) colours.addColorStop(Number(stop), String(colour));
    last = '';
  }
  function drawBars(style, wobble, time) {
    const { width, height } = size;
    const step = width / BARS;
    const w = step * 0.58;
    pen.fillStyle = style;
    pen.beginPath();
    HEIGHTS.forEach((high, i) => {
      const h = high * height * (1 - wobble * (0.28 + 0.28 * sin(time * 11 - i * 0.62)));
      const lean = h * 0.21;
      const x = i * step + step * 0.1;
      const y = (height - h) / 2;
      pen.moveTo(x + lean, y);
      pen.lineTo(x + w + lean, y);
      pen.lineTo(x + w, y + h);
      pen.lineTo(x, y + h);
    });
    pen.fill();
  }
  /** small lights run from the mouth to where the song ends */
  function drawFlow(share, flow, time) {
    const { width, height } = size;
    pen.fillStyle = '#fff2c9';
    for (let i = 0; i < 9; i++) {
      const t = (time * 0.75 + i / 9) % 1;
      pen.globalAlpha = flow * min(1, t * 5) * min(1, (1 - t) * 4);
      pen.beginPath();
      const x = t * max(0.08, share) * width;
      pen.arc(x, height * (0.5 + 0.3 * sin(i * 2.4 + t * 5)), height * 0.055 * (0.6 + 0.8 * ((i * 0.37) % 1)), 0, PI * 2);
      pen.fill();
    }
    pen.globalAlpha = 1;
  }
  /** a line where the song is long enough for the world that listens */
  function drawNeeded(share, needed) {
    const { width, height } = size;
    pen.fillStyle = share >= needed - 0.002 ? '#ffd85f' : '#f6f0ff';
    pen.strokeStyle = 'rgba(11,4,36,.9)';
    pen.lineWidth = height * 0.06;
    pen.beginPath();
    pen.rect(clamp(needed * width, 2, width - 2) - height * 0.035, 0, height * 0.07, height);
    pen.stroke();
    pen.fill();
  }
  return {
    /** share 0..1: how full it is. needed: 0..1 or null, how much of it wakes the world that listens. singing 0..1. flow 0..1: krill streaming in. time: seconds */
    draw(share, { needed = null, singing = 0, flow = 0, time = 0 } = {}) {
      if (!canvas.isConnected || !canvas.offsetParent) return;
      measure();
      const isStill = singing < 0.02 && flow < 0.02;
      const mark = `${share.toFixed(3)} ${needed?.toFixed(3)}`;
      if (isStill && mark === last) return;
      last = isStill ? mark : '';
      pen.clearRect(0, 0, size.width, size.height);
      drawBars('rgba(207,192,245,.34)', singing, time);
      pen.save();
      pen.beginPath();
      pen.rect(0, 0, share * size.width, size.height);
      pen.clip();
      drawBars(colours, singing, time);
      pen.restore();
      if (flow > 0.02) drawFlow(share, flow, time);
      if (needed !== null && needed < 0.995) drawNeeded(share, needed);
    },
  };
}
