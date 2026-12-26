// What the animals that swim with you do for you, each kind what it is good at in the sea. Here it is decided who can help right now, that they do it by themselves
// as soon as it is of use and they have rested, and that your call brings them to it a little earlier. How each of them does it stands in company/, the numbers in
// data/helps.js, what they swim for it in life/groups/tasks.js. In between they eat as you do, see company/eating.js.
import { max, min } from '../core/math.js';
import { chance } from '../core/random.js';
import { ALONE, ASKED, FAMILY_RESTS, HELPS, STAYS_LONGER } from '../data/helps.js';
import { createCalling } from './company/calling.js';
import { createClicking } from './company/clicking.js';
import { createCurrents } from './company/currents.js';
import { createEating } from './company/eating.js';
import { createGathering } from './company/gathering.js';
import { createHerding } from './company/herding.js';
import { createIceHelp } from './company/ice.js';
import { createSinging } from './company/singing.js';
import { createStunning } from './company/stunning.js';
import { createTools } from './company/tools.js';
import { createWhirling } from './company/whirling.js';
import { state } from './state.js';

/** @typedef {ReturnType<typeof createCompany>} Company */
/** @typedef {import('../life/groups/group.js').Group} Group */

const HUNGRY = 60; // percent of a song. With less food is what counts
const FULL = 96; // and with more than that nobody has to bring you any
const isHungry = () => state.song < HUNGRY;
/** whoever brings you food does it while there is room for it in your song, and not while you sing it */
const FEEDS = ['dolphin', 'orca', 'whaleshark', 'manta'];
/** When each kind would be of use, for whoever has to decide whom to call @type {Record<string, (now: { world: any, flight: any }) => boolean>} */
const WANTED = {
  dolphin: isHungry,
  orca: isHungry,
  whaleshark: isHungry,
  manta: isHungry,
  humpback: ({ flight: { near } }) => !!near?.sleeps && !near.awake,
  bluewhale: ({ world }) => world.bodies.some(({ id }) => !state.visited.has(id) && !state.heard.has(id)),
  spermwhale: ({ flight: { near } }) => near?.wake >= 1 && near.deep > 0,
  narwhal: ({ flight: { near } }) => !!near?.ice && near.wake >= 1,
  hammerhead: ({ flight: { room } }) => room > 1200,
};
const LOOKS = 0.25; // seconds from one look who is with you, and what there is to do for them, to the next
const BESIDE = 260; // units. Whoever is farther away still has to get to your side, and can do nothing for you
const IN_VAIN = 0.3; // the share of their rest, when what they went for was gone before they were there
const FIRST = [3, 7]; // seconds after they have joined you until they may do it for the first time
const SOON = 12; // seconds before that, when nobody goes off to eat any more

/**
 * One kind of animal that swims with you, as long as it does. Each act notes more in here
 * @typedef {object} Helper
 * @property {string} species
 * @property {Group} group
 * @property {boolean} isFamily  your own young that are grown. They rest longer
 * @property {any} use  what there is to do for them right now, or null
 * @property {boolean} isOn  they are at it
 * @property {boolean} isUsed  and you have something of it
 * @property {boolean} hasCome  something has come of it, whether you use it or not
 * @property {any} news  what comes of it from this moment on, for whoever tells you about it. Read once
 * @property {number} left  seconds until it is over
 * @property {number} nextIn  seconds until they do it by themselves
 * @property {number} askIn  seconds until your call can ask for it
 * @property {number} longer  so many seconds they stay with you on top of their time
 */

