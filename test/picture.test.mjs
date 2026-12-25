// How the picture is put together, without a graphics card: windows of any size, and surfaces that are painted while you swim.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './bodies.mjs'; // brings a stand-in for the graphics card

const { renderer } = await import('../src/render/stage.js');
Object.assign(renderer, { setRenderTarget() {}, clear() {}, render() {} });
const { startCube } = await import('../src/render/bake.js');
const { drawPicture, dressPicture, resizePictures } = await import('../src/render/post.js');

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
