// While a menu is open the picture moves aside, so that the animal swims in the middle of what the panel leaves free. See play/camera/room.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { createRoom } from '../src/play/camera/room.js';

test('the animal is beside the panel also after a phone was turned in a pause', () => {
  const camera = new PerspectiveCamera(60, 390 / 844, 1, 1e5); // held upright
  camera.updateMatrixWorld();
  const animal = new Vector3(4, 1, -40); // over one shoulder, as while you swim
  const room = createRoom(camera, () => animal);
  const settle = () => {
    for (let i = 0; i < 120; i++) room.step(1 / 60);
    return animal.clone().project(camera);
  };
  room.make({ y: 0.7 });
  assert.ok(Math.abs(settle().y - 0.7) < 0.01);
  // The phone lies on its side now. The panel knows that at once, but the lens follows a little later, see 'resize' in main.js
  room.make({ x: 0.6 });
  room.step(1 / 60);
  camera.aspect = 844 / 390;
  camera.updateProjectionMatrix();
  const { x, y } = settle();
  assert.ok(Math.abs(x - 0.6) < 0.01, `it swims at ${x.toFixed(2)}`);
  assert.ok(Math.abs(y) < 0.2, `and at ${y.toFixed(2)} from top to bottom`);
});
