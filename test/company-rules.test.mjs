// When those who swim with you help you, when not and when it is over, and what is said about it, see play/company.js. The whole game is played here. What each help is
// worth stands in company.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALONE, ASKED, FAMILY_RESTS, HELPS, STAYS_LONGER } from '../src/data/helps.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { begin } from '../src/life/groups.js';
import { feeling, MANNERS } from '../src/life/social.js';
import { advanceClock } from '../src/core/clock.js';
import { createPlans } from '../src/play/autopilot/plans.js';
import { whatItDoes } from '../src/play/menus/animals.js';
import { watchCompany } from '../src/play/rules/company.js';
import { askFor, bring, call, game, graze, hands, helpOf, join, logbook, run, start, state, yousOf } from './beside.mjs';
import { events, hud, menus } from './whole.mjs';

/* ---------- when it begins and ends ---------- */

/** You eat all the time and are never full. Returns when they began and ended within so many seconds, and calls each() after every step */
function watch(species, seconds, each = (state) => {}) {
  const turns = [];
  let was = helpOf(species);
  let t = 0;
  run(seconds, () => {
    graze();
    t += 1 / 30;
    state.song = Math.min(state.song, 50);
    const now = helpOf(species);
    if ((now === 'on') !== (was === 'on')) turns.push({ isOn: now === 'on', at: t });
    was = now;
    each(now);
  });
  return turns;
}
/** seconds from the end of one of their helps to the beginning of the next */
const restsIn = (turns) => turns.flatMap(({ isOn, at }, i) => (isOn && i ? [at - turns[i - 1].at] : []));

test('they do it by themselves as soon as it is of use and they have rested, and your call brings them to it a little earlier', async () => {
  for (const [species, you] of [
    ['dolphin', 'humpback'],
    ['orca', 'orca'],
    ['whaleshark', 'dolphin'],
    ['manta', 'whaleshark'],
  ]) {
    const { rests } = HELPS[species];
    await start(you);
    join(species);
    const alone = restsIn(watch(species, 110));
    assert.ok(alone.length >= 1, `${species}: ${alone.length + 1} times in 110 seconds, and nobody has called`);
    // when all of it was eaten before they were there they try again sooner
    assert.ok(
      Math.max(...alone) > rests - 0.5 && Math.min(...alone) > 0.25 * rests,
      `${species} rest for ${alone.map((n) => n.toFixed(0))} seconds`,
    );
    // a call right after it does nothing
    run(90, () => (graze(), (state.song = Math.min(state.song, 50)), helpOf(species) === 'on'));
    assert.equal(helpOf(species), 'on', species);
    run(HELPS[species].lasts + 2, () => helpOf(species) !== 'on');
    call();
    run(0.1);
    assert.equal(helpOf(species), 'rests', species);
    /** @type {number[]} */
    let asked;
    do {
      // another one of its kind may hear you as well, and take its place
      await start(you);
      join(species);
      asked = restsIn(watch(species, 80, (now) => now === 'ready' && call()));
    } while (helpOf(species) === null || !asked.length);
    assert.ok(
      Math.min(...asked) < 0.9 * rests && Math.min(...asked) > ASKED * rests - 0.5,
      `${species}, called: ${asked.map((n) => n.toFixed(0))}`,
    );
  }
});

test('nobody brings you food while your song is full, or while you sing', async () => {
  await start('humpback');
  join('dolphin');
  for (const [song, sing] of [
    [100, false],
    [40, true],
  ]) {
    hands.sing = sing;
    run(50, () => (graze(), (state.song = song), helpOf('dolphin') === 'on'));
    assert.notEqual(helpOf('dolphin'), 'on', `a song of ${song}%${sing ? ', and you sing' : ''}`);
  }
  hands.sing = false;
  assert.ok(watch('dolphin', 30).length, 'and then they do');
});

test('your own young that are grown help as well, but rest longer. Those who say goodbye do not help any more', async () => {
  await start('orca');
  const family = join('orca', { until: Infinity, kin: true });
  const rested = restsIn(watch('orca', 2 * HELPS.orca.rests * FAMILY_RESTS));
  assert.ok(rested.length && rested[0] > HELPS.orca.rests * FAMILY_RESTS - 0.5, `${rested.map((n) => n.toFixed(0))} seconds`);
  assert.equal(family.until, Infinity);
  family.until = 1e6; // they set out on their own
  run(1);
  assert.equal(helpOf('orca'), null);
});

