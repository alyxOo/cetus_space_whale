// What a calf is up to. Most of the time it swims beside its mother and changes places. It drinks, plays, hurries back when she calls or swims off,
// hides below her from danger, keeps still while she rests, and lies on her chest when she swims on her back.
import { abs, cos, lerp, max } from '../../core/math.js';
import { ABOVE, BELOW } from '../social.js';
import { NOSE } from '../steering.js';
import { SMALLEST_GAP } from './berth.js';

const HIDDEN = { angle: BELOW, along: 0.02, gap: SMALLEST_GAP };
const CRADLE = { angle: ABOVE, along: 0.06, gap: 0.012 };
const NOTICE = 2.2; // seconds that she has to swim on her back before it comes
const CALM = { drink: 3, play: 4 }; // seconds that she has to swim calmly before it does that

/**
 * @param {import('./pair.js').Pair} pair
 * @param {ReturnType<typeof import('./berth.js').createBerth>} berth
 * @param {ReturnType<typeof import('./games.js').createGames>} games
 */
export function createMind(pair, berth, games, random) {
  const { habits, L } = pair;
  let clock = 0;
  let spot = null; // which of its usual places it has chosen
  let until = 0; // when it stops drinking or hiding
  let moveAt = random.span(...habits.stay);
  let drinkAt = random.span(...habits.drink.every) * 0.6;
  let playAt = random.span(10, 24);
  let calmFor = 0; // so long the mother has been swimming calmly
  let onBackFor = 0; // and on her back

  const mind = {
    mode: 'beside',
    /** how far it would like to point its nose up at her */
    get nod() {
      return mind.mode === 'drink' ? habits.drink.tilt : mind.mode === 'beside' ? (spot.tilt ?? 0) : 0;
    },
    settle,
    hurryBack,
    /**
     * One step. danger: something to hide from is near. resting: she rests. prey: a point in the world worth chasing or null. cruise: units a second
     * that count as calm swimming for the mother. gap: free water between the two
     */
    think(now, dt, { danger, resting, prey, cruise, gap }) {
      const { mother } = pair;
      clock = now;
      calmFor = mother.speed < cruise ? calmFor + dt : 0;
      const upsideDown = cos(mother.turned) < -0.8 && abs(mother.turnedSpeed) < 0.5;
      onBackFor = upsideDown ? onBackFor + dt : 0;
      const { mode } = mind;
      if (danger) hide(dt);
      else if (mode === 'play') play();
      else if (mode === 'hurry') comeBack(dt, gap);
      else if (mode === 'hide' || mode === 'drink') finish();
      else if (onBackFor > NOTICE) goTo('cradle', CRADLE);
      else if (mode === 'cradle' || (mode === 'quiet' && !resting)) settle();
      else if (resting) goTo('quiet', habits.quiet);
      else if (abs(berth.left) <= 0.3) choose(prey); // otherwise it is still on its way round
    },
  };

  function goTo(mode, place) {
    if (mind.mode === mode) return;
    mind.mode = mode;
    berth.goTo(place, 0);
  }
  /** to one of its usual places, those its kind likes best most often */
  function settle() {
    mind.mode = 'beside';
    let k = random();
    for (const place of Object.values(habits.places)) {
      spot = place;
      k -= place.share;
      if (k <= 0) break;
    }
    berth.goTo(spot);
    moveAt = clock + random.span(...habits.stay);
  }
  function hurryBack() {
    mind.mode = 'hurry';
    berth.goTo(spot);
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
  function comeBack(dt, gap) {
    if (games.nerve > 0) {
      games.nerve = max(0, games.nerve - (0.9 + games.nerve * 1.8) * dt);
      games.play(clock);
    } else if (gap < (spot.gap + 0.07) * L) {
      settle();
      playAt = clock + lerp(60, 14, habits.play) * random.span(0.7, 1.3);
    }
  }
  /** it has drunk or hidden long enough. Nobody can drink from a mother that swims fast */
  function finish() {
    const drinks = mind.mode === 'drink';
    if (clock <= until && !(drinks && calmFor === 0)) return;
    if (drinks) drinkAt = clock + random.span(...habits.drink.every);
    settle();
  }

  /** it swims beside her and may begin something new */
  function choose(prey) {
    if (clock > drinkAt && calmFor > CALM.drink) return drink();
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
    until = clock + random.span(...lasts);
  }
  return mind;
}
