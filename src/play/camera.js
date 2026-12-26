// Where the picture is taken from. This file picks the view and glides from one to the next, the views stand in camera/:
//   chase.js   you steer from behind and over one shoulder
//   film.js    while the animal swims by itself a film crew takes over
//   free.js    unless you take the camera yourself
//   stage.js   the title, the story before a voyage and the farewell
//   rig.js     what all of them share
import { Quaternion } from 'three';
import { atan2, clamp, ease, lerp, min, PI, smoothstep, tan, UP, v3 } from '../core/math.js';
import { createChase } from './camera/chase.js';
import { createFilm } from './camera/film.js';
import { createFree } from './camera/free.js';
import { createRig } from './camera/rig.js';
import { createStage } from './camera/stage.js';

const NOTHING = { x: 0, y: 0, zoom: 1, held: false }; // nobody touches the camera

/** @typedef {ReturnType<typeof createCamera>} View */

/** camera: the one of three.js that is moved. screen: { width, height, tall }, see render/quality.js */
export function createCamera({ world, flight, camera, screen }) {
  const rig = createRig({ world, flight, camera, screen });
  const chase = createChase(rig);
  const film = createFilm(rig, chase);
  const free = createFree(rig);
  const stage = createStage(rig);
  const cut = { mix: 1, seconds: 2.8, from: v3(), turn: new Quaternion(), lens: 60 }; // the picture from which it glides
  let moment = 0; // seconds since it left the animal for the stars
  let isUp = false; // it has left for them although this is not the finale: the story is told up there
  const place = v3(); // where the animal was when the last picture was taken
  const a = v3();

  function keepPicture() {
    cut.from.copy(camera.position).sub(flight.animal.position);
    cut.turn.copy(camera.quaternion);
    cut.lens = camera.fov;
  }
  /** glide from the present picture to whatever comes next */
  function glide(seconds = 2.8) {
    keepPicture();
    isUp = false;
    cut.from.sub(rig.moved);
    cut.seconds = seconds;
    cut.mix = 0;
    film.restart();
  }
  function mix(dt) {
    if (cut.mix >= 1) return;
    const before = ease(cut.mix);
    cut.mix = min(1, cut.mix + dt / cut.seconds);
    const t = ease(cut.mix);
    a.copy(camera.position).sub(rig.moved);
    camera.position.copy(flight.animal.position).add(cut.from).lerp(a, t);
    rig.outside(camera.position);
    rig.turnOn(cut.turn, before, t);
    camera.fov = lerp(cut.lens, camera.fov, t);
  }
  /** slowly away from the last picture beside the animal */
  function rise(dt) {
    const before = smoothstep(0, 6, moment);
    moment += dt;
    stage.finale(isUp);
    const t = smoothstep(0, 7.5, moment);
    if (t >= 1) return;
    stage.leave(a.copy(flight.animal.position).add(cut.from), t * t * (1.6 - 0.6 * t), moment);
    rig.turnOn(cut.turn, before, smoothstep(0, 6, moment));
    camera.fov = lerp(cut.lens, camera.fov, t);
  }
  function swim(dt, how) {
    if (free.take(how.look ?? NOTHING, how.auto, dt)) cut.mix = 1; // it goes on from the picture as it is
    if (!how.auto) {
      chase(dt, how);
      free.turnRound(dt, how.steering);
    } else if (free.isYours) free.orbit(dt);
    else film.shoot(dt, { ...how, isGliding: cut.mix < 1 });
    mix(dt);
  }

  /** from now on it is on its way to the stars */
  function leave() {
    moment = 0;
    free.giveBack();
    stage.beginFinale();
    keepPicture();
  }

  return {
    eye: camera.position,
    /** the angle of one pixel in the middle of the picture, in radians */
    get pixel() {
      return (camera.fov * PI) / 180 / screen.height;
    },
    /** the direction in space that lies behind a point of the picture, x and y from 0 to 1 */
    ray(x, y, out) {
      const high = tan((camera.fov * PI) / 360);
      return out
        .set((x * 2 - 1) * high * camera.aspect, (1 - y * 2) * high, -1)
        .normalize()
        .transformDirection(camera.matrixWorld);
    },
    get finaleSeconds() {
      return moment;
    },
    shake: rig.shake,
    glide,
    /** no glide: be there at once */
    jump() {
      rig.catchUp();
      isUp = false;
      cut.mix = 1;
      film.restart();
    },
    /** the player has put the camera somewhere, and the film waits */
    get isYours() {
      return free.isYours;
    },
    /** back behind the animal, or back to the film */
    giveBack() {
      free.giveBack();
      glide(1.4);
    },
    startFinale: leave,
    /** the story begins where the finale will be: high above, with the whole sky below. glide() brings it back to the animal */
    startStory() {
      leave();
      isUp = true;
    },
    /**
     * Once per frame, when everything has moved. how: { mode, auto: the animal swims by itself, singing, touch: thumbs cover the lower corners,
     * steering: hands are at the helm, look: what they ask of the camera, scene: what the autopilot is doing, waking: the world that wakes up,
     * other: an animal beside }
     */
    update(dt, how) {
      rig.settle(dt);
      // the camera has swum along, so whatever goes on from the last picture stays beside the animal, however fast that is
      camera.position.add(a.subVectors(flight.animal.position, place));
      place.copy(flight.animal.position);
      const isAway = how.mode === 'finale' || isUp;
      if (isAway) rise(dt);
      else if (how.mode === 'title' || how.mode === 'opening') {
        stage.title(how.mode === 'opening');
        mix(dt);
      } else swim(dt, how);
      // nothing is cut off right before the lens, however small you are. Farther away a larger number keeps distant worlds apart from their clouds
      const away = camera.position.distanceTo(flight.animal.position);
      camera.near = clamp(away * 0.045, clamp(rig.size, 0.15, 1), isAway ? 20 : 1);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    /** the heading of the title: along the sunlight, seen from the side */
    titleHeading(out) {
      const sun = a.subVectors(world.sun.position, flight.animal.position);
      return out.setFromAxisAngle(UP, atan2(sun.x, sun.z));
    },
  };
}
