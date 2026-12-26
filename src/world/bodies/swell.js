// The waves on a sea, as whoever is below sees them: how they bend the light on its way in, and how they gather it in thin lines that dance over the floor.
// Both come from the same few swells, so the lines move as the waves above them do.
import { cos, PI, sin, sqrt, TAU } from '../../core/math.js';

const GRAVITY = 9; // units a second squared. Long waves run faster than short ones
/** units from crest to crest, and how steep each of them is */
const LENGTHS = [47, 31, 20.5, 13.7, 9.1, 6.3, 4.1, 2.7, 1.8];
const STEEP = [0.055, 0.065, 0.075, 0.08, 0.085, 0.085, 0.08, 0.075, 0.07];
const SHARP = [70, 210]; // times its length: from farther away than that a wave cannot be told from its neighbours, and fades
const GATHER = { first: 2, last: 7, focus: 5.4 }; // which of them throw lines on the floor, and how strongly they bend the light

const golden = PI * (3 - sqrt(5));
/** they come from everywhere. On a ball there is no left and right, so every wave runs along a direction in space */
const WAVES = LENGTHS.map((length, i) => {
  const y = 1 - (2 * (i + 0.5)) / LENGTHS.length;
  const wide = sqrt(1 - y * y);
  const turn = golden * i * 2 + 0.6;
  const k = TAU / length;
  return { length, k, steep: STEEP[i], way: [wide * cos(turn), y, wide * sin(turn)], pace: sqrt(GRAVITY * k), phase: i * 1.7 };
});
const number = (x) => x.toFixed(5);
const vector = (list) => `vec3(${list.map(number).join()})`;
/** the angle at which a wave stands at the place q. All of them are a little out of line, as `off` says, or their pattern would come again */
const angle = ({ way, k, pace, phase }) =>
  `dot(q,${vector(way.map((x) => x * k))})+uT*${number(pace)}+${number(phase)}+off*${number(2 + k)}`;

/**
 * Shader code. q: a place on the surface, in units from the middle of the world and in its space, far: units to the eye
 *   swell(q, far)   how steep the water is there, as a vector that points uphill
 *   dancing(q, up)  0 to about 4, how much light the waves above gather on a floor below q, 1 on average. up: away from the middle
 */
export const SWELL = `
vec3 swell(vec3 q,float far){
  vec4 n=vec4(VOL(q*.0043).rg,VOL(q*.0117+.3).rg);float off=(n.r-.5)*5.2+(n.a-.5)*2.6;vec3 s=vec3(0.);
${WAVES.map(
  (wave) =>
    `s+=${vector(wave.way.map((x) => x * wave.steep))}
    *cos(${angle(wave)})*(1.-smoothstep(${number(wave.length * SHARP[0])},${number(wave.length * SHARP[1])},far));
    `,
).join('\n')}
  return s*(.35+1.3*n.b);
}
float dancing(vec3 q,vec3 up){
  float off=(VOL(q*.0043).r-.5)*5.2,p;vec3 a=normalize(cross(up,vec3(.31,.89,.33))),b=cross(up,a),h=vec3(0.);vec2 w;
${WAVES.slice(GATHER.first, GATHER.last)
  .map(
    (wave) =>
      `p=sin(${angle(wave)})*${number(wave.steep * wave.k * GATHER.focus)}
      ;
      w=vec2(dot(a,${vector(wave.way)}),dot(b,${vector(wave.way)}));
      h+=vec3(w.x*w.x,w.x*w.y,w.y*w.y)*p;
      `,
  )
  .join('\n')}
  // the waves are lenses. Where they fold the light onto itself it is brightest
  return min(1./(abs((1.+h.x)*(1.+h.z)-h.y*h.y)+.16),4.5);
}`;
