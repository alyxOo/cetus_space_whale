// How a world sleeps and wakes: a wave of colour starts where the song hit the ground and runs around to the other side.
import { Quaternion } from 'three';
import { v3 } from '../../core/math.js';

const back = new Quaternion();

/** record: what the rules set on the world, see record.js. Every shader that shows the wave takes the uniforms */
export function createWaking(record) {
  const uniforms = {
    uWake: { value: 0 }, // how far the wave has come
    uHum: { value: 0 }, // how strongly the world answers in its sleep
    uDir: { value: v3(0, 1, 0) }, // where the wave started, in the space of the world
  };
  let asleep = !record.awake;
  return {
    uniforms,
    /** turned: how the world stands right now. The place where the song hit the ground turns with it */
    update(turned) {
      if (record.wake <= 0) asleep = true;
      else if (asleep) {
        uniforms.uDir.value.copy(record.wakeFrom).applyQuaternion(back.copy(turned).invert()).normalize();
        asleep = false;
      }
      uniforms.uWake.value = record.sleeps ? record.wake : 1;
      uniforms.uHum.value = record.hum;
    },
  };
}
