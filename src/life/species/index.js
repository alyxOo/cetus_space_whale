// All animals that have a body, and what the file of each of them has to hold. A new one is a file beside this one and a line in the list below.
// Where else its id has to stand is told in ARCHITECTURE.md.
import { bluewhale } from './bluewhale.js';
import { dolphin } from './dolphin.js';
import { hammerhead } from './hammerhead.js';
import { humpback } from './humpback.js';
import { manta } from './manta.js';
import { narwhal } from './narwhal.js';
import { orca } from './orca.js';
import { spermwhale } from './spermwhale.js';
import { whaleshark } from './whaleshark.js';

/**
 * @typedef {object} Body
 * @property {(variant: import('../anatomy/drawing.js').Variant) => import('../anatomy/drawing.js').Drawing} draw  its shape
 * @property {import('../skins/kit.js').Skin} skin  what is painted on it
 * @property {import('../animal/look.js').Flesh} flesh  what the painted skin does not know: eyes, gums, horn
 * @property {import('../motion.js').Gait} gait  how it moves
 */
/** @type {Record<string, Body>} */
export const BODIES = { humpback, bluewhale, spermwhale, orca, dolphin, narwhal, whaleshark, hammerhead, manta };
