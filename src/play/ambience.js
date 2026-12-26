// What the places around you sound like, which mood the music is in, and what the landmarks do when you come close.
import { clamp, v3 } from '../core/math.js';
import { later, now } from '../core/clock.js';
import { texts } from '../data/texts.js';
import { groundOf } from '../life/homes.js';
import { camera } from '../render/stage.js';

/** landmarks with a voice of their own, by their kind in data/phenomena.js */
const VOICES = { galaxy: 'blackhole', pulsar: 'pulsar' };
/** and worlds, by their kind or by their ground, see world/surfaces/ */
const SOUNDS = { star: 'star', giant: 'wind', ice: 'ice', heart: 'ice' };
const HUMS = 0.24; // radii of a star. From so far away one begins to hear a loop of fire
const HEARD = 0.6; // radii from its edge inward: from there on a nebula is heard in full. Each kind has a hum of its own, see audio/sounds/nebulae.js
const CARRIES = 4.5; // so many of its own heights away a geyser is still heard
const LIFT = 0.8; // how much faster you are once it has thrown you up, see flight.boost
const TREMBLES = 0.5; // and the ground shakes you from so close on, 1 is right at it

export function createAmbience({ world, phenomena, flight, view, audio, hud }) {
  let mood = '';
  let calm = Infinity; // seconds since the mood last changed. A new voyage finds its own at once, or the finale of the last one would play on
  let recordAt = -1e9;
  const side = v3();
  const glow = v3();
  /** -1 left .. 1 right, as the camera sees it */
  const pan = (position) => {
    side.subVectors(position, camera.position).normalize();
    const e = camera.matrixWorld.elements;
    return clamp(side.x * e[0] + side.y * e[1] + side.z * e[2], -1, 1) * 0.8;
  };

  phenomena.on?.((event, { phenomenon, strength = 1 }) => {
    if (event === 'sweep') audio.pulsar(strength);
    else if (event === 'ride') {
      audio.comet(pan(phenomenon.position));
      flight.boost = Math.max(flight.boost, 0.6);
    } else if (event === 'meteors') {
      if (!flight.sea) hud.say(texts.news.meteors, 4); // nobody sees them from down there
    } else if (event === 'record' && now() - recordAt > 90) {
      // the golden record on board really holds the song of a humpback whale
      recordAt = now();
      hud.say(texts.news.record, 7);
      later(1.5, () => audio.voice('humpback', 'song', { seed: 1970, distance: 60, pan: 0, strength: 0.7 }));
    }
  });

  /** 0 to 1: how close a geyser or a volcano is, for the ear */
  const closeTo = ({ place, high }) => clamp(1 - flight.animal.position.distanceTo(place) / (high * CARRIES));
  world.vents?.on((event, vent) => {
    const close = closeTo(vent);
    if (event === 'ride') {
      audio.lift();
      hud.learned('ride');
      view.shake(0.45);
      flight.boost = Math.max(flight.boost, LIFT);
    } else if (close > 0) {
      if (event === 'rumble') audio.rumble(close, pan(vent.place));
      else audio.eruption(vent.kind, close, pan(vent.place));
      if (close > TREMBLES) view.shake((close - TREMBLES) * 0.7);
    }
  });
  /** the roar of whatever blows, of each kind the loudest one */
  function hearVents() {
    const loudest = {};
    for (const vent of world.vents?.list ?? []) {
      const loud = closeTo(vent) * Math.sqrt(vent.power);
      if (loud > (loudest[vent.kind]?.loud ?? 0.03)) loudest[vent.kind] = { loud, place: vent.place };
    }
    for (const [kind, { loud, place }] of Object.entries(loudest)) audio.near(kind, loud, pan(place));
  }

  /** the hum of the closest loop of fire, on the side where its gas is */
  function hearLoops({ loops, radius }, p) {
    const closest = loops?.closest(p, glow);
    if (closest) audio.near('loop', 1 - closest.far / (radius * HUMS), pan(glow));
  }

  return {
    update(dt, mode) {
      const p = flight.animal.position;
      hearVents();
      const { near, altitude } = flight;
      if (near) hearLoops(near, p);
      if (near && altitude < near.radius * 1.4) {
        const close = 1 - altitude / (near.radius * 1.4);
        const voice = SOUNDS[near.kind] ?? SOUNDS[groundOf(near)];
        if (voice) audio.near(voice, close, pan(near.position));
      }
      const landmark = phenomena.nearest?.(p);
      const { kind: sort, gas, radius } = landmark?.phenomenon ?? {};
      const kind = gas ?? VOICES[sort];
      if (kind) {
        const close = gas ? -landmark.distance / (radius * HEARD) : 1 - landmark.distance / (radius * 1.3);
        if (close > 0) audio.near(kind, close, pan(landmark.phenomenon.position));
      }
      calm += dt;
      if (calm < 6) return;
      const wanted =
        mode === 'finale'
          ? 'finale'
          : near && altitude < near.radius * 0.9
            ? 'near'
            : flight.fast > 0.5 && flight.room > 1500
              ? 'travel'
              : 'drift';
      if (wanted === mood) return;
      mood = wanted;
      calm = 0;
      audio.mood(mood);
    },
  };
}