test('whoever has helped you stays a little longer, but not for ever, and then says goodbye', async () => {
  await start('dolphin');
  const until = 1e5;
  const group = join('spermwhale', { until });
  const { each, most } = STAYS_LONGER;
  const longer = [];
  for (let i = 0; i < 6; i++) {
    assert.ok(askFor('spermwhale', 120));
    run(HELPS.spermwhale.lasts + 1);
    longer.push(group.until - until);
  }
  assert.deepEqual(
    longer,
    [1, 2, 3, 4, 5, 6].map((n) => Math.min(n * each, most)),
  );
  // the time is up
  events.length = 0;
  group.until = 0;
  run(30, () => group.mood === 'leave'); // unless they still guard you from somebody
  run(1);
  assert.equal(group.mood, 'leave');
  assert.equal(helpOf('spermwhale'), null);
  assert.deepEqual(game.parts.company.now, ALONE);
  assert.ok(
    events.some(([what, text]) => what === 'say' && / own way$/.test(text)),
    'they say goodbye as ever',
  );
});

test('whoever works for you does not get lost when you dash off, neither to the next world nor through the middle of them', async () => {
  for (const species of ['dolphin', 'manta', 'whaleshark']) {
    await start('humpback');
    run(20, () => (graze(), game.parts.feeding.eaten > 20));
    join(species);
    assert.ok(askFor(species, 140), `${species} at work`);
    // others of their kind may have been with you before
    const group = game.parts.life.groups.find((g) => g.species === species && g.task);
    const from = game.player.position.clone();
    run(0.5);
    Object.assign(hands, { fast: true, steer: { x: 0, y: 0.6 } });
    run(4);
    hands.steer = { x: 0, y: 0 };
    run(20);
    assert.ok(game.player.position.distanceTo(from) > 1000, 'you are far out');
    assert.equal(group.mood, 'follow', species);
    assert.equal(group.task, null);
    const far = group.centre.distanceTo(game.player.position);
    assert.ok(far < 300, `${species} are at your side again, ${far.toFixed(0)} units away`);
  }
});

/** somebody is at work, and then this happens. Nothing of the help may be left */
async function breakOff(species, you, happens) {
  const isOut = species === 'hammerhead' || species === 'bluewhale';
  await start(you, { isOut });
  if (species === 'manta') run(40, () => (graze(), game.parts.feeding.eaten > 20)); // or there is nothing to bring back
  const group = join(species);
  if (!isOut) askFor(species);
  else {
    call();
    run(1);
  }
  assert.equal(helpOf(species), 'on', species);
  const { company, life } = game.parts;
  await happens(group);
  const after = game.parts.company;
  assert.equal(after.stateOf(species), null, species);
  assert.deepEqual(after.now, ALONE, species);
  assert.deepEqual(company.now, ALONE, species);
  assert.equal(after.sign, null, species);
  assert.ok(
    life.groups.every(({ task, leads }) => !task && !leads),
    species,
  );
}
test('nothing of it goes on when they leave, when you do, when you start over, become another animal or have come to the end', async () => {
  const ways = {
    leaving: (group) => (begin(group, 'leave'), run(14)), // the last sign to what they have found goes out by itself
    title: () => game.leave(),
    again: () => game.start({ fresh: true }),
    other: () => game.swimAs('manta'),
    finale: () => (game.finale(), run(0.5)),
  };
  const kinds = SPECIES_IDS.filter((id) => id !== 'narwhal');
  for (const [i, species] of kinds.entries()) {
    const all = Object.values(ways);
    for (const happens of [all[i % 5], all[(i + 2) % 5]]) await breakOff(species, yousOf(species).at(-1), happens);
  }
});

test('in a pause it stands still, and goes on afterwards', async () => {
  await start('humpback');
  join('spermwhale');
  call();
  run(3);
  const { company } = game.parts;
  assert.equal(helpOf('spermwhale'), 'on');
  const { sign } = company;
  game.pause(true);
  run(40);
  assert.equal(helpOf('spermwhale'), 'on');
  assert.equal(company.sign, sign);
  game.pause(false);
  run(HELPS.spermwhale.lasts - 5);
  assert.equal(helpOf('spermwhale'), 'on');
  run(4);
  assert.equal(helpOf('spermwhale'), 'rests');
});

