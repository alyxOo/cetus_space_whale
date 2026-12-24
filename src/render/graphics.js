// The picture as the player wants it: a ready mix or a mix of their own, see data/graphics.js. On its own it takes what fits the device.
import { prefs, savePrefs } from '../core/store.js';
import { CHOICES, MIXES, QUALITIES, TASTES } from '../data/graphics.js';

/** how large the picture is drawn right now, in pixels. render/quality.js keeps it up to date */
export const picture = { width: 0, height: 0 };

let power = 'mid';
/** render/stage.js tells how strong the device is: low, mid or high */
export const fitTo = (tier) => (power = tier);
/** the name of the mix that fits the device */
export const fitting = () => power;
/** takes a value only if it is one of the choices, because what a browser has kept may come from another version */
const pick = (choices, value, usual) => (choices.includes(value) ? value : usual);

/** 'auto', the name of a mix, or 'own' */
export const quality = () => pick(QUALITIES, prefs.quality, 'auto');
/** the value of every option in CHOICES and TASTES, as it is used right now */
export function graphicsNow() {
  const name = quality();
  const automatic = { ...MIXES[power], resolution: 'auto' };
  const options = { ...(MIXES[name] ?? automatic) };
  if (name === 'own')
    for (const [key, choices] of Object.entries(CHOICES)) options[key] = pick(choices, prefs.graphics?.[key], automatic[key]);
  for (const [key, choices] of Object.entries(TASTES)) options[key] = pick(choices, prefs[key], USUAL[key]);
  return options;
}
const USUAL = { brightness: 1, limit: 0, rate: false };

export const isGraphics = (key) => key === 'quality' || key in CHOICES || key in TASTES;
/** key: 'quality' or an option. Whoever changes a single option of a mix gets a mix of their own that begins with what is there now */
export function chooseGraphics(key, value) {
  if (key in CHOICES) {
    const own = Object.fromEntries(Object.keys(CHOICES).map((name) => [name, graphicsNow()[name]]));
    Object.assign(prefs, { graphics: { ...own, [key]: value }, quality: 'own' });
  } else prefs[key] = value;
  savePrefs();
}
