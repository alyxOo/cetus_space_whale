// The voyage that is loaded is built once more: with other graphics, or because it was begun anew on another device.
import { now } from '../core/clock.js';
import { saveVoyage, state } from './state.js';

/** What was marked, in the voyage that was built anew. Null for animals and food, which are somewhere else by now. goal: see pointing.js */
function findAgain(goal, { world, phenomena, gates }) {
  if (!goal || (goal.kind === 'spot' && !goal.own)) return goal;
  const { id, position } = goal.thing;
  const places = [...world.bodies, ...phenomena.list, ...gates.list];
  const thing = places.find((place) => (id ? place.id === id : position?.equals(place.position)));
  return thing ? { ...goal, thing } : null;
}

/** trip(): the voyage that is loaded. player(): the animal that you are. load(voyage, seed) builds one up to the title, settle() draws it */
export function createRebuild({ trip, player, load, settle, helm, menus, hud, audio }) {
  /** A pause goes on where it was. seconds: how long the voyage was there before it was built anew */
  function goBack({ spot, ahead, song, auto, marked, bodies, seconds }) {
    const { flight, view, rules, world, since } = trip();
    Object.assign(state, { mode: 'paused', song });
    world.update(seconds - (now() - since), view.eye); // all worlds have turned meanwhile, and the same ground has to be below you
    trip().since = now() - seconds;
    flight.put(spot, ahead);
    for (const { id, wakeFrom, ice } of bodies) {
      const body = world.bodies.find((other) => other.id === id);
      // the colours of a world that is half awake spread from where your song has met it
      body?.wakeFrom.copy(wakeFrom);
      // and the hole through which you have come is still open
      for (const { at, wide, full, turn, age } of ice?.holes ?? [])
        if (wide > 0) Object.assign(body.ice.open(body.own.outward(at.clone()), full, 0), { turn, age });
    }
    rules.mark(findAgain(marked, trip()));
    helm.setAuto(auto, true);
    view.jump();
    settle();
    menus.show('pause');
  }
  return {
    /** other graphics were chosen, and you stay where you were */
    async withGraphics() {
      const { mode, song, auto } = state;
      const { position, forward } = player();
      const { world, rules, since } = trip();
      const spot = position.clone();
      const ahead = forward.clone().multiplyScalar(1000).add(spot);
      const place = { spot, ahead, song, auto, marked: rules.marked, bodies: world.bodies, seconds: now() - since };
      saveVoyage();
      await load(state.voyage, state.seed);
      if (mode === 'paused') goBack(place);
      else menus.show('title'); // so that the way back is the same as before
      menus.showSettings('graphics');
    },
    /** A save has brought something. If the voyage was begun anew on another device, it is also new here, and you are on the title */
    async takeOver() {
      if (!trip()) return;
      if (trip().round === state.again) return trip().rules.restore();
      const { mode } = state;
      const { open } = menus;
      hud.show(false);
      await load(state.voyage, state.seed);
      if (mode === 'paused') audio.start();
      menus.show('title');
      if (open && open !== 'title') menus.showSettings('file'); // where you have picked it
    },
  };
}