/* ---------- words ---------- */

test('each of the nine has one help, two or three words for the display, and a line that is true for whoever you are', () => {
  assert.deepEqual(Object.keys(HELPS).sort(), [...SPECIES_IDS].sort());
  const seen = new Set();
  for (const species of SPECIES_IDS) {
    const words = texts.helps.words(species);
    assert.match(words, /^[a-z]+( [a-z]+){1,2}$/);
    assert.ok(words.length <= 15, `${words} is too long for a phone`);
    seen.add(words);
    for (const isAlone of [true, false]) {
      const line = texts.helps.line(species, isAlone);
      assert.match(line, isAlone ? /^It [a-z]/ : /^They [a-z]/);
      assert.ok(line.length <= 72 && !/[;–—.]/.test(line), line);
    }
    for (const you of SPECIES_IDS) {
      const line = whatItDoes(species, you);
      assert.ok(!/[;–—]/.test(line) && line.endsWith('.'), line);
      if (MANNERS[feeling(species, you)].joins) assert.match(line, /^At your side it /);
      else assert.match(line, /^It never swims beside an? [a-z ]+\. If you are one of its own kind it /, `${species}, ${you}`);
    }
  }
  assert.equal(seen.size, 9, 'no two of them say the same');
  assert.equal(
    whatItDoes('orca', 'humpback'),
    'It never swims beside a humpback whale. If you are one of its own kind it strikes your food with its tail, and it cannot flee any more.',
  );
});

test('when somebody joins you the news says what they do for you, three times for each kind, and the display says it all the time', async () => {
  localStorage.removeItem('cetus2-helps');
  await start('humpback');
  /** calls a group that swims by until it comes along */
  function befriend(species) {
    const group = bring(species, 'travel');
    run(1);
    events.length = 0;
    for (let i = 0; i < 12 && group.mood !== 'follow'; i++) {
      call();
      run(5, () => group.mood === 'follow');
    }
    assert.equal(group.mood, 'follow', `${species} comes along`);
    run(1);
    const said = events.filter(([what]) => what === 'say').map(([, text]) => text);
    const { help, species: shown } = hud.last.companions.find((one) => one.species === species);
    assert.equal(shown, species);
    assert.equal(help.words, texts.helps.words(species));
    assert.ok(['on', 'ready', 'rests'].includes(help.state));
    begin(group, 'travel');
    run(1);
    return said;
  }
  const line = /^(It|They) drives? your food together/;
  const told = [];
  for (let i = 0; i < 5; i++) told.push(befriend('dolphin').some((text) => line.test(text)));
  assert.deepEqual(told, [true, true, true, false, false]);
});

/** the news of those who swim with you, without the game around it. tell(event, detail): something has happened, wait(seconds): the clock goes on */
function newsroom() {
  localStorage.removeItem('cetus2-helps');
  const handlers = {};
  const on = (event, handle) => (handlers[event] = handle);
  const said = [];
  const display = { isTelling: false, say: (text) => said.push(text) };
  const world = { bodies: [{ sleeps: true, awake: false }] };
  const news = watchCompany(/** @type {any} */ ({ world, life: { on }, company: { on, canHelp: () => true }, hud: display }));
  const wait = (seconds) => {
    for (let t = 0; t < seconds; t += 0.5) {
      advanceClock(0.5);
      news.step();
    }
  };
  const tell = (event, species, more) => handlers[event]({ species, group: { species, members: [{}, {}], kin: false }, ...more });
  return { said, display, tell, wait };
}

test('you are told when others have done something that you can use now: the first times, and then only after a long while', () => {
  const { said, display, tell, wait } = newsroom();
  const drive = () => (tell('help', 'dolphin', { food: 'sardines' }), wait(30));
  for (let i = 0; i < 6; i++) drive();
  assert.deepEqual(said, Array(2).fill('The dolphins have driven the sardines together. Swim right through'));
  wait(900);
  for (let i = 0; i < 3; i++) drive();
  assert.equal(said.length, 3);
  // never while something else is on the screen, and not when its moment is over
  said.length = 0;
  display.isTelling = true;
  tell('help', 'orca', { food: 'herring' });
  wait(2);
  assert.deepEqual(said, []);
  display.isTelling = false;
  wait(1);
  assert.deepEqual(said, ['The orcas have stunned the herring. Now they cannot flee']);
  display.isTelling = true;
  tell('help', 'orca', { food: 'herring' });
  wait(10);
  display.isTelling = false;
  wait(10);
  assert.equal(said.length, 1, 'it comes too late');
  // the autopilot makes use of it by itself
  state.auto = true;
  drive();
  tell('help', 'manta', { food: 'krill' });
  wait(5);
  state.auto = false;
  assert.equal(said.length, 1);
});

