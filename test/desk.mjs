// A sound desk with its clock in the hands of a test: everything that can be heard, on a sound card made of cardboard.
import { mock } from 'node:test';
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { createSoundCard } from './soundcard.mjs';

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }); // nothing here takes real time, wait() moves all clocks

/** light: that of a phone. sounding(): how much more is heard than in silence */
export function createDesk({ light = false } = {}) {
  const card = createSoundCard();
  const engine = createEngine(card, { light });
  const music = createMusic(engine, 'cetus');
  const sounds = createSounds(engine, () => music);
  const voices = createVoices(engine);
  const silence = card.sounding();
  return {
    card,
    sounds,
    voices,
    sounding: () => card.sounding() - silence,
    wait(seconds) {
      for (let t = 0; t < seconds; t += 0.04) {
        card.currentTime += 0.04;
        mock.timers.tick(40);
        voices.tick();
        sounds.tick();
        engine.tick(0.04);
      }
    },
  };
}
