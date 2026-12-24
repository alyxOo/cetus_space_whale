// The band: every player with its instrument. How an instrument sounds stands in its own file.
import { createArp } from './instruments/arp.js';
import { createBass } from './instruments/bass.js';
import { createBell } from './instruments/bell.js';
import { createChoir } from './instruments/choir.js';
import { createDeep } from './instruments/deep.js';
import { createDrums } from './instruments/drums.js';
import { createLead } from './instruments/lead.js';
import { createPad } from './instruments/pad.js';
import { createPulse } from './instruments/pulse.js';

/** @typedef {ReturnType<typeof createInstruments>} Band */

/**
 * @param {import('../engine.js').Engine} engine
 * @param {Record<string, AudioNode>} faders where each of them is heard
 * @param {import('../synth.js').Random} random
 */
export const createInstruments = (engine, faders, random) => ({
  pad: createPad(engine, faders.pad),
  choir: createChoir(engine, faders.choir, random),
  deep: createDeep(engine, faders.deep),
  bell: createBell(engine, faders.bell),
  pulse: createPulse(engine, faders.pulse),
  bass: createBass(engine, faders.bass),
  arp: createArp(engine, faders.arp, random),
  lead: createLead(engine, faders.lead),
  harmony: createLead(engine, faders.harmony),
  drums: createDrums(engine, faders),
});
