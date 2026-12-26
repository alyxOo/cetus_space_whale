// How far the voyages have come, also those that are not loaded right now.
import { store } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { countWorlds, here } from '../page/voyage.js';
import { slotOf, state } from '../state.js';

/** voyages: { cetus, solar } from data/voyages.js, to count worlds of voyages that are not loaded. It may be missing */
export function createProgress(voyages = {}) {
  /** What is kept of a voyage, see saveVoyage() in state.js. Null if nothing has happened in it yet: perhaps you only chose another animal */
  const saved = (id, seed) => {
    const old = store.get(slotOf(id, seed));
    return old && (old.awake?.length || old.visited?.length || old.krill) ? old : null;
  };
  const bodiesOf = (id, seed) => {
    const isHere = here.voyage?.id === id && (id !== 'endless' || state.seed === seed);
    return voyages[id]?.bodies ?? (isHere ? here.voyage.bodies : null);
  };
  return {
    saved,
    nameOf: (id, seed) => (id === 'endless' ? texts.voyages.endless.named(seed) : texts.voyages[id].name),
    /** '7 of 27 worlds awake', or nothing if it has not begun */
    lineOf(id, seed) {
      const old = saved(id, seed);
      if (!old) return '';
      const bodies = bodiesOf(id, seed);
      if (!bodies) return texts.voyages[id].count((id === 'solar' ? old.visited : old.awake)?.length ?? 0);
      const { done, total } = countWorlds({ id, bodies }, { awake: new Set(old.awake), visited: new Set(old.visited) });
      return texts.voyages[id].done(done, total);
    },
    /** the same for the one that you swim in */
    lineNow() {
      if (!here.voyage) return '';
      const { done, total } = countWorlds(here.voyage);
      return texts.voyages[here.voyage.id]?.done(done, total) ?? '';
    },
  };
}
