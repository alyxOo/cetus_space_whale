// What a calf is up to. Most of the time it swims beside its mother and changes places. It drinks, plays, tries to eat beside her once it is old enough,
// hurries back when she calls or swims off, hides below her from danger, keeps still while she rests, and lies on her chest when she swims on her back.
import { Vector3 } from 'three';
import { abs, cos, lerp, max } from '../../core/math.js';
import { ABOVE, BELOW } from '../social.js';
import { NOSE } from '../steering.js';
import { SMALLEST_GAP } from './berth.js';
import { ALONE, EATS, WEANED } from './growing.js';

const HIDDEN = { angle: BELOW, along: 0.02, gap: SMALLEST_GAP };
const CRADLE = { angle: ABOVE, along: 0.06, gap: 0.012 };
const NOTICE = 2.2; // seconds that she has to swim on her back before it comes
const CALM = { drink: 3, play: 4 }; // seconds that she has to swim calmly before it does that
const BACK = 0.07; // it is back again when it is this close to its place, in lengths of its mother
const LOST = 4; // seconds that it tries, then it takes the way round her once more
const MEAL = { wide: 0.3, over: 2.5 }; // she eats when her mouth is open this wide, and so many seconds later the meal is over
/** seconds from one bite to the next and how long its mouth is open, how wide, and how far away from her it keeps. New: so soon its first meal is news */
const BITE = { every: 1.7, open: 0.9, wide: 0.8, gap: 0.05, new: 0.02 };

const here = new Vector3();

/**
 * @param {import('./pair.js').Pair} pair
 * @param {ReturnType<typeof import('./berth.js').createBerth>} berth
 * @param {ReturnType<typeof import('./games.js').createGames>} games
 * @param {ReturnType<typeof import('../../core/random.js').createRandom>} random
 * @param {(isFirst: boolean) => void} onBite  it has opened its mouth to eat. isFirst: for the first time in its life
 */