test('every kind has words for the moment, for one of them and for more, and they say what you can do', () => {
  const about = {
    dolphin: [{ food: 'krill' }],
    orca: [{ food: 'salmon' }],
    humpback: [
      { world: 'Tau Ceti', withYou: true },
      { world: 'Tau Ceti', withYou: false },
      { world: null, withYou: true },
      { world: null, withYou: false },
    ],
    spermwhale: [{ food: 'herring' }, { vent: 'geyser' }, { vent: 'whirl' }, { isGas: true }, { isGas: false }],
    narwhal: [true, false].flatMap((isHole) => [true, false].map((isBelow) => ({ isHole, isBelow }))),
    whaleshark: [{ food: 'plankton' }],
    hammerhead: [{}],
    manta: [{ food: 'plankton' }],
  };
  for (const [species, all] of Object.entries(about))
    for (const more of all)
      for (const isAlone of [true, false]) {
        const line = texts.helps.now(species, isAlone, more);
        assert.match(line, /^The [a-z ]+ (has|have|is|are|sings?|takes?) /, line);
        assert.ok(line.length <= 80 && !/[;–—]|undefined|null|\.$/.test(line), line);
      }
  assert.equal(texts.helps.now('bluewhale', true, {}), null, 'whatever has answered is news of its own');
});

/* ---------- the autopilot ---------- */

test('the autopilot calls when somebody can help it, and goes on with what it does', async () => {
  await start('humpback');
  state.song = 20;
  game.setAuto(true);
  join('dolphin');
  let isOn = false;
  const seconds = run(60, () => (isOn ||= helpOf('dolphin') === 'on'));
  assert.ok(isOn, `not in ${seconds.toFixed(0)} seconds`);
  run(30);
  assert.ok(state.alone && game.parts.feeding.eaten > 0, 'it eats on');
  game.setAuto(false);
});

test('it rather gets to know those whose help it needs, and calls a friend close by to come along, but not for ever', () => {
  const { flight, world, phenomena } = game.parts;
  const { position, forward } = game.player;
  /** a group so many units ahead */
  const ahead = (species, far) => ({
    species,
    near: true,
    mood: 'travel',
    members: [{ body: { position: position.clone().addScaledVector(forward, far) } }],
  });
  const groups = [ahead('manta', 400), ahead('whaleshark', 600)];
  let needed = '';
  const company = { isWanted: (species) => species === needed, stateOf: () => null, chorus: 1, isReady: false };
  const plansNow = () => createPlans({ world, phenomena, life: { groups }, flight, company });
  logbook.animals = {};
  state.species = 'humpback';
  assert.equal(plansNow().stranger().group.species, 'manta', 'usually the one that is closer');
  needed = 'whaleshark';
  const plans = plansNow();
  assert.equal(plans.stranger().group.species, 'whaleshark');
  assert.equal(plans.invite(3), false, 'it does not trust you yet');
  logbook.animals = { whaleshark: 9, manta: 9 };
  assert.deepEqual(
    [1, 2, 3, 4].map(() => plans.invite(3)),
    [true, true, true, false],
  );
  groups.unshift(ahead('whaleshark', 300));
  assert.equal(plans.invite(3), true, 'somebody else of its kind');
  company.stateOf = () => 'rests';
  assert.equal(plans.invite(3), false, 'one is with you already');
});

/* ---------- what it costs ---------- */

test('all of it together takes next to no time', async () => {
  await start('humpback');
  for (const species of SPECIES_IDS.filter((id) => id !== 'orca' && id !== 'humpback')) join(species);
  run(2);
  call();
  run(2);
  const { company, rules } = game.parts;
  const began = performance.now();
  for (let i = 0; i < 3000; i++) company.step(1 / 6000, rules.news);
  const each = (performance.now() - began) / 3000;
  assert.ok(each < 0.25, `${each.toFixed(3)} ms a picture`);
  game.leave();
  assert.equal(menus.open, 'title');
});