/** wakes: ribbons of light for those who are at work, count: how many there are */
export function createCompany({ world, phenomena, flight, swarms, feeding, life, effects, audio, wakes, count }) {
  /** @type {import('../data/helps.js').Now} */
  const now = { ...ALONE };
  const handlers = {};
  const tell = (event, detail) => handlers[event]?.forEach((handle) => handle(detail));
  const tools = createTools({ world, phenomena, flight, swarms, feeding, life, effects, audio, wakes, count });
  /**
   * Who does what. use(about): what there is to do for them, or null. isTime(about): it is of use to you, so they begin by themselves. isAtOnce(about): so much that
   * they do not rest before it. begin, step and end carry it out, step() returns false when it is over. always(now): what they do for you also in between, again():
   * when you call in the middle of it, isPossible(): there is something in this sky that they could ever do it for
   */
  const acts = {
    dolphin: createHerding(tools, HELPS.dolphin),
    orca: createStunning(tools, HELPS.orca),
    humpback: createSinging(tools, HELPS.humpback),
    bluewhale: createCalling(tools, tell),
    spermwhale: createClicking(tools, HELPS.spermwhale),
    narwhal: createIceHelp(tools, HELPS.narwhal),
    whaleshark: createGathering(tools, HELPS.whaleshark),
    hammerhead: createCurrents(tools, HELPS.hammerhead),
    manta: createWhirling(tools, HELPS.manta),
  };
  const eating = createEating(tools);
  /** @type {Map<string, Helper>} */
  const helpers = new Map();
  let beside = []; // all groups that swim with you, also those who are the second of their kind
  let lookIn = 0;
  /** what the rules know: the sleeping world that hears you, whether you sing, and give(percent), which wakes it a little */
  let about = { hearing: null, singing: false, give: (percent) => {} };

  /** they are at your side and have nothing else to do */
  const isFree = ({ group, isOn }) => isOn || (!group.task && group.centre.distanceTo(flight.animal.position) < BESIDE);
  const restOf = ({ species, isFamily }) => HELPS[species].rests * (isFamily ? FAMILY_RESTS : 1);
  function begin(helper, isAsked) {
    const { group, species, use } = helper;
    Object.assign(helper, { isOn: true, isUsed: false, hasCome: false, news: null, left: HELPS[species].lasts });
    tools.follow(group);
    acts[species].begin(helper, use, isAsked);
  }
  function stop(helper) {
    const { species, group, isFamily, isUsed, hasCome, longer } = helper;
    const rests = restOf(helper) * (isUsed || hasCome ? 1 : IN_VAIN);
    Object.assign(helper, { isOn: false, use: null, nextIn: rests, askIn: rests * ASKED });
    acts[species].end(helper);
    tools.letGo(group);
    if (!isUsed || isFamily) return;
    // whoever is of use to you likes to stay
    const more = min(STAYS_LONGER.each, STAYS_LONGER.most - longer);
    helper.longer += more;
    group.until += more;
  }
  /** Who is with you? Of each kind one group counts, and wild ones first */
  function lookAround() {
    const groups = (beside = life.helpers().sort((a, b) => Number(!!a.kin) - Number(!!b.kin)));
    for (const [species, helper] of helpers)
      if (!groups.includes(helper.group)) {
        if (helper.isOn) stop(helper);
        helpers.delete(species);
      }
    for (const group of groups) {
      const { species } = group;
      const known = helpers.get(species);
      if (known && (known.group === group || !known.isFamily || group.kin)) continue;
      if (known?.isOn) stop(known);
      const none = { use: null, isOn: false, isUsed: false, hasCome: false, news: null, left: 0, longer: 0, askIn: 0 };
      helpers.set(species, { species, group, isFamily: !!group.kin, nextIn: chance.span(...FIRST), ...none });
    }
    for (const helper of helpers.values()) if (!helper.isOn) helper.use = useOf(helper);
  }
  const useOf = (helper) => (isFree(helper) ? acts[helper.species].use(about) : null);
  /** a call of yours would bring them to it */
  const isReady = (helper) => !!helper.use && helper.askIn <= 0 && isFree(helper);
  /** is it time for them to begin by themselves? */
  function isTime({ species, nextIn }) {
    const { isTime: isOfUse, isAtOnce } = acts[species];
    if (isAtOnce?.(about)) return true;
    if (nextIn > 0 || (FEEDS.includes(species) && (about.singing || state.song > FULL))) return false;
    return isOfUse?.(about) ?? true;
  }
  function run(helper, dt) {
    const { species, group } = helper;
    const act = acts[species];
    act.always?.(now);
    if (helper.isOn) {
      helper.left -= dt;
      const goesOn = group.mood === 'follow' && act.step(dt, helper, now, about) && helper.left > 0;
      if (helper.news) {
        tell('help', { species, group, ...helper.news });
        Object.assign(helper, { news: null, hasCome: true });
      }
      if (!goesOn) stop(helper);
      return;
    }
    helper.nextIn -= dt;
    helper.askIn = max(0, helper.askIn - dt);
    if (act.isAtOnce?.(about)) eating.recall(group);
    if (helper.use && isTime(helper)) begin(helper, false);
  }
  /** they are at it, or will be in a moment */
  const isBusy = (group) =>
    [...helpers.values()].some((one) => one.group === group && (one.isOn || (!!one.use && one.nextIn > 0 && one.nextIn < SOON)));

  return {
    now,
    /**
     * on(event, handler): answer(place), when somewhere far out something has answered a blue whale. help({ species, group, ...more }), when others have done
     * something that you can use from this moment on. more: what the act says about it
     */
    on: (event, handler) => void (handlers[event] ??= []).push(handler),
    /** What those of a kind who swim with you are up to: 'on' while they help, 'ready' when a call of yours would bring them to it, 'rests' for a while after it or when
     * there is nothing to do. Null if nobody of them is with you @param {string} species */
    stateOf(species) {
      const helper = helpers.get(species);
      if (!helper) return null;
      if (helper.isOn) return 'on';
      return isReady(helper) ? 'ready' : 'rests';
    },
    /** Is there anything in this sky that this kind could ever do for you? Narwhals find no holes where there is no ice @param {string} species */
    canHelp: (species) => acts[species].isPossible?.() ?? true,
    /** Somebody who is of use right now would help earlier if you called */
    get isReady() {
      return [...helpers.values()].some((helper) => !helper.isOn && isReady(helper) && WANTED[helper.species]({ world, flight }));
    },
    /** how much faster a world would wake, with as much less of your song, because others would sing along */
    get chorus() {
      return helpers.has('humpback') ? (HELPS.humpback.chorus ?? 1) : 1;
    },
    /** Would this kind be of use right now? For the autopilot, which knows best what it is up to @param {string} species */
    isWanted: (species) => WANTED[species]({ world, flight }),
    /** what they have found, for the sign on the display: { name(), position, radius }, or null */
    get sign() {
      return tools.signs.at(-1) ?? null;
    },
    /** You have called. Everybody with you who can do something for you does it at once. Returns whether somebody does */
    ask() {
      let isHeard = false;
      for (const helper of helpers.values()) {
        const { species, isOn, askIn } = helper;
        if (isOn && askIn <= 0 && acts[species].again) {
          acts[species].again(helper);
          helper.askIn = restOf(helper);
        } else if (!isOn && isReady(helper)) begin(helper, true);
        else continue;
        isHeard = true;
      }
      return isHeard;
    },
    /** once a frame while you swim, before anybody asks what it is worth. news: see about */
    step(dt, news) {
      about = news;
      if ((lookIn -= dt) <= 0) {
        lookIn = LOOKS;
        lookAround();
      }
      Object.assign(now, ALONE);
      for (const helper of helpers.values()) run(helper, dt);
      eating.step(dt, beside, isBusy);
      tools.step(dt, [...helpers.values()]);
    },
    /** you are somewhere else or somebody else, or the finale begins. Nothing of it goes on */
    forget() {
      const all = [...helpers.values()];
      eating.forget();
      for (const helper of all) {
        if (helper.isOn) stop(helper);
        life.callBack(helper.group, true);
      }
      tools.forget(all);
      helpers.clear();
      beside = [];
      Object.assign(now, ALONE);
      lookIn = 0;
    },
  };
}