export function createMind(pair, berth, games, random, onBite) {
  const { habits, temper, L } = pair;
  let clock = 0;
  let spot = null; // which of its usual places it has chosen
  let until = 0; // when it stops drinking or hiding
  let moveAt = random.span(...habits.stay) * temper.stay;
  let drinkAt = random.span(...habits.drink.every) * 0.6 * temper.thirst;
  let playAt = random.span(10, 24) * temper.lull;
  let roundAt = 0; // when it looks again for the way back to its place
  let calmFor = 0; // so long the mother has been swimming calmly
  let onBackFor = 0; // and on her back
  let mealUntil = 0; // when her meal is over
  let joins = false; // it tries to eat too
  let hasEaten = pair.age > EATS + BITE.new;
  let biteAt = 0; // when it opens its mouth again
  let shutAt = 0;

  const mind = {
    mode: 'beside',
    /** how far it would like to point its nose up at her */
    get nod() {
      return mind.mode === 'drink' ? habits.drink.tilt : mind.mode === 'beside' ? (spot.tilt ?? 0) : 0;
    },
    /** and how far to open its mouth */
    get gape() {
      if (mind.mode === 'drink') return abs(berth.left) < 0.3 ? 0.22 : 0;
      return clock < shutAt ? BITE.wide : 0;
    },
    settle,
    hurryBack,
    /**
     * One step. danger: something to hide from is near. resting: she rests. prey: a point in the world worth chasing or null. cruise: units a second
     * that count as calm swimming for the mother. behind: how far it still is from its place, in units
     */
    think(now, dt, { danger, resting, prey, cruise, behind }) {
      const { mother } = pair;
      const isSmall = pair.age < ALONE;
      clock = now;
      calmFor = mother.speed < cruise && !danger ? calmFor + dt : 0;
      const upsideDown = cos(mother.turned) < -0.8 && abs(mother.turnedSpeed) < 0.5;
      onBackFor = upsideDown ? onBackFor + dt : 0;
      const isMeal = noticeMeal();
      const { mode } = mind;
      if (danger && isSmall) hide(dt);
      else if (mode === 'play') play();
      else if (mode === 'hurry') comeBack(dt, behind);
      else if (mode === 'hide' || mode === 'drink') finish();
      else if (mode === 'eat') eat();
      else if (isMeal) goTo('eat', besideHerHead());
      else if (onBackFor > NOTICE && isSmall) goTo('cradle', CRADLE);
      else if (mode === 'cradle' || (mode === 'quiet' && !resting)) settle();
      else if (resting) goTo('quiet', withRoom(habits.quiet));
      else if (abs(berth.left) <= 0.3) choose(prey); // otherwise it is still on its way round
    },
  };

  /** the older it is the more water it leaves between them */
  const withRoom = (place) => ({ ...place, gap: place.gap * temper.near + temper.apart });
  function goTo(mode, place) {
    if (mind.mode === mode) return;
    mind.mode = mode;
    berth.goTo(place, 0);
  }
  /** One of its usual places, those its kind likes best most often. The older it is the more often it swims at her side */
  function pickPlace() {
    const { places } = habits;
    const wish = (place) => place.share * (place === places.flank ? temper.flank : 1);
    const all = Object.values(places);
    let k = random() * all.reduce((sum, place) => sum + wish(place), 0);
    return all.find((place) => (k -= wish(place)) <= 0) ?? places.flank;
  }
  function settle() {
    mind.mode = 'beside';
    spot = pickPlace();
    berth.goTo(withRoom(spot));
    moveAt = clock + random.span(...habits.stay) * temper.stay;
  }
  function hurryBack() {
    mind.mode = 'hurry';
    goRound();
  }
  /** from where it is right now round her body to its place. The straight way there could lead through her */
  function goRound() {
    roundAt = clock + LOST;
    if (games.nerve === 0) berth.findFrom(pair.seen(pair.body.position, here));
    berth.goTo(withRoom(spot));
  }

  function hide(dt) {
    goTo('hide', HIDDEN);
    games.nerve = max(0, games.nerve - 2.5 * dt);
    if (games.nerve > 0) games.play(clock);
    until = clock + 4;
  }
  function play() {
    const isOver = games.play(clock) >= 1;
    if (isOver) games.nerve = 0;
    if (isOver || calmFor === 0) hurryBack();
  }
  /** called back in the middle of a game: the way out shrinks to nothing */
  function comeBack(dt, behind) {
    if (games.nerve > 0) {
      games.nerve = max(0, games.nerve - (0.9 + games.nerve * 1.8) * dt);
      games.play(clock);
      if (games.nerve === 0) goRound();
    } else if (behind < BACK * L) {
      settle();
      playAt = clock + lerp(60, 14, habits.play) * random.span(0.7, 1.3) * temper.lull;
    } else if (clock > roundAt) goRound();
  }
  /** it has drunk or hidden long enough. Nobody can drink from a mother that swims fast, or that has rolled over so that her belly is on top */
  function finish() {
    const drinks = mind.mode === 'drink';
    if (clock <= until && !(drinks && (calmFor === 0 || onBackFor > 0))) return;
    if (drinks) drinkAt = clock + random.span(...habits.drink.every) * temper.thirst;
    settle();
  }

  /** Does she eat, and does it want to try too? It makes up its mind once for each meal. The first one is not to be missed */
  function noticeMeal() {
    if (pair.mother.gape > MEAL.wide) {
      if (clock > mealUntil) joins = pair.age > EATS && (!hasEaten || random() < temper.eats);
      mealUntil = clock + MEAL.over;
    }
    return joins && clock < mealUntil;
  }
  /** its mouth beside hers */
  const besideHerHead = () => ({
    angle: habits.places.flank.angle,
    along: NOSE * (0.94 - pair.body.length / L),
    gap: BITE.gap,
  });
  /** there it opens its mouth now and then, and gets a little */
  function eat() {
    if (clock > mealUntil) return settle();
    if (!berth.isThere || clock < biteAt) return;
    biteAt = clock + BITE.every;
    shutAt = clock + BITE.open;
    onBite(!hasEaten);
    hasEaten = true;
  }

  /** it swims beside her and may begin something new */
  function choose(prey) {
    if (clock > drinkAt && calmFor > CALM.drink && onBackFor === 0 && pair.age < WEANED) return drink();
    if (clock > playAt && calmFor > CALM.play) {
      mind.mode = 'play';
      games.notice(prey);
      return games.begin(clock);
    }
    if (clock <= moveAt) return;
    if (!habits.side && random() < 0.6) berth.changeSide();
    settle();
  }
  function drink() {
    const { along, tilt, lasts } = habits.drink;
    mind.mode = 'drink';
    // its mouth, not its middle, has to be at the right place
    berth.goTo({ angle: BELOW + 0.2, along: along - (NOSE * 0.8 * pair.body.length) / L, gap: tilt ? 0.02 : SMALLEST_GAP }, 0);
    until = clock + random.span(...lasts) * temper.sip;
  }
  return mind;
}
