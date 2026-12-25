// How the picture is put together, without a graphics card: windows of any size, a machine that struggles, and surfaces that are painted while you swim.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import './bodies.mjs'; // brings a stand-in for the graphics card

const { canvas, renderer, shared } = await import('../src/render/stage.js');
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
const { drawPicture, dressPicture, pictureMaterials, resizePictures } = await import('../src/render/post.js');
const { crispness, frameDrawn, keepPace, resetPace, resize, view } = await import('../src/render/quality.js');
const { createWaking } = await import('../src/play/rules/waking.js');
const { state } = await import('../src/play/state.js');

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

test('the gas knows where a black hole hides it, and that there is none in the next sky', () => {
  const { uHole } = pictureMaterials[0].uniforms;
  resizePictures({ width: 64, height: 36, outWidth: 64, outHeight: 36, samples: 4, gasScale: 0.4, steps: 20 });
  drawPicture({ clouds: [], blackHole: { position: new Vector3(1, 2, 3), radius: 4 }, rush: 0, crisp: 0 });
  assert.deepEqual(uHole.value.toArray(), [1, 2, 3, 4]);
  drawPicture({ clouds: [], blackHole: null, rush: 0, crisp: 0 });
  assert.equal(uHole.value.w, 0);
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

test('the sky of a voyage is as light as its worlds are awake, whatever the voyage before was like', () => {
  const silent = new Proxy({}, { get: () => () => {} });
  const bodies = ['a', 'b'].map((id) => ({ id, awake: false, wake: 0 }));
  const progress = { count: () => bodies.filter((body) => body.awake).length, share: () => progress.count() / bodies.length };
  const waking = createWaking({ world: { bodies }, audio: silent, constellation: null, progress });
  shared.uLife.value = 1; // everything was awake there
  waking.restore();
  assert.equal(shared.uLife.value, 0);
  state.awake.add('b');
  waking.restore();
  assert.equal(shared.uLife.value, 0.5);
  state.awake.clear();
});
