// The voice of the narwhal: it creaks like a door, knocks and clicks.
import { floor, sqrt } from '../../core/math.js';
import { BRIGHT, clicks, createStrip, pulses, tone } from '../synth.js';
import { clickRow } from './clicks.js';
import { glide, swell } from './curves.js';

/** dull: below 1 the click sounds duller, above 1 sharper */
const oneClick = (who, dull = 1) => [
  { pitch: 1650 * dull * who.pitch, decay: 0.0014, level: 1 },
  { pitch: 3900 * dull * who.pitch, decay: 0.0006, level: 0.7 },
  { pitch: 560 * who.pitch, decay: 0.004, level: 0.45 },
];

/** like a creaking door, slowing down or speeding up, sometimes with a whistle at the end */
function creak(who, turn) {
  const random = who.random(turn);
  const seconds = random.span(0.8, 1.35);
  const slowing = random() < 0.55;
  const [from, to] = slowing ? [random.span(46, 70), random.span(11, 18)] : [random.span(13, 20), random.span(60, 95)];
  const strip = createStrip(seconds + 0.5, BRIGHT);
  pulses(strip, {
    seconds,
    pulseRate: glide([0, 0.5, 1], [from, sqrt(from * to), to]),
    level: swell(0.12, 0.15),
    body: oneClick(who),
    jitter: 0.04,
    shimmer: 0.2,
    random,
  });
  if (random() < 0.6) {
    const base = random.span(2300, 3800) * who.pitch;
    const arc = swell(0.25, 0.4);
    tone(strip, {
      at: seconds - 0.12,
      seconds: 0.55,
      pitch: glide([0, 0.4, 1], [base, base * random.span(0.85, 1.35), base * random.span(0.8, 1.2)]),
      level: (u) => 0.55 * arc(u),
      overtones: [1, 0.15, 0.06],
    });
  }
  return { strip, pause: random.span(0.7, 1.4) };
}
function knocks(who, turn) {
  const random = who.random(turn);
  const count = floor(random.span(4, 8));
  const every = random.span(0.1, 0.17);
  const strip = createStrip(count * every + 0.1, BRIGHT);
  clicks(
    strip,
    oneClick(who, 0.62),
    Array.from({ length: count }, (_, i) => ({ at: 0.004 + i * every * random.span(0.96, 1.04), level: 0.7 + 0.3 * random() })),
  );
  return { strip, pause: random.span(0.5, 1.2), byPeak: true };
}

/** @type {import('../calls.js').SpeciesVoice} */
export const narwhal = {
  level: 0.085,
  carry: 1,
  phrase: { parts: 3, each: 1.8 },
  kinds: {
    call: creak,
    answer: (who, turn) => (who.random(turn + 900)() < 0.5 ? knocks(who, turn) : creak(who, turn)),
    song: (who, turn) => (turn % 3 === 1 ? knocks(who, turn) : creak(who, turn)),
    click: (who, turn) => ({
      strip: clickRow(who, turn, { seconds: 0.8, from: 8, to: 15, body: oneClick(who, 1.3) }),
      pause: 0.6,
      byPeak: true,
    }),
    buzz: (who, turn) => ({ strip: clickRow(who, turn, { seconds: 1.1, from: 22, to: 240, body: oneClick(who, 1.5) }), pause: 0.6 }),
    whisper: (who, turn) => ({ ...knocks(who, turn), loud: 0.35 }),
  },
};
