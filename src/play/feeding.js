// Eating the way each animal really does it, without ever getting in the way of anything else you do.
//
// lunge    Baleen whales. They cannot sing with an open mouth, so the two work hand in hand: singing herds the krill into a ball
//          before the nose, letting go makes the whale lunge and gulp it, then it strains the water out through the baleen while the
//          song fills. Start to sing in the middle of it and the mouth simply closes first.
// filter   Whale sharks and mantas swim through with the mouth open. The song fills all the time.
// snap     Orcas, dolphins and hammerheads catch one after the other. Toothed whales make their sounds in the nose, so they
//          click and eat at the same time, faster and faster as they close in.
// suction  Sperm whales and narwhals pull their prey in with the tongue.
import { FEEDING, SONG } from '../config.js';
import { clamp, damp, max, min, pow, sin, v3 } from '../core/math.js';
import { chance } from '../core/random.js';

export function createFeeding({ krill, effects, audio, onFill }) {
  let stage = 'closed'; // closed, open, straining
  let clock = 0;
  let mouthful = 0; // how much is in the mouth
  let toStrain = 0; // how much of it still has to be strained
  let gathered = 0; // seconds since the last song, while its ball of krill still hangs before the nose
  let wasSinging = false;
  let beat = 0; // time to the next bite
  let buzz = 0;

  const hunter = {
    mouth: v3(),
    forward: v3(),
    right: v3(),
    up: v3(),
    velocity: v3(),
    point: v3(),
    length: 12.6,
    open: 0,
    grab: Infinity,
    sure: false,
    herding: false,
    onEat(hue) {
      mouthful++;
      if (feeding.style !== 'lunge') onFill(SONG.perKrill * feeding.appetite);
      if (chance() < 0.5)
        effects.sparks(1, () => [hunter.mouth.clone(), chance.ball().multiplyScalar(12).add(hunter.velocity), 0.45, colourOf(hue), 0.24]);
      feeding.eaten++;
    },
  };
  const COLOURS = [v3(0.06, 0.7, 1), v3(1, 0.09, 0.32), v3(1, 0.46, 0.09)];
  const colourOf = (hue) => COLOURS[hue < 0.4 ? 0 : hue < 0.74 ? 1 : 2];

  const feeding = {
    hunter,
    style: 'lunge',
    /** small mouths need less for a song */
    appetite: 1,
    eaten: 0,
    /** for the display: closed, open, full, straining */
    mouth: 'closed',
    take(animal) {
      feeding.style = animal.spec.feeding;
      feeding.appetite = { lunge: 1, filter: 1.1, snap: 1.6, suction: 1.8 }[feeding.style];
      hunter.length = animal.length;
      // hunters pick their prey one by one, the others take what flows in
      hunter.sure = feeding.style === 'snap' || feeding.style === 'suction';
      hunter.grab = hunter.sure ? 0 : Infinity;
      stage = 'closed';
      mouthful = toStrain = 0;
      feeding.mouth = 'closed';
    },

    step(dt, { animal, flight, singing }) {
      hunter.mouth.copy(animal.mouth);
      hunter.forward.copy(animal.forward);
      hunter.right.copy(animal.right);
      hunter.up.copy(animal.up);
      hunter.velocity.copy(flight.velocity);
      hunter.point.copy(animal.mouth).addScaledVector(animal.forward, animal.length * 0.62);
      hunter.herding = singing;
      clock += dt;
      if (wasSinging && !singing) gathered = 1.6;
      gathered = max(0, gathered - dt);
      wasSinging = singing;
      feeding[feeding.style](dt, animal, flight, singing);
      // the shader and the krill want to know how far the mouth is really open, which follows a little later
      hunter.open = damp(hunter.open, animal.gape, animal.gape > hunter.open ? 9 : 12, dt);
    },

    lunge(dt, animal, flight, singing) {
      const food = krill.inReach + (gathered > 0 ? krill.herded : 0);
      if (stage === 'closed') {
        animal.gape = 0;
        feeding.mouth = 'closed';
        if (!singing && food >= FEEDING.enough) {
          stage = 'open';
          clock = 0;
          mouthful = 0;
          // the lunge: a burst of speed into the swarm
          flight.boost = max(flight.boost, gathered > 0 ? 0.75 : 0.4);
          gathered = 0;
        }
      }
      if (stage === 'open') {
        animal.gape = singing ? 0 : 1;
        animal.pouch = damp(animal.pouch, clamp(0.25 + mouthful / 46), 3.2, dt);
        feeding.mouth = mouthful > 20 ? 'full' : 'open';
        if (singing || clock > FEEDING.lungeSeconds || (clock > 0.55 && krill.inReach < 2)) {
          stage = 'straining';
          clock = 0;
          toStrain = mouthful;
          if (mouthful > 0) {
            audio.gulp(animal.species);
            audio.strain(animal.species);
          }
        }
      }
      if (stage === 'straining') {
        // lips almost closed: the water runs out through the baleen, the krill stays inside
        animal.gape = singing ? 0 : 0.07 + 0.03 * sin(clock * 5);
        const seconds = FEEDING.strainSeconds * (0.45 + 0.55 * clamp(mouthful / 55));
        const part = min(toStrain, (mouthful * dt) / seconds);
        toStrain -= part;
        if (part > 0) onFill(part * SONG.perKrill * feeding.appetite);
        animal.pouch = damp(animal.pouch, clamp(toStrain / 46) * 0.8, 3, dt);
        feeding.mouth = 'straining';
        if (toStrain > 0 && chance() < dt * 26) mist(animal, flight);
        // it may already lunge again while the last drops are running
        if (toStrain <= 0.01 || (clock > seconds * 0.7 && food >= FEEDING.enough && !singing)) {
          if (toStrain > 0) onFill(toStrain * SONG.perKrill * feeding.appetite);
          toStrain = 0;
          stage = 'closed';
        }
      }
      if (stage === 'closed') animal.pouch = damp(animal.pouch, singing ? 0.16 : 0, 2.6, dt);
    },

    filter(dt, animal) {
      if (krill.inReach > 1) clock = 0;
      const open = clock < 1.3;
      animal.gape = open ? 1 : 0;
      feeding.mouth = open ? (mouthful > 0 ? 'full' : 'open') : 'closed';
      if (!open) mouthful = 0;
      audio.filterRush(open ? clamp(krill.inReach / 12) : 0);
    },

    snap(dt, animal, flight, singing) {
      feeding.bite(dt, animal, { pause: 0.24, hold: 0.16, wide: 1, count: 4, sound: () => audio.snap(animal.species) });
      feeding.approach(dt, animal, singing);
    },
    suction(dt, animal, flight, singing) {
      feeding.bite(dt, animal, { pause: 0.5, hold: 0.3, wide: 0.5, count: 7, sound: () => audio.suck() });
      feeding.approach(dt, animal, singing);
    },
    /** open and shut, again and again, as long as something is there */
    bite(dt, animal, { pause, hold, wide, count, sound }) {
      beat -= dt;
      if (beat <= 0 && krill.inReach > 0) {
        beat = pause * chance.span(0.85, 1.3) + hold;
        mouthful = 0;
        hunter.grab = count;
        sound();
      }
      const open = beat > pause;
      if (!open) hunter.grab = 0;
      animal.gape = open ? wide : 0;
      feeding.mouth = open ? 'open' : mouthful && beat > 0 ? 'full' : 'closed';
    },
    /** toothed whales click faster and faster toward their prey */
    approach(dt, animal, singing) {
      if (animal.spec.voice !== 'nose' || singing) return;
      const swarm = krill.nearest(animal.position, 220);
      if (!swarm) return (buzz = 0.4);
      const far = max(1, swarm.center.distanceTo(animal.position) - swarm.radius);
      if ((buzz -= dt) > 0) return;
      const close = clamp(1 - far / 200);
      buzz = 0.9 - 0.55 * pow(close, 0.6);
      audio.voice(animal.species, close > 0.8 ? 'buzz' : 'click', {
        seed: animal.seed,
        distance: 0,
        pan: 0,
        strength: 0.25 + 0.25 * close,
      });
    },
  };

  const drop = v3();
  function mist(animal, flight) {
    const side = chance() < 0.5 ? 1 : -1;
    effects.sparks(1, () => [
      drop
        .copy(animal.mouth)
        .addScaledVector(animal.right, side * animal.girth * 0.7)
        .addScaledVector(animal.forward, -animal.length * chance.span(0, 0.12))
        .clone(),
      chance
        .ball()
        .multiplyScalar(4)
        .addScaledVector(animal.right, side * 7)
        .addScaledVector(animal.forward, flight.speed * 0.8),
      chance.span(0.5, 1.1),
      v3(0.12, 0.34, 0.42),
      chance.span(0.15, 0.32),
    ]);
  }
  return feeding;
}
