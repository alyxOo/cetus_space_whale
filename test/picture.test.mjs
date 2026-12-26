// How the picture is put together, without a graphics card: windows of any size, a machine that struggles, and surfaces that are painted while you swim.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import './bodies.mjs'; // brings a stand-in for the graphics card
import { readShader } from './glsl.mjs';

const { canvas, renderer, shared } = await import('../src/render/stage.js');
// tells: whether it says how long it works on a picture, as some browsers do. takes: so many milliseconds
const card = {
  ...{ isBusy: false, SIGNALED: 1, getSyncParameter: () => (card.isBusy ? 0 : 1), fenceSync: () => ({}), deleteSync() {} },
  ...{ tells: false, takes: 0, QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2 },
  ...{
    getExtension: () => ({}),
    createQuery: () => ({ takes: card.takes }),
    beginQuery() {},
    endQuery() {},
    deleteQuery() {},
    getParameter: () => false,
  },
  getQueryParameter: (query, what) => (what === card.QUERY_RESULT ? query.takes * 1e6 : card.tells),
};
Object.assign(renderer, {
  setRenderTarget() {},
  clear() {},
  render() {},
  compileAsync: async () => {},
  setSize: (width, height) => Object.assign(canvas, { width, height }),
  getContext: () => card,
  capabilities: { maxTextureSize: 16384 },
});
Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1, document: { hidden: false } });
const { startCube } = await import('../src/render/bake.js');
const { drawPicture, dressPicture, pictureMaterials, resizePictures } = await import('../src/render/post.js');
const { crispness, keepPace, resetPace, resize, view, watch } = await import('../src/render/quality.js');
const { SOFT, STAGGER } = await import('../src/render/post/shaders.js');
const { createStopwatch } = await import('../src/render/stopwatch.js');
const { createRelief } = await import('../src/world/bodies/relief.js');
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

test('pixels that touch begin their march at four places, and the blur takes a quarter from each of them wherever it looks', () => {
  const at = { gl_FragCoord: [0, 0] };
  const { stagger } = readShader(STAGGER, { fract: (x) => x - Math.floor(x), gl_FragCoord: at.gl_FragCoord });
  const [, share] = /k=(.+?)\*/.exec(SOFT);
  const { weight } = readShader(`float weight(vec2 o){return ${share};}`, { exp2: (x) => 2 ** x });
  for (let x = 0; x < 4; x++)
    for (let y = 0; y < 4; y++) {
      const shares = {};
      for (const i of [-1, 0, 1])
        for (const j of [-1, 0, 1]) {
          at.gl_FragCoord.splice(0, 2, 40.5 + x + i, 40.5 + y + j);
          shares[stagger()] = (shares[stagger()] ?? 0) + weight([i, j]) / 4;
        }
      assert.deepEqual(shares, { 0.125: 0.25, 0.375: 0.25, 0.625: 0.25, 0.875: 0.25 }, `${x} ${y}`);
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

test('the ground of a world is painted one side with every picture, and whoever leaves meanwhile leaves nothing on the graphics card', async () => {
  const { render, setRenderTarget } = renderer;
  const steps = [];
  let target = null;
  renderer.render = () => steps.push('side');
  renderer.setRenderTarget = (next) => void (target = next);
  globalThis.requestAnimationFrame = (go) =>
    setImmediate(() => {
      assert.equal(target, null, 'the next picture does not go to the ground of a world');
      steps.push('picture');
      go();
    });
  const create = () => createRelief('vec4 paint(vec3 d){return vec4(1.);}', { ingredients: {}, radius: 3000, lift: 0 });
  const whole = create();
  await whole.paint();
  assert.equal(steps.join(' '), Array(6).fill('side').join(' picture '));
  assert.ok(whole.isReady());

  steps.length = 0;
  const left = create();
  const gone = [];
  renderer.setRenderTarget = (next) => next && !gone.length && next.addEventListener('dispose', () => gone.push('target'));
  renderer.render = () => steps.push('side') === 3 && left.dispose(); // the second one, after a picture
  await left.paint();
  assert.deepEqual(steps, ['side', 'picture', 'side', 'picture']);
  assert.ok(gone.length && !left.isReady());
  Object.assign(renderer, { render, setRenderTarget });
});

/**
 * swims for a while on a screen that shows 60 pictures a second. work: milliseconds that the graphics card needs for a full picture. shapes: those of them that
 * do not get fewer with the pixels, besides: what else it works on. Returns how often the resolution changed
 */
function swim(seconds, work, { shapes = 0, besides = 0 } = {}) {
  let changes = 0;
  for (let left = seconds * 1000; left > 0;) {
    const { scale } = view;
    card.takes = shapes + (work - shapes) * view.share ** 2;
    const ms = Math.max(1000 / 60, 3 + card.takes + besides);
    card.isBusy = ms > 1000 / 60;
    keepPace(ms);
    if (view.scale !== scale) changes++;
    watch.time(() => {});
    left -= ms;
  }
  return changes;
}
const beginAnew = (tells) => {
  card.tells = tells;
  resetPace();
  resize();
};

test('the picture shrinks until a slow machine keeps up, and is sharpened whenever it is smaller than the screen', () => {
  beginAnew(false);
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
  beginAnew(false);
  assert.ok(view.share < 0.7);
  assert.ok(crispness() > 0);
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 });
});

test('worlds that are painted behind the title do not make the picture coarse, for it is not the picture that takes so long', () => {
  beginAnew(true);
  assert.equal(swim(20, 8, { besides: 40 }), 0);
  assert.equal(view.share, 1);
});

test('once the card has time again the picture is fine again within seconds, and it does not swing to and fro', () => {
  beginAnew(true);
  swim(20, 34); // a laptop on its battery gets hot and slows down
  assert.ok(view.share < 0.75, `${view.share} of the pixels`);
  swim(8, 8);
  assert.ok(view.share > 0.9, `still ${view.share} after 8 seconds`);
  swim(120, 8);
  assert.equal(view.share, 1);
  // just a little too much for it: it finds its size and keeps it
  for (const work of [14.5, 16, 18, 22]) {
    beginAnew(true);
    swim(20, work);
    const changes = swim(60, work);
    assert.ok(changes <= 4, `${changes} changes in a minute at ${work} ms`);
  }
});

test('where fewer pixels gain nothing the picture stays as fine as it was', () => {
  for (const tells of [true, false]) {
    beginAnew(tells);
    swim(60, 30, { shapes: 30 });
    assert.equal(view.share, 1, tells ? 'the card says so' : 'the pictures do not get faster');
  }
});

test('a browser that does not tell how long the card works is asked after a while whether it is through', async () => {
  const quiet = { ...card, getExtension: () => null, getSyncParameter: () => (quiet.isBusy ? 0 : 1) };
  const stopwatch = createStopwatch(/** @type {any} */ (quiet));
  const waits = (ms) => new Promise((go) => setTimeout(go, ms));
  assert.equal(stopwatch.isBusy(), false, 'nothing was drawn yet');
  for (const isBusy of [false, true]) {
    quiet.isBusy = isBusy;
    stopwatch.time(() => {});
    assert.equal(stopwatch.isBusy(), isBusy);
    await waits(40);
    const ms = stopwatch.read();
    assert.ok(isBusy ? ms === null : ms > 5 && ms < 10, `${ms} ms`);
    assert.equal(stopwatch.read(), null, 'every answer counts once');
  }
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
