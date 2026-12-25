// The voyage that is loaded is built once more: with other graphics, or because it was begun anew on another device.
import { saveVoyage, state } from './state.js';

/** What was marked, in the voyage that was built anew. Null for animals and food, which are somewhere else by now. goal: see pointing.js */
function findAgain(goal, { world, phenomena, gates }) {
  if (!goal || goal.kind === 'spot') return goal;
  const { id, position } = goal.thing;
  const places = [...world.bodies, ...phenomena.list, ...gates.list];
  const thing = places.find((place) => (id ? place.id === id : position?.equals(place.position)));
  return thing ? { ...goal, thing } : null;
}

/** trip(): the voyage that is loaded. player(): the animal that you are. load(voyage, seed) builds one up to the title, settle() draws it */
export function createRebuild({ trip, player, load, settle, helm, menus, hud, audio }) {
  /** a pause goes on where it was */
  function goBack({ spot, ahead, song, auto, marked, bodies }) {
    const { flight, view, rules, world } = trip();
    Object.assign(state, { mode: 'paused', song });
    flight.put(spot, ahead);
    // the colours of a world that is half awake spread from where your song has met it
    for (const { id, wakeFrom } of bodies) world.bodies.find((body) => body.id === id)?.wakeFrom.copy(wakeFrom);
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
      const { world, rules } = trip();
      const spot = position.clone();
      const place = { spot, ahead: forward.clone().multiplyScalar(1000).add(spot), song, auto, marked: rules.marked, bodies: world.bodies };
      saveVoyage();
      await load(state.voyage, state.seed);
      if (mode === 'paused') goBack(place);
      else for (const name of ['title', 'settings']) menus.show(name); // so that the way back is the same as before
      menus.show('graphics');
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
      if (open && open !== 'title') menus.show('settings'); // where you have picked the file
    },
  };
}
