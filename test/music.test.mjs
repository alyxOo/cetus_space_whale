// The notes of the band and of the good news: nobody plays beside the chord.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createArrangement } from '../src/audio/music/arrangement.js';
import { PIECES } from '../src/audio/music/pieces.js';
import { createSounds } from '../src/audio/sounds.js';
import { createSoundCard } from './soundcard.mjs';

const nothing = new Proxy({}, { get: () => () => {} });
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = (note) => NAMES[((note % 12) + 12) % 12];
const namesIn = ({ bass, notes }) => [bass, ...notes].map(nameOf);
/** half a tone beside a note of the chord, and none of its notes */
const rubs = (chord, note) => !namesIn(chord).includes(nameOf(note)) && [1, -1].some((k) => namesIn(chord).includes(nameOf(note + k)));

/** Every part of every piece, played once with each rhythm of the bass by everybody. listen: { bass(at, seconds, note), ... }, a sixteenth is a second */
function playAll(listen) {
  for (const [id, piece] of Object.entries(PIECES))
    for (const [part, { chords, melody }] of Object.entries(piece.parts))
      for (const bass of piece.bass) {
        const passage = {
          chords,
          melody,
          bass,
          arp: [piece.arp[0], piece.arp[1]],
          sings: true,
          chimes: true,
          calm: false,
          crash: true,
          wave: 0,
        };
        for (const name of ['kick', 'snare', 'hat']) passage[name] = piece[name][0];
        const { play } = createArrangement(
          { ...nothing, ...BAND, ...listen({ id, part, piece, chords }) },
          { plays: () => true, dip() {} },
          1,
        );
        for (let at = 0; at < 128; at++) play({ at, bar: at >> 4, beat: at % 16, open: 0.5, mood: 'finale', passage });
      }
}
const BAND = Object.fromEntries(
  ['pad', 'deep', 'choir', 'pulse', 'bass', 'arp', 'lead', 'harmony', 'bell'].map((name) => [name, () => {}]),
);
BAND.drums = nothing;

test('the bass stays in the chord and in the key, also where the chord does not stand on its root', () => {
  let strokes = 0;
  playAll(({ id, part, piece, chords }) => ({
    bass(at, seconds, note) {
      const chord = chords[at >> 4];
      const isInKey = piece.scale.includes((((note - piece.tonic) % 12) + 12) % 12);
      const where = `${id} ${part}, bar ${(at >> 4) + 1}: ${nameOf(note)} over ${namesIn(chord)}`;
      assert.ok(!rubs(chord, note) && (isInKey || namesIn(chord).includes(nameOf(note))), where);
      strokes++;
    },
  }));
  assert.ok(strokes > 1000);
});

test('the music has recovered from one kick drum before the next one makes it dip again', () => {
  for (const [id, { bpm, kick, parts }] of Object.entries(PIECES))
    for (const rhythm of kick)
      for (const mood of ['travel', 'near']) {
        const sixteenth = 60 / bpm / 4;
        let until = 0;
        const dip = (at, seconds) => {
          assert.ok(at >= until, `${id}, ${rhythm}, ${mood}: a kick at ${at}, but the dip of the last one goes on until ${until}`);
          until = at + seconds;
        };
        const quiet = '................';
        const passage = { ...parts.a, bass: quiet, snare: quiet, hat: quiet, kick: rhythm };
        const { play } = createArrangement(BAND, { plays: (name) => name === 'kick', dip }, sixteenth);
        for (let k = 0; k < 128; k++) play({ at: k * sixteenth, bar: k >> 4, beat: k % 16, open: 0.5, mood, passage });
        assert.ok(until > 0);
      }
});

test('the choir never holds a note that hurts when the next chord comes, and it is never silent', () => {
  playAll(({ id, part, chords }) => {
    let until = 0;
    return {
      choir(at, seconds, notes) {
        assert.ok(at - until < 1, `${id} ${part}: silence before bar ${(at >> 4) + 1}`);
        until = at + seconds;
        for (let bar = at >> 4; bar * 16 < until; bar++)
          for (const note of notes)
            assert.ok(!rubs(chords[bar], note), `${id} ${part}, bar ${bar + 1}: ${nameOf(note)} over ${namesIn(chords[bar])}`);
      },
    };
  });
});

test('the fanfare of a gate fits the music, however many gates come in a row', () => {
  for (const [id, seed] of [
    ['cetus', 1],
    ['solar', 1],
    ['endless', 5],
  ]) {
    const card = createSoundCard();
    const engine = createEngine(card);
    const music = createMusic(engine, id, { seed });
    const sounds = createSounds(engine, () => music);
    const played = () => card.sources.map(({ frequency }) => frequency?.goal).filter(Boolean);
    music.mood('travel');
    for (let t = 0; t < 120; t += 1.1) {
      card.currentTime = t;
      music.schedule(t + 0.22);
      let last = 0;
      for (let n = 1; n <= 8; n++) {
        card.sources.length = 0;
        sounds.gate(n);
        const top = Math.max(...played());
        const note = Math.round(69 + 12 * Math.log2(top / 440));
        const fits = [...music.chord(), ...[0, 1, 2, 3, 4, 5, 6].map(music.degree)].map(nameOf);
        assert.ok(fits.includes(nameOf(note)), `${id}, gate ${n} in a row: ${nameOf(note)} beside ${fits}`);
        assert.ok(n > 6 ? note === last : note > last, `gate ${n} is not higher than the one before`);
        last = note;
      }
    }
  }
});

test('the chord that others ask for is the one that sounds, up to the last sixteenth of a part', () => {
  const card = createSoundCard();
  const music = createMusic(createEngine(card), 'cetus');
  const chords = [];
  for (let step = 0; step < 129; step++) {
    // the first note is planned for 0.12
    music.schedule(0.12 + (step + 0.5) * music.sixteenth);
    chords.push(music.chord().join());
  }
  for (let bar = 0; bar < 8; bar++)
    assert.equal(new Set(chords.slice(bar * 16, bar * 16 + 16)).size, 1, `it changes within bar ${bar + 1}`);
  assert.notEqual(chords[127], chords[128]);
});

test('a piece that is over is not heard any more, not even in the deep water or in the echo', () => {
  for (const mood of ['drift', 'travel', 'near', 'finale'])
    for (const parts of [0, 1, 2, 3.5]) {
      const card = createSoundCard();
      const music = createMusic(createEngine(card), 'cetus');
      music.layers(6, true);
      music.mood(mood);
      const end = 0.62 + parts * 128 * music.sixteenth; // half a second after a part has begun, when its crash still rings, or in the middle of it
      for (let t = 0; t < end; t += 0.2) music.schedule((card.currentTime = t) + 0.22);
      /** the notes that sound right now and find a way to the loudspeaker */
      const heard = () => {
        const closed = new Set(card.gains.filter(({ gain }) => gain.goalAt(card.currentTime) === 0));
        return card.sources.filter((source) => source.until > card.currentTime && card.isHeard(source, closed)).length;
      };
      assert.ok(heard() > 3);
      music.stop();
      assert.equal(heard(), 0, `${mood}, after ${parts} parts`);
    }
});
