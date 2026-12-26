// The screen while a voyage is being built: how far it is, and something to read.
import { ceil, clamp } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { at } from '../page/elements.js';
import { createWave } from '../page/wave.js';

const FACT_SECONDS = 5;

export function createLoading() {
  const wave = createWave(at('loadingWave'));
  const { facts, start } = texts.loading;
  const first = ceil(Math.random() * facts.length);
  let shown = -1;
  return {
    /** share: 0..1 */
    progress(share, text = start) {
      wave.draw(clamp(share));
      at('loadingText').textContent = text;
      const fact = Math.floor(performance.now() / 1000 / FACT_SECONDS + first) % facts.length;
      if (fact !== shown) at('loadingFact').textContent = facts[(shown = fact)];
    },
  };
}
