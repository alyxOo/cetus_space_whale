// The mesh of the worlds: of one close by only the part before the camera is drawn, and nobody may see that something is missing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import './bodies.mjs'; // brings a stand-in for the graphics card
import { createRandom } from '../src/core/random.js';

const { createDome } = await import('../src/world/bodies/dome.js');
const R = 3000;
const { PI, sin, cos } = Math;

/** a world around the origin that has turned somehow, and a camera above it or below its surface */
function look(random, { height, pitch, roll = 0, aspect = 1.6, lens = 60, shift = 0 }) {
  const turned = new Quaternion(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
  const back = turned.clone().invert();
  const dome = createDome(R, 0.02, (v) => v.applyQuaternion(back));
  const up = random.ball(new Vector3()).normalize();
  const camera = new PerspectiveCamera(lens, aspect, 0.1, 1e6);
  camera.position.copy(up).multiplyScalar(R + height);
  const ahead = random.ball(new Vector3()).cross(up).normalize().multiplyScalar(cos(pitch)).addScaledVector(up, sin(pitch));
  camera.up.copy(up).applyAxisAngle(ahead, roll);
  camera.lookAt(ahead.add(camera.position));
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = shift;
  const geometry = dome.aim(up.clone().applyQuaternion(back), R + height, camera.position);
  return { dome, geometry, camera, turned };
}
/** the sectors that are drawn, as a list of yes and no */
function drawn({ dome, geometry, camera }) {
  dome.trim(null, null, camera, geometry);
  const { start, count } = geometry.drawRange;
  const { array } = geometry.index;
  const sectors = dome.uniforms.uSectors.value;
  const seen = new Array(sectors).fill(false);
  for (let i = start; i < start + count; i += 3) seen[array[i] % (sectors + 1)] = true; // the first corner of a triangle is that of its square
  return { seen, share: count / 6 / (sectors / dome.uniforms.uGap.value) };
}
/** Is any corner of a sector in the picture? The same places as in the shader, see DOME */
function visible({ dome, camera, turned }) {
  const { uPole, uPow, uGap, uSectors } = dome.uniforms;
  const sectors = uSectors.value;
  const place = new Vector3();
  return Array.from({ length: sectors }, (_, j) => {
    for (let t = 0; t <= 1; t += uGap.value * 3)
      for (const side of [0.02, 0.5, 0.98]) {
        const th = PI * t ** uPow.value;
        const a = ((j + side) / sectors) * 2 * PI;
        place
          .set(sin(th) * cos(a), sin(th) * sin(a), cos(th))
          .applyMatrix3(uPole.value)
          .applyQuaternion(turned);
        for (const lift of [0.97, 1, 1.03]) {
          const { x, y, z } = place
            .clone()
            .setLength(R * lift)
            .project(camera);
          if (Math.abs(x) < 1 && Math.abs(y) < 1 && z < 1) return true;
        }
      }
    return false;
  });
}

test('nothing is missing in the picture, however the camera stands and wherever a menu has moved the picture', () => {
  const random = createRandom(11);
  for (let i = 0; i < 60; i++) {
    const how = {
      height: [3, 40, 600, 9000, -30, -200][i % 6],
      pitch: random.span(-1.4, 1.4),
      roll: i % 3 ? 0 : random.span(-3, 3),
      aspect: [0.46, 1.6, 2.4][i % 3],
      lens: random.span(40, 85),
      shift: i % 4 ? 0 : 0.6,
    };
    const eye = look(random, how);
    const { seen } = drawn(eye);
    visible(eye).forEach((isVisible, j) => assert.ok(!isVisible || seen[j], `sector ${j} is missing: ${JSON.stringify(how)}`));
  }
});

test('close to the ground less than half of a world is drawn, and all of it for a camera that it was not aimed at', () => {
  const random = createRandom(5);
  const eye = look(random, { height: 40, pitch: -0.2 });
  assert.ok(drawn(eye).share < 0.4, `${drawn(eye).share}`);
  eye.camera.position.x += 5;
  eye.camera.updateMatrixWorld();
  assert.equal(drawn(eye).share, 1);
});

test('far away a world is drawn with fewer triangles, and with its own number of rings and sectors', () => {
  const eye = new Vector3(0, 0, R);
  const dome = createDome(R, 0.02, (v) => v);
  const counts = [2, 12, 60].map((far) => {
    const { drawRange, index } = dome.aim(new Vector3(0, 0, 1), R * far, eye);
    assert.ok(drawRange.count <= index.count);
    assert.equal(drawRange.count, (dome.uniforms.uSectors.value / dome.uniforms.uGap.value) * 6);
    return drawRange.count;
  });
  assert.ok(counts[0] > counts[1] * 10 && counts[1] > counts[2] * 3, `${counts}`);
});
