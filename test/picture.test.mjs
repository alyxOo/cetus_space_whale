// How the picture is put together, without a graphics card: windows of any size, a machine that struggles, and surfaces that are painted while you swim.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './bodies.mjs'; // brings a stand-in for the graphics card

const { canvas, renderer } = await import('../src/render/stage.js');
const card = { isBusy: false, SIGNALED: 1, getSyncParameter: () => (card.isBusy ? 0 : 1), fenceSync: () => ({}), deleteSync() {} };
Object.assign(renderer, {
  setRenderTarget() {},
  clear() {},
  render() {},
  setSize: (width, height) => Object.assign(canvas, { width, height }),
  getContext: () => card,
  capabilities: { maxTextureSize: 16384 },
});
Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1, document: { hidden: false } });
const { startCube } = await import('../src/render/bake.js');
const { drawPicture, dressPicture, resizePictures } = await import('../src/render/post.js');
const { crispness, frameDrawn, keepPace, resetPace, resize, view } = await import('../src/render/quality.js');

test('a window may be as small as it likes', () => {
  // some browsers say 0 before the page has its place, and that must not end in "something went wrong"
  for (const [width, height] of [
    [2, 2],
    [800, 2],
    [800, 10],
    [9, 700],
    [1920, 1080],
  ])
    for (const glow of [0, 1])
      for (const shafts of [true, false]) {
        resizePictures({ width, height, outWidth: width, outHeight: height, samples: 4, gasScale: 0.4, steps: 20 });
        dressPicture({ smooth: true, glow, shafts, film: true, brightness: 1 });
        assert.doesNotThrow(() => drawPicture({ clouds: [], rush: 0, crisp: 0 }), `${width} x ${height}, glow ${glow}, shafts ${shafts}`);
      }
});

test('a surface that is given up half painted leaves nothing on the graphics card', () => {
  const job = startCube(64, 'vec4 paint(vec3 d){return vec4(1.);}', { tiles: 2 });
  const gone = [];
  job.material.addEventListener('dispose', () => gone.push('brush'));
  job.target.addEventListener('dispose', () => gone.push('picture'));
  assert.equal(job.step(5), false);
  assert.deepEqual(gone, []);
  job.dispose();
  assert.deepEqual(gone, ['brush', 'picture']);
});

test('the picture shrinks until a slow machine keeps up, and is sharpened whenever it is smaller than the screen', () => {
  /** swims for a while. work: milliseconds that the graphics card needs for a full picture */
  const swim = (seconds, work) => {
    for (let left = seconds * 1000; left > 0;) {
      const ms = Math.max(1000 / 60, 3 + work * view.share ** 2);
      card.isBusy = ms > 1000 / 60;
      keepPace(ms);
      frameDrawn();
      left -= ms;
    }
  };
  resetPace();
  resize();
  assert.deepEqual([view.share, crispness()], [1, 0]);
  swim(60, 10);
  assert.equal(view.share, 1, 'nothing to do on a fast one');
  swim(60, 34);
  assert.ok(view.share < 0.75 && view.share > 0.6, `${view.share} of the pixels`);
  assert.ok(crispness() > 0);
  swim(600, 10);
  assert.equal(view.share, 1, 'back again when there is less to draw');
  // a screen with more pixels than the card can take gets fewer from the start
  Object.assign(globalThis, { innerWidth: 3840, innerHeight: 2160 });
  resetPace();
  resize();
  assert.ok(view.share < 0.7);
  assert.ok(crispness() > 0);
});
