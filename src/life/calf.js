// A young animal and its mother. Its place is a point on a cylinder around her body: how far round, how far along, how much free water.
// So it can change sides, slip under her tail to drink or hide below her without ever swimming through her.
import { Quaternion, Vector3 } from 'three';
import { clamp, cos, damp, hypot, lerp, max, min, PI, round, sin, smoothstep, TAU } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { SOCIAL } from './social.js';
import { closeness, createMotion, NOSE, reach, share, spring, steer, taper } from './steering.js';

const STATIONS = [-0.45, -0.32, -0.2, -0.08, 0.03, 0.14, 0.25, 0.34, 0.41];
const SMALLEST_GAP = 0.006; // of the mother's length
const GAMES = ['loops', 'ahead', 'leaps', 'orbit'];
const COPY_AFTER = [0.45, 0.85]; // seconds until it copies a roll

const direction = new Vector3();
const goal = new Vector3();
const moved = new Vector3();
const frameUp = new Vector3();
const undo = new Quaternion();

/**
 * mother, body: two animals (life/animal.js) or ghosts of the same species.
 * onBreath(calf), onWhisper(calf): called when it breathes and when it answers its mother
 */
export function createCalf(mother, body, { seed = 1, onBreath, onWhisper } = {}) {
  const habits = SOCIAL[mother.species].calf;
  const random = createRandom(seed);
  const between = ([a, b]) => random.span(a, b);
  const L = mother.length;
  const motion = createMotion();
  const frame = new Quaternion();
  const local = new Vector3(); // from the mother's middle to the calf, seen from the mother
  const drift = new Vector3();
  const roam = new Vector3(); // where a game takes it, on top of its place
  const interest = new Vector3();
  const place = { angle: 0, along: 0, gap: 0 };
  const aim = { angle: 0, along: 0, gap: 0 };
  let side = random() < 0.5 ? 1 : -1;
  let clock = 0;
  let until = 0;
  let swapAt = between(habits.swap);
  let drinkAt = between(habits.drink.every) * 0.6;
  let playAt = random.span(10, 24);
  let breathAt = between(habits.breath);
  let whisperAt = Infinity;
  let game = '';
  let gameLength = 1;
  let gameStart = 0;
  let rounds = 1;
  let nerve = 0; // 1 while it plays, falls to 0 when it hurries back
  let tilt = 0;
  let calmFor = 0;
  let onBackFor = 0;
  let seenGoal = mother.turnedGoal;
  let owed = 0;
  let owedAt = Infinity;
  let sounding = 0;
  let { bold } = habits;

  const calf = { animal: body, mode: 'beside', gap: 0, update, carry, hear, reset, dress, dispose: () => body.dispose() };

  /** the angle of its usual place. Right side: a, left side: the mirror image, reached below or above her */
  function sideAngle(over) {
    const a = habits.angle;
    if (side > 0) return a;
    return over ? PI - a : -PI - a;
  }
  /** free water, skin to skin, wants this distance between the two middles */
  function distance() {
    const x = -cos(place.angle);
    const y = sin(place.angle);
    direction.set(x, y, 0).applyQuaternion(frame);
    const hers = reach(mother, direction.x, direction.y, direction.z);
    const its = reach(body, direction.x, direction.y, direction.z);
    const ratio = body.length / L;
    let widest = 0;
    for (const z of STATIONS) {
      const at = place.along + z * ratio;
      if (at > -0.55 && at < 0.42) widest = max(widest, hers * taper(at) + its * taper(z));
    }
    return widest + max(place.gap, SMALLEST_GAP) * L;
  }

  function settle() {
    calf.mode = 'beside';
    aim.along = habits.along + random.span(-0.03, 0.03);
    aim.gap = habits.gap;
    aim.angle = sideAngle(habits.angle > 0.05);
    // take the short way round to the same place
    while (aim.angle - place.angle > PI) aim.angle -= TAU;
    while (aim.angle - place.angle < -PI) aim.angle += TAU;
  }

  function hurryBack() {
    calf.mode = 'hurry';
    aim.along = habits.along;
    aim.gap = habits.gap;
  }

  function changeSides() {
    // whoever swims low goes below her, whoever swims high goes over her back
    const over = habits.angle > 0.1 || (habits.angle > -0.1 && random() < 0.5);
    const at = place.angle;
    side = -side;
    const a = side > 0 ? habits.angle : PI - habits.angle;
    let to = a;
    if (over) {
      while (to - PI / 2 < -PI) to += TAU;
      // pass the angle of her back, at +90 degrees
      const top = PI / 2 + round((at - PI / 2) / TAU) * TAU;
      while ((to - top) * (at - top) > 0) to += at > top ? -TAU : TAU;
    } else {
      const bottom = -PI / 2 + round((at + PI / 2) / TAU) * TAU;
      while ((to - bottom) * (at - bottom) > 0) to += at > bottom ? -TAU : TAU;
    }
    aim.angle = to;
    aim.along = habits.along + random.span(-0.03, 0.03);
    swapAt = clock + between(habits.swap);
  }

  function goDrink() {
    calf.mode = 'drink';
    const at = round((place.angle + PI / 2) / TAU) * TAU - PI / 2;
    aim.angle = at + 0.25 * side;
    // its mouth, not its middle, has to be at the right place
    aim.along = habits.drink.along - (NOSE * 0.8 * body.length) / L;
    aim.gap = SMALLEST_GAP;
    until = clock + between(habits.drink.lasts);
  }

  function goPlay(chance) {
    calf.mode = 'play';
    game = chance < 0.25 && interest.lengthSq() > 0 ? 'chase' : random.pick(GAMES);
    rounds = game === 'leaps' ? 3 : random() < 0.4 ? 2 : 1;
    const reachable = bold * L;
    const path = { loops: 5.2 * rounds, ahead: 2.6, leaps: 3.6, orbit: 1.6, chase: 2.4 }[game] * reachable;
    gameLength = clamp(path / (body.length * SOCIAL[body.species].dash * 0.55), 3.5, 16);
    gameStart = clock;
    nerve = 1;
    if (game === 'orbit') {
      aim.angle = place.angle + TAU * (random() < 0.5 ? 1 : -1);
      aim.gap = 0.16;
    }
    if (game === 'leaps' || (game === 'ahead' && random() < 0.5)) body.turnedGoal += TAU * (random() < 0.5 ? 1 : -1);
  }

  /** where the game takes it, in lengths it dares to go */
  function gamePath() {
    const u = clamp((clock - gameStart) / gameLength);
    const out = cos(place.angle) >= 0 ? -1 : 1;
    const k = u * TAU * rounds;
    const once = sin(u * PI);
    if (game === 'loops') roam.set(out * 0.45 * (1 - cos(k)), 0.3 * sin(k * 0.5) * sin(k * 0.5), 0.6 * sin(k));
    else if (game === 'ahead') roam.set(out * 0.3 * once, 0.2 * sin(u * TAU), 0.95 * once);
    else if (game === 'leaps') roam.set(out * 0.35 * once, 0.42 * Math.abs(sin(k * 0.5)) * min(1, once * 2), 0.5 * once);
    else if (game === 'chase') roam.copy(interest).multiplyScalar(once);
    else roam.set(0, 0, 0);
    roam.multiplyScalar(bold * L * smoothstep(0, 0.12, u) * (1 - smoothstep(0.88, 1, u)) * nerve);
    return u;
  }

  /** the mother or somebody else sounded. home: it was the mother who called */
  function hear(home = true) {
    if (calf.mode === 'play' && home) hurryBack();
    if (whisperAt === Infinity) whisperAt = clock + random.span(0.9, 1.7);
  }

  /** drawn animals take over from ghosts, or the other way round. Both must already have the pose of the old ones */
  function dress(newMother, newBody) {
    mother = newMother;
    body = newBody;
    calf.animal = newBody;
  }

  /** the cheap way along, while nobody is near: it keeps its place */
  function carry() {
    frame.copy(mother.heading);
    body.heading.copy(mother.heading);
    body.position.copy(local).applyQuaternion(frame).add(mother.position);
    body.speed = mother.speed;
    body.axes();
  }

  /** puts it at its place at once, after a jump of the mother */
  function reset() {
    frame.copy(mother.heading);
    body.heading.copy(mother.heading);
    motion.yaw = motion.lift = motion.twist = 0;
    settle();
    Object.assign(place, aim);
    nerve = 0;
    body.turned = body.turnedGoal = mother.turned;
    seenGoal = mother.turnedGoal;
    owed = 0;
    body.axes();
    const d = distance();
    local.set(-cos(place.angle) * d, sin(place.angle) * d, place.along * L);
    drift.set(0, 0, 0);
    body.position.copy(local).applyQuaternion(frame).add(mother.position);
  }

  /**
   * danger: something to hide from is near. prey: a world position worth chasing or null.
   * cruise: units a second that count as calm swimming for the mother. range: 1 it may play as far away as it dares, less in a crowd
   */
  function update(dt, { danger = false, prey = null, cruise = 95, resting = false, range = 1 } = {}) {
    bold = habits.bold * range;
    clock += dt;
    const speed = mother.speed;
    calmFor = speed < cruise ? calmFor + dt : 0;
    const upsideDown = cos(mother.turned) < -0.8 && Math.abs(mother.turnedSpeed) < 0.5;
    onBackFor = upsideDown ? onBackFor + dt : 0;
    think(dt, danger, resting, prey);

    // its place glides from where it is to where it wants to be
    const quick = danger || calf.mode === 'hurry' ? 1.8 : 1;
    const way = aim.angle - place.angle;
    place.angle += clamp(way * 1.6, -1.15 * quick, 1.15 * quick) * dt;
    place.along += clamp((aim.along - place.along) * 1.5, -0.22 * quick, 0.22 * quick) * dt;
    // it keeps a little more room while it moves round her, and sways gently in her wave
    const room = aim.gap + 0.05 * smoothstep(0.1, 0.6, Math.abs(way)) + 0.008 * (1 + sin(clock * 0.7 + seed));
    place.gap = damp(place.gap, room, 1.8, dt);

    frame.slerp(mother.heading, share(9, dt));
    const d = distance();
    const sway = calf.mode === 'drink' ? 0 : 0.012 * L * sin(clock * 0.43 + seed * 1.7);
    goal.set(-cos(place.angle) * d, sin(place.angle) * d, place.along * L + sway);
    const playing = calf.mode === 'play' || nerve > 0.01;
    const stiffness = calf.mode === 'play' ? 2.6 : calf.mode === 'hurry' ? 3.6 : 6.5;
    if (playing) goal.add(roam);
    moved.copy(local);
    spring(local, drift, goal, stiffness, dt);
    moved.sub(local).multiplyScalar(-1 / max(dt, 1e-4));
    body.position.copy(local).applyQuaternion(frame).add(mother.position);

    // the nose follows its own way through the water: along with her, plus what it does by itself
    const flow = clamp(speed, 5, 30);
    direction.copy(moved).applyQuaternion(frame).addScaledVector(mother.forward, flow);
    frameUp.set(0, 1, 0).applyQuaternion(frame);
    tilt = damp(tilt, calf.mode === 'drink' && Math.abs(way) < 0.4 ? 0.3 : 0, 2, dt);
    if (direction.lengthSq() < 1) direction.copy(mother.forward);
    direction.normalize().addScaledVector(frameUp, tilt).normalize();
    steer(body, motion, direction, frameUp, dt, playing ? 3.4 : 6, playing ? 3 : 7, 1.6);

    // never inside her body, whatever she does
    for (let i = 0; i < 2; i++) {
      const touch = closeness(mother, body);
      calf.gap = touch.gap;
      if (touch.gap >= SMALLEST_GAP * L) break;
      const push = SMALLEST_GAP * L - touch.gap;
      moved.set(touch.x, touch.y, touch.z).multiplyScalar(push);
      body.position.add(moved);
      local.add(moved.applyQuaternion(undo.copy(frame).invert()));
      calf.gap = SMALLEST_GAP * L;
    }

    copyRolls(dt);
    body.lean = damp(body.lean, clamp(-motion.yaw * 0.45, -0.8, 0.8), 3.5, dt);
    body.speed = playing ? hypot(direction.x, 1) * flow : speed;
    // in her slipstream it needs few strokes of its own
    const hurry = calf.mode === 'hurry' ? 0.8 : 0;
    body.swim(dt, {
      yaw: motion.yaw,
      lift: motion.lift,
      fast: playing ? 0.45 + hurry * 0.4 : 0.15,
      effort: playing ? 0.35 + hurry : -0.25,
    });
    body.gape = damp(body.gape, calf.mode === 'drink' && Math.abs(way) < 0.3 ? 0.22 : 0, 4, dt);
    sounding = max(0, sounding - dt);
    body.voice = sounding > 0 ? min(1, sounding * 2) : 0;
    body.place();
    breathe();
  }

  function think(dt, danger, resting, prey) {
    const { mode } = calf;
    if (danger) {
      if (mode !== 'hide') {
        calf.mode = 'hide';
        aim.angle = round((place.angle + PI / 2) / TAU) * TAU - PI / 2;
        aim.along = 0.02;
        aim.gap = SMALLEST_GAP;
      }
      nerve = max(0, nerve - 2.5 * dt);
      if (nerve > 0) gamePath();
      until = clock + 4;
      return;
    }
    if (mode === 'play') {
      if (gamePath() >= 1) {
        nerve = 0;
        hurryBack();
      } else if (calmFor === 0) hurryBack();
      return;
    }
    if (mode === 'hurry') {
      // called back in the middle of a game: the way out shrinks to nothing
      if (nerve > 0) {
        nerve = max(0, nerve - (0.9 + nerve * 1.8) * dt);
        gamePath();
      } else if (calf.gap < 0.1 * L) {
        settle();
        playAt = clock + lerp(60, 14, habits.play) * random.span(0.7, 1.3);
      }
      return;
    }
    if (mode === 'hide' || mode === 'drink') {
      if (clock > until || (mode === 'drink' && calmFor === 0)) {
        if (mode === 'drink') drinkAt = clock + between(habits.drink.every);
        settle();
      }
      return;
    }
    if (onBackFor > 2.2) {
      // she swims on her back: it rests on her chest
      if (mode !== 'cradle') {
        calf.mode = 'cradle';
        aim.angle = round((place.angle - PI / 2) / TAU) * TAU + PI / 2;
        aim.along = 0.06;
        aim.gap = 0.012;
      }
      return;
    }
    if (mode === 'cradle' || (mode === 'quiet' && !resting)) return settle();
    if (resting && habits.quiet === 'chin' && mode !== 'quiet') {
      calf.mode = 'quiet';
      aim.angle = round((place.angle + PI / 2) / TAU) * TAU - PI / 2;
      aim.along = 0.2;
      aim.gap = 0.03;
      return;
    }
    if (mode !== 'beside') settle();
    if (Math.abs(aim.angle - place.angle) > 0.3) return; // still on its way round
    if (clock > drinkAt && calmFor > 3) return goDrink();
    if (clock > playAt && calmFor > 4) {
      interest.set(0, 0, 0);
      if (prey) {
        interest.copy(prey).sub(mother.position).applyQuaternion(undo.copy(frame).invert());
        const far = interest.length();
        // only what lies on its own side, so that the way does not lead through her
        const free = interest.x * (cos(place.angle) >= 0 ? -1 : 1) > 0.25 * L;
        if (free && far < bold * L * 1.6) interest.divideScalar(max(far, bold * L));
        else interest.set(0, 0, 0);
      }
      return goPlay(random());
    }
    if (clock > swapAt) changeSides();
  }

  function copyRolls() {
    const change = mother.turnedGoal - seenGoal;
    if (change !== 0) {
      seenGoal = mother.turnedGoal;
      if (owedAt === Infinity) owedAt = clock + random.span(...COPY_AFTER);
      owed += change;
    }
    if (clock > owedAt) {
      body.turnedGoal += owed;
      owed = 0;
      owedAt = Infinity;
    }
  }

  function breathe() {
    if (clock > breathAt && calf.mode !== 'drink' && calf.mode !== 'hide') {
      breathAt = clock + between(habits.breath);
      onBreath?.(body);
    }
    if (clock > whisperAt) {
      whisperAt = Infinity;
      sounding = 0.9;
      onWhisper?.(body);
    }
  }

  reset();
  return calf;
}
