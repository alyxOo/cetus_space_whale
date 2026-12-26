// Long work that is done in slices, so that the picture goes on meanwhile. Whoever works like that is a generator which stops after every little while and returns
// what it has made in the end.

const MOMENT = 4; // milliseconds that the picture can spare

/**
 * Goes through with all of it now, for whoever cannot wait
 * @template Made
 * @param {Generator<any, Made>} work
 * @returns {Made}
 */
export function finish(work) {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
/**
 * As many of its small steps at once as fit into a moment
 * @template Made
 * @param {Generator<any, Made>} work
 * @returns {Generator<void, Made>}
 */
export function* inMoments(work) {
  let began = performance.now();
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    if (performance.now() - began < MOMENT) continue;
    yield;
    began = performance.now();
  }
}
