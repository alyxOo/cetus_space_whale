// Names for invented worlds, put together from syllables, so that they sound like those of old stars.
const FIRST = ['Ve', 'Ka', 'Tho', 'Mi', 'Or', 'Sa', 'Ish', 'Lu', 'Ny', 'Pe', 'Qua', 'Ru', 'Se', 'Ul', 'Za', 'Ei', 'Ba', 'Cy', 'Do', 'Fa'];
const MIDDLE = ['lo', 'ri', 'na', 'mu', 'the', 'da', 'se', 'ka', 'ru', 'li', 'mo', 'va', '', '', ''];
const LAST = ['ra', 'on', 'is', 'une', 'ath', 'eia', 'os', 'el', 'une', 'yx', 'ora', 'im', 'ea', 'us'];

const isPronounceable = (name) => name.length > 3 && !/(.)\1\1/.test(name);

/** Returns a function that gives another name each time, none of them twice and none of those that are taken */
export function createNames(random, taken = []) {
  const used = new Set(taken);
  return () => {
    let name;
    do name = random.pick(FIRST) + random.pick(MIDDLE) + random.pick(LAST);
    while (used.has(name) || !isPronounceable(name));
    used.add(name);
    return name;
  };
}
