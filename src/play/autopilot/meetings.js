// How the autopilot gets along with other animals: it calls now and then, joins strangers that come by, and talks to them until they trust it.
import { min } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { isFriend, state } from '../state.js';

const LOOK_AROUND = 2; // seconds between two looks for a stranger
const FIRST_CALL = 1.5; // seconds after it has joined somebody
const CALLS = { stranger: [5, 8], friend: [20, 40] }; // seconds between two calls to an animal at its side
const PATIENCE = { seconds: 75, calls: 7, far: 2600 }; // when it gives up: after so long without trust, after so many calls, or this far apart
const JOY = [9, 15]; // seconds side by side with a new friend
/** Calls that have a reason. asks: seconds until it calls those at its side once they could help earlier, invites: seconds between two calls to somebody close by whose
 * help it needs, most: so many of them to one group, looks: seconds until it looks again whether there is somebody */
const REASONS = { asks: [1.5, 6], invites: [8, 13], most: 3, looks: 2 };

export function createMeetings({ flight, ways, plans, errand, tricks, taps, company }) {
  let callIn = 20; // seconds until it calls again
  let lookIn = 3; // seconds until it looks for strangers again
  let askIn = null; // seconds until it asks those at its side for help, null as long as there is nothing to ask for
  let inviteIn = 0;

  /** Those at its side help by themselves, but a call brings them to it earlier. And somebody close by would come along and is of use. Now and then that is worth one */
  function callForHelp() {
    if (!company.isReady) askIn = null;
    else askIn ??= chance.span(...REASONS.asks);
    if (askIn !== null && askIn <= 0) {
      askIn = null;
      return true;
    }
    if (inviteIn > 0) return false;
    const isSomebody = plans.invite(REASONS.most);
    inviteIn = isSomebody ? chance.span(...REASONS.invites) : REASONS.looks;
    return isSomebody;
  }

  const meetings = {
    tick(dt) {
      callIn -= dt;
      lookIn -= dt;
      inviteIn -= dt;
      if (askIn !== null) askIn -= dt;
    },
    /** joins an animal. group: the one it belongs to, if anybody knows */
    join(body, group = null) {
      errand.join(body, group);
      callIn = FIRST_CALL;
    },
    /**
     * On the way to somewhere it still notices who swims by, and calls without expecting an answer. Whoever was sent somewhere goes there first, and
     * wakes the world if it sleeps, and whoever plays with a world plays on
     */
    greet({ calls }, isPlaying) {
      const { goal, isThere, isWaking } = errand;
      if (goal.kind === 'animal') return;
      const isOnDuty = goal.isWish && (!isThere || (goal.thing.sleeps && !goal.thing.awake));
      if (lookIn <= 0 && !isWaking && !isOnDuty && !isPlaying) {
        lookIn = LOOK_AROUND;
        const stranger = plans.stranger();
        if (stranger) return meetings.join(stranger.body, stranger.group);
      }
      if (callIn > 0 && !callForHelp()) return;
      callIn = calls * chance.span(0.7, 1.7);
      taps.push('call');
    },
    /** side by side with the animal it has joined */
    step() {
      const { goal, clock } = errand;
      const { thing, group } = goal;
      const { stick, left } = ways.beside(thing);
      const isNew = thing.species !== state.species && !isFriend(thing.species);
      const isClose = left < 5 * (thing.length + flight.animal.length);
      if (isClose && callIn <= 0) {
        taps.push('call');
        goal.calls++;
        callIn = chance.span(...(isNew ? CALLS.stranger : CALLS.friend));
      }
      // it has won a friend: a roll for joy, and a while side by side
      if (goal.wasNew && !isNew) {
        tricks.nextIn = min(tricks.nextIn, 2);
        goal.stay = clock + chance.span(...JOY);
      }
      goal.wasNew = isNew;
      if (clock > (isNew ? PATIENCE.seconds : goal.stay) || goal.calls > PATIENCE.calls || left > PATIENCE.far) {
        if (group) plans.leave(group);
        errand.goOn(0.3);
      }
      return stick;
    },
  };
  return meetings;
}
