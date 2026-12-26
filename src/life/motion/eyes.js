// Where an animal looks: its eyes follow something, the nearer one leads, its head would like to join in, and now and then they blink.
import { abs, atan2, clamp, damp, exp, hypot, lerp, max, PI, sin } from '../../core/math.js';

const RANGE = 0.62; // how far an eye can turn
const BLINK = 0.26; // seconds

/**
 * Returns look(dt, target, gaze, interest), which gives back how far the lids are closed, 0 to 1.
 * target: where to look, in the animal's own space, or null. gaze gets the angles of both eyes: left ahead, left up, right ahead, right up.
 * interest gets yaw and pitch, the way the head would like to turn
 */
export function createEyes(random) {
  const eyes = [0, 1].map(() => ({ ahead: 0, up: 0 }));
  const rest = { ahead: 0.1, up: 0 };
  let blinkIn = random.span(1, 6);
  let driftIn = 0;

  /** with nothing to see the eyes drift */
  const drift = (dt) => {
    driftIn -= dt;
    if (driftIn >= 0) return;
    driftIn = random.span(1.2, 4.5);
    rest.ahead = random.span(-0.12, 0.4);
    rest.up = random.span(-0.2, 0.2);
  };
  /** hand: 1 for the left eye, -1 for the right one */
  const turnEye = (eye, hand, target, dt) => {
    let { ahead, up } = rest;
    if (target) {
      const out = target.x * hand;
      const angle = atan2(target.z, out); // 0 straight out to the side, + ahead
      const height = atan2(target.y, hypot(out, target.z) || 1);
      const seen = exp(-(max(0, abs(angle) - 1.25) ** 2) * 5); // the eye on the far side cannot see it
      ahead = lerp(ahead, clamp(angle, -RANGE, RANGE), seen);
      up = lerp(up, clamp(height, -RANGE * 0.8, RANGE * 0.8), seen);
    }
    eye.ahead = damp(eye.ahead, ahead, 9, dt);
    eye.up = damp(eye.up, up, 9, dt);
  };
  const blink = (dt) => {
    blinkIn -= dt;
    if (blinkIn < -BLINK) blinkIn = random.span(2.5, 9);
    return blinkIn < 0 ? sin(clamp(-blinkIn / BLINK) * PI) : 0;
  };

  return (dt, target, gaze, interest) => {
    drift(dt);
    for (const i of [0, 1]) {
      turnEye(eyes[i], i ? -1 : 1, target, dt);
      gaze[i * 2] = eyes[i].ahead;
      gaze[i * 2 + 1] = eyes[i].up;
    }
    const flat = target ? hypot(target.x, target.z) || 1 : 1;
    interest.yaw = target ? clamp(atan2(target.x, max(target.z, flat * 0.2)), -1, 1) : 0;
    interest.pitch = target ? clamp(atan2(target.y, flat), -0.8, 0.8) : 0;
    return blink(dt);
  };
}
