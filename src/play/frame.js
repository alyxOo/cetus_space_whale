// One frame of the game: everything moves a little, then the picture is drawn.
import { Euler, Quaternion } from 'three';
import { advanceClock, now } from '../core/clock.js';
import { clamp, cos, damp, exp, sin, v3 } from '../core/math.js';
import { prefs } from '../core/store.js';
import { drawPicture } from '../render/post.js';
import { crispness } from '../render/quality.js';
import { camera, shared } from '../render/stage.js';
import { state } from './state.js';

const drift = { angles: new Euler(0, 0, 0, 'YXZ'), turn: new Quaternion() };
const backward = v3();
const swimmer = { position: v3(), velocity: v3(), size: 1 }; // what plants and grounds know about the animal

/** trip(): the voyage that is loaded. player(): the animal that you are. taps(): handles what was tapped since the last frame */
export function createFrame({ trip, player, hud, input, effects, trails, audio, happenings, helm, taps }) {
  function swim(dt) {
    const { flight, feeding, rules, company } = trip();
    const stick = helm.step(dt);
    company.step(dt, rules.news);
    flight.step(dt, stick, company.now);
    feeding.step(dt, { animal: player(), flight, singing: stick.sing, help: company.now });
    rules.step(dt, stick.sing);
    happenings.breathe(dt, stick.sing);
    happenings.update(dt);
  }
  /** on the title the animal hangs before the sun and swims on the spot */
  function hang(dt) {
    const t = now();
    const { flight, feeding, world, view } = trip();
    const animal = player();
    feeding.rest(dt, animal);
    flight.speed = damp(flight.speed, 30 * flight.brisk, 1, dt);
    flight.yaw = cos(t * 0.13) * 0.03;
    flight.lift = flight.fast = flight.effort = 0;
    animal.position.copy(world.start.position);
    animal.position.y += sin(t * 0.5) * 0.7 * animal.spec.view;
    drift.angles.set(-0.06 * sin(t * 0.4), 1.38 + sin(t * 0.13) * 0.2, 0);
    view.titleHeading(animal.heading).multiply(drift.turn.setFromEuler(drift.angles));
    animal.axes();
    flight.look();
    flight.velocity.copy(animal.forward).multiplyScalar(24 * flight.brisk);
    animal.voice = damp(animal.voice, t % 12 > 9 ? 1 : 0, 2, dt);
  }
  function leaveTheStage(dt) {
    const { flight, feeding, constellation, view } = trip();
    flight.step(dt, { x: -0.1, y: 0, fast: false });
    feeding.rest(dt, player());
    constellation?.finale(view.finaleSeconds);
  }
  /** what the animal does. Paused it stays where it is, while everything around it finds its place */
  const STEPS = { play: swim, finale: leaveTheStage, paused: () => {} };

  function moveAnimal(dt) {
    const { flight } = trip();
    const animal = player();
    animal.speed = flight.speed;
    animal.swim(dt, { yaw: flight.yaw, lift: flight.lift, fast: flight.fast, effort: flight.effort, touch: flight.touch });
    animal.place();
  }
  /** everything that swims, drifts and circles around */
  function moveOthers(dt) {
    const { feeding, swarms, gates, rocks, phenomena, life } = trip();
    const animal = player();
    const eye = camera.position;
    swarms.update(dt, eye, state.mode === 'play' ? feeding.hunter : null);
    gates.update(dt, eye);
    rocks.update(dt, eye, animal.forward);
    phenomena.update(dt, eye, animal);
    life.update(dt, animal, state.mode !== 'title'); // whoever passes by behind the title is met when you swim
  }
  /** The worlds, and the light on what moves. They are drawn just for the place where the camera is, so it has to be there already */
  function moveWorlds(dt) {
    const { world, flight, constellation } = trip();
    const animal = player();
    const eye = camera.position;
    swimmer.position.copy(animal.position);
    swimmer.velocity.copy(flight.velocity);
    swimmer.size = animal.spec.view;
    world.update(dt, eye, swimmer);
    constellation?.update(dt);
    effects.update(dt, { eye, velocity: flight.velocity });
    trails.step(dt, animal.tips);
    if (state.mode === 'title') trails.shift(backward.copy(flight.velocity).multiplyScalar(-dt));
  }
  function moveCamera(dt) {
    const { pilot, rules, view } = trip();
    const { goal, scene } = pilot;
    const look = input.takeLook();
    if (state.mode === 'play' && (look.x || look.y)) hud.learned('look');
    view.update(dt, {
      mode: state.mode,
      auto: state.alone,
      singing: rules?.voice,
      touch: input.device === 'touch',
      steering: input.steering,
      look,
      scene,
      waking: rules?.hearing ?? (goal?.kind === 'world' && goal.thing.awake ? goal.thing : null),
      other: goal?.kind === 'animal' ? goal.thing : null,
    });
  }
  /** the name of what lies under the mouse, because a click would mark it */
  function showHover() {
    const spot = input.hover;
    const found = spot && trip().pointing.look(spot.x, spot.y);
    hud.hover(found ? { name: found.name, ...spot } : null);
  }
  /** what the ears get: the beat makes some things flash, and places have their own sounds */
  function listen(dt) {
    while (audio.kicks.length && audio.kicks[0] <= audio.now) {
      audio.kicks.shift();
      shared.uBeat.value = prefs.calm ? 0 : 1;
    }
    shared.uBeat.value *= exp(-dt * 6);
    shared.uStill.value = prefs.calm ? 1 : 0;
    audio.speed(state.mode === 'title' ? 0 : trip().flight.speed);
    trip().ambience.update(dt, state.mode);
  }
  return {
    /** dt: seconds since the last frame */
    tick(dt) {
      advanceClock(dt);
      taps();
      (STEPS[state.mode] ?? hang)(dt);
      moveAnimal(dt);
      moveOthers(dt);
      moveCamera(dt);
      moveWorlds(dt);
      if (state.mode === 'play') {
        trip().rules.display(dt);
        showHover();
      }
      listen(dt);
    },
    draw() {
      const { world, phenomena, flight } = trip();
      const isRushing = state.mode === 'play' && !prefs.calm;
      drawPicture({
        clouds: world.clouds,
        plumes: world.vents.clouds(camera.position),
        ...world.dive(camera.position),
        blackHole: phenomena.blackHole,
        rush: isRushing ? clamp(flight.fast * 0.5 + flight.boost * 0.5) : 0,
        crisp: crispness(),
      });
    },
  };
}
