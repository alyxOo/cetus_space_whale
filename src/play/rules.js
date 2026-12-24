// What it all leads to: a song that wakes worlds, places to find, animals to win as friends, and the finale.
import { SONG } from '../config.js';
import { later, now } from '../core/clock.js';
import { damp, max, min, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { SPECIES } from '../data/species.js';
import { texts } from '../data/texts.js';
import { feeling, MANNERS } from '../life/social.js';
import { camera, shared } from '../render/stage.js';
import { effortOf, songFor } from './story.js';
import { isFriend, noteExchange, noteMeeting, notePhenomenon, noteWorld, saveVoyage, state, trust } from './state.js';

const CYAN = v3(0.05, 0.62, 1);
const PINK = v3(1, 0.03, 0.2);
const SUN = v3(1, 0.42, 0.06);
const BLUE = v3(0.1, 0.42, 1);
const a = v3();
const b = v3();

export function createRules({
  world,
  phenomena,
  flight,
  krill,
  feeding,
  effects,
  audio,
  life,
  hud,
  view,
  constellation,
  pointing,
  onWake,
  onFinale,
}) {
  const { news } = texts;
  let hearing = null; // the sleeping world that hears you
  let voice = false; // the song really sounds
  let ringIn = 0;
  let tellIn = 0;
  let toldHungry = 0;
  let saveIn = 20;
  let here = null; // the place you are at
  const greeted = new Map(); // when the name of each place was last shown
  let finaleIn = -1;
  let talkSince = 0;

  const bodyOf = (id) => world.bodies.find((o) => o.id === id);
  const story = world.voyage.main.map(bodyOf).filter(Boolean);
  const done = (body) => (body.sleeps ? body.awake : state.visited.has(body.id));
  const progress = () => story.filter(done).length;
  const canSing = () => SPECIES[state.species].voice !== 'none';

  // ---------- worlds ----------

  function wakeUp(body, quiet = false) {
    body.wake = 1;
    body.awake = true;
    state.awake.add(body.id);
    constellation?.wake(body.id, quiet);
    shared.uLife.value = quiet ? progress() / max(1, story.length) : shared.uLife.value;
    if (quiet) return;
    noteWorld(body, state.voyage);
    state.visited.add(body.id);
    audio.awake(world.bodies.indexOf(body));
    audio.layers(progress(), true);
    a.subVectors(flight.animal.position, body.position).normalize();
    for (let i = 0; i < 3; i++)
      effects.ring(body.position, i ? a : b.set(0, 1, 0), body.radius * (1 + i * 0.1), body.radius * (3.2 + i), 2.8 + i * 0.6, body.air, {
        width: 0.022,
        speed: 0,
        power: 1.4,
      });
    effects.sparks(150, () => {
      const d = chance.ball().normalize();
      return [
        body.position.clone().addScaledVector(d, body.radius * 1.01),
        d.clone().multiplyScalar(body.radius * chance.span(0.12, 0.45)),
        chance.span(2, 5),
        chance.pick([CYAN, PINK, SUN]),
        body.radius * chance.span(0.004, 0.012),
      ];
    });
    view.shake(0.8);
    hud.flash('wake');
    hud.arrive(body.name, news.awake(body.name));
    // who comes here now: those who live here, or else nomads who stop on their way
    const comers = Object.entries(world.voyage.homes ?? {}).filter(([, home]) => [home].flat().includes(body.id));
    const [species, home] = comers.find(([, id]) => id === body.id) ?? comers[0] ?? [];
    const tell = Array.isArray(home) ? news.stop : news.settle;
    if (species) later(5, () => hud.say(tell(plural(species), body.name)));
    life.homecoming(body);
    onWake(body);
    saveVoyage();
    if (progress() === story.length && !state.finished) finaleIn = 9;
  }
  const capital = (word) => word[0].toUpperCase() + word.slice(1);

  /** a name and a line when you come close to a place for the first time on this voyage, or come back after a while */
  function arrivals() {
    const p = flight.animal.position;
    let place = null;
    if (flight.near && flight.altitude < flight.near.radius * 0.85) place = flight.near;
    else place = phenomena?.list.find((o) => o.position.distanceTo(p) < o.radius * 1.15) ?? null;
    if (!place) {
      if (here && here.position.distanceTo(p) > here.radius * 4) here = null;
      return;
    }
    if (place === here) return;
    here = place;
    if (place === course) course = null;
    const again = now() - (greeted.get(place.id) ?? -Infinity) < 150;
    greeted.set(place.id, now());
    if (again) return;
    const isWorld = 'wake' in place;
    const fresh = isWorld ? !state.visited.has(place.id) : notePhenomenon(place.id);
    const fact = chance.pick(place.facts ?? []) ?? '';
    hud.arrive(place.name, place.gloss ?? place.todo ?? '');
    if (isWorld) {
      if (fresh) {
        state.visited.add(place.id);
        if (!place.sleeps) {
          noteWorld(place, state.voyage);
          audio.discover();
          later(6.5, () => hud.say(fact, 7));
          if (progress() === story.length && !state.finished) finaleIn = 14;
          saveVoyage();
        } else if (!place.awake) later(4.5, () => place.awake || hud.say(news.asleep(place.name), 5));
      }
      if (place.sleeps && place.awake && fact) later(6.5, () => hud.say(fact, 7));
    } else {
      if (fresh) audio.discover();
      later(5.5, () => hud.say(fact, 7));
    }
  }

  // ---------- voice ----------

  function song(dt, wanted) {
    const { animal } = flight;
    const { spec } = animal;
    // baleen whales first have to close the mouth

    const ready = wanted && (spec.voice !== 'larynx' || animal.gape < 0.3 || feeding.hunter.open < 0.35);
    if (ready !== voice) {
      voice = ready;
      if (voice) {
        audio.singStart(animal.species, animal.seed);
        hud.learned('sing');
      } else audio.singStop();
    }
    animal.voice = damp(animal.voice, voice ? 1 : 0, voice ? 9 : 4, dt);

    hearing = null;
    let least = Infinity;
    for (const body of world.bodies) {
      if (!body.sleeps || body.awake) continue;
      const height = world.altitude(animal.position, body);
      if (height < body.radius * SONG.earshot + 80 && height < least) {
        least = height;
        hearing = body;
      }
    }
    for (const body of world.bodies) body.hum = damp(body.hum ?? 0, body === hearing ? 1 : 0, 3, dt);

    const strong = voice && hearing && state.song > 0;
    if (strong) {
      if (!hearing.wake) hearing.wakeFrom.subVectors(animal.position, hearing.position).normalize();
      const whole = 100 * effortOf(hearing);
      const spent = min(SONG.spend * dt, state.song, (1 - hearing.wake) * whole + 0.01);
      state.song -= spent;
      hearing.wake = min(1, hearing.wake + spent / whole);
      if (hearing.wake >= 0.999) wakeUp(hearing);
    } else if (voice && hearing && state.song <= 0 && !state.alone && (toldHungry -= dt) <= 0) {
      toldHungry = 14;
      hud.say(news.hungry(hearing.name), 4);
    }
    if (voice) {
      audio.singMove(animal.forward.y, strong ? 1 : 0);
      if ((ringIn -= dt) <= 0) {
        ringIn = 0.28;
        a.copy(animal.forward);
        if (hearing) a.subVectors(hearing.position, animal.mouth).normalize();
        const s = animal.spec.view;
        effects.ring(animal.mouth, a, s, (strong ? 15 : 8) * s, 1.35, strong ? SUN : canSing() ? CYAN : BLUE, {
          width: 0.05,
          speed: flight.speed + (strong ? 105 : 50) * s,
          power: strong ? 1 : 0.7,
        });
      }
      if ((tellIn -= dt) <= 0) {
        tellIn = 1.1;
        life.hear({ from: animal.position, species: animal.species, kind: 'song', strength: 1 });
      }
    }
  }

  function call() {
    const { animal } = flight;
    hud.learned('call');
    const s = animal.spec.view;
    animal.voice = 1;
    audio.voice(animal.species, 'call', { seed: animal.seed, distance: 0, pan: 0, strength: 1 });
    if (animal.spec.voice === 'nose') effects.sonar(animal.mouth, animal.forward, 900);
    else
      for (let i = 0; i < 2; i++)
        later(i * 0.16, () =>
          effects.ring(animal.mouth, animal.forward, s, 26 * s, 1.6, i ? PINK : CYAN, {
            width: 0.05,
            speed: flight.speed + 160 * s,
            power: 0.9,
          }),
        );
    life.hear({ from: animal.position, species: animal.species, kind: 'call', strength: 1 });
  }

  // ---------- animals ----------

  const nameOf = (species) => SPECIES[species].name;
  const plural = (species) => capital(texts.species[species].plural);
  life.on('meet', ({ species }) => {
    if (!noteMeeting(species)) return;
    hud.say(news.met(nameOf(species)), 5);
    if (!isFriend(species)) later(4, () => hud.teach('talk'));
  });
  life.on('answer', ({ animal }) => {
    const { species } = animal;
    noteMeeting(species);
    if (species === state.species || isFriend(species)) return;
    if (now() - talkSince < 2.5) return; // one exchange at a time, however many answer
    talkSince = now();
    hud.learned('talk');
    const step = noteExchange(species);
    hud.say((SPECIES[species].voice === 'none' ? news.felt : news.answer)(nameOf(species)), 3);
    if (step !== 'friend') return;
    later(1.2, () => {
      hud.flash('friend');
      hud.say(news.friend(nameOf(species)), 7);
      audio.friend();
    });
  });
  life.on('join', ({ group }) => hud.say(news.join(plural(group.species)), 4));
  life.on('leave', ({ group }) => hud.say(news.leave(plural(group.species)), 4));

  // ---------- what the display shows ----------

  const projected = v3();
  /** where something stands in the picture: x and y from -1 to 1 */
  function onScreen(position) {
    projected.copy(position).applyMatrix4(camera.matrixWorldInverse);
    const behind = projected.z > -0.5;
    const { x, y } = projected;
    projected.applyMatrix4(camera.projectionMatrix);
    return behind ? { x, y, behind } : { x: projected.x, y: projected.y, behind };
  }
  let targetBody = null;
  let course = null; // a place that was picked in the logbook
  function pickTarget() {
    if (course) return course;
    let least = Infinity;
    let best = null;
    for (const body of story) {
      if (done(body)) continue;
      const d = body.position.distanceTo(flight.animal.position) * (body === targetBody ? 0.8 : 1);
      if (d < least) {
        least = d;
        best = body;
      }
    }
    return (targetBody = best);
  }
  function talkPartner() {
    const { animal } = flight;
    const other = life.nearest(animal.position, 420);
    if (!other || other.species === animal.species || isFriend(other.species)) return null;
    if (!MANNERS[feeling(other.species, animal.species)].answers) return null; // hunters keep silent
    const { x, y, behind } = onScreen(a.copy(other.position).addScaledVector(camera.up, (other.depth ?? other.length * 0.12) * 1.6));
    if (behind || Math.abs(x) > 0.95 || Math.abs(y) > 0.9) return null;
    return { name: nameOf(other.species), distance: other.position.distanceTo(animal.position), trust: trust(other.species), x, y };
  }
  /** the sign in the picture: what your finger has picked, or else the next place of the story */
  function signpost(next) {
    const picked = pointing.goal;
    const target = picked ?? next;
    if (!target) return null;
    const p = flight.animal.position;
    const distance = !picked && 'wake' in target ? world.altitude(p, target) : max(0, target.position.distanceTo(p) - target.radius);
    // no sign is needed for the ground right below you
    if (!picked && distance < target.radius * 0.45) return null;
    const at = onScreen(a.copy(target.position).addScaledVector(camera.up, target.radius * 1.08));
    return { name: target.name, distance, picked: !!picked, ...at };
  }
  function display(dt) {
    const target = pickTarget();
    hud.update(dt, {
      speed: flight.speed,
      song: state.song,
      songNeeded: songFor(hearing ?? target ?? {}),
      mouth: feeding.mouth,
      singing: voice,
      companions: companions(),
      target: state.alone ? null : signpost(target), // the film runs without signs
      talk: state.alone ? null : talkPartner(),
      hearing: hearing ? { name: hearing.name, wake: hearing.wake } : null,
      progress: { done: progress(), total: story.length },
      position: flight.animal.position,
      forward: flight.animal.forward,
    });
  }
  let company = [];
  let companyIn = 0;
  function companions() {
    if (companyIn-- <= 0) {
      companyIn = 20;
      company = life
        .with()
        .filter((o) => o !== life.calf)
        .map((o) => ({ name: nameOf(o.species), species: o.species }));
      if (life.calf) company.unshift({ name: texts.hud.calf, species: life.calf.species });
    }
    return company;
  }

  /** what a newcomer should try next */
  function lessons() {
    if (state.alone) return;
    if (state.seconds > 1) hud.teach('steer');
    if (state.seconds > 9) hud.teach('fast');
    if (state.song < 40 && krill.nearest(flight.animal.position, 700)) hud.teach('feed');
    if (hearing && state.song > 30) hud.teach('sing');
    if (state.seconds > 45) hud.teach('call');
    if (state.seconds > 70) hud.teach('roll');
    if (state.seconds > 110) hud.teach('autopilot');
  }

  return {
    wakeUp,
    call,
    done,
    progress,
    story,
    get hearing() {
      return hearing;
    },
    /** where the marker points */
    get target() {
      return targetBody ?? pickTarget();
    },
    get voice() {
      return voice;
    },
    fill(percent) {
      const before = state.song;
      state.song = min(100, state.song + percent);
      state.krill = feeding.eaten;
      if (before < 100 && state.song >= 100) hud.flash('krill');
      hud.learned('feed');
      const { uPulse } = flight.animal.uniforms;
      if (uPulse && uPulse.value > 0.45) uPulse.value = 0; // light runs along the body
    },
    silence() {
      if (voice) audio.singStop();
      voice = false;
    },
    step(dt, wanted) {
      state.seconds += dt;
      song(dt, wanted);
      arrivals();
      lessons();
      shared.uLife.value = damp(shared.uLife.value, progress() / max(1, story.length), 0.6, dt);
      if ((saveIn -= dt) < 0) {
        saveIn = 20;
        saveVoyage();
      }
      if (finaleIn > 0 && (finaleIn -= dt) <= 0) {
        finaleIn = -1;
        state.finished = true;
        saveVoyage();
        onFinale();
      }
    },
    display,
    setCourse(place) {
      course = place;
    },
    /** worlds that were awake when you left */
    restore() {
      for (const id of state.awake) {
        const body = bodyOf(id);
        if (body) wakeUp(body, true);
      }
      if (state.finished) constellation?.finale(Infinity);
      feeding.eaten = state.krill;
      audio.layers(progress(), true);
    },
  };
}
