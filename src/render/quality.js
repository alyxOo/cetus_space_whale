// How many pixels the picture gets. In the automatic setting it follows what the machine can keep up with.
import { PACE } from '../config.js';
import { clamp, floor, max, min, round, sqrt } from '../core/math.js';
import { CLOUDS, EDGES, GLOW, MOST_PIXELS } from '../data/graphics.js';
import { graphicsNow, picture } from './graphics.js';
import { dressPicture, resizePictures } from './post.js';
import { camera, canvas, device, renderer } from './stage.js';
import { createStopwatch } from './stopwatch.js';

/** scale: what the automatic setting makes of the resolution. share: pixels of the picture along an edge compared with the screen */
export const view = { width: 1, height: 1, scale: 1, share: 1, tall: false, onResize: null };
/** start it right before a picture is drawn, and stop it right after it */
export const watch = createStopwatch(/** @type {WebGL2RenderingContext} */ (renderer.getContext()));

/** Reads the options for the picture and sets it up. Call it when the window or an option has changed */
export function resize() {
  const wish = graphicsNow();
  view.width = max(1, innerWidth);
  view.height = max(1, innerHeight);
  view.tall = view.height > view.width;
  const density = min(devicePixelRatio || 1, device.phone ? 2 : 2.5);
  const outWidth = round(view.width * density);
  const outHeight = round(view.height * density);
  // setting a size wipes the canvas, so only when it is a new one
  if (canvas.width !== outWidth || canvas.height !== outHeight) renderer.setSize(outWidth, outHeight, false);
  isAutomatic = wish.resolution === 'auto';
  const wanted = isAutomatic ? min(1, sqrt(MOST_PIXELS[wish.detail] / (outWidth * outHeight))) * view.scale : wish.resolution;
  view.share = min(wanted, renderer.capabilities.maxTextureSize / max(outWidth, outHeight));
  const width = max(2, round(outWidth * view.share));
  const height = max(2, round(outHeight * view.share));
  const { samples, smooth } = EDGES[wish.edges];
  const clouds = CLOUDS[wish.clouds];
  const isStruggling = isAutomatic && view.scale < 0.75;
  resizePictures({
    width,
    height,
    outWidth,
    outHeight,
    samples: isStruggling || density * view.share > 1.7 ? min(samples, 2) : samples,
    gasScale: clouds.scale * min(1, sqrt(2.4e6 / (width * height))),
    steps: isStruggling ? CLOUDS.low.steps : clouds.steps,
  });
  dressPicture({ smooth, glow: GLOW[wish.glow], shafts: wish.shafts, film: wish.film, brightness: wish.brightness });
  Object.assign(picture, { width, height });
  camera.aspect = view.width / view.height;
  camera.updateProjectionMatrix();
  view.onResize?.(height);
}
/** a picture that is drawn smaller than the screen gets sharpened a little */
export const crispness = () => (view.share < 0.98 ? 0.55 : 0);

/** How fine things are built counts from the next voyage on. Is it another level than the one that is built now? */
export const wantsRebuild = () => graphicsNow().detail !== device.tier;
export const takeDetail = () => (device.tier = graphicsNow().detail);

/* ================= the automatic resolution ================= */
const FRESH = { sum: 0, late: 0, skip: 2, slow: 0, good: 0, before: null, vain: 0, roof: 1, patience: 12 };
const pace = { ...FRESH, times: [] };
let isAutomatic = true;

/** forget what was measured, for a new setting */
export function resetPace() {
  view.scale = 1;
  Object.assign(pace, FRESH, { times: [] });
}
/** Call once per frame with its length in ms. Draws fewer pixels when the machine struggles, and more again once there is time left. */
export function keepPace(ms) {
  if (!isAutomatic || pace.vain > 2 || document.hidden || ms > 1500) return;
  const measured = measure(ms);
  if (!measured || pace.skip-- > 0) return;
  if (pace.before && !didHelp(measured)) return;
  const { mean, held, own } = measured;
  // a card that needs little time for the picture itself is held up by something else, by the worlds that are painted behind the title for example
  const isLight = own !== null && own < PACE.picture;
  if (held && mean > PACE.slowFrame && !isLight) drawLess(measured);
  else drawMore(measured);
}

/**
 * Collects frames, and now and then says how long they took: { mean, held, own }. held: the graphics card itself is what takes so long. own: milliseconds that
 * it needs for a picture, or null if nobody knows
 */
function measure(ms) {
  if (watch.isBusy()) pace.late++;
  pace.times.push(ms);
  pace.sum += ms;
  const n = pace.times.length;
  if (n < 45 && (pace.sum < 900 || n < 8)) return null;
  const keep = n - max(1, floor(n * 0.045)); // the odd hiccup does not count
  const quickest = pace.times.sort((a, b) => a - b).slice(0, keep);
  // Is the graphics card still at it when the next frame begins? If not, something else sets the pace: a slow screen, a battery saver,
  // a page behind others. Fewer pixels would only make the picture worse then
  const held = pace.late / n > 0.4;
  pace.times = [];
  pace.sum = pace.late = 0;
  return { mean: quickest.reduce((a, b) => a + b) / keep, held, own: watch.read() };
}
/** Where fewer pixels gain nothing it stops trying after a while: on a screen capped at 30 pictures a second, or if the shapes take the time and not the pixels */
function didHelp({ mean, own }) {
  const { before } = pace;
  pace.before = null;
  const isBetter = mean <= before.mean * 0.95 || (own && before.own && own < before.own * 0.93);
  pace.vain = isBetter ? 0 : pace.vain + 1;
  if (pace.vain <= 2) return true;
  view.scale = 1;
  resize();
  return false;
}
function change(scale) {
  view.scale = scale;
  pace.skip = 1;
  resize();
}
function drawLess(measured) {
  const { mean } = measured;
  pace.good = 0;
  pace.slow += mean > 32 ? 3 : mean > 22.5 ? 1.5 : 1;
  if (pace.slow < 3 || view.scale <= PACE.lowest) return;
  pace.slow = 0;
  pace.before = measured;
  pace.roof = max(PACE.lowest, view.scale * 0.96);
  pace.patience = min(90, pace.patience * 1.7);
  change(max(PACE.lowest, view.scale * clamp(sqrt(16 / mean), 0.62, 0.94)));
}
function drawMore({ mean, held, own }) {
  pace.slow = 0;
  if (view.scale >= 1) return;
  // the time for a picture grows at most as much as its pixels do, so this much larger it is still an easy one
  const room = own ? sqrt(PACE.easy / own) : 0;
  if (room > 1.04) {
    change(min(1, view.scale * min(room, 1.3)));
    pace.roof = max(pace.roof, view.scale);
    return;
  }
  if ((held && mean > PACE.goodFrame) || ++pace.good <= pace.patience) return;
  pace.good = 0;
  if (view.scale < pace.roof - 0.01) change(min(pace.roof, view.scale * 1.1));
  else pace.roof = min(1, pace.roof * 1.12);
}

/* ================= pictures a second ================= */
let next = 0; // when the next picture is due, in ms

/** Is it time for another picture, if there should not be more than some number a second? time: of this frame, in ms */
export function isDue(time) {
  const { limit } = graphicsNow();
  if (!limit) return true;
  const each = 1000 / limit;
  if (time < next - 1) return false; // screens are never quite exact
  next = max(next + each, time);
  return true;
}
