// How many pixels the picture gets. In the automatic setting it follows what the machine can keep up with.
import { PACE } from '../config.js';
import { clamp, floor, max, min, round, sqrt } from '../core/math.js';
import { prefs } from '../core/store.js';
import { resizePictures } from './post.js';
import { camera, canvas, device, renderer } from './stage.js';

export const view = { width: 1, height: 1, scale: 1, tall: false, onResize: null };
const FRESH = { sum: 0, late: 0, skip: 2, slow: 0, good: 0, before: 0, vain: 0, roof: 1, patience: 12 };
const pace = { ...FRESH, times: [] };
const gl = renderer.getContext();
let fence = null; // tells when the graphics card is through with the last frame

export function resize() {
  view.width = max(1, innerWidth);
  view.height = max(1, innerHeight);
  view.tall = view.height > view.width;
  const density = min(devicePixelRatio || 1, device.phone ? 2 : 2.5);
  const outWidth = round(view.width * density);
  const outHeight = round(view.height * density);
  // setting a size wipes the canvas, so only when it is a new one
  if (canvas.width !== outWidth || canvas.height !== outHeight) renderer.setSize(outWidth, outHeight, false);
  const limit = { low: 1.7e6, mid: 3.2e6, high: 4.8e6 }[device.tier];
  const top = prefs.sharpness === 'full' ? 1 : prefs.sharpness === 'low' ? 0.6 : min(1, sqrt(limit / (outWidth * outHeight)));
  const k = prefs.sharpness === 'auto' ? view.scale * top : top;
  const width = max(2, round(outWidth * k));
  const height = max(2, round(outHeight * k));
  resizePictures({
    width,
    height,
    outWidth,
    outHeight,
    samples: device.tier === 'low' || density * k > 1.7 ? 2 : 4,
    gasScale: (prefs.sharpness === 'full' ? 0.5 : 0.42) * min(1, sqrt(2.4e6 / (width * height))),
    steps: device.tier === 'low' || view.scale < 0.75 || prefs.sharpness === 'low' ? 14 : prefs.sharpness === 'full' ? 26 : 20,
  });
  camera.aspect = view.width / view.height;
  camera.updateProjectionMatrix();
  view.onResize?.(height);
}
export const crispness = () => (view.scale < 0.98 ? 0.55 : 0);

/** forget what was measured, for a new setting */
export function resetPace() {
  view.scale = 1;
  Object.assign(pace, FRESH, { times: [] });
}

/** Call right after a frame was drawn */
export function frameDrawn() {
  gl.deleteSync(fence);
  fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
}
/** Call once per frame with its length in ms. Draws fewer pixels when the machine struggles, and tries more again once it has kept up. */
export function keepPace(ms) {
  if (prefs.sharpness !== 'auto' || pace.vain > 2 || document.hidden || ms > 1500) return;
  if (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) pace.late++;
  pace.times.push(ms);
  pace.sum += ms;
  const n = pace.times.length;
  if (n < 45 && (pace.sum < 900 || n < 8)) return;
  const keep = n - max(1, floor(n * 0.045)); // the odd hiccup does not count
  const mean =
    pace.times
      .sort((a, b) => a - b)
      .slice(0, keep)
      .reduce((a, b) => a + b) / keep;
  // Is the graphics card still at it when the next frame begins? If not, something else sets the pace: a slow screen, a battery saver,
  // a page behind others. Fewer pixels would only make the picture worse then
  const held = pace.late / n > 0.4;
  pace.times = [];
  pace.sum = pace.late = 0;
  if (pace.skip-- > 0) return;
  if (pace.before) {
    // on a screen capped at 30 pictures a second fewer pixels gain nothing, so stop trying after a while
    pace.vain = mean > pace.before * 0.95 ? pace.vain + 1 : 0;
    pace.before = 0;
    if (pace.vain > 2) {
      view.scale = 1;
      return resize();
    }
  }
  const change = (scale) => {
    view.scale = scale;
    pace.skip = 1;
    resize();
  };
  if (held && mean > PACE.slowFrame) {
    pace.good = 0;
    pace.slow += mean > 32 ? 3 : mean > 22.5 ? 1.5 : 1;
    if (pace.slow < 3 || view.scale <= PACE.lowest) return;
    pace.slow = 0;
    pace.before = mean;
    pace.roof = max(PACE.lowest, view.scale * 0.96);
    pace.patience = min(90, pace.patience * 1.7);
    change(max(PACE.lowest, view.scale * clamp(sqrt(16 / mean), 0.62, 0.94)));
  } else {
    pace.slow = 0;
    if ((held && mean > PACE.goodFrame) || view.scale >= 1 || ++pace.good <= pace.patience) return;
    pace.good = 0;
    if (view.scale < pace.roof - 0.01) change(min(pace.roof, view.scale * 1.1));
    else pace.roof = min(1, pace.roof * 1.12);
  }
}
